import { useCallback, useEffect, useRef, useState } from 'react';
import { Gem, Swords, Users } from 'lucide-react';
import { AccountModal } from './components/AccountModal';
import { BestiaryModal } from './components/BestiaryModal';
import { FriendsModal } from './components/FriendsModal';
import { MobileTouchControls } from './components/MobileTouchControls';
import { AppAutoUpdater, OfflineIndicator } from './components/PWAInstallModal';
import { SettingsModal } from './components/SettingsModal';
import { ShopModal, type ShopSkinRollFeedback } from './components/ShopModal';
import { SoloLobbyModal, type SoloMatchEndSummary } from './components/SoloLobbyModal';
import { type ProjectedCombatText, SoulsHud } from './components/SoulsHud';
import { StatusModals } from './components/StatusModals';
import { TitleScreen } from './components/TitleScreen';
import { auth, signOutFirebase, syncUserToFirestore } from './firebase';
import { soulsAudio } from './game/audio';
import {
  BESTIARY_CATALOG,
  type BestiaryProgressMap,
  countEncounteredBosses,
  loadBestiaryProgress,
  recordBossDefeat,
  recordBossEncounter,
  saveBestiaryProgress,
} from './game/bestiary';
import { SoulsEngine } from './game/engine';
import { soulsHaptics } from './game/haptics';
import {
  type HudLayoutSettings,
  loadHudLayout,
  saveHudLayout,
} from './game/hudLayout';
import type {
  CombatTextEvent,
  EnemyArchetype,
  HudSnapshot,
  PlayerWeaponId,
  WeaponSkinId,
} from './game/types';
import {
  addGemsToShopProfile,
  addPointsToShopProfile,
  equipWeaponInProfile,
  equipWeaponSkinInProfile,
  loadShopProfile,
  purchaseWeaponInProfile,
  rollBossGemReward,
  rollWeaponSkinGacha,
  sanitizeShopProfile,
  saveShopProfile,
  type ShopProfile,
  WEAPON_CATALOG,
} from './game/weaponShop';
import { isCapacitorNative } from './utils/nativeRuntime';
import { useOnlineStatus } from './hooks/usePWAInstall';
import {
  claimBossDefeatGems,
  createSoloWebSocket,
  fetchCurrentAccountStatus,
  fetchFriendsOverview,
  isUsingLocalDeviceAccounts,
  type PublicPlayerFriendItem,
  rollSkinGachaOnServer,
  type SafeSelfUser,
  type SoloRoomPublicSummary,
  type SoloRoomSnapshot,
  syncFirebaseGoogleLogin,
  syncOfflineProgressToServer,
  syncProfileToServer,
} from './services/apiClient';
import {
  canUseNativeFullscreen,
  computeEffectiveFullscreen,
  isIosDevice,
  isPortraitViewport,
  isStandalonePwa,
  shouldAutoDisableLandscapeRotate,
  tryCollapseIosSafariBars,
} from './utils/iosFullscreen';
import {
  accumulateOfflineBossGems,
  accumulateOfflinePoints,
  accumulateOfflineWeaponPurchase,
  applyLocalProgressToUser,
  applyOfflineLoadoutChange,
  clearCachedActiveAccount,
  clearPendingOfflineSync,
  consumeSyncedPendingDelta,
  hasPendingOfflineChanges,
  loadCachedActiveAccount,
  loadPendingOfflineSync,
  mergeCachedAccountWithOfflineProfile,
  saveCachedActiveAccount,
  savePendingOfflineSync,
} from './utils/offlineAccountSync';
import { isStandaloneFileProtocol } from './utils/pwaAutoUpdate';

const INITIAL_HUD: HudSnapshot = {
  screen: 'title',
  outcome: 'none',
  chapter: 1,
  totalChapters: 6,
  chapterTitle: 'CHƯƠNG I · THÁNH ĐIỆN TRO TÀN',
  wave: 1,
  totalWaves: 4,
  waveBanner: '',
  waveBannerTimer: 0,
  hp: 160,
  maxHp: 160,
  ghostHp: 160,
  stamina: 125,
  maxStamina: 125,
  ghostStamina: 125,
  staminaWarning: false,
  staminaWarningRatio: 0,
  staminaWarningCount: 0,
  poise: 60,
  maxPoise: 60,
  ghostPoise: 60,
  flasks: 4,
  maxFlasks: 4,
  souls: 0,
  parryCount: 0,
  perfectDodgeCount: 0,
  enemiesDefeated: 0,
  damageDealt: 0,
  damageTaken: 0,
  defeatCause: null,
  elapsedTime: 0,
  lockedTarget: null,
  activeBoss: null,
  enemiesRemaining: 3,
  bossReached: false,
  actionCue: '',
  canRiposte: false,
  qte: null,
  shopPoints: 0,
  equippedWeapon: 'sword',
  equippedWeaponSkin: null,
  daggerDodgeStacks: 0,
  daggerSpeedBuffTimer: 0,
  bowChargeRatio: 0,
  bowChargeDamage: 0,
  environmentEffect: null,
  cutscene: null,
  soloMatch: null,
  isSkinTestMode: false,
  skinTestSkinId: null,
  parryFlashSeq: 0,
  parryFlashActive: false,
  parryFlashKind: 'parry',
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SoulsEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [selectedChapter, setSelectedChapter] = useState(0);
  const [combatTexts, setCombatTexts] = useState<ProjectedCombatText[]>([]);
  const rawCombatEventsRef = useRef<CombatTextEvent[]>([]);

  const [isMuted, setIsMuted] = useState(false);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  const [iosImmersiveFullscreen, setIosImmersiveFullscreen] = useState(() =>
    isIosDevice() && isStandalonePwa(),
  );
  const [landscapeRotated, setLandscapeRotated] = useState(false);
  const landscapeRotatedRef = useRef(landscapeRotated);
  landscapeRotatedRef.current = landscapeRotated;
  const [viewportPortrait, setViewportPortrait] = useState(() =>
    typeof window !== 'undefined'
      ? isPortraitViewport(window.innerWidth, window.innerHeight)
      : false,
  );
  const [iosFullscreenTip, setIosFullscreenTip] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const isFullscreen = computeEffectiveFullscreen(
    nativeFullscreen,
    iosImmersiveFullscreen,
    isStandalonePwa() || isCapacitorNative(),
  );
  const [shopOpen, setShopOpen] = useState(false);
  const [bestiaryOpen, setBestiaryOpen] = useState(false);

  // Account, Friends & Online Solo 1vs1 state (persisted client-side across death/exit/offline)
  const browserOnline = useOnlineStatus();
  const isOnline =
    browserOnline &&
    !isStandaloneFileProtocol(
      typeof window !== 'undefined' ? window.location.protocol : 'https:',
    );
  const isOnlineRef = useRef(isOnline);
  isOnlineRef.current = isOnline;

  const [authUser, setAuthUser] = useState<SafeSelfUser | null>(() =>
    loadCachedActiveAccount(),
  );
  const authUserRef = useRef<SafeSelfUser | null>(authUser);
  authUserRef.current = authUser;

  const [serverSessionExpired, setServerSessionExpired] = useState(false);
  const serverSessionExpiredRef = useRef(false);
  serverSessionExpiredRef.current = serverSessionExpired;

  const [shopProfile, setShopProfile] = useState<ShopProfile>(() => {
    const cached = loadCachedActiveAccount();
    const local = loadShopProfile(cached?.uid ?? null);
    if (!cached) return local;
    const pending = loadPendingOfflineSync(cached.uid);
    const merged = mergeCachedAccountWithOfflineProfile(cached, local, pending);
    return sanitizeShopProfile(merged);
  });
  const shopProfileRef = useRef<ShopProfile>(shopProfile);
  shopProfileRef.current = shopProfile;
  const [hudLayout, setHudLayout] = useState<HudLayoutSettings>(() => {
    const isPortrait =
      typeof window !== 'undefined' && window.innerHeight > window.innerWidth;
    return loadHudLayout(isPortrait);
  });
  const pausedBySettingsRef = useRef(false);
  const [touchEnabled, setTouchEnabled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0
    );
  });
  const showRotateControl =
    touchEnabled || isIosDevice() || viewportPortrait || landscapeRotated;

  const [accountOpen, setAccountOpen] = useState(false);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [soloOpen, setSoloOpen] = useState(false);
  const [bestiaryProgress, setBestiaryProgress] = useState<BestiaryProgressMap>(() =>
    loadBestiaryProgress(loadCachedActiveAccount()?.uid ?? null),
  );

  const [friendsList, setFriendsList] = useState<PublicPlayerFriendItem[]>([]);
  const [pendingFriendCount, setPendingFriendCount] = useState(0);
  const [soloRoom, setSoloRoom] = useState<SoloRoomSnapshot | null>(null);
  const soloRoomRef = useRef<SoloRoomSnapshot | null>(null);
  const [publicRooms, setPublicRooms] = useState<SoloRoomPublicSummary[]>([]);
  const [soloMatchEnd, setSoloMatchEnd] = useState<SoloMatchEndSummary | null>(null);
  const [quickMatchSearching, setQuickMatchSearching] = useState(false);
  const [quickMatchQueueSize, setQuickMatchQueueSize] = useState(0);
  const [wsError, setWsError] = useState<string | null>(null);
  const [rewardToast, setRewardToast] = useState<string | null>(null);
  const [incomingSocialBanner, setIncomingSocialBanner] = useState<{
    kind: 'friend_request' | 'solo_invite';
    text: string;
    roomCode?: string;
  } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const activeFightKeyRef = useRef<string | null>(null);
  const pendingInviteFriendUidRef = useRef<string | null>(null);
  const profileSyncSeqRef = useRef(0);
  const offlineFlushRef = useRef<Promise<SafeSelfUser | null> | null>(null);

  const resetToGuestProfile = useCallback(() => {
    const guestProfile = loadShopProfile(null);
    setShopProfile(guestProfile);
    engineRef.current?.syncShopProfile(guestProfile);
    setBestiaryProgress(loadBestiaryProgress(null));
  }, []);

  const applyAuthenticatedUser = useCallback((user: SafeSelfUser) => {
    setAuthUser(user);
    authUserRef.current = user;
    setServerSessionExpired(false);
    serverSessionExpiredRef.current = false;
    saveCachedActiveAccount(user);
    const synced = sanitizeShopProfile({
      points: user.points,
      gems: user.gems,
      unlockedWeapons: user.unlockedWeapons,
      equippedWeapon: user.equippedWeapon,
      skins: user.skins,
      equippedSkin: user.equippedSkin,
      equippedWeaponSkins: user.equippedWeaponSkins,
    });
    setShopProfile(synced);
    saveShopProfile(synced, user.uid);
    engineRef.current?.syncShopProfile(synced);
    setBestiaryProgress(loadBestiaryProgress(user.uid));
    if (isOnlineRef.current) {
      void syncUserToFirestore(user);
    }
  }, []);

  const updateLocalAccountAndProfile = useCallback((nextProfile: ShopProfile) => {
    const activeUser = authUserRef.current;
    shopProfileRef.current = nextProfile;
    setShopProfile(nextProfile);
    saveShopProfile(nextProfile, activeUser?.uid ?? null);
    engineRef.current?.syncShopProfile(nextProfile);
    if (activeUser) {
      const updatedUser = applyLocalProgressToUser(activeUser, nextProfile);
      authUserRef.current = updatedUser;
      setAuthUser(updatedUser);
      saveCachedActiveAccount(updatedUser);
    }
  }, []);

  const flushPendingOfflineChanges = useCallback(
    async (uid: string): Promise<SafeSelfUser | null> => {
      if (!isOnlineRef.current) return null;
      const pending = loadPendingOfflineSync(uid);
      if (!hasPendingOfflineChanges(pending)) return null;

      if (offlineFlushRef.current) {
        return offlineFlushRef.current;
      }

      const promise = (async () => {
        try {
          const reconciled = await syncOfflineProgressToServer(pending);
          const latestPending = loadPendingOfflineSync(uid);
          const remaining = consumeSyncedPendingDelta(latestPending, pending);
          if (hasPendingOfflineChanges(remaining)) {
            savePendingOfflineSync(uid, remaining);
            const merged = mergeCachedAccountWithOfflineProfile(
              reconciled,
              loadShopProfile(uid),
              remaining,
            );
            applyAuthenticatedUser(merged);
            return merged;
          }
          clearPendingOfflineSync(uid);
          applyAuthenticatedUser(reconciled);
          return reconciled;
        } catch {
          return null;
        } finally {
          offlineFlushRef.current = null;
        }
      })();

      offlineFlushRef.current = promise;
      return promise;
    },
    [applyAuthenticatedUser],
  );

  const refreshFriendsState = useCallback(async () => {
    if (!authUserRef.current || !isOnlineRef.current || serverSessionExpiredRef.current) {
      return;
    }
    try {
      const ov = await fetchFriendsOverview();
      setFriendsList(ov.friends);
      setPendingFriendCount(ov.incomingRequests.length);
    } catch {
      // Ignore transient refresh failure
    }
  }, []);

  // Load persisted session on startup and flush any offline rewards when back online
  useEffect(() => {
    let active = true;
    if (!isOnline) {
      const cached = loadCachedActiveAccount();
      if (cached) {
        const local = loadShopProfile(cached.uid);
        const pending = loadPendingOfflineSync(cached.uid);
        const merged = mergeCachedAccountWithOfflineProfile(cached, local, pending);
        authUserRef.current = merged;
        setAuthUser(merged);
        const cleanProfile = sanitizeShopProfile(merged);
        setShopProfile(cleanProfile);
        engineRef.current?.syncShopProfile(cleanProfile);
      } else {
        resetToGuestProfile();
      }
      return () => {
        active = false;
      };
    }

    void fetchCurrentAccountStatus().then(async (res) => {
      if (!active) return;
      if (res.status === 'ok') {
        const flushed = await flushPendingOfflineChanges(res.user.uid);
        if (!active) return;
        if (!flushed) {
          applyAuthenticatedUser(res.user);
        }
        return;
      }
      if (res.status === 'network_error') {
        // Keep current cached account and local progress untouched on offline/network error
        return;
      }

      // Server returned unauthenticated: try silent Firebase Google re-sync if active
      const fbUser = auth.currentUser;
      if (fbUser) {
        try {
          const idToken = await fbUser.getIdToken();
          const synced = await syncFirebaseGoogleLogin(idToken);
          if (!active) return;
          const flushed = await flushPendingOfflineChanges(synced.uid);
          if (!active) return;
          if (!flushed) {
            applyAuthenticatedUser(synced);
          }
          return;
        } catch {
          // Fall through to cached check below
        }
      }

      // Preserve cached logged-in account offline/locally instead of surprising logout to Guest
      if (authUserRef.current) {
        setServerSessionExpired(true);
      } else {
        resetToGuestProfile();
      }
    });

    return () => {
      active = false;
    };
  }, [
    isOnline,
    applyAuthenticatedUser,
    flushPendingOfflineChanges,
    resetToGuestProfile,
  ]);

  // Auto-dismiss transient Gem/Social banners
  useEffect(() => {
    if (!rewardToast) return;
    const t = window.setTimeout(() => setRewardToast(null), 5000);
    return () => window.clearTimeout(t);
  }, [rewardToast]);

  useEffect(() => {
    if (!incomingSocialBanner) return;
    const t = window.setTimeout(() => setIncomingSocialBanner(null), 8000);
    return () => window.clearTimeout(t);
  }, [incomingSocialBanner]);

  // Callback refs for engine instance created once on mount
  const onBossDefeatedRef = useRef<() => void>(() => {});
  const onBestiaryBossEncounteredRef = useRef<(archetype: EnemyArchetype) => void>(
    () => {},
  );
  const onBestiaryBossDefeatedRef = useRef<(archetype: EnemyArchetype) => void>(
    () => {},
  );
  const onPointsEarnedRef = useRef<(delta: number) => void>(() => {});
  const onSoloMotionRef = useRef<
    (motion: {
      x: number;
      y: number;
      z: number;
      yaw: number;
      action: string;
      isBlocking: boolean;
      isParrying: boolean;
    }) => void
  >(() => {});
  const onSoloHitRef = useRef<(hit: { damage: number; range: number }) => void>(
    () => {},
  );
  const onSoloHealRef = useRef<() => void>(() => {});

  onBestiaryBossEncounteredRef.current = (archetype: EnemyArchetype) => {
    const uid = authUserRef.current?.uid ?? null;
    setBestiaryProgress((prev) => {
      const next = recordBossEncounter(prev, archetype);
      if (next !== prev) {
        saveBestiaryProgress(next, uid);
      }
      return next;
    });
  };

  onBestiaryBossDefeatedRef.current = (archetype: EnemyArchetype) => {
    const uid = authUserRef.current?.uid ?? null;
    setBestiaryProgress((prev) => {
      const next = recordBossDefeat(prev, archetype);
      if (next !== prev) {
        saveBestiaryProgress(next, uid);
      }
      return next;
    });
  };

  onPointsEarnedRef.current = (delta: number) => {
    const activeUser = authUserRef.current;
    profileSyncSeqRef.current += 1;
    const syncSeq = profileSyncSeqRef.current;

    const next = addPointsToShopProfile(shopProfileRef.current, delta);
    updateLocalAccountAndProfile(next);

    if (activeUser) {
      const shouldQueueOffline =
        !isOnlineRef.current ||
        serverSessionExpiredRef.current ||
        hasPendingOfflineChanges(loadPendingOfflineSync(activeUser.uid));
      if (shouldQueueOffline) {
        const nextPending = accumulateOfflinePoints(
          loadPendingOfflineSync(activeUser.uid),
          delta,
        );
        savePendingOfflineSync(activeUser.uid, nextPending);
      } else {
        void syncProfileToServer(next)
          .then((u) => {
            if (
              syncSeq === profileSyncSeqRef.current &&
              authUserRef.current?.uid === u.uid &&
              !hasPendingOfflineChanges(loadPendingOfflineSync(u.uid))
            ) {
              applyAuthenticatedUser(u);
            }
          })
          .catch(() => {
            const nextPending = accumulateOfflinePoints(
              loadPendingOfflineSync(activeUser.uid),
              delta,
            );
            savePendingOfflineSync(activeUser.uid, nextPending);
          });
      }
    }
  };

  onBossDefeatedRef.current = () => {
    const activeUser = authUserRef.current;
    const awardLocally = (gemAwarded: number, notifyOffline: boolean) => {
      const currentUid = authUserRef.current?.uid ?? null;
      const next = addGemsToShopProfile(shopProfileRef.current, gemAwarded);
      updateLocalAccountAndProfile(next);
      if (currentUid) {
        const nextPending = accumulateOfflineBossGems(
          loadPendingOfflineSync(currentUid),
          gemAwarded,
        );
        savePendingOfflineSync(currentUid, nextPending);
      }
      setRewardToast(
        notifyOffline && currentUid
          ? `Hạ gục Boss Chính! +${gemAwarded} Gem (Lưu offline — tự đồng bộ khi có mạng)`
          : `Hạ gục Boss Chính! +${gemAwarded} Gem`,
      );
    };

    if (
      activeUser &&
      isOnlineRef.current &&
      !serverSessionExpiredRef.current &&
      !hasPendingOfflineChanges(loadPendingOfflineSync(activeUser.uid))
    ) {
      profileSyncSeqRef.current += 1;
      const syncSeq = profileSyncSeqRef.current;
      void claimBossDefeatGems()
        .then((res) => {
          if (authUserRef.current?.uid !== res.user.uid) return;
          if (
            syncSeq === profileSyncSeqRef.current &&
            !hasPendingOfflineChanges(loadPendingOfflineSync(res.user.uid))
          ) {
            applyAuthenticatedUser(res.user);
          } else {
            const localProfile = loadShopProfile(res.user.uid);
            const mergedProfile = addGemsToShopProfile(
              localProfile,
              res.gemAwarded,
            );
            updateLocalAccountAndProfile(mergedProfile);
          }
          setRewardToast(`Hạ gục Boss Chính! +${res.gemAwarded} Gem`);
        })
        .catch(() => {
          awardLocally(rollBossGemReward(), true);
        });
      return;
    }

    awardLocally(rollBossGemReward(), Boolean(activeUser));
  };

  onSoloMotionRef.current = (motion) => {
    const ws = wsRef.current;
    const room = soloRoomRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !room || room.status !== 'fighting') {
      return;
    }
    ws.send(
      JSON.stringify({
        type: 'solo:motion',
        code: room.code,
        ...motion,
      }),
    );
  };

  onSoloHitRef.current = (hit) => {
    const ws = wsRef.current;
    const room = soloRoomRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !room || room.status !== 'fighting') {
      return;
    }
    ws.send(
      JSON.stringify({
        type: 'solo:attack',
        code: room.code,
        damage: hit.damage,
        range: hit.range,
      }),
    );
  };

  onSoloHealRef.current = () => {
    const ws = wsRef.current;
    const room = soloRoomRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !room || room.status !== 'fighting') {
      return;
    }
    ws.send(
      JSON.stringify({
        type: 'solo:heal',
        code: room.code,
      }),
    );
  };

  // Real-time WebSocket connection for Solo 1vs1, Friend requests, and Live Invites
  useEffect(() => {
    if (
      !authUser?.uid ||
      !isOnline ||
      serverSessionExpired ||
      isUsingLocalDeviceAccounts()
    ) {
      wsRef.current?.close();
      wsRef.current = null;
      soloRoomRef.current = null;
      activeFightKeyRef.current = null;
      setSoloRoom(null);
      setPublicRooms([]);
      if (!authUser?.uid || isUsingLocalDeviceAccounts()) {
        setFriendsList([]);
        setPendingFriendCount(0);
      }
      setQuickMatchSearching(false);
      setQuickMatchQueueSize(0);
      return;
    }

    void refreshFriendsState();

    const ws = createSoloWebSocket();
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'solo:list' }));
    };

    ws.onmessage = (event) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(event.data)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = msg.type;
      if (type === 'ws:connected') {
        ws.send(JSON.stringify({ type: 'solo:list' }));
        return;
      }

      if (type === 'solo:rooms_list' && Array.isArray(msg.rooms)) {
        setPublicRooms(msg.rooms as SoloRoomPublicSummary[]);
        return;
      }

      if (type === 'solo:quick_match_status') {
        setQuickMatchSearching(Boolean(msg.searching));
        setQuickMatchQueueSize(Number(msg.queueSize ?? 0));
        setWsError(null);
        return;
      }

      if (type === 'solo:room_state' && msg.room) {
        const nextRoom = msg.room as SoloRoomSnapshot;
        setQuickMatchSearching(false);
        setSoloRoom(nextRoom);
        soloRoomRef.current = nextRoom;
        setWsError(null);

        if (
          pendingInviteFriendUidRef.current &&
          nextRoom.status === 'waiting' &&
          nextRoom.players.length < 2 &&
          nextRoom.hostUid === authUser.uid
        ) {
          const targetUid = pendingInviteFriendUidRef.current;
          pendingInviteFriendUidRef.current = null;
          ws.send(
            JSON.stringify({
              type: 'solo:invite',
              code: nextRoom.code,
              friendUid: targetUid,
            }),
          );
        }

        if (nextRoom.status === 'fighting') {
          const me = nextRoom.players.find((p) => p.uid === authUser.uid);
          const opp = nextRoom.players.find((p) => p.uid !== authUser.uid);
          if (me && opp) {
            const fightKey = `${nextRoom.code}:${nextRoom.players
              .map((p) => `${p.uid}:${p.selectedWeapon}`)
              .join('|')}`;
            if (activeFightKeyRef.current !== fightKey) {
              activeFightKeyRef.current = fightKey;
              setSoloMatchEnd(null);
              setSoloOpen(false);
              setFriendsOpen(false);
              setAccountOpen(false);
              setShopOpen(false);
              engineRef.current?.startSoloPvpMatch({
                roomCode: nextRoom.code,
                localIsHost: nextRoom.hostUid === authUser.uid,
                localWeapon: me.selectedWeapon,
                localWeaponSkin: me.selectedSkin ?? null,
                opponentUid: opp.uid,
                opponentName: opp.displayName,
                opponentWeapon: opp.selectedWeapon,
                opponentWeaponSkin: opp.selectedSkin ?? null,
                localHp: me.hp,
                opponentHp: opp.hp,
                maxHp: me.maxHp,
              });
            } else {
              engineRef.current?.syncSoloRoomHp(me.hp, opp.hp, me.maxHp, me.flasks);
            }
          }
        } else if (nextRoom.status === 'finished') {
          activeFightKeyRef.current = null;
        }
        return;
      }

      if (type === 'solo:opponent_motion') {
        engineRef.current?.updateRemoteSoloOpponent({
          x: Number(msg.x ?? 0),
          y: Number(msg.y ?? 0),
          z: Number(msg.z ?? 0),
          yaw: Number(msg.yaw ?? 0),
          action: typeof msg.action === 'string' ? msg.action : 'idle',
          isBlocking: Boolean(msg.isBlocking),
          isParrying: Boolean(msg.isParrying),
          hp: typeof msg.hp === 'number' ? msg.hp : undefined,
          maxHp: typeof msg.maxHp === 'number' ? msg.maxHp : undefined,
        });
        return;
      }

      if (type === 'solo:hit_fx') {
        engineRef.current?.notifySoloHitFx(
          msg.attackerUid === authUser.uid,
          Number(msg.damage ?? 0),
          Boolean(msg.blocked),
          Boolean(msg.parried),
          Number(msg.stunMs ?? 0),
        );
        return;
      }

      if (type === 'solo:heal_fx') {
        engineRef.current?.notifySoloHealFx(
          msg.healerUid === authUser.uid,
          Number(msg.healed ?? 0),
          Number(msg.hp ?? 0),
        );
        return;
      }

      if (type === 'solo:match_end') {
        activeFightKeyRef.current = null;
        soloRoomRef.current = null;
        setSoloRoom(null);
        engineRef.current?.exitSoloPvpMatch();
        setSoloMatchEnd({
          winnerUid: String(msg.winnerUid ?? ''),
          winnerName: String(msg.winnerName ?? 'Chiến Binh'),
          gemReward: Number(msg.gemReward ?? 0),
          reason: String(msg.reason ?? 'ko'),
        });
        setSoloOpen(true);
        return;
      }

      if (type === 'solo:error') {
        setWsError(typeof msg.error === 'string' ? msg.error : 'Lỗi phòng Solo.');
        return;
      }

      if (type === 'auth:profile' && msg.user) {
        applyAuthenticatedUser(msg.user as SafeSelfUser);
        return;
      }

      if (type === 'friends:request_received') {
        void refreshFriendsState();
        const reqObj =
          msg.request && typeof msg.request === 'object'
            ? (msg.request as Record<string, unknown>)
            : null;
        const fromName =
          typeof msg.fromName === 'string'
            ? msg.fromName
            : typeof reqObj?.fromName === 'string'
              ? reqObj.fromName
              : 'Người chơi';
        const fromTag =
          typeof msg.fromTag === 'string'
            ? msg.fromTag
            : typeof reqObj?.fromTag === 'string'
              ? reqObj.fromTag
              : '';
        setIncomingSocialBanner({
          kind: 'friend_request',
          text: `${fromName}${fromTag ? ` (#${fromTag})` : ''} vừa gửi lời mời kết bạn!`,
        });
        return;
      }

      if (type === 'solo:invite_received') {
        const fromName = typeof msg.fromName === 'string' ? msg.fromName : 'Chiến hữu';
        const code = typeof msg.code === 'string' ? msg.code : '';
        setIncomingSocialBanner({
          kind: 'solo_invite',
          text: `${fromName} mời bạn đấu Solo 1vs1 (Mã phòng ${code})!`,
          roomCode: code,
        });
      }
    };

    ws.onclose = () => {
      if (wsRef.current === ws) {
        wsRef.current = null;
      }
    };

    return () => {
      ws.close();
      if (wsRef.current === ws) {
        wsRef.current = null;
      }
    };
  }, [authUser?.uid, isOnline, serverSessionExpired, applyAuthenticatedUser, refreshFriendsState]);

  // Mount Three.js engine once outside React state reconciliation
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = new SoulsEngine(container, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
        // Project active floating combat texts
        const list = rawCombatEventsRef.current;
        if (list.length > 0) {
          const nextProjected: ProjectedCombatText[] = [];
          const remaining: CombatTextEvent[] = [];
          for (const item of list) {
            const nextTtl = item.ttl - 0.065;
            if (nextTtl > 0) {
              const updated = { ...item, ttl: nextTtl };
              remaining.push(updated);
              const proj = engine.projectWorldToScreen(
                updated.worldX,
                updated.worldY,
                updated.worldZ,
              );
              nextProjected.push({
                ...updated,
                screenX: proj.x,
                screenY: proj.y,
                visible: proj.visible,
              });
            }
          }
          rawCombatEventsRef.current = remaining;
          setCombatTexts(nextProjected);
        } else {
          setCombatTexts((prev) => (prev.length > 0 ? [] : prev));
        }
      },
      onCombatText: (evt) => {
        rawCombatEventsRef.current = [
          ...rawCombatEventsRef.current.slice(-10),
          evt,
        ];
      },
      onPointsEarned: (delta) => onPointsEarnedRef.current(delta),
      onBossDefeated: () => onBossDefeatedRef.current(),
      onBestiaryBossEncountered: (archetype) =>
        onBestiaryBossEncounteredRef.current(archetype),
      onBestiaryBossDefeated: (archetype) =>
        onBestiaryBossDefeatedRef.current(archetype),
      onSoloLocalMotion: (motion) => onSoloMotionRef.current(motion),
      onSoloAttackHit: (hit) => onSoloHitRef.current(hit),
      onSoloHeal: () => onSoloHealRef.current(),
    });
    engineRef.current = engine;

    const initialUser = authUserRef.current;
    const initialLocal = loadShopProfile(initialUser?.uid ?? null);
    const initialShop = initialUser
      ? sanitizeShopProfile(
          mergeCachedAccountWithOfflineProfile(
            initialUser,
            initialLocal,
            loadPendingOfflineSync(initialUser.uid),
          ),
        )
      : initialLocal;
    setShopProfile(initialShop);
    engine.syncShopProfile(initialShop);

    // Support ?autostart=1 and optional ?chapter=1..6&stage=1..4 query params
    const params = new URLSearchParams(window.location.search);
    const chParam = Number(params.get('chapter') || '1');
    const stParam = Number(params.get('stage') || '1');
    const initialCh = Number.isFinite(chParam) ? Math.max(0, Math.min(5, chParam - 1)) : 0;
    const initialStage = Number.isFinite(stParam) ? Math.max(0, Math.min(3, stParam - 1)) : 0;
    if (initialCh > 0) {
      setSelectedChapter(initialCh);
      engine.setPreviewChapter(initialCh);
    }
    if (params.get('autostart') === '1') {
      engine.startNewRun(initialCh, initialStage);
    }

    const onFsChange = () => {
      const fsEl =
        document.fullscreenElement ||
        (document as unknown as { webkitFullscreenElement?: Element })
          .webkitFullscreenElement;
      setNativeFullscreen(Boolean(fsEl));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);

    // Auto-enable touch controls if user touches screen
    const onFirstTouch = () => {
      setTouchEnabled(true);
    };
    window.addEventListener('touchstart', onFirstTouch, { once: true, passive: true });

    // On iOS Safari, gently collapse URL bar on orientation/resize when immersive mode is on
    // Also refresh default portrait/landscape touch layout if user hasn't saved a custom override
    const onOrientationOrResize = () => {
      const portrait = isPortraitViewport(window.innerWidth, window.innerHeight);
      setViewportPortrait(portrait);
      if (
        landscapeRotatedRef.current &&
        shouldAutoDisableLandscapeRotate(window.innerWidth, window.innerHeight)
      ) {
        setLandscapeRotated(false);
      }
      if (isIosDevice()) {
        tryCollapseIosSafariBars();
      }
      try {
        if (!window.localStorage?.getItem('tan_tro_hud_layout_v1')) {
          const effectivePortrait = !landscapeRotatedRef.current && portrait;
          setHudLayout(loadHudLayout(effectivePortrait));
        }
      } catch {
        // Ignore storage errors
      }
    };
    window.addEventListener('orientationchange', onOrientationOrResize);
    window.addEventListener('resize', onOrientationOrResize);

    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
      window.removeEventListener('touchstart', onFirstTouch);
      window.removeEventListener('orientationchange', onOrientationOrResize);
      window.removeEventListener('resize', onOrientationOrResize);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    soulsHaptics.setEnabled(hudLayout.hapticsEnabled);
  }, [hudLayout.hapticsEnabled]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.iosFullscreen = iosImmersiveFullscreen ? 'true' : 'false';
  }, [iosImmersiveFullscreen]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.landscapeRotate = landscapeRotated ? 'true' : 'false';
    try {
      if (!window.localStorage?.getItem('tan_tro_hud_layout_v1')) {
        const effectivePortrait =
          !landscapeRotated && isPortraitViewport(window.innerWidth, window.innerHeight);
        setHudLayout(loadHudLayout(effectivePortrait));
      }
    } catch {
      // Ignore storage errors
    }
  }, [landscapeRotated]);

  useEffect(() => {
    if (!iosFullscreenTip) return;
    const t = window.setTimeout(() => setIosFullscreenTip(false), 6000);
    return () => window.clearTimeout(t);
  }, [iosFullscreenTip]);

  const handleToggleMute = useCallback(() => {
    soulsAudio.unlock();
    const next = soulsAudio.toggleMute();
    setIsMuted(next);
  }, []);

  const handleToggleLandscapeRotate = useCallback(async () => {
    const nextRotated = !landscapeRotatedRef.current;
    // Try native hardware orientation lock first when moving into landscape on supporting mobile browsers
    if (nextRotated) {
      try {
        const orient = screen.orientation as ScreenOrientation & {
          lock?: (orientation: string) => Promise<void>;
        };
        if (orient?.lock && !isIosDevice()) {
          await orient.lock('landscape');
          if (shouldAutoDisableLandscapeRotate(window.innerWidth, window.innerHeight)) {
            setLandscapeRotated(false);
            return;
          }
        }
      } catch {
        // iOS Safari and non-fullscreen contexts reject orientation.lock(); fall back to CSS stage rotation
      }
      setTouchEnabled(true);
      setLandscapeRotated(true);
      setIosImmersiveFullscreen(true);
      tryCollapseIosSafariBars();
      return;
    }

    try {
      const orient = screen.orientation as ScreenOrientation & {
        unlock?: () => void;
      };
      orient?.unlock?.();
    } catch {
      // Ignore unlock restrictions
    }
    setLandscapeRotated(false);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    const doc = document as Document & {
      webkitExitFullscreen?: () => Promise<void>;
      webkitFullscreenElement?: Element;
    };
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    const ios = isIosDevice();
    const standalone = isStandalonePwa();
    const portraitNow = isPortraitViewport(window.innerWidth, window.innerHeight);

    const activateIosImmersive = (enable: boolean) => {
      setIosImmersiveFullscreen(enable);
      tryCollapseIosSafariBars();
      if (enable && portraitNow) {
        setTouchEnabled(true);
        setLandscapeRotated(true);
      } else if (!enable) {
        setLandscapeRotated(false);
      }
      if (ios && enable && !standalone) {
        setIosFullscreenTip(true);
      } else {
        setIosFullscreenTip(false);
      }
    };

    if (ios || !canUseNativeFullscreen(el)) {
      const currentlyFull = computeEffectiveFullscreen(
        nativeFullscreen,
        iosImmersiveFullscreen,
        standalone,
      );
      if (standalone && ios) {
        // Standalone iOS PWA already hides Safari chrome; toggle landscape stage rotation when portrait
        if (portraitNow || landscapeRotatedRef.current) {
          setLandscapeRotated((prev) => !prev);
        }
        return;
      }
      activateIosImmersive(!currentlyFull);
      return;
    }

    try {
      const active = document.fullscreenElement || doc.webkitFullscreenElement;
      if (!active) {
        if (el.requestFullscreen) {
          await el.requestFullscreen();
        } else if (el.webkitRequestFullscreen) {
          await el.webkitRequestFullscreen();
        }
        // Try locking landscape on mobile browsers if supported
        try {
          const orient = screen.orientation as ScreenOrientation & {
            lock?: (orientation: string) => Promise<void>;
          };
          if (
            (window.matchMedia?.('(pointer: coarse)').matches || portraitNow) &&
            orient?.lock
          ) {
            await orient.lock('landscape');
          }
        } catch {
          // Orientation lock is optional; fall back to stage rotation if still portrait
          if (isPortraitViewport(window.innerWidth, window.innerHeight)) {
            setLandscapeRotated(true);
          }
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
        setLandscapeRotated(false);
      }
    } catch {
      // Fallback to immersive viewport fullscreen when native Fullscreen API is blocked
      activateIosImmersive(!iosImmersiveFullscreen);
    }
  }, [iosImmersiveFullscreen, nativeFullscreen]);

  const handleSelectChapter = useCallback((idx: number) => {
    soulsAudio.unlock();
    soulsAudio.setAmbientChapter(idx);
    soulsAudio.setAmbientContext('title');
    setSelectedChapter(idx);
    engineRef.current?.setPreviewChapter(idx);
  }, []);

  const handleStart = useCallback(() => {
    soulsAudio.unlock();
    engineRef.current?.startNewRun(selectedChapter, 0);
  }, [selectedChapter]);

  const handleResume = useCallback(() => {
    engineRef.current?.setPaused(false);
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.setPaused(true);
  }, []);

  const handleRetryBoss = useCallback(() => {
    engineRef.current?.retryBoss();
  }, []);

  const handleReturnTitle = useCallback(() => {
    const activeSolo = soloRoomRef.current;
    if (activeSolo && wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: 'solo:leave', code: activeSolo.code }),
      );
      soloRoomRef.current = null;
      activeFightKeyRef.current = null;
      setSoloRoom(null);
    }
    engineRef.current?.returnToTitle();
  }, []);

  const handleOpenSettings = useCallback(() => {
    if (hud.screen === 'playing') {
      pausedBySettingsRef.current = true;
      engineRef.current?.setPaused(true);
    } else {
      pausedBySettingsRef.current = false;
    }
    setSettingsOpen(true);
  }, [hud.screen]);

  const handleCloseSettings = useCallback(() => {
    setSettingsOpen(false);
    if (pausedBySettingsRef.current) {
      pausedBySettingsRef.current = false;
      engineRef.current?.setPaused(false);
    }
  }, []);

  // Support Android hardware back gesture/button dispatched from MainActivity.java
  useEffect(() => {
    const onAndroidBack = () => {
      if (settingsOpen) {
        handleCloseSettings();
        return;
      }
      if (shopOpen) {
        setShopOpen(false);
        return;
      }
      if (bestiaryOpen) {
        setBestiaryOpen(false);
        return;
      }
      if (accountOpen) {
        setAccountOpen(false);
        return;
      }
      if (friendsOpen) {
        setFriendsOpen(false);
        return;
      }
      if (soloOpen) {
        setSoloOpen(false);
        return;
      }
      if (hud.screen === 'playing') {
        engineRef.current?.setPaused(true);
      } else if (hud.screen === 'paused') {
        engineRef.current?.setPaused(false);
      }
    };
    window.addEventListener('android-back-button', onAndroidBack);
    return () => window.removeEventListener('android-back-button', onAndroidBack);
  }, [
    settingsOpen,
    shopOpen,
    bestiaryOpen,
    accountOpen,
    friendsOpen,
    soloOpen,
    hud.screen,
    handleCloseSettings,
  ]);

  const handleChangeHudLayout = useCallback((next: HudLayoutSettings) => {
    setHudLayout(next);
    saveHudLayout(next);
  }, []);

  const handleOpenShop = useCallback(() => {
    const activeUser = authUserRef.current;
    if (activeUser) {
      const synced = sanitizeShopProfile({
        points: activeUser.points,
        gems: activeUser.gems,
        unlockedWeapons: activeUser.unlockedWeapons,
        equippedWeapon: activeUser.equippedWeapon,
        skins: activeUser.skins,
        equippedSkin: activeUser.equippedSkin,
        equippedWeaponSkins: activeUser.equippedWeaponSkins,
      });
      setShopProfile(synced);
    } else {
      setShopProfile(loadShopProfile(null));
    }
    setShopOpen(true);
  }, []);

  const handleCloseShop = useCallback(() => {
    setShopOpen(false);
  }, []);

  const handleBuyWeapon = useCallback(
    (weaponId: PlayerWeaponId) => {
      const activeUser = authUserRef.current;
      profileSyncSeqRef.current += 1;
      const syncSeq = profileSyncSeqRef.current;
      const res = purchaseWeaponInProfile(shopProfileRef.current, weaponId);
      updateLocalAccountAndProfile(res.profile);
      if (res.ok && activeUser) {
        const price = WEAPON_CATALOG[weaponId].price;
        const queuePurchaseOffline = () => {
          const nextPending = accumulateOfflineWeaponPurchase(
            loadPendingOfflineSync(activeUser.uid),
            weaponId,
            price,
            res.profile.equippedWeapon,
          );
          savePendingOfflineSync(activeUser.uid, nextPending);
        };

        if (
          !isOnlineRef.current ||
          serverSessionExpiredRef.current ||
          hasPendingOfflineChanges(loadPendingOfflineSync(activeUser.uid))
        ) {
          queuePurchaseOffline();
        } else {
          void syncProfileToServer(res.profile)
            .then((u) => {
              if (
                syncSeq === profileSyncSeqRef.current &&
                authUserRef.current?.uid === u.uid &&
                !hasPendingOfflineChanges(loadPendingOfflineSync(u.uid))
              ) {
                applyAuthenticatedUser(u);
              }
            })
            .catch(() => {
              queuePurchaseOffline();
            });
        }
      }
    },
    [applyAuthenticatedUser, updateLocalAccountAndProfile],
  );

  const handleEquipWeapon = useCallback(
    (weaponId: PlayerWeaponId) => {
      const activeUser = authUserRef.current;
      profileSyncSeqRef.current += 1;
      const syncSeq = profileSyncSeqRef.current;
      const res = equipWeaponInProfile(shopProfileRef.current, weaponId);
      updateLocalAccountAndProfile(res.profile);
      if (res.ok && activeUser) {
        const queueLoadoutOffline = () => {
          const nextPending = applyOfflineLoadoutChange(
            loadPendingOfflineSync(activeUser.uid),
            res.profile.equippedWeapon,
            res.profile.equippedWeaponSkins,
          );
          savePendingOfflineSync(activeUser.uid, nextPending);
        };

        if (
          !isOnlineRef.current ||
          serverSessionExpiredRef.current ||
          hasPendingOfflineChanges(loadPendingOfflineSync(activeUser.uid))
        ) {
          queueLoadoutOffline();
        } else {
          void syncProfileToServer(res.profile)
            .then((u) => {
              if (
                syncSeq === profileSyncSeqRef.current &&
                authUserRef.current?.uid === u.uid &&
                !hasPendingOfflineChanges(loadPendingOfflineSync(u.uid))
              ) {
                applyAuthenticatedUser(u);
              }
            })
            .catch(() => {
              queueLoadoutOffline();
            });
        }
      }
    },
    [applyAuthenticatedUser, updateLocalAccountAndProfile],
  );

  const handleRollSkin = useCallback(async (): Promise<ShopSkinRollFeedback> => {
    const activeUser = authUserRef.current;
    if (activeUser) {
      if (!isOnlineRef.current || serverSessionExpiredRef.current) {
        return {
          ok: false,
          wonSkin: null,
          isDuplicate: false,
          refundedGems: 0,
          error:
            'Quay Gacha Skin tài khoản cần có mạng để xác thực máy chủ. Tro Tàn và Gem bạn kiếm được khi chơi offline vẫn được lưu đầy đủ!',
        };
      }
      if (hasPendingOfflineChanges(loadPendingOfflineSync(activeUser.uid))) {
        await flushPendingOfflineChanges(activeUser.uid);
      }
      const res = await rollSkinGachaOnServer();
      applyAuthenticatedUser(res.user);
      return {
        ok: true,
        wonSkin: res.wonSkin,
        isDuplicate: res.isDuplicate,
        refundedGems: res.refundedGems,
      };
    }

    const current = loadShopProfile(null);
    const res = rollWeaponSkinGacha(current);
    if (!res.ok) {
      return {
        ok: false,
        wonSkin: null,
        isDuplicate: false,
        refundedGems: 0,
        error: 'Bạn cần đủ 50 Gem để quay Skin.',
      };
    }
    saveShopProfile(res.profile, null);
    setShopProfile(res.profile);
    engineRef.current?.syncShopProfile(res.profile);
    return {
      ok: true,
      wonSkin: res.wonSkin,
      isDuplicate: res.isDuplicate,
      refundedGems: res.refundedGems,
    };
  }, [applyAuthenticatedUser, flushPendingOfflineChanges]);

  const handleEquipWeaponSkin = useCallback(
    (weaponId: PlayerWeaponId, skinId: WeaponSkinId | null) => {
      const activeUser = authUserRef.current;
      profileSyncSeqRef.current += 1;
      const syncSeq = profileSyncSeqRef.current;
      const res = equipWeaponSkinInProfile(
        shopProfileRef.current,
        weaponId,
        skinId,
      );
      updateLocalAccountAndProfile(res.profile);
      if (res.ok && activeUser) {
        const queueLoadoutOffline = () => {
          const nextPending = applyOfflineLoadoutChange(
            loadPendingOfflineSync(activeUser.uid),
            res.profile.equippedWeapon,
            res.profile.equippedWeaponSkins,
          );
          savePendingOfflineSync(activeUser.uid, nextPending);
        };

        if (
          !isOnlineRef.current ||
          serverSessionExpiredRef.current ||
          hasPendingOfflineChanges(loadPendingOfflineSync(activeUser.uid))
        ) {
          queueLoadoutOffline();
        } else {
          void syncProfileToServer(res.profile)
            .then((u) => {
              if (
                syncSeq === profileSyncSeqRef.current &&
                authUserRef.current?.uid === u.uid &&
                !hasPendingOfflineChanges(loadPendingOfflineSync(u.uid))
              ) {
                applyAuthenticatedUser(u);
              }
            })
            .catch(() => {
              queueLoadoutOffline();
            });
        }
      }
    },
    [applyAuthenticatedUser, updateLocalAccountAndProfile],
  );

  const handleTestSkin = useCallback((skinId: WeaponSkinId) => {
    setShopOpen(false);
    engineRef.current?.startSkinTest(skinId);
  }, []);

  const handleSwitchTestSkin = useCallback((skinId: WeaponSkinId) => {
    engineRef.current?.switchSkinTest(skinId);
  }, []);

  const handleModalRestart = useCallback(() => {
    if (hud.isSkinTestMode && hud.skinTestSkinId) {
      engineRef.current?.startSkinTest(hud.skinTestSkinId);
      return;
    }
    engineRef.current?.startNewRun(selectedChapter, 0);
  }, [hud.isSkinTestMode, hud.skinTestSkinId, selectedChapter]);

  // WebSocket action dispatchers for Solo 1vs1
  const sendWs = useCallback((payload: unknown) => {
    if (isUsingLocalDeviceAccounts()) {
      setWsError(
        'Solo 1vs1 cần kết nối máy chủ Online. Hãy mở Tài khoản → Cài đặt máy chủ Online để nhập link server đã deploy.',
      );
      return;
    }
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      setWsError('Đang kết nối lại máy chủ Solo, vui lòng thử lại sau giây lát.');
      return;
    }
    setWsError(null);
    ws.send(JSON.stringify(payload));
  }, []);

  const handleQuickMatch = useCallback(() => {
    setSoloMatchEnd(null);
    sendWs({ type: 'solo:quick_match' });
  }, [sendWs]);

  const handleCancelQuickMatch = useCallback(() => {
    setQuickMatchSearching(false);
    sendWs({ type: 'solo:quick_match_cancel' });
  }, [sendWs]);

  const handleCreateSoloRoom = useCallback(
    (roomName: string, isPrivate: boolean) => {
      setSoloMatchEnd(null);
      setQuickMatchSearching(false);
      sendWs({ type: 'solo:create', roomName, isPrivate });
    },
    [sendWs],
  );

  const handleJoinSoloRoom = useCallback(
    (code: string) => {
      setSoloMatchEnd(null);
      setQuickMatchSearching(false);
      sendWs({ type: 'solo:join', code });
    },
    [sendWs],
  );

  const handleLeaveSoloRoom = useCallback(
    (code: string) => {
      sendWs({ type: 'solo:leave', code });
      setSoloRoom(null);
      soloRoomRef.current = null;
      activeFightKeyRef.current = null;
    },
    [sendWs],
  );

  const handleStartSolo = useCallback(
    (code: string) => {
      sendWs({ type: 'solo:start', code });
    },
    [sendWs],
  );

  const handleSelectSoloWeapon = useCallback(
    (code: string, weaponId: PlayerWeaponId, confirm: boolean) => {
      sendWs({ type: 'solo:select_weapon', code, weaponId, confirm });
    },
    [sendWs],
  );

  const handleRefreshSoloRooms = useCallback(() => {
    sendWs({ type: 'solo:list' });
  }, [sendWs]);

  const handleInviteFriendToSolo = useCallback(
    (code: string, friendUid: string) => {
      sendWs({ type: 'solo:invite', code, friendUid });
    },
    [sendWs],
  );

  const handleChallengeFriend = useCallback(
    (friend: PublicPlayerFriendItem) => {
      setFriendsOpen(false);
      setSoloMatchEnd(null);
      setSoloOpen(true);
      const current = soloRoomRef.current;
      if (current && current.status === 'waiting' && current.players.length < 2) {
        sendWs({ type: 'solo:invite', code: current.code, friendUid: friend.uid });
      } else {
        pendingInviteFriendUidRef.current = friend.uid;
        sendWs({
          type: 'solo:create',
          roomName: `Solo vs ${friend.displayName}`,
          isPrivate: true,
        });
      }
    },
    [sendWs],
  );

  return (
    <main
      id="app-stage"
      className="relative w-screen h-[100dvh] overflow-hidden bg-[#0d0b0e] select-none"
    >
      {/* Isolated WebGL Mount Container */}
      <div
        ref={canvasMountRef}
        data-testid="game-canvas-container"
        className="absolute inset-0 w-full h-full"
      />

      {/* Title Screen */}
      {hud.screen === 'title' && (
        <TitleScreen
          selectedChapter={selectedChapter}
          onSelectChapter={handleSelectChapter}
          onStart={handleStart}
          shopPoints={shopProfile.points}
          gems={shopProfile.gems}
          equippedWeapon={shopProfile.equippedWeapon}
          user={authUser}
          isOnline={isOnline}
          pendingFriendCount={pendingFriendCount}
          onOpenAccount={() => setAccountOpen(true)}
          onOpenFriends={() => {
            void refreshFriendsState();
            setFriendsOpen(true);
          }}
          onOpenSolo={() => {
            setSoloMatchEnd(null);
            setSoloOpen(true);
            if (isOnline && authUserRef.current && wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: 'solo:list' }));
            }
          }}
          onOpenShop={handleOpenShop}
          onOpenBestiary={() => {
            soulsAudio.unlock();
            setBestiaryOpen(true);
          }}
          bestiaryEncounteredCount={countEncounteredBosses(bestiaryProgress)}
          bestiaryTotalCount={BESTIARY_CATALOG.length}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          landscapeRotated={landscapeRotated}
          showRotateControl={showRotateControl}
          onToggleLandscapeRotate={handleToggleLandscapeRotate}
          onOpenSettings={handleOpenSettings}
        />
      )}

      {/* Playing HUD */}
      {hud.screen === 'playing' && (
        <>
          {touchEnabled && !hud.cutscene?.active && (
            <MobileTouchControls
              engineRef={engineRef}
              flasks={hud.flasks}
              lockedOn={Boolean(hud.lockedTarget)}
              equippedWeapon={hud.equippedWeapon}
              hudLayout={hudLayout}
              qte={hud.qte}
              landscapeRotated={landscapeRotated}
            />
          )}
          <SoulsHud
            hud={hud}
            combatTexts={combatTexts}
            isMuted={isMuted}
            isFullscreen={isFullscreen}
            touchEnabled={touchEnabled}
            landscapeRotated={landscapeRotated}
            showRotateControl={showRotateControl}
            topUtilityScale={hudLayout.topUtilityScale}
            onToggleMute={handleToggleMute}
            onToggleFullscreen={handleToggleFullscreen}
            onToggleLandscapeRotate={handleToggleLandscapeRotate}
            onToggleTouchControls={() => setTouchEnabled((v) => !v)}
            onOpenSettings={handleOpenSettings}
            onPause={handlePause}
            onQteMash={() => engineRef.current?.mashQte()}
            onSkipCutscene={() => engineRef.current?.skipCutscene()}
            onSwitchTestSkin={handleSwitchTestSkin}
            onExitSkinTest={handleReturnTitle}
          />
        </>
      )}

      {/* Pause / Victory / Defeat Modal */}
      {(hud.screen === 'paused' || hud.screen === 'gameover') && !settingsOpen && (
        <StatusModals
          hud={hud}
          onResume={handleResume}
          onRestart={handleModalRestart}
          onRetryBoss={handleRetryBoss}
          onReturnTitle={handleReturnTitle}
          onOpenSettings={handleOpenSettings}
        />
      )}

      {/* Account Auth & Profile Modal */}
      <AccountModal
        open={accountOpen}
        user={authUser}
        onAuthSuccess={(u) => {
          setSoloMatchEnd(null);
          setWsError(null);
          setQuickMatchSearching(false);
          if (hasPendingOfflineChanges(loadPendingOfflineSync(u.uid))) {
            applyAuthenticatedUser(u);
            void flushPendingOfflineChanges(u.uid).then(() => {
              void refreshFriendsState();
            });
          } else {
            applyAuthenticatedUser(u);
            void refreshFriendsState();
          }
        }}
        onLoggedOut={() => {
          void signOutFirebase();
          clearCachedActiveAccount();
          setServerSessionExpired(false);
          serverSessionExpiredRef.current = false;
          setAuthUser(null);
          authUserRef.current = null;
          soloRoomRef.current = null;
          activeFightKeyRef.current = null;
          setSoloRoom(null);
          setSoloMatchEnd(null);
          setWsError(null);
          setQuickMatchSearching(false);
          setQuickMatchQueueSize(0);
          resetToGuestProfile();
          setAccountOpen(false);
        }}
        onClose={() => setAccountOpen(false)}
      />

      {/* Friends Modal */}
      <FriendsModal
        open={friendsOpen}
        user={authUser}
        onRequireLogin={() => {
          setFriendsOpen(false);
          setAccountOpen(true);
        }}
        onChallengeFriend={handleChallengeFriend}
        onClose={() => {
          setFriendsOpen(false);
          void refreshFriendsState();
        }}
      />

      {/* Solo 1vs1 Online Lobby & 30s Weapon Select Modal */}
      <SoloLobbyModal
        open={soloOpen}
        isOnline={isOnline}
        sessionExpiredOnline={isOnline && serverSessionExpired}
        user={authUser}
        shopProfile={shopProfile}
        room={soloRoom}
        publicRooms={publicRooms}
        friends={friendsList}
        matchEnd={soloMatchEnd}
        wsError={wsError}
        quickMatchSearching={quickMatchSearching}
        quickMatchQueueSize={quickMatchQueueSize}
        onRequireLogin={() => {
          setSoloOpen(false);
          setAccountOpen(true);
        }}
        onQuickMatch={handleQuickMatch}
        onCancelQuickMatch={handleCancelQuickMatch}
        onCreateRoom={handleCreateSoloRoom}
        onJoinRoom={handleJoinSoloRoom}
        onLeaveRoom={handleLeaveSoloRoom}
        onStartSolo={handleStartSolo}
        onSelectWeapon={handleSelectSoloWeapon}
        onRefreshRooms={handleRefreshSoloRooms}
        onInviteFriend={handleInviteFriendToSolo}
        onDismissResult={() => {
          setSoloMatchEnd(null);
          handleRefreshSoloRooms();
        }}
        onClose={() => {
          if (quickMatchSearching) {
            handleCancelQuickMatch();
          }
          setSoloOpen(false);
          setSoloMatchEnd(null);
        }}
      />

      {/* Weapon Shop Modal */}
      {shopOpen && (
        <ShopModal
          profile={shopProfile}
          isOnline={isOnline}
          isLoggedIn={Boolean(authUser)}
          onBuyWeapon={handleBuyWeapon}
          onEquipWeapon={handleEquipWeapon}
          onRollSkin={handleRollSkin}
          onEquipWeaponSkin={handleEquipWeaponSkin}
          onTestSkin={handleTestSkin}
          onClose={handleCloseShop}
        />
      )}

      {/* Boss Bestiary Modal */}
      <BestiaryModal
        open={bestiaryOpen}
        progress={bestiaryProgress}
        onClose={() => setBestiaryOpen(false)}
      />

      {/* HUD Layout & Button Position/Size Settings Modal */}
      {settingsOpen && (
        <SettingsModal
          hudLayout={hudLayout}
          touchEnabled={touchEnabled}
          landscapeRotated={landscapeRotated}
          onChangeLayout={handleChangeHudLayout}
          onToggleTouchControls={() => setTouchEnabled((v) => !v)}
          onToggleLandscapeRotate={handleToggleLandscapeRotate}
          onClose={handleCloseSettings}
        />
      )}

      {/* Boss Gem Drop / Solo Reward Notification */}
      {rewardToast && (
        <div
          data-testid="gem-reward-toast"
          className="fixed top-[max(4.5rem,calc(var(--app-safe-top)+4rem))] left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-sm border border-[#56c8ff] bg-[#0e1f2b]/95 text-[#baefff] shadow-[0_8px_24px_rgba(0,0,0,0.9)] flex items-center gap-2 text-xs sm:text-sm font-bold"
        >
          <Gem className="w-4 h-4 text-[#56c8ff] shrink-0" />
          <span>{rewardToast}</span>
        </div>
      )}

      {/* Incoming Friend Request / Solo Invite Notification */}
      {incomingSocialBanner && (
        <div
          data-testid="social-notification-banner"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[min(430px,92%)] px-3.5 py-2.5 rounded-sm border border-[#d49642] bg-[#19131c]/95 text-[#f3e6cf] shadow-[0_12px_30px_rgba(0,0,0,0.92)] flex items-center justify-between gap-2.5 text-xs"
        >
          <div className="flex items-center gap-2 min-w-0">
            {incomingSocialBanner.kind === 'solo_invite' ? (
              <Swords className="w-4 h-4 text-[#56c8ff] shrink-0" />
            ) : (
              <Users className="w-4 h-4 text-[#86e393] shrink-0" />
            )}
            <span className="truncate">{incomingSocialBanner.text}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {incomingSocialBanner.kind === 'solo_invite' && incomingSocialBanner.roomCode ? (
              <button
                type="button"
                onClick={() => {
                  const code = incomingSocialBanner.roomCode!;
                  setIncomingSocialBanner(null);
                  setSoloOpen(true);
                  handleJoinSoloRoom(code);
                }}
                className="min-h-[34px] px-2.5 py-1 rounded-sm border border-[#72c482] bg-[#1e4229] text-[#ecfff0] font-bold cursor-pointer"
              >
                Vào Phòng
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setIncomingSocialBanner(null);
                  setFriendsOpen(true);
                }}
                className="min-h-[34px] px-2.5 py-1 rounded-sm border border-[#b5843b] bg-[#241913] text-[#ffe0a3] font-bold cursor-pointer"
              >
                Xem
              </button>
            )}
            <button
              type="button"
              onClick={() => setIncomingSocialBanner(null)}
              className="min-h-[34px] px-2 py-1 rounded-sm border border-[#4a3c2d] text-[#b5a793] cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* iOS Safari Non-Blocking Fullscreen Tip (positioned cleanly below top utility bar so bottom touch buttons are never covered) */}
      {iosFullscreenTip && (
        <div
          data-testid="ios-fullscreen-tip"
          className="fixed top-[max(3.75rem,calc(var(--app-safe-top)+3.25rem))] sm:top-[max(4.5rem,calc(var(--app-safe-top)+3.75rem))] left-1/2 -translate-x-1/2 z-50 w-[min(420px,92%)] px-3.5 py-2 rounded-sm border border-[#d49642]/85 bg-[#161117]/95 text-[#f3e6cf] shadow-[0_8px_24px_rgba(0,0,0,0.92)] flex items-center justify-between gap-2.5"
        >
          <p className="text-[11px] sm:text-xs leading-snug">
            Đã bật toàn màn hình. Trên iPhone, chọn{' '}
            <strong className="text-[#ffd57e]">Chia sẻ → Thêm vào MH chính</strong> để ẩn thanh Safari.
          </p>
          <button
            type="button"
            aria-label="Đóng hướng dẫn toàn màn hình iOS"
            onClick={() => setIosFullscreenTip(false)}
            className="shrink-0 px-2 py-1 rounded-sm border border-[#7a5f3b] bg-[#241913] text-[11px] font-bold text-[#ffe0a3] cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Offline Mode Indicator & Installed App Auto-Updater */}
      <OfflineIndicator />
      <AppAutoUpdater isPlaying={hud.screen === 'playing'} />
    </main>
  );
}
