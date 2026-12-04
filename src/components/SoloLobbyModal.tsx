import React, { useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Gem,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  Sword,
  Swords,
  Trophy,
  Users,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import type { PlayerWeaponId } from '../game/types';
import {
  type ShopProfile,
  SOLO_WIN_GEM_MAX,
  SOLO_WIN_GEM_MIN,
  WEAPON_CATALOG,
  WEAPON_ORDER,
} from '../game/weaponShop';
import type {
  PublicPlayerFriendItem,
  SafeSelfUser,
  SoloRoomPublicSummary,
  SoloRoomSnapshot,
} from '../services/apiClient';

export interface SoloMatchEndSummary {
  winnerUid: string;
  winnerName: string;
  gemReward: number;
  reason: string;
}

interface SoloLobbyModalProps {
  open: boolean;
  isOnline: boolean;
  sessionExpiredOnline?: boolean;
  user: SafeSelfUser | null;
  shopProfile: ShopProfile;
  room: SoloRoomSnapshot | null;
  publicRooms: SoloRoomPublicSummary[];
  friends: PublicPlayerFriendItem[];
  matchEnd: SoloMatchEndSummary | null;
  wsError: string | null;
  quickMatchSearching: boolean;
  quickMatchQueueSize: number;
  onRequireLogin: () => void;
  onQuickMatch: () => void;
  onCancelQuickMatch: () => void;
  onCreateRoom: (roomName: string, isPrivate: boolean) => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: (code: string) => void;
  onStartSolo: (code: string) => void;
  onSelectWeapon: (code: string, weaponId: PlayerWeaponId, confirm: boolean) => void;
  onRefreshRooms: () => void;
  onInviteFriend: (code: string, friendUid: string) => void;
  onDismissResult: () => void;
  onClose: () => void;
}

export const SoloLobbyModal: React.FC<SoloLobbyModalProps> = ({
  open,
  isOnline,
  sessionExpiredOnline = false,
  user,
  shopProfile,
  room,
  publicRooms,
  friends,
  matchEnd,
  wsError,
  quickMatchSearching,
  quickMatchQueueSize,
  onRequireLogin,
  onQuickMatch,
  onCancelQuickMatch,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onStartSolo,
  onSelectWeapon,
  onRefreshRooms,
  onInviteFriend,
  onDismissResult,
  onClose,
}) => {
  const [roomName, setRoomName] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [invitedUids, setInvitedUids] = useState<string[]>([]);

  if (!open) return null;

  const myPlayer =
    user && room ? room.players.find((p) => p.uid === user.uid) ?? null : null;
  const opponent =
    user && room ? room.players.find((p) => p.uid !== user.uid) ?? null : null;
  const isHost = Boolean(user && room && room.hostUid === user.uid);

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/84">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Đấu Trường Solo 1vs1 Online"
        data-testid="solo-lobby-modal"
        className="w-full max-w-3xl max-h-[92%] overflow-y-auto rounded-sm border border-[#8f6c3d] bg-[#141016] p-4 sm:p-6 text-[#eadfc9] shadow-[0_20px_60px_rgba(0,0,0,0.95)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#594833]">
          <div className="flex items-center gap-2 min-w-0">
            <Swords className="w-5 h-5 text-[#f0ba52] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-souls text-base sm:text-lg font-bold tracking-wider uppercase text-[#ffe7b8] truncate">
                Đấu Trường Solo 1vs1 Online
              </h2>
              <p className="text-[11px] text-[#b5a793] flex items-center gap-1.5 truncate">
                <Gem className="w-3.5 h-3.5 text-[#56c8ff] shrink-0" />
                <span>
                  Thắng nhận {SOLO_WIN_GEM_MIN}–{SOLO_WIN_GEM_MAX} Gem · Chọn vũ khí đã mở khóa trong 30 giây
                </span>
              </p>
            </div>
          </div>

          {room?.status !== 'weapon_select' && (
            <button
              type="button"
              aria-label="Đóng đấu trường Solo"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-sm border border-[#594833] text-[#c9bba6] hover:border-[#d49642] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {!isOnline ? (
          <div
            data-testid="solo-offline-banner"
            className="mt-5 rounded-sm border border-[#c99346] bg-[#1e1513] p-5 text-center space-y-3"
          >
            <WifiOff className="w-10 h-10 mx-auto text-[#f0ba52]" />
            <h3 className="font-souls text-base sm:text-lg font-bold uppercase tracking-wider text-[#ffe7b8]">
              Solo 1vs1 Cần Kết Nối Mạng
            </h3>
            <p className="text-xs sm:text-sm text-[#dfd3be] leading-relaxed max-w-lg mx-auto">
              Bạn đang ở <strong className="text-[#ffe29a]">Chế độ Offline</strong>, nên tạm thời không thể ghép trận hoặc đấu Solo 1vs1 Online.
              Tuy nhiên bạn vẫn có thể vào{' '}
              <strong className="text-[#a4eba9]">Chiến Dịch 6 Chương</strong> để chiến đấu, kiếm{' '}
              <strong className="text-[#ffe099]">Tro Tàn</strong> và săn{' '}
              <strong className="text-[#9be8ff]">Gem từ Boss</strong> bình thường — tiến trình sẽ tự đồng bộ khi có mạng!
            </p>
            <button
              type="button"
              data-testid="solo-offline-close-btn"
              onClick={onClose}
              className="min-h-[44px] px-5 py-2.5 rounded-sm border border-[#d49642] bg-[#361e16] hover:bg-[#4a281d] text-[#ffe8c2] font-souls text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Quay Lại Chơi Offline
            </button>
          </div>
        ) : !user ? (
          <div className="mt-5 rounded-sm border border-[#6e5638] bg-[#19141d] p-5 text-center space-y-3">
            <p className="text-sm text-[#dfd3be]">
              Đăng nhập tài khoản để tạo phòng Solo 1vs1, đấu trực tiếp với người chơi khác và nhận{' '}
              <strong className="text-[#9be8ff]">10–25 Gem</strong> mỗi trận thắng.
            </p>
            <button
              type="button"
              data-testid="solo-require-login-btn"
              onClick={onRequireLogin}
              className="min-h-[44px] px-5 py-2.5 rounded-sm border border-[#d49642] bg-[#361e16] hover:bg-[#4a281d] text-[#ffe8c2] font-souls text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Đăng Nhập Để Vào Solo
            </button>
          </div>
        ) : sessionExpiredOnline ? (
          <div
            data-testid="solo-reauth-banner"
            className="mt-5 rounded-sm border border-[#e0a24b] bg-[#1e1513] p-5 text-center space-y-3"
          >
            <p className="text-sm text-[#dfd3be]">
              Phiên kết nối Solo trên máy chủ đã hết hạn. Dữ liệu{' '}
              <strong className="text-[#ffe099]">Tro Tàn &amp; Gem</strong> của bạn vẫn được giữ an toàn — hãy xác nhận đăng nhập lại để vào đấu 1vs1 Online.
            </p>
            <button
              type="button"
              onClick={onRequireLogin}
              className="min-h-[44px] px-5 py-2.5 rounded-sm border border-[#d49642] bg-[#361e16] hover:bg-[#4a281d] text-[#ffe8c2] font-souls text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Đăng Nhập Lại Để Đấu Solo
            </button>
          </div>
        ) : matchEnd ? (
          /* Match Result View */
          <div
            data-testid="solo-result-panel"
            className="mt-4 rounded-sm border border-[#c99346] bg-[#1a1316] p-5 text-center space-y-3.5"
          >
            <Trophy
              className={`w-12 h-12 mx-auto ${
                matchEnd.winnerUid === user.uid
                  ? 'text-[#ffd86b]'
                  : 'text-[#9e8e7a]'
              }`}
            />
            <h3 className="font-souls text-xl sm:text-2xl font-extrabold uppercase tracking-wider text-[#ffe7b8]">
              {matchEnd.winnerUid === user.uid
                ? 'Chiến Thắng Solo 1vs1!'
                : 'Thất Bại Trong Đấu Trường'}
            </h3>
            <p className="text-xs sm:text-sm text-[#d4c7b2]">
              Người chiến thắng:{' '}
              <strong className="text-[#ffe29a]">{matchEnd.winnerName}</strong>
            </p>

            {matchEnd.winnerUid === user.uid ? (
              <div
                data-testid="solo-gem-reward-banner"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-sm border border-[#56c8ff] bg-[#102430] text-[#b8f0ff] font-bold text-sm"
              >
                <Gem className="w-4 h-4 text-[#56c8ff]" />
                <span>+{matchEnd.gemReward} Gem đã cộng vào tài khoản!</span>
              </div>
            ) : (
              <div className="text-xs text-[#b5a793]">
                Người thắng nhận được {matchEnd.gemReward} Gem. Hãy phục thù ở trận tiếp theo!
              </div>
            )}

            <div className="pt-2 flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                data-testid="solo-result-continue-btn"
                onClick={onDismissResult}
                className="min-h-[44px] px-5 py-2 rounded-sm border border-[#d49642] bg-[#361e16] hover:bg-[#4a281d] text-[#ffe8c2] font-souls text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Quay Lại Sảnh Solo
              </button>
            </div>
          </div>
        ) : room && room.status === 'weapon_select' ? (
          /* 30-second Weapon Selection Countdown Phase */
          <div data-testid="solo-weapon-select-view" className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#e0a24b] bg-[#241812] p-3.5">
              <div>
                <div className="font-souls text-sm sm:text-base font-bold uppercase text-[#ffe7b8]">
                  Chọn Vũ Khí Chiến Đấu
                </div>
                <div className="text-xs text-[#cfc0a8]">
                  Chỉ chọn được vũ khí bạn đã mở khóa trong Cửa Hàng.
                </div>
              </div>
              <div
                data-testid="solo-weapon-countdown"
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-sm border border-[#ff8c42] bg-[#361a0e] text-[#ffd996] font-souls text-base font-extrabold tabular-nums"
              >
                <Clock className="w-4 h-4 text-[#ffb347]" />
                <span>{room.countdownSeconds}s</span>
              </div>
            </div>

            {wsError && (
              <div className="rounded-sm border border-[#c94a4a] bg-[#2e1315] px-3 py-2 text-xs text-[#ffbdbd]">
                {wsError}
              </div>
            )}

            {/* Opponent Readiness */}
            <div className="flex items-center justify-between gap-2 rounded-sm border border-[#4a3c2d] bg-[#18141c] px-3.5 py-2 text-xs">
              <span>
                Đối thủ:{' '}
                <strong className="text-[#ffe099]">
                  {opponent?.displayName ?? 'Đối thủ'}
                </strong>
              </span>
              <span
                className={`font-bold ${
                  opponent?.weaponConfirmed ? 'text-[#8ce89a]' : 'text-[#d9b87a]'
                }`}
              >
                {opponent?.weaponConfirmed
                  ? 'Đã khóa vũ khí · Sẵn sàng'
                  : 'Đang chọn vũ khí...'}
              </span>
            </div>

            {/* Weapon Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {WEAPON_ORDER.map((weaponId) => {
                const def = WEAPON_CATALOG[weaponId];
                const isUnlocked = shopProfile.unlockedWeapons.includes(weaponId);
                const isSelected = myPlayer?.selectedWeapon === weaponId;

                return (
                  <button
                    key={weaponId}
                    type="button"
                    disabled={!isUnlocked}
                    data-testid={`solo-pick-weapon-${weaponId}`}
                    onClick={() => {
                      if (!isUnlocked) return;
                      onSelectWeapon(room.code, weaponId, false);
                    }}
                    className={`text-left p-3 rounded-sm border transition-colors min-h-[76px] ${
                      !isUnlocked
                        ? 'border-[#3a2f26] bg-[#131015] text-[#7a6d5e] opacity-65 cursor-not-allowed'
                        : isSelected
                          ? 'border-[#f0ba65] bg-[#2b1b14] text-[#fff1d4] cursor-pointer shadow-[0_0_18px_rgba(240,186,101,0.2)]'
                          : 'border-[#6e5638] bg-[#1a151d] text-[#dfd3be] hover:border-[#c99346] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-souls text-xs sm:text-sm font-bold">
                        {!isUnlocked ? (
                          <Lock className="w-3.5 h-3.5 text-[#8f7a65]" />
                        ) : weaponId === 'sword' ? (
                          <Shield className="w-3.5 h-3.5 text-[#d4a359]" />
                        ) : (
                          <Sword className="w-3.5 h-3.5 text-[#f0aa4f]" />
                        )}
                        {def.name}
                      </span>
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 border border-current/40">
                        {!isUnlocked
                          ? 'Chưa mở khóa'
                          : isSelected
                            ? 'Đã chọn'
                            : 'Đã mở khóa'}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] opacity-85 line-clamp-1">
                      {def.speedNote} · {def.damageNote}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => onLeaveRoom(room.code)}
                className="min-h-[44px] px-4 py-2 rounded-sm border border-[#7a3f3f] bg-[#2a1414] hover:bg-[#3b1c1c] text-[#ffcccc] text-xs font-bold uppercase cursor-pointer"
              >
                Thoát Phòng
              </button>
              <button
                type="button"
                data-testid="solo-confirm-weapon-btn"
                disabled={!myPlayer}
                onClick={() =>
                  onSelectWeapon(
                    room.code,
                    myPlayer?.selectedWeapon ?? 'sword',
                    true,
                  )
                }
                className={`min-h-[44px] px-5 py-2.5 rounded-sm border font-souls text-xs sm:text-sm font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer ${
                  myPlayer?.weaponConfirmed
                    ? 'border-[#72c482] bg-[#1e4229] text-[#ecfff0]'
                    : 'border-[#d49642] bg-[#361e16] hover:bg-[#4a281d] text-[#ffe8c2]'
                }`}
              >
                <Check className="w-4 h-4" />
                {myPlayer?.weaponConfirmed
                  ? 'Đã Xác Nhận · Chờ Đối Thủ'
                  : 'Xác Nhận Vũ Khí & Sẵn Sàng'}
              </button>
            </div>
          </div>
        ) : room ? (
          /* Waiting Room View (2 slots + Friend Invite + Start Match) */
          <div data-testid="solo-waiting-room" className="mt-4 space-y-4">
            {wsError && (
              <div className="rounded-sm border border-[#c94a4a] bg-[#2e1315] px-3 py-2 text-xs text-[#ffbdbd]">
                {wsError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#7a5f3b] bg-[#1b151d] p-3.5">
              <div>
                <div className="font-souls text-sm sm:text-base font-bold text-[#ffe4b5]">
                  {room.roomName}
                </div>
                <div className="text-[11px] text-[#b5a793]">
                  {room.isPrivate ? 'Phòng Riêng Tư' : 'Phòng Công Khai'} ·{' '}
                  {room.players.length}/2 Chiến Binh
                </div>
              </div>
              <button
                type="button"
                data-testid="solo-room-code-btn"
                onClick={() => void handleCopyCode()}
                className="flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-sm border border-[#b5843b] bg-[#241913] text-xs font-bold text-[#ffe099] cursor-pointer"
              >
                <span>Mã phòng:</span>
                <strong data-testid="solo-room-code" className="tracking-widest">
                  {room.code}
                </strong>
                {copiedCode ? (
                  <Check className="w-3.5 h-3.5 text-[#86e393]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[0, 1].map((slotIdx) => {
                const p = room.players[slotIdx];
                return (
                  <div
                    key={slotIdx}
                    className={`rounded-sm border p-3.5 ${
                      p
                        ? 'border-[#b5843b] bg-[#1c161f]'
                        : 'border-dashed border-[#4a3c2d] bg-[#141016]'
                    }`}
                  >
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#a89b87]">
                      {slotIdx === 0 ? 'Chủ Phòng' : 'Đối Thủ'}
                    </div>
                    {p ? (
                      <div className="mt-1">
                        <div className="font-souls text-sm font-bold text-[#ffe7b8]">
                          {p.displayName}{' '}
                          <span className="text-xs font-normal text-[#f0ba52]">
                            #{p.playerTag}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#9de6aa] mt-0.5">
                          Đã vào phòng
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2 text-xs text-[#8f7e6a]">
                        Đang chờ người chơi khác nhập mã phòng {room.code}...
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Quick Friend Invite when waiting for 2nd player */}
            {room.players.length < 2 && friends.length > 0 && (
              <div className="rounded-sm border border-[#4a3c2d] bg-[#161218] p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#d9a45b]">
                  <Users className="w-3.5 h-3.5" />
                  <span>Mời Bạn Bè Vào Phòng</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {friends.map((f) => {
                    const alreadyInvited = invitedUids.includes(f.uid);
                    return (
                      <button
                        key={f.uid}
                        type="button"
                        disabled={alreadyInvited}
                        onClick={() => {
                          onInviteFriend(room.code, f.uid);
                          setInvitedUids((prev) => [...prev, f.uid]);
                        }}
                        className="min-h-[40px] px-3 py-1.5 rounded-sm border border-[#6e5638] bg-[#211a24] hover:border-[#d49642] text-xs text-[#f5e7ce] cursor-pointer disabled:opacity-60"
                      >
                        {alreadyInvited
                          ? `Đã mời ${f.displayName}`
                          : `Mời ${f.displayName} (#${f.playerTag})`}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                data-testid="solo-leave-room-btn"
                onClick={() => onLeaveRoom(room.code)}
                className="min-h-[44px] px-4 py-2 rounded-sm border border-[#7a3f3f] bg-[#2a1414] hover:bg-[#3b1c1c] text-[#ffcccc] text-xs font-bold uppercase cursor-pointer"
              >
                Rời Phòng
              </button>

              {isHost ? (
                <button
                  type="button"
                  data-testid="solo-start-match-btn"
                  disabled={room.players.length < 2}
                  onClick={() => onStartSolo(room.code)}
                  className="min-h-[44px] px-5 py-2.5 rounded-sm border border-[#72c482] bg-[#1e4229] hover:bg-[#275736] text-[#ecfff0] font-souls text-xs sm:text-sm font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Swords className="w-4 h-4" />
                  {room.players.length < 2
                    ? 'Chờ Đủ 2 Người Để Bắt Đầu'
                    : 'Bắt Đầu (30s Chọn Vũ Khí)'}
                </button>
              ) : (
                <div className="text-xs text-[#ffd98e] font-semibold">
                  Đang chờ chủ phòng bấm Bắt Đầu...
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Lobby View: Quick Match, Create Room, Join by Code, Public Rooms List */
          <div className="mt-4 space-y-4">
            {wsError && (
              <div
                data-testid="solo-error-msg"
                className="rounded-sm border border-[#c94a4a] bg-[#2e1315] px-3 py-2 text-xs text-[#ffbdbd]"
              >
                {wsError}
              </div>
            )}

            {/* Quick Match (Ghép Trận Nhanh) */}
            <div className="rounded-sm border border-[#56c8ff]/80 bg-[#0e1c26] p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-[#56c8ff] shrink-0" />
                  <h3 className="font-souls text-sm sm:text-base font-bold uppercase tracking-wider text-[#d9f6ff]">
                    Ghép Trận Nhanh 1vs1
                  </h3>
                </div>
                <p className="text-[11px] sm:text-xs text-[#9ec2d4]">
                  {quickMatchSearching
                    ? `Đang tìm đối thủ xứng tầm (${Math.max(1, quickMatchQueueSize)} chiến binh trong hàng chờ)...`
                    : 'Tự động ghép cặp ngay với đối thủ đang chờ hoặc phòng công khai để vào chọn vũ khí.'}
                </p>
              </div>

              {quickMatchSearching ? (
                <div
                  data-testid="solo-quick-match-searching"
                  className="flex items-center gap-2 shrink-0"
                >
                  <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-sm border border-[#56c8ff]/60 bg-[#122b3b] text-xs font-bold text-[#9be8ff]">
                    <span className="w-2 h-2 rounded-full bg-[#56c8ff] animate-pulse" />
                    Đang tìm...
                  </span>
                  <button
                    type="button"
                    data-testid="solo-cancel-quick-match-btn"
                    onClick={onCancelQuickMatch}
                    className="min-h-[44px] px-4 py-2 rounded-sm border border-[#a13c3c] bg-[#2a1315] hover:bg-[#3d1b1e] text-[#ffd4d4] text-xs font-bold uppercase tracking-wider cursor-pointer"
                  >
                    Hủy Tìm
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  data-testid="solo-quick-match-btn"
                  onClick={onQuickMatch}
                  className="min-h-[44px] px-5 py-2.5 rounded-sm border border-[#56c8ff] bg-[#163a50] hover:bg-[#1d4d6b] text-[#e6f9ff] font-souls text-xs sm:text-sm font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer shrink-0 shadow-[0_6px_18px_rgba(0,0,0,0.45)]"
                >
                  <Zap className="w-4 h-4 text-[#7ce2ff]" />
                  Ghép Trận Nhanh
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Create Room Panel */}
              <div className="rounded-sm border border-[#7a5f3b] bg-[#18141c] p-3.5 space-y-3">
                <div className="font-souls text-xs sm:text-sm font-bold uppercase tracking-wider text-[#ffe099]">
                  Tạo Phòng Solo Mới
                </div>
                <input
                  type="text"
                  data-testid="solo-room-name-input"
                  aria-label="Tên phòng Solo"
                  maxLength={36}
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder={`Đấu Trường ${user.displayName}`}
                  className="w-full min-h-[44px] rounded-sm border border-[#594833] bg-[#0d0b0e] px-3 text-sm text-[#f5e7ce]"
                />
                <label className="flex items-center gap-2 text-xs text-[#cfc0a8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPrivate}
                    onChange={(e) => setIsPrivate(e.target.checked)}
                    className="w-4 h-4 accent-[#d49642]"
                  />
                  <span>Phòng riêng tư (chỉ vào bằng mã)</span>
                </label>
                <button
                  type="button"
                  data-testid="solo-create-room-btn"
                  onClick={() => onCreateRoom(roomName, isPrivate)}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-sm border border-[#d49642] bg-[#361e16] hover:bg-[#4a281d] text-[#ffe8c2] font-souls text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Tạo Phòng Ngay
                </button>
              </div>

              {/* Join by Room Code Panel */}
              <div className="rounded-sm border border-[#5f8266] bg-[#111915] p-3.5 space-y-3">
                <div className="font-souls text-xs sm:text-sm font-bold uppercase tracking-wider text-[#a4eba9]">
                  Tham Gia Bằng Mã Phòng
                </div>
                <p className="text-[11px] text-[#b7ccbc]">
                  Nhập mã phòng do bạn bè gửi (VD: <code className="text-[#ffe29a]">P12345</code>).
                </p>
                <input
                  type="text"
                  data-testid="solo-join-code-input"
                  aria-label="Mã phòng Solo"
                  maxLength={10}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Nhập mã phòng..."
                  className="w-full min-h-[44px] rounded-sm border border-[#4a6b52] bg-[#0a100c] px-3 text-sm tracking-widest text-[#e6ffeb]"
                />
                <button
                  type="button"
                  data-testid="solo-join-code-btn"
                  disabled={!joinCode.trim()}
                  onClick={() => onJoinRoom(joinCode.trim())}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-sm border border-[#72c482] bg-[#1e4229] hover:bg-[#275736] text-[#ecfff0] font-souls text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  <Swords className="w-4 h-4" />
                  Vào Phòng Solo
                </button>
              </div>
            </div>

            {/* Live Public Rooms List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#d9a45b]">
                  Phòng Công Khai Đang Mở ({publicRooms.length})
                </h3>
                <button
                  type="button"
                  onClick={onRefreshRooms}
                  className="flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-sm border border-[#594833] bg-[#1a151d] hover:border-[#d49642] text-[11px] text-[#d9c7a3] cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Làm mới
                </button>
              </div>

              {publicRooms.length === 0 ? (
                <div className="rounded-sm border border-[#3d3126] bg-[#161218] p-4 text-xs text-[#a89b87] text-center">
                  Hiện chưa có phòng công khai nào. Hãy tạo phòng mới hoặc mời bạn bè!
                </div>
              ) : (
                <div className="space-y-2">
                  {publicRooms.map((r) => (
                    <div
                      key={r.code}
                      data-testid={`public-room-${r.code}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#4a3c2d] bg-[#18141c] p-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-sm text-[#ffe4b5]">
                          {r.roomName}{' '}
                          <span className="text-xs font-normal text-[#a4eba9]">
                            [{r.code}]
                          </span>
                        </div>
                        <div className="text-[11px] text-[#afa18d]">
                          Chủ phòng: {r.hostName} (#{r.hostTag}) · {r.playerCount}/2 người
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={r.playerCount >= 2 || r.status !== 'waiting'}
                        onClick={() => onJoinRoom(r.code)}
                        className="min-h-[44px] px-4 py-2 rounded-sm border border-[#72c482] bg-[#1e4229] hover:bg-[#275736] text-[#ecfff0] font-bold uppercase cursor-pointer disabled:opacity-50"
                      >
                        {r.playerCount >= 2 ? 'Đã Đủ' : 'Tham Gia'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
