import crypto from 'node:crypto';
import type { PlayerWeaponId, WeaponSkinId } from '../game/types.ts';
import { rollSoloWinGemReward } from '../game/weaponShop.ts';

export const SOLO_WEAPON_SELECT_SECONDS = 30;
export const SOLO_BASE_HP = 1000;
export const SOLO_HEAL_AMOUNT = 200;
export const SOLO_MAX_FLASKS = 4;
export const SOLO_PARRY_GRACE_MS = 380;
export const SOLO_PARRY_STUN_MS = 1100;

export type SoloRoomStatus =
  | 'waiting'
  | 'weapon_select'
  | 'fighting'
  | 'finished';

export interface SoloRoomPlayer {
  uid: string;
  displayName: string;
  playerTag: string;
  unlockedWeapons: PlayerWeaponId[];
  equippedWeaponSkins: Partial<Record<PlayerWeaponId, WeaponSkinId>>;
  selectedWeapon: PlayerWeaponId;
  selectedSkin: WeaponSkinId | null;
  weaponConfirmed: boolean;
  hp: number;
  maxHp: number;
  flasks: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  action: string;
  isBlocking: boolean;
  isParrying: boolean;
  parryWindowEndsAt: number;
  stunnedUntil: number;
  lastAttackAt: number;
}

export interface SoloRoom {
  code: string;
  roomName: string;
  hostUid: string;
  isPrivate: boolean;
  status: SoloRoomStatus;
  players: SoloRoomPlayer[];
  weaponSelectEndsAt: number;
  createdAt: number;
  winnerUid: string | null;
  loserUid: string | null;
  gemReward: number;
}

export interface SoloRoomPublicSummary {
  code: string;
  roomName: string;
  hostName: string;
  hostTag: string;
  playerCount: number;
  isPrivate: boolean;
  status: SoloRoomStatus;
}

export interface SoloRoomSnapshot {
  code: string;
  roomName: string;
  hostUid: string;
  isPrivate: boolean;
  status: SoloRoomStatus;
  countdownSeconds: number;
  winnerUid: string | null;
  loserUid: string | null;
  gemReward: number;
  players: Array<{
    uid: string;
    displayName: string;
    playerTag: string;
    selectedWeapon: PlayerWeaponId;
    selectedSkin: WeaponSkinId | null;
    weaponConfirmed: boolean;
    hp: number;
    maxHp: number;
    flasks: number;
    x: number;
    y: number;
    z: number;
    yaw: number;
    action: string;
    isBlocking: boolean;
    isParrying: boolean;
  }>;
}

interface QuickMatchEntry {
  uid: string;
  displayName: string;
  playerTag: string;
  unlockedWeapons: PlayerWeaponId[];
  equippedWeapon: PlayerWeaponId;
  equippedWeaponSkins: Partial<Record<PlayerWeaponId, WeaponSkinId>>;
  joinedAt: number;
}

export class SoloRoomManager {
  private rooms = new Map<string, SoloRoom>();
  private quickMatchQueue: QuickMatchEntry[] = [];

  getQuickMatchQueueSize(): number {
    return this.quickMatchQueue.length;
  }

  isQuickMatchSearching(uid: string): boolean {
    return this.quickMatchQueue.some((q) => q.uid === uid);
  }

  cancelQuickMatch(uid: string): boolean {
    const before = this.quickMatchQueue.length;
    this.quickMatchQueue = this.quickMatchQueue.filter((q) => q.uid !== uid);
    return this.quickMatchQueue.length !== before;
  }

  quickMatch(params: {
    uid: string;
    displayName: string;
    playerTag: string;
    unlockedWeapons: PlayerWeaponId[];
    equippedWeapon: PlayerWeaponId;
    equippedWeaponSkins?: Partial<Record<PlayerWeaponId, WeaponSkinId>>;
    now?: number;
  }):
    | { matched: true; room: SoloRoom; pairedUid: string }
    | { matched: false; searching: true; queueSize: number } {
    const now = params.now ?? Date.now();

    // If player is already in an active 2-player match/selection, return that room directly
    const existingRoom = this.findRoomByPlayer(params.uid);
    if (existingRoom) {
      if (existingRoom.players.length >= 2 && existingRoom.status !== 'finished') {
        const other = existingRoom.players.find((p) => p.uid !== params.uid);
        return {
          matched: true,
          room: existingRoom,
          pairedUid: other?.uid ?? params.uid,
        };
      }
      this.leaveRoom(existingRoom.code, params.uid);
    }

    // Remove self from queue if already waiting
    this.quickMatchQueue = this.quickMatchQueue.filter((q) => q.uid !== params.uid);

    // 1. Pair with the earliest waiting player in quickMatchQueue
    const partner = this.quickMatchQueue.shift();
    if (partner) {
      const room = this.createRoom({
        hostUid: partner.uid,
        hostName: partner.displayName,
        hostTag: partner.playerTag,
        unlockedWeapons: partner.unlockedWeapons,
        equippedWeapon: partner.equippedWeapon,
        equippedWeaponSkins: partner.equippedWeaponSkins,
        roomName: `Ghép Nhanh · ${partner.displayName}`,
        isPrivate: false,
      });
      const joined = this.joinRoom({
        code: room.code,
        uid: params.uid,
        displayName: params.displayName,
        playerTag: params.playerTag,
        unlockedWeapons: params.unlockedWeapons,
        equippedWeapon: params.equippedWeapon,
        equippedWeaponSkins: params.equippedWeaponSkins,
      });
      if (joined.ok) {
        this.enterWeaponSelect(joined.room, now);
        return { matched: true, room: joined.room, pairedUid: partner.uid };
      }
    }

    // 2. Otherwise pair into an open 1-player public waiting room if available
    let openRoom: SoloRoom | null = null;
    for (const r of this.rooms.values()) {
      if (
        !r.isPrivate &&
        r.status === 'waiting' &&
        r.players.length === 1 &&
        r.players[0].uid !== params.uid
      ) {
        openRoom = r;
        break;
      }
    }
    if (openRoom) {
      const hostUid = openRoom.players[0].uid;
      const joined = this.joinRoom({
        code: openRoom.code,
        uid: params.uid,
        displayName: params.displayName,
        playerTag: params.playerTag,
        unlockedWeapons: params.unlockedWeapons,
        equippedWeapon: params.equippedWeapon,
        equippedWeaponSkins: params.equippedWeaponSkins,
      });
      if (joined.ok) {
        this.enterWeaponSelect(joined.room, now);
        return { matched: true, room: joined.room, pairedUid: hostUid };
      }
    }

    // 3. No opponent yet — queue player for matching
    this.quickMatchQueue.push({
      uid: params.uid,
      displayName: params.displayName,
      playerTag: params.playerTag,
      unlockedWeapons:
        params.unlockedWeapons.length > 0 ? [...params.unlockedWeapons] : ['sword'],
      equippedWeapon: params.equippedWeapon,
      equippedWeaponSkins: { ...(params.equippedWeaponSkins ?? {}) },
      joinedAt: now,
    });
    return {
      matched: false,
      searching: true,
      queueSize: this.quickMatchQueue.length,
    };
  }

  private generateRoomCode(): string {
    for (let i = 0; i < 30; i++) {
      const code = `P${crypto.randomInt(10000, 100000)}`;
      if (!this.rooms.has(code)) return code;
    }
    return `P${Date.now().toString().slice(-5)}`;
  }

  getRoom(code: string): SoloRoom | null {
    return this.rooms.get(code.trim().toUpperCase()) ?? null;
  }

  findRoomByPlayer(uid: string): SoloRoom | null {
    for (const room of this.rooms.values()) {
      if (room.players.some((p) => p.uid === uid)) return room;
    }
    return null;
  }

  listPublicRooms(): SoloRoomPublicSummary[] {
    const out: SoloRoomPublicSummary[] = [];
    for (const r of this.rooms.values()) {
      if (r.isPrivate) continue;
      if (r.status !== 'waiting' && r.status !== 'weapon_select') continue;
      if (r.players.length === 0) continue;
      const host = r.players.find((p) => p.uid === r.hostUid) ?? r.players[0];
      out.push({
        code: r.code,
        roomName: r.roomName,
        hostName: host.displayName,
        hostTag: host.playerTag,
        playerCount: r.players.length,
        isPrivate: r.isPrivate,
        status: r.status,
      });
    }
    return out;
  }

  toSnapshot(room: SoloRoom, now = Date.now()): SoloRoomSnapshot {
    const countdownSeconds =
      room.status === 'weapon_select'
        ? Math.max(0, Math.ceil((room.weaponSelectEndsAt - now) / 1000))
        : 0;
    return {
      code: room.code,
      roomName: room.roomName,
      hostUid: room.hostUid,
      isPrivate: room.isPrivate,
      status: room.status,
      countdownSeconds,
      winnerUid: room.winnerUid,
      loserUid: room.loserUid,
      gemReward: room.gemReward,
      players: room.players.map((p) => ({
        uid: p.uid,
        displayName: p.displayName,
        playerTag: p.playerTag,
        selectedWeapon: p.selectedWeapon,
        selectedSkin: p.selectedSkin,
        weaponConfirmed: p.weaponConfirmed,
        hp: p.hp,
        maxHp: p.maxHp,
        flasks: p.flasks,
        x: p.x,
        y: p.y,
        z: p.z,
        yaw: p.yaw,
        action: p.action,
        isBlocking: p.isBlocking,
        isParrying: p.isParrying,
      })),
    };
  }

  createRoom(params: {
    hostUid: string;
    hostName: string;
    hostTag: string;
    unlockedWeapons: PlayerWeaponId[];
    equippedWeapon: PlayerWeaponId;
    equippedWeaponSkins?: Partial<Record<PlayerWeaponId, WeaponSkinId>>;
    roomName?: string;
    isPrivate?: boolean;
  }): SoloRoom {
    this.cancelQuickMatch(params.hostUid);
    // Leave any prior room cleanly
    const existing = this.findRoomByPlayer(params.hostUid);
    if (existing) {
      this.leaveRoom(existing.code, params.hostUid);
    }

    const code = this.generateRoomCode();
    const safeWeapons: PlayerWeaponId[] =
      params.unlockedWeapons.length > 0 ? [...params.unlockedWeapons] : ['sword'];
    const defaultWeapon = safeWeapons.includes(params.equippedWeapon)
      ? params.equippedWeapon
      : 'sword';
    const skinMap = { ...(params.equippedWeaponSkins ?? {}) };

    const room: SoloRoom = {
      code,
      roomName:
        (params.roomName || '').trim().slice(0, 36) ||
        `Đấu Trường ${params.hostName}`,
      hostUid: params.hostUid,
      isPrivate: Boolean(params.isPrivate),
      status: 'waiting',
      weaponSelectEndsAt: 0,
      createdAt: Date.now(),
      winnerUid: null,
      loserUid: null,
      gemReward: 0,
      players: [
        {
          uid: params.hostUid,
          displayName: params.hostName,
          playerTag: params.hostTag,
          unlockedWeapons: safeWeapons,
          equippedWeaponSkins: skinMap,
          selectedWeapon: defaultWeapon,
          selectedSkin: skinMap[defaultWeapon] ?? null,
          weaponConfirmed: false,
          hp: SOLO_BASE_HP,
          maxHp: SOLO_BASE_HP,
          flasks: SOLO_MAX_FLASKS,
          x: 0,
          y: 0,
          z: 10,
          yaw: 0,
          action: 'idle',
          isBlocking: false,
          isParrying: false,
          parryWindowEndsAt: 0,
          stunnedUntil: 0,
          lastAttackAt: 0,
        },
      ],
    };
    this.rooms.set(code, room);
    return room;
  }

  joinRoom(params: {
    code: string;
    uid: string;
    displayName: string;
    playerTag: string;
    unlockedWeapons: PlayerWeaponId[];
    equippedWeapon: PlayerWeaponId;
    equippedWeaponSkins?: Partial<Record<PlayerWeaponId, WeaponSkinId>>;
  }): { ok: true; room: SoloRoom } | { ok: false; error: string } {
    const room = this.getRoom(params.code);
    if (!room) {
      return { ok: false, error: 'Không tìm thấy phòng Solo với mã này.' };
    }
    const alreadyIn = room.players.find((p) => p.uid === params.uid);
    if (alreadyIn) {
      alreadyIn.unlockedWeapons =
        params.unlockedWeapons.length > 0 ? [...params.unlockedWeapons] : ['sword'];
      alreadyIn.equippedWeaponSkins = { ...(params.equippedWeaponSkins ?? {}) };
      alreadyIn.selectedSkin =
        alreadyIn.equippedWeaponSkins[alreadyIn.selectedWeapon] ?? null;
      return { ok: true, room };
    }
    if (room.players.length >= 2) {
      return { ok: false, error: 'Phòng Solo đã đủ 2 người chơi.' };
    }
    if (room.status !== 'waiting') {
      return { ok: false, error: 'Trận đấu trong phòng đã bắt đầu.' };
    }

    this.cancelQuickMatch(params.uid);
    const prior = this.findRoomByPlayer(params.uid);
    if (prior && prior.code !== room.code) {
      this.leaveRoom(prior.code, params.uid);
    }

    const safeWeapons: PlayerWeaponId[] =
      params.unlockedWeapons.length > 0 ? [...params.unlockedWeapons] : ['sword'];
    const defaultWeapon = safeWeapons.includes(params.equippedWeapon)
      ? params.equippedWeapon
      : 'sword';
    const skinMap = { ...(params.equippedWeaponSkins ?? {}) };

    room.players.push({
      uid: params.uid,
      displayName: params.displayName,
      playerTag: params.playerTag,
      unlockedWeapons: safeWeapons,
      equippedWeaponSkins: skinMap,
      selectedWeapon: defaultWeapon,
      selectedSkin: skinMap[defaultWeapon] ?? null,
      weaponConfirmed: false,
      hp: SOLO_BASE_HP,
      maxHp: SOLO_BASE_HP,
      flasks: SOLO_MAX_FLASKS,
      x: 0,
      y: 0,
      z: -10,
      yaw: Math.PI,
      action: 'idle',
      isBlocking: false,
      isParrying: false,
      parryWindowEndsAt: 0,
      stunnedUntil: 0,
      lastAttackAt: 0,
    });
    return { ok: true, room };
  }

  leaveRoom(code: string, uid: string): {
    room: SoloRoom | null;
    forfeitWinnerUid: string | null;
    forfeitLoserUid: string | null;
    gemReward: number;
  } {
    const room = this.getRoom(code);
    if (!room) {
      return {
        room: null,
        forfeitWinnerUid: null,
        forfeitLoserUid: null,
        gemReward: 0,
      };
    }

    let forfeitWinnerUid: string | null = null;
    let forfeitLoserUid: string | null = null;
    let gemReward = 0;

    if (room.status === 'fighting' && room.players.length === 2) {
      const remaining = room.players.find((p) => p.uid !== uid);
      if (remaining) {
        room.status = 'finished';
        room.winnerUid = remaining.uid;
        room.loserUid = uid;
        gemReward = rollSoloWinGemReward();
        room.gemReward = gemReward;
        forfeitWinnerUid = remaining.uid;
        forfeitLoserUid = uid;
      }
    }

    room.players = room.players.filter((p) => p.uid !== uid);
    if (room.players.length === 0) {
      this.rooms.delete(room.code);
      return { room: null, forfeitWinnerUid, forfeitLoserUid, gemReward };
    }
    if (room.hostUid === uid) {
      room.hostUid = room.players[0].uid;
    }
    if (room.status === 'weapon_select') {
      room.status = 'waiting';
      room.weaponSelectEndsAt = 0;
      for (const p of room.players) {
        p.weaponConfirmed = false;
      }
    }
    return { room, forfeitWinnerUid, forfeitLoserUid, gemReward };
  }

  private enterWeaponSelect(room: SoloRoom, now = Date.now()): void {
    room.status = 'weapon_select';
    room.weaponSelectEndsAt = now + SOLO_WEAPON_SELECT_SECONDS * 1000;
    room.winnerUid = null;
    room.loserUid = null;
    room.gemReward = 0;
    for (const [idx, p] of room.players.entries()) {
      p.weaponConfirmed = false;
      p.hp = SOLO_BASE_HP;
      p.maxHp = SOLO_BASE_HP;
      p.flasks = SOLO_MAX_FLASKS;
      p.x = 0;
      p.y = 0;
      p.z = idx === 0 ? 10 : -10;
      p.yaw = idx === 0 ? 0 : Math.PI;
      p.action = 'idle';
      p.isBlocking = false;
      p.isParrying = false;
      p.parryWindowEndsAt = 0;
      p.stunnedUntil = 0;
      if (!p.unlockedWeapons.includes(p.selectedWeapon)) {
        p.selectedWeapon = 'sword';
      }
      p.selectedSkin = p.equippedWeaponSkins[p.selectedWeapon] ?? null;
    }
  }

  startWeaponSelect(
    code: string,
    requesterUid: string,
    now = Date.now(),
  ): { ok: true; room: SoloRoom } | { ok: false; error: string } {
    const room = this.getRoom(code);
    if (!room) return { ok: false, error: 'Phòng không tồn tại.' };
    if (room.hostUid !== requesterUid) {
      return { ok: false, error: 'Chỉ chủ phòng mới có thể bắt đầu trận đấu.' };
    }
    if (room.players.length < 2) {
      return { ok: false, error: 'Cần đủ 2 người chơi để bắt đầu Solo 1vs1.' };
    }
    this.enterWeaponSelect(room, now);
    return { ok: true, room };
  }

  selectWeapon(params: {
    code: string;
    uid: string;
    weaponId: PlayerWeaponId;
    confirm?: boolean;
    now?: number;
  }): { ok: true; room: SoloRoom; startedFight: boolean } | { ok: false; error: string } {
    const room = this.getRoom(params.code);
    if (!room) return { ok: false, error: 'Phòng không tồn tại.' };
    if (room.status !== 'weapon_select') {
      return { ok: false, error: 'Hiện không ở giai đoạn chọn vũ khí.' };
    }
    const player = room.players.find((p) => p.uid === params.uid);
    if (!player) return { ok: false, error: 'Bạn không thuộc phòng này.' };
    if (!player.unlockedWeapons.includes(params.weaponId)) {
      return {
        ok: false,
        error: 'Bạn chỉ có thể chọn vũ khí đã mở khóa trong Cửa Hàng!',
      };
    }

    player.selectedWeapon = params.weaponId;
    player.selectedSkin = player.equippedWeaponSkins[params.weaponId] ?? null;
    if (params.confirm) {
      player.weaponConfirmed = true;
    }

    let startedFight = false;
    if (
      room.players.length === 2 &&
      room.players.every((p) => p.weaponConfirmed)
    ) {
      this.enterFightingPhase(room);
      startedFight = true;
    }

    return { ok: true, room, startedFight };
  }

  private enterFightingPhase(room: SoloRoom): void {
    room.status = 'fighting';
    room.weaponSelectEndsAt = 0;
    for (const [idx, p] of room.players.entries()) {
      if (!p.unlockedWeapons.includes(p.selectedWeapon)) {
        p.selectedWeapon = 'sword';
      }
      p.hp = SOLO_BASE_HP;
      p.maxHp = SOLO_BASE_HP;
      p.flasks = SOLO_MAX_FLASKS;
      p.x = 0;
      p.y = 0;
      p.z = idx === 0 ? 10 : -10;
      p.yaw = idx === 0 ? 0 : Math.PI;
      p.action = 'idle';
      p.isBlocking = false;
      p.isParrying = false;
      p.parryWindowEndsAt = 0;
      p.stunnedUntil = 0;
      p.lastAttackAt = 0;
    }
  }

  tickRooms(now = Date.now()): SoloRoom[] {
    const transitioned: SoloRoom[] = [];
    for (const room of this.rooms.values()) {
      if (room.status === 'weapon_select' && now >= room.weaponSelectEndsAt) {
        if (room.players.length === 2) {
          this.enterFightingPhase(room);
          transitioned.push(room);
        } else {
          room.status = 'waiting';
          room.weaponSelectEndsAt = 0;
        }
      }
    }
    return transitioned;
  }

  updatePlayerMotion(params: {
    code: string;
    uid: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    action: string;
    isBlocking: boolean;
    isParrying?: boolean;
    now?: number;
  }): SoloRoom | null {
    const now = params.now ?? Date.now();
    const room = this.getRoom(params.code);
    if (!room || room.status !== 'fighting') return null;
    const player = room.players.find((p) => p.uid === params.uid);
    if (!player) return null;

    if (Number.isFinite(params.x)) player.x = Math.max(-28, Math.min(28, params.x));
    if (Number.isFinite(params.y)) player.y = Math.max(-2, Math.min(12, params.y));
    if (Number.isFinite(params.z)) player.z = Math.max(-28, Math.min(28, params.z));
    if (Number.isFinite(params.yaw)) player.yaw = params.yaw;
    if (typeof params.action === 'string') player.action = params.action.slice(0, 32);
    player.isBlocking = Boolean(params.isBlocking);

    const nextParrying = Boolean(params.isParrying) && player.isBlocking;
    const isAttackingOrDodging =
      player.action.startsWith('light') ||
      player.action.startsWith('heavy') ||
      player.action === 'roll' ||
      player.action === 'heal' ||
      player.action === 'stagger';
    if (isAttackingOrDodging || player.stunnedUntil > now) {
      player.isParrying = false;
      player.parryWindowEndsAt = 0;
    } else {
      if (!player.isParrying && nextParrying) {
        player.parryWindowEndsAt = now + SOLO_PARRY_GRACE_MS;
      }
      player.isParrying = nextParrying;
    }
    return room;
  }

  applyPlayerHeal(params: {
    code: string;
    uid: string;
    now?: number;
  }): {
    room: SoloRoom | null;
    ok: boolean;
    healed: number;
    hp: number;
    maxHp: number;
    flasksRemaining: number;
  } {
    const now = params.now ?? Date.now();
    const room = this.getRoom(params.code);
    if (!room || room.status !== 'fighting') {
      return { room: null, ok: false, healed: 0, hp: 0, maxHp: SOLO_BASE_HP, flasksRemaining: 0 };
    }
    const player = room.players.find((p) => p.uid === params.uid);
    if (!player || player.hp <= 0 || player.stunnedUntil > now) {
      return {
        room,
        ok: false,
        healed: 0,
        hp: player?.hp ?? 0,
        maxHp: player?.maxHp ?? SOLO_BASE_HP,
        flasksRemaining: player?.flasks ?? 0,
      };
    }
    if (player.flasks <= 0 || player.hp >= player.maxHp) {
      return {
        room,
        ok: false,
        healed: 0,
        hp: player.hp,
        maxHp: player.maxHp,
        flasksRemaining: player.flasks,
      };
    }
    player.flasks -= 1;
    const before = player.hp;
    player.hp = Math.min(player.maxHp, player.hp + SOLO_HEAL_AMOUNT);
    return {
      room,
      ok: true,
      healed: player.hp - before,
      hp: player.hp,
      maxHp: player.maxHp,
      flasksRemaining: player.flasks,
    };
  }

  applyCombatHit(params: {
    code: string;
    attackerUid: string;
    damage: number;
    range: number;
    now?: number;
  }): {
    room: SoloRoom | null;
    defenderUid: string | null;
    appliedDamage: number;
    blocked: boolean;
    parried: boolean;
    stunMs: number;
    finished: boolean;
    winnerUid: string | null;
    loserUid: string | null;
    gemReward: number;
  } {
    const now = params.now ?? Date.now();
    const room = this.getRoom(params.code);
    if (!room || room.status !== 'fighting' || room.players.length < 2) {
      return {
        room: null,
        defenderUid: null,
        appliedDamage: 0,
        blocked: false,
        parried: false,
        stunMs: 0,
        finished: false,
        winnerUid: null,
        loserUid: null,
        gemReward: 0,
      };
    }

    const attacker = room.players.find((p) => p.uid === params.attackerUid);
    const defender = room.players.find((p) => p.uid !== params.attackerUid);
    if (!attacker || !defender) {
      return {
        room: null,
        defenderUid: null,
        appliedDamage: 0,
        blocked: false,
        parried: false,
        stunMs: 0,
        finished: false,
        winnerUid: null,
        loserUid: null,
        gemReward: 0,
      };
    }

    if (attacker.stunnedUntil > now || now - attacker.lastAttackAt < 140) {
      return {
        room,
        defenderUid: defender.uid,
        appliedDamage: 0,
        blocked: false,
        parried: false,
        stunMs: 0,
        finished: false,
        winnerUid: null,
        loserUid: null,
        gemReward: 0,
      };
    }
    attacker.lastAttackAt = now;

    const dist = Math.hypot(attacker.x - defender.x, attacker.z - defender.z);
    const maxAllowedRange =
      attacker.selectedWeapon === 'bow' ? 28 : Math.max(2.5, params.range) + 1.5;
    if (dist > maxAllowedRange) {
      return {
        room,
        defenderUid: defender.uid,
        appliedDamage: 0,
        blocked: false,
        parried: false,
        stunMs: 0,
        finished: false,
        winnerUid: null,
        loserUid: null,
        gemReward: 0,
      };
    }

    const defenderStunned = defender.stunnedUntil > now;
    const isParryingNow =
      !defenderStunned && (defender.isParrying || now <= defender.parryWindowEndsAt);
    if (isParryingNow) {
      const isMeleeHit = params.range <= 10;
      const stunMs = isMeleeHit ? SOLO_PARRY_STUN_MS : 0;
      if (stunMs > 0) {
        attacker.stunnedUntil = now + stunMs;
      }
      defender.parryWindowEndsAt = 0;
      defender.isParrying = false;
      return {
        room,
        defenderUid: defender.uid,
        appliedDamage: 0,
        blocked: false,
        parried: true,
        stunMs,
        finished: false,
        winnerUid: null,
        loserUid: null,
        gemReward: 0,
      };
    }

    const cappedBase = Math.max(8, Math.min(180, Math.round(params.damage)));
    const blocked = !defenderStunned && defender.isBlocking;
    const appliedDamage = blocked
      ? Math.max(3, Math.round(cappedBase * 0.25))
      : cappedBase;

    defender.hp = Math.max(0, defender.hp - appliedDamage);
    if (defender.hp <= 0) {
      room.status = 'finished';
      room.winnerUid = attacker.uid;
      room.loserUid = defender.uid;
      room.gemReward = rollSoloWinGemReward();
      return {
        room,
        defenderUid: defender.uid,
        appliedDamage,
        blocked,
        parried: false,
        stunMs: 0,
        finished: true,
        winnerUid: attacker.uid,
        loserUid: defender.uid,
        gemReward: room.gemReward,
      };
    }

    return {
      room,
      defenderUid: defender.uid,
      appliedDamage,
      blocked,
      parried: false,
      stunMs: 0,
      finished: false,
      winnerUid: null,
      loserUid: null,
      gemReward: 0,
    };
  }
}
