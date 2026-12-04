import React, { useState } from 'react';
import {
  BookOpen,
  Coins,
  Download,
  Gem,
  Maximize2,
  Minimize2,
  Settings,
  ShoppingBag,
  Smartphone,
  Swords,
  UserCheck,
  UserCircle2,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';

import { CAMPAIGN_CHAPTERS } from '../game/combatLogic';
import type { PlayerWeaponId } from '../game/types';
import { WEAPON_CATALOG } from '../game/weaponShop';
import type { SafeSelfUser } from '../services/apiClient';
import { DownloadGameModal, PWAInstallButton } from './PWAInstallModal';

interface TitleScreenProps {
  selectedChapter: number;
  onSelectChapter: (idx: number) => void;
  onStart: () => void;
  shopPoints: number;
  gems: number;
  equippedWeapon: PlayerWeaponId;
  user: SafeSelfUser | null;
  isOnline?: boolean;
  pendingFriendCount?: number;
  onOpenAccount: () => void;
  onOpenFriends: () => void;
  onOpenSolo: () => void;
  onOpenShop: () => void;
  onOpenBestiary: () => void;
  bestiaryEncounteredCount?: number;
  bestiaryTotalCount?: number;
  isMuted: boolean;
  onToggleMute: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  landscapeRotated?: boolean;
  showRotateControl?: boolean;
  onToggleLandscapeRotate?: () => void;
  onOpenSettings: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedChapter,
  onSelectChapter,
  onStart,
  shopPoints,
  gems,
  equippedWeapon,
  user,
  isOnline = true,
  pendingFriendCount = 0,
  onOpenAccount,
  onOpenFriends,
  onOpenSolo,
  onOpenShop,
  onOpenBestiary,
  bestiaryEncounteredCount = 0,
  bestiaryTotalCount = 18,
  isMuted,
  onToggleMute,
  isFullscreen,
  onToggleFullscreen,
  landscapeRotated = false,
  showRotateControl = false,
  onToggleLandscapeRotate,
  onOpenSettings,
}) => {
  const activeWeaponDef = WEAPON_CATALOG[equippedWeapon];
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);

  return (
    <div
      className={`fixed inset-0 z-20 flex flex-col justify-between pl-[max(1rem,var(--app-safe-left))] pr-[max(1rem,var(--app-safe-right))] pt-[max(1rem,var(--app-safe-top))] pb-[max(1rem,var(--app-safe-bottom))] sm:pl-[max(2rem,var(--app-safe-left))] sm:pr-[max(2rem,var(--app-safe-right))] sm:pt-[max(2rem,var(--app-safe-top))] sm:pb-[max(2rem,var(--app-safe-bottom))] lg:p-10 [@media(max-height:520px)]:pt-[max(0.625rem,var(--app-safe-top))] [@media(max-height:520px)]:pb-[max(0.625rem,var(--app-safe-bottom))] [@media(max-height:520px)]:pl-[max(1rem,var(--app-safe-left))] [@media(max-height:520px)]:pr-[max(1rem,var(--app-safe-right))] pointer-events-none overflow-y-auto ${
        landscapeRotated
          ? '!pt-[max(0.625rem,var(--app-safe-top))] !pb-[max(0.625rem,var(--app-safe-bottom))] !pl-[max(1rem,var(--app-safe-left))] !pr-[max(1rem,var(--app-safe-right))]'
          : ''
      }`}
    >
      {/* Subtle left-side atmospheric vignette over calm negative space (no backdrop-filter) */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(13,11,14,0.84) 0%, rgba(13,11,14,0.54) 42%, rgba(13,11,14,0.10) 74%, rgba(13,11,14,0.20) 100%)',
        }}
      />

      {/* Top Bar: Persistent Points & Gems + Account + Friends + Download + Shop + Settings + Sound + Fullscreen */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-auto shrink-0">
        {/* Left: Points, Gems & Equipped Weapon Badges */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div
            data-testid="title-points-badge"
            className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 h-10 sm:h-11 rounded-sm border border-[#7a5f3b]/75 bg-[#161117]/88 text-[11px] sm:text-xs text-[#dfd3be] whitespace-nowrap shrink-0"
          >
            <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#f0ba52] shrink-0" />
            <span className="font-bold tabular-nums text-[#ffe099]">
              {shopPoints.toLocaleString('vi-VN')} điểm
            </span>
            <span className="hidden md:inline text-[#6e5a42]">|</span>
            <span className="hidden md:inline text-[#cfc0a8] truncate max-w-[160px]">
              {activeWeaponDef.name}
            </span>
          </div>

          <div
            data-testid="title-gems-badge"
            className="flex items-center gap-1.5 px-2 sm:px-3 h-10 sm:h-11 rounded-sm border border-[#4385a8]/80 bg-[#0e1b24]/90 text-[11px] sm:text-xs text-[#baefff] whitespace-nowrap shrink-0"
          >
            <Gem className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#56c8ff] shrink-0" />
            <span className="font-bold tabular-nums">
              {gems.toLocaleString('vi-VN')} Gem
            </span>
          </div>
        </div>

        {/* Right: Account + Friends + Download + Shop + Utility Buttons */}
        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          <button
            type="button"
            tabIndex={-1}
            data-testid="open-account-button"
            aria-label={user ? `Tài khoản ${user.displayName}` : 'Đăng nhập tài khoản'}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenAccount();
            }}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[44px] sm:h-11 rounded-sm border transition-colors text-[11px] sm:text-xs font-bold tracking-wider uppercase whitespace-nowrap shrink-0 cursor-pointer ${
              user
                ? 'border-[#72c482]/80 bg-[#132418]/92 text-[#c8f7d0] hover:border-[#98edaa]'
                : 'border-[#c99346]/85 bg-[#241913]/92 text-[#ffe5ad] hover:border-[#f0ba65]'
            }`}
          >
            {user ? (
              <UserCheck className="w-4 h-4 text-[#7ee38e] shrink-0" />
            ) : (
              <UserCircle2 className="w-4 h-4 text-[#f0ba52] shrink-0" />
            )}
            <span className="hidden min-[460px]:inline max-w-[130px] truncate">
              {user ? user.displayName : 'Tài Khoản'}
            </span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="open-friends-button"
            aria-label="Mở danh sách bạn bè"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenFriends();
            }}
            className="relative flex items-center justify-center gap-1.5 px-2.5 sm:px-3 min-w-[44px] min-h-[44px] sm:h-11 rounded-sm border border-[#6e5638]/75 bg-[#18131b]/90 text-[#e8d9bd] hover:border-[#d4a359] hover:text-[#fff3d6] transition-colors text-[11px] sm:text-xs font-bold tracking-wider uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Users className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Bạn Bè</span>
            {pendingFriendCount > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] leading-none rounded-full bg-[#e04848] text-white font-bold">
                {pendingFriendCount}
              </span>
            )}
          </button>

          <PWAInstallButton onOpenModal={() => setDownloadModalOpen(true)} />

          <button
            type="button"
            tabIndex={-1}
            data-testid="open-shop-button"
            aria-label="Mở cửa hàng vũ khí"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenShop();
            }}
            className="flex items-center justify-center gap-1.5 px-2.5 sm:px-3 min-w-[44px] min-h-[44px] sm:h-11 rounded-sm border border-[#b5843b]/80 bg-[#241913]/90 text-[#ffe0a3] hover:border-[#f0ba65] hover:bg-[#332219] transition-colors text-[11px] sm:text-xs font-bold tracking-wider uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Cửa Hàng</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="open-bestiary-button"
            aria-label={`Mở Sổ Tay Quái Vật (${bestiaryEncounteredCount}/${bestiaryTotalCount})`}
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenBestiary();
            }}
            className="flex items-center justify-center gap-1.5 px-2.5 sm:px-3 min-w-[44px] min-h-[44px] sm:h-11 rounded-sm border border-[#7c69b5]/80 bg-[#171324]/90 text-[#e4dcff] hover:border-[#b39eff] hover:bg-[#231d36] transition-colors text-[11px] sm:text-xs font-bold tracking-wider uppercase whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-[#c2b0ff] shrink-0" />
            <span className="hidden sm:inline">Sổ Tay</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Cài đặt giao diện"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            className="flex items-center justify-center gap-2 px-2.5 sm:px-3 min-w-[44px] min-h-[44px] sm:h-11 rounded-sm border border-[#6e5638]/60 bg-[#141117]/85 text-[#d9c7a3] hover:border-[#d4a359] hover:text-[#fff3d6] transition-colors text-xs font-medium tracking-wider uppercase cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden xl:inline">Cài đặt</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="flex items-center justify-center min-w-[44px] min-h-[44px] sm:w-11 sm:h-11 rounded-sm border border-[#6e5638]/60 bg-[#141117]/85 text-[#d9c7a3] hover:border-[#d4a359] hover:text-[#fff3d6] transition-colors cursor-pointer"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" />
            ) : (
              <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />
            )}
          </button>

          {showRotateControl && onToggleLandscapeRotate && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="toggle-rotate-title-button"
              aria-label={landscapeRotated ? 'Xoay về màn hình dọc' : 'Xoay ngang màn hình'}
              title={landscapeRotated ? 'Xoay dọc' : 'Xoay ngang'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleLandscapeRotate();
              }}
              className={`flex items-center justify-center gap-1.5 px-2.5 sm:px-3 min-w-[44px] min-h-[44px] sm:h-11 rounded-sm border transition-colors text-xs font-medium tracking-wider uppercase cursor-pointer ${
                landscapeRotated
                  ? 'border-[#56c8ff] bg-[#102430]/95 text-[#d9f6ff]'
                  : 'border-[#6e5638]/60 bg-[#141117]/85 text-[#d9c7a3] hover:border-[#d4a359] hover:text-[#fff3d6]'
              }`}
            >
              <Smartphone className="w-4 h-4" />
              <span className="hidden xl:inline">
                {landscapeRotated ? 'Xoay dọc' : 'Xoay ngang'}
              </span>
            </button>
          )}

          <button
            type="button"
            tabIndex={-1}
            data-testid="toggle-fullscreen-title-button"
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleFullscreen();
            }}
            className={`flex items-center justify-center gap-2 px-2.5 sm:px-3 min-w-[44px] min-h-[44px] sm:h-11 rounded-sm border transition-colors text-xs font-medium tracking-wider uppercase cursor-pointer ${
              isFullscreen
                ? 'border-[#d49642] bg-[#2a1b14]/90 text-[#ffe3b0]'
                : 'border-[#6e5638]/60 bg-[#141117]/85 text-[#d9c7a3] hover:border-[#d4a359] hover:text-[#fff3d6]'
            }`}
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
            <span className="hidden xl:inline">
              {isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}
            </span>
          </button>
        </div>
      </div>

      {/* Main Content: Left-third stack on Desktop/Portrait, crisp 2-column horizontal layout on short landscape screens */}
      <div
        className={`relative z-10 my-auto py-1 pointer-events-auto max-w-xl [@media(max-height:520px)]:max-w-full [@media(max-height:520px)]:grid [@media(max-height:520px)]:grid-cols-[0.82fr_1.18fr] [@media(max-height:520px)]:gap-3 [@media(max-height:520px)]:items-center ${
          landscapeRotated
            ? '!max-w-full !grid !grid-cols-[0.82fr_1.18fr] !gap-3 !items-center'
            : ''
        }`}
      >
        {/* Left Column: Crest, Title, Description, Action CTAs */}
        <div className="min-w-0">
          {/* Bespoke Inline SVG Gothic Crest & Lockup */}
          <div className={`flex items-center gap-3 mb-2 [@media(max-height:520px)]:mb-1.5 ${landscapeRotated ? '!mb-1.5' : ''}`}>
            <svg
              viewBox="0 0 64 64"
              className={`w-10 h-10 sm:w-12 sm:h-12 [@media(max-height:520px)]:w-8 [@media(max-height:520px)]:h-8 shrink-0 ${
                landscapeRotated ? '!w-8 !h-8' : ''
              }`}
              aria-hidden="true"
            >
              <polygon
                points="32,4 44,20 32,60 20,20"
                fill="#1a151c"
                stroke="#c99346"
                strokeWidth="2.2"
              />
              <line x1="32" y1="8" x2="32" y2="54" stroke="#f0be6e" strokeWidth="2.4" />
              <line x1="18" y1="24" x2="46" y2="24" stroke="#c99346" strokeWidth="2.8" />
              <circle cx="32" cy="24" r="4.2" fill="#ff6a24" stroke="#ffe1a8" strokeWidth="1.2" />
              <path
                d="M12 38 Q32 48 52 38"
                fill="none"
                stroke="#8c6230"
                strokeWidth="1.6"
                strokeDasharray="3 2"
              />
            </svg>
            <div className="h-px flex-1 max-w-[140px] bg-[#c99346]/50" />
          </div>

          <h1
            className={`font-souls text-3xl sm:text-5xl lg:text-6xl [@media(max-height:520px)]:text-2xl font-extrabold tracking-wide text-[#f2e6cf] hud-text-shadow leading-[1.06] ${
              landscapeRotated ? '!text-2xl' : ''
            }`}
          >
            TÀN TRO
            <span
              className={`block text-[#d69545] mt-0.5 [@media(max-height:520px)]:inline [@media(max-height:520px)]:ml-2 ${
                landscapeRotated ? '!inline !ml-2' : ''
              }`}
            >
              THÁNH ĐIỆN
            </span>
          </h1>

          <p
            className={`mt-2.5 text-xs sm:text-base text-[#bfb3a2] max-w-md hud-text-shadow leading-relaxed [@media(max-height:520px)]:mt-1 [@media(max-height:520px)]:text-[11px] [@media(max-height:520px)]:leading-snug ${
              landscapeRotated ? '!mt-1 !text-[11px] !leading-snug' : ''
            }`}
          >
            {CAMPAIGN_CHAPTERS.length} Chương · 4 Màn mỗi chương · Vũ khí:{' '}
            <strong className="text-[#f5c76e]">{activeWeaponDef.name}</strong>.
            <span className={landscapeRotated ? 'hidden' : '[@media(max-height:520px)]:hidden'}>
              {' '}
              Đánh Boss chính nhận 3–5 Gem hoặc Solo 1vs1 Online nhận 10–25 Gem.
            </span>
          </p>

          {/* Primary CTAs on Landscape Mobile directly inside Left Column */}
          <div
            className={`mt-4 [@media(max-height:520px)]:mt-2.5 ${
              landscapeRotated
                ? 'flex !mt-2.5'
                : 'hidden [@media(max-height:520px)]:flex'
            } flex-wrap items-center gap-2`}
          >
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart();
              }}
              className="font-souls min-h-[44px] px-4 py-2 text-xs font-bold tracking-widest uppercase rounded-sm border-2 border-[#d49642] bg-[#2a1714]/95 text-[#ffe8c2] hover:bg-[#3d1f19] hover:border-[#f5bd67] active:scale-[0.98] transition-all cursor-pointer shadow-[0_8px_24px_rgba(0,0,0,0.75)]"
            >
              Bước Vào Thánh Điện
            </button>
            <button
              type="button"
              data-testid="open-solo-landscape-button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSolo();
              }}
              className={`font-souls min-h-[44px] px-3 py-2 text-xs font-bold tracking-wider uppercase rounded-sm border active:scale-[0.98] transition-all cursor-pointer flex items-center gap-1.5 ${
                isOnline
                  ? 'border-[#56c8ff]/85 bg-[#102430]/95 text-[#d9f6ff] hover:bg-[#173344] hover:border-[#8ee0ff]'
                  : 'border-[#6e5638]/80 bg-[#1a1519]/90 text-[#b8ab98] hover:border-[#c99346]'
              }`}
            >
              {isOnline ? (
                <Swords className="w-4 h-4 text-[#56c8ff]" />
              ) : (
                <WifiOff className="w-4 h-4 text-[#f0ba52]" />
              )}
              {isOnline ? 'Solo 1vs1' : 'Solo (Offline)'}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenShop();
              }}
              className="font-souls min-h-[44px] px-3 py-2 text-xs font-bold tracking-wider uppercase rounded-sm border border-[#b5843b] bg-[#1e1512]/95 text-[#ffd98e] hover:bg-[#2d1f18] hover:border-[#f5bd67] active:scale-[0.98] transition-all cursor-pointer flex items-center gap-1.5"
            >
              <ShoppingBag className="w-4 h-4" />
              Cửa Hàng
            </button>
            <button
              type="button"
              data-testid="menu-download-game-landscape-button"
              onClick={(e) => {
                e.currentTarget.blur();
                setDownloadModalOpen(true);
              }}
              className="font-souls min-h-[44px] px-3 py-2 text-xs font-bold tracking-wider uppercase rounded-sm border border-[#5f8266] bg-[#111b15]/95 text-[#c9f0d0] hover:bg-[#192920] hover:border-[#8cd499] active:scale-[0.98] transition-all cursor-pointer flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              Tải Game
            </button>
          </div>
        </div>

        {/* Right Column (in Landscape) / Middle Block (in Portrait/Desktop): 6-Chapter Campaign Selector */}
        <div className="min-w-0">
          <div className={`mt-3 [@media(max-height:520px)]:mt-0 grid grid-cols-2 gap-1.5 sm:gap-2 ${landscapeRotated ? '!mt-0' : ''}`}>
            {CAMPAIGN_CHAPTERS.map((ch, idx) => {
              const active = selectedChapter === idx;
              const spanLast =
                idx === CAMPAIGN_CHAPTERS.length - 1 &&
                CAMPAIGN_CHAPTERS.length % 2 === 1;
              return (
                <button
                  key={ch.id}
                  type="button"
                  data-chapter={ch.id}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectChapter(idx);
                  }}
                  className={`text-left px-2.5 sm:px-3 py-1.5 sm:py-2 [@media(max-height:520px)]:py-1.5 min-h-[42px] rounded-sm border transition-colors cursor-pointer ${
                    spanLast ? 'sm:col-span-2 [@media(max-height:520px)]:col-span-2' : ''
                  } ${
                    active
                      ? 'border-[#e0a24b] bg-[#2a1714]/95 text-[#ffe8c2]'
                      : 'border-[#594833]/75 bg-[#151117]/85 text-[#b5a793] hover:border-[#b08346]'
                  }`}
                >
                  <div className="font-souls text-[11px] font-bold tracking-wider uppercase truncate">
                    {ch.title.split('·')[0].trim()}
                  </div>
                  <div className="text-[11px] [@media(max-height:520px)]:text-[10px] font-medium truncate opacity-90">
                    {ch.title.split('·')[1]?.trim() ?? ch.subtitle}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Primary CTAs for Portrait & Tall Desktop */}
          <div
            className={`mt-4 sm:mt-5 ${
              landscapeRotated
                ? 'hidden'
                : 'flex [@media(max-height:520px)]:hidden'
            } flex-wrap items-center gap-2.5 sm:gap-3`}
          >
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart();
              }}
              className="font-souls min-h-[46px] px-6 sm:px-7 py-3 text-sm sm:text-base font-bold tracking-widest uppercase rounded-sm border-2 border-[#d49642] bg-[#2a1714]/95 text-[#ffe8c2] hover:bg-[#3d1f19] hover:border-[#f5bd67] active:scale-[0.98] transition-all cursor-pointer shadow-[0_8px_28px_rgba(0,0,0,0.75)]"
            >
              Bước Vào Thánh Điện
            </button>
            <button
              type="button"
              data-testid="open-solo-button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSolo();
              }}
              className={`font-souls min-h-[46px] px-4 py-3 text-xs sm:text-sm font-bold tracking-wider uppercase rounded-sm border active:scale-[0.98] transition-all cursor-pointer flex items-center gap-2 ${
                isOnline
                  ? 'border-[#56c8ff]/85 bg-[#102430]/95 text-[#d9f6ff] hover:bg-[#173344] hover:border-[#8ee0ff]'
                  : 'border-[#6e5638]/80 bg-[#1a1519]/90 text-[#b8ab98] hover:border-[#c99346]'
              }`}
            >
              {isOnline ? (
                <Swords className="w-4 h-4 text-[#56c8ff]" />
              ) : (
                <WifiOff className="w-4 h-4 text-[#f0ba52]" />
              )}
              {isOnline ? 'Solo 1vs1 Online' : 'Solo 1vs1 (Cần Mạng)'}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenShop();
              }}
              className="font-souls min-h-[46px] px-4 py-3 text-xs sm:text-sm font-bold tracking-wider uppercase rounded-sm border border-[#b5843b] bg-[#1e1512]/92 text-[#ffd98e] hover:bg-[#2d1f18] hover:border-[#f5bd67] active:scale-[0.98] transition-all cursor-pointer flex items-center gap-2"
            >
              <ShoppingBag className="w-4 h-4" />
              Cửa Hàng Vũ Khí
            </button>
            <button
              type="button"
              data-testid="menu-download-game-button"
              onClick={(e) => {
                e.currentTarget.blur();
                setDownloadModalOpen(true);
              }}
              className="font-souls min-h-[46px] px-4 py-3 text-xs sm:text-sm font-bold tracking-wider uppercase rounded-sm border border-[#5f8266] bg-[#111b15]/92 text-[#c9f0d0] hover:bg-[#192920] hover:border-[#8cd499] active:scale-[0.98] transition-all cursor-pointer flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Tải Game Về Máy
            </button>
          </div>
        </div>
      </div>

      {/* Flat Borderless Single Control Hint Line */}
      <div className="relative z-10 text-center text-[10px] sm:text-xs tracking-wider text-[#a69a8a] hud-text-shadow shrink-0 [@media(max-height:520px)]:pt-1">
        <span className="hidden md:inline [@media(max-height:520px)]:hidden">
          WASD Di chuyển · Space Né · C Nhảy (Nhảy + Đánh: Chém Từ Trên Xuống) · Trái/J Tấn Công · Phải/K Đòn Nặng · Shift/L Đỡ &amp; Phản Đòn · Tab/Q Khóa · R Hồi Máu
        </span>
        <span className="md:hidden [@media(max-height:520px)]:inline">
          Cần ảo trái Di chuyển · Vuốt phải Camera · Chạm nút để Nhảy, Né, Đánh &amp; Phản Đòn
        </span>
      </div>

      <DownloadGameModal
        open={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
      />
    </div>
  );
};

