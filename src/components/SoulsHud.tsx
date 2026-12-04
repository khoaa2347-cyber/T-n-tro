import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  LogOut,
  Maximize2,
  Minimize2,
  Pause,
  Settings,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { CombatTextEvent, HudSnapshot, WeaponSkinId } from '../game/types';
import { WEAPON_SKIN_CATALOG, WEAPON_SKIN_ORDER } from '../game/weaponShop';

export interface ProjectedCombatText extends CombatTextEvent {
  screenX: number;
  screenY: number;
  visible: boolean;
}

interface SoulsHudProps {
  hud: HudSnapshot;
  combatTexts: ProjectedCombatText[];
  isMuted: boolean;
  isFullscreen: boolean;
  touchEnabled: boolean;
  landscapeRotated?: boolean;
  showRotateControl?: boolean;
  topUtilityScale: number;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onToggleLandscapeRotate?: () => void;
  onToggleTouchControls: () => void;
  onOpenSettings: () => void;
  onPause: () => void;
  onQteMash?: () => void;
  onSkipCutscene?: () => void;
  onSwitchTestSkin?: (skinId: WeaponSkinId) => void;
  onExitSkinTest?: () => void;
}

export const SoulsHud: React.FC<SoulsHudProps> = ({
  hud,
  combatTexts,
  isMuted,
  isFullscreen,
  touchEnabled,
  landscapeRotated = false,
  showRotateControl = false,
  topUtilityScale,
  onToggleMute,
  onToggleFullscreen,
  onToggleLandscapeRotate,
  onToggleTouchControls,
  onOpenSettings,
  onPause,
  onQteMash,
  onSkipCutscene,
  onSwitchTestSkin,
  onExitSkinTest,
}) => {
  const [skinDrawerOpen, setSkinDrawerOpen] = useState(false);

  useEffect(() => {
    if (!hud.isSkinTestMode) {
      setSkinDrawerOpen(false);
    }
  }, [hud.isSkinTestMode]);

  if (hud.cutscene?.active) {
    const pct = Math.max(0, Math.min(100, Math.round(hud.cutscene.progress * 100)));
    return (
      <div
        data-testid="boss-cutscene-overlay"
        className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between overflow-hidden"
      >
        {/* Top Letterbox Bar */}
        <div className="w-full min-h-[44px] sm:min-h-[64px] pt-[var(--app-safe-top)] bg-[#070609]/95 border-b border-[#8f6c3d]/45 flex items-center justify-between pl-[max(1rem,var(--app-safe-left))] pr-[max(1rem,var(--app-safe-right))] sm:px-8">
          <span className="font-souls text-[11px] sm:text-sm font-bold tracking-[0.2em] uppercase text-[#e6c387] hud-text-shadow">
            {hud.chapterTitle}
          </span>
          <span className="text-[10px] sm:text-xs tracking-[0.18em] uppercase text-[#a3947e] tabular-nums">
            HOẠT CẢNH TRÙM CUỐI
          </span>
        </div>

        {/* Bottom Letterbox Bar with Boss Title, Vietnamese Subtitle & Skip Control */}
        <div className="w-full bg-[#070609]/95 border-t border-[#8f6c3d]/45 pl-[max(1rem,var(--app-safe-left))] pr-[max(1rem,var(--app-safe-right))] pt-3 pb-[max(0.75rem,var(--app-safe-bottom))] sm:px-8 sm:py-4 pointer-events-auto">
          <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-4">
            <div className="flex-1 min-w-0 text-center sm:text-left">
              <p className="font-souls text-xs sm:text-base font-bold tracking-[0.16em] uppercase text-[#ffd894] hud-text-shadow truncate">
                {hud.cutscene.title}
              </p>
              <p
                data-testid="cutscene-subtitle"
                className="text-xs sm:text-sm text-[#e8decb] mt-0.5 leading-snug"
              >
                {hud.cutscene.subtitle}
              </p>
              <div className="mt-2 h-0.5 w-full max-w-md mx-auto sm:mx-0 bg-[#2b2219] overflow-hidden">
                <div
                  className="h-full bg-[#d49642] transition-[width] duration-75"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              data-testid="cutscene-skip-btn"
              aria-label="Bỏ qua hoạt cảnh"
              onClick={(e) => {
                e.currentTarget.blur();
                onSkipCutscene?.();
              }}
              className="shrink-0 px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-sm border border-[#c99346] bg-[#1e1510] hover:bg-[#312117] text-[#ffe2ae] font-souls text-[11px] sm:text-xs font-bold tracking-[0.14em] uppercase transition-colors cursor-pointer"
            >
              BỎ QUA [SPACE]
            </button>
          </div>
        </div>
      </div>
    );
  }

  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const ghostHpPct = Math.max(hpPct, Math.min(100, (hud.ghostHp / hud.maxHp) * 100));
  const stamPct = Math.max(0, Math.min(100, (hud.stamina / hud.maxStamina) * 100));
  const ghostStamPct = Math.max(
    stamPct,
    Math.min(100, (hud.ghostStamina / hud.maxStamina) * 100),
  );
  const poisePct = Math.max(0, Math.min(100, (hud.poise / Math.max(1, hud.maxPoise)) * 100));
  const ghostPoisePct = Math.max(
    poisePct,
    Math.min(100, (hud.ghostPoise / Math.max(1, hud.maxPoise)) * 100),
  );
  const lowPoise = hud.poise > 0 && hud.poise <= hud.maxPoise * 0.35;
  const lowHp = hud.hp > 0 && hud.hp <= hud.maxHp * 0.28;

  const bossHpPct = hud.activeBoss
    ? Math.max(0, Math.min(100, (hud.activeBoss.hp / hud.activeBoss.maxHp) * 100))
    : 0;
  const bossGhostPct = hud.activeBoss
    ? Math.max(bossHpPct, Math.min(100, (hud.activeBoss.ghostHp / hud.activeBoss.maxHp) * 100))
    : 0;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none overflow-hidden">
      {/* Critical Low-HP Peripheral Vignette */}
      {lowHp && (
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-300"
          style={{
            background:
              'radial-gradient(circle at center, rgba(0,0,0,0) 56%, rgba(140,18,18,0.42) 100%)',
          }}
        />
      )}

      {/* Parry Success Screen-Wide Bloom Flash & Shockwave Distortion Overlay */}
      {hud.parryFlashActive && (hud.parryFlashSeq ?? 0) > 0 && (() => {
        const isBreak = hud.parryFlashKind === 'stance_break';
        return (
          <div
            key={`parry-fx-${hud.parryFlashSeq}`}
            data-testid="parry-success-overlay"
            data-parry-kind={hud.parryFlashKind ?? 'parry'}
            data-parry-seq={hud.parryFlashSeq}
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none overflow-hidden"
          >
            {/* Subtle Screen-Wide Radial Bloom Flash */}
            <div
              className="absolute inset-0 animate-parry-bloom"
              style={{
                background: isBreak
                  ? 'radial-gradient(circle at 50% 48%, rgba(255, 246, 206, 0.36) 0%, rgba(255, 198, 78, 0.24) 28%, rgba(226, 94, 42, 0.11) 60%, rgba(0, 0, 0, 0) 88%)'
                  : 'radial-gradient(circle at 50% 48%, rgba(255, 244, 210, 0.28) 0%, rgba(255, 208, 102, 0.18) 26%, rgba(208, 146, 54, 0.06) 56%, rgba(0, 0, 0, 0) 84%)',
              }}
            />

            {/* Peripheral Edge Rim Flare */}
            <div
              className="absolute inset-0 animate-parry-edge"
              style={{
                boxShadow: isBreak
                  ? 'inset 0 0 72px rgba(255, 178, 66, 0.46), inset 0 0 22px rgba(255, 240, 186, 0.52)'
                  : 'inset 0 0 56px rgba(255, 208, 98, 0.34), inset 0 0 16px rgba(255, 244, 208, 0.42)',
              }}
            />

            {/* Concentric Shockwave Distortion Ring */}
            <div
              className="absolute left-1/2 top-[48%] w-[44vmin] h-[44vmin] rounded-full animate-parry-ring"
              style={{
                border: isBreak
                  ? '2px solid rgba(255, 224, 132, 0.78)'
                  : '1.5px solid rgba(255, 232, 168, 0.65)',
                boxShadow: isBreak
                  ? '0 0 28px rgba(255, 186, 68, 0.55), inset 0 0 18px rgba(255, 240, 192, 0.35)'
                  : '0 0 20px rgba(255, 202, 92, 0.42), inset 0 0 12px rgba(255, 244, 212, 0.28)',
              }}
            />
            <div
              className="absolute left-1/2 top-[48%] w-[32vmin] h-[32vmin] rounded-full animate-parry-ring"
              style={{
                border: '1px solid rgba(255, 248, 224, 0.55)',
              }}
            />

            {/* Horizontal Metallic Anamorphic Spark Streak */}
            <div
              className="absolute left-1/2 top-[48%] w-[62vw] max-w-[540px] h-[2px] animate-parry-streak"
              style={{
                background:
                  'linear-gradient(90deg, rgba(255,244,200,0) 0%, rgba(255,222,128,0.7) 26%, rgba(255,252,235,0.95) 50%, rgba(255,222,128,0.7) 74%, rgba(255,244,200,0) 100%)',
                boxShadow: '0 0 14px rgba(255, 214, 112, 0.8)',
              }}
            />
          </div>
        );
      })()}

      {/* Top Perimeter Row */}
      <div className="relative flex items-start justify-between pl-[max(0.625rem,var(--app-safe-left))] pr-[max(0.625rem,var(--app-safe-right))] pt-[max(0.625rem,var(--app-safe-top))] pb-2.5 sm:pl-[max(1.25rem,var(--app-safe-left))] sm:pr-[max(1.25rem,var(--app-safe-right))] sm:pt-[max(1.25rem,var(--app-safe-top))] sm:pb-5 gap-2 sm:gap-3">
        {/* Top-Left Player Vitality, Stamina, Poise & Estus Flask Cluster */}
        <div className="flex items-start gap-1.5 sm:gap-3 flex-1 min-w-0">
          {/* Code-Authored Flask / Crest Icon */}
          <div className="relative flex flex-col items-center shrink-0">
            <div className="w-8 h-8 sm:w-12 sm:h-12 rounded-sm border border-[#8f6c3d] bg-[#161218]/90 flex items-center justify-center shadow-[0_4px_14px_rgba(0,0,0,0.8)]">
              <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-7 sm:h-7" aria-hidden="true">
                <path
                  d="M9 3h6v2l-1.5 2.2 3.8 5.2a4.5 4.5 0 0 1-3.6 7.1H10.3a4.5 4.5 0 0 1-3.6-7.1l3.8-5.2L9 5V3z"
                  fill="#1f1714"
                  stroke="#d9a152"
                  strokeWidth="1.5"
                />
                <path
                  d="M8.5 14.5h7a3 3 0 0 1-2.4 3.8h-2.2a3 3 0 0 1-2.4-3.8z"
                  fill={hud.flasks > 0 ? '#f08c2b' : '#3b3330'}
                />
              </svg>
            </div>
            <span className="mt-0.5 text-[10px] sm:text-[11px] font-bold tabular-nums text-[#ffd89b] hud-text-shadow">
              {hud.flasks}/{hud.maxFlasks}
            </span>
          </div>

          {/* Vitality, Stamina & Poise Bars */}
          <div className="flex flex-col gap-1 sm:gap-1.5 flex-1 min-w-0 max-w-[208px] sm:max-w-[240px] md:max-w-[290px]">
            {/* HP Bar */}
            <div>
              <div className="flex items-baseline justify-between text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase text-[#dfd3be] hud-text-shadow mb-0.5">
                <span>Sinh Lực</span>
                <span className="tabular-nums">
                  {hud.hp}/{hud.maxHp}
                </span>
              </div>
              <div className="relative h-2.5 sm:h-3.5 w-full bg-[#120d10]/90 border border-[#6e5638]/80 overflow-hidden shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
                <div
                  className="absolute inset-y-0 left-0 bg-[#d99536] transition-[width] duration-300 ease-out"
                  style={{ width: `${ghostHpPct}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-[#9c1c22] transition-[width] duration-150 ease-out"
                  style={{ width: `${hpPct}%` }}
                />
                <div className="absolute inset-x-0 top-0 h-[1px] bg-[#ff8f8f]/35" />
              </div>
            </div>

            {/* Stamina Bar */}
            <div
              data-testid="player-stamina-bar"
              data-stamina-warning={hud.staminaWarning ? 'true' : 'false'}
              data-stamina-warning-count={hud.staminaWarningCount}
            >
              <div
                key={hud.staminaWarning ? `warn-${hud.staminaWarningCount}` : 'idle'}
                className={`relative h-2 sm:h-2.5 w-[96%] overflow-hidden border transition-colors ${
                  hud.staminaWarning
                    ? 'animate-stamina-warning border-[#ff4a4a] bg-[#5e1014]/95'
                    : 'bg-[#120d10]/90 border-[#544632]/80 shadow-[0_2px_8px_rgba(0,0,0,0.85)]'
                }`}
              >
                <div
                  className="absolute inset-y-0 left-0 bg-[#b8ad6b] transition-[width] duration-300 ease-out"
                  style={{ width: `${ghostStamPct}%` }}
                />
                <div
                  className={`absolute inset-y-0 left-0 transition-[width,background-color] duration-150 ease-out ${
                    hud.staminaWarning ? 'bg-[#e33939]' : 'bg-[#4b8040]'
                  }`}
                  style={{ width: `${stamPct}%` }}
                />
                {hud.staminaWarning && (
                  <div
                    className="absolute inset-0 pointer-events-none bg-[#ff3b3b]"
                    style={{ opacity: Math.max(0.18, hud.staminaWarningRatio * 0.65) }}
                  />
                )}
              </div>
            </div>

            {/* Poise / Stance Bar directly underneath Stamina */}
            <div data-testid="player-poise-bar">
              <div className="flex items-baseline justify-between w-[76%] text-[9px] sm:text-[10px] font-semibold tracking-wider uppercase text-[#d9c496] hud-text-shadow mb-0.5">
                <span>Tư Thế</span>
                <span className="tabular-nums">
                  {hud.poise}/{hud.maxPoise}
                </span>
              </div>
              <div className="relative h-1.5 sm:h-2 w-[76%] bg-[#120d10]/90 border border-[#6e5a38]/80 overflow-hidden shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
                <div
                  className="absolute inset-y-0 left-0 bg-[#ffe3a3] transition-[width] duration-300 ease-out"
                  style={{ width: `${ghostPoisePct}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 transition-[width,background-color] duration-150 ease-out"
                  style={{
                    width: `${poisePct}%`,
                    backgroundColor: lowPoise ? '#e86f2c' : '#d49d3b',
                  }}
                />
              </div>
            </div>

            {/* Chapter, Stage & Souls Counter (or Solo 1vs1 Room Badge) */}
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] sm:text-xs text-[#c7b89c] hud-text-shadow mt-0.5">
              {hud.soloMatch?.active ? (
                <>
                  <span className="tabular-nums font-semibold text-[#ffe099]">
                    SOLO 1VS1 · PHÒNG {hud.soloMatch.roomCode}
                  </span>
                </>
              ) : hud.isSkinTestMode ? (
                <>
                  <span className="tabular-nums font-semibold text-[#ffd98e]">
                    <span className="md:hidden">THỬ SKIN</span>
                    <span className="hidden md:inline">PHÒNG THỬ SKIN · KHÔNG LƯU ĐIỂM</span>
                  </span>
                </>
              ) : (
                <>
                  <span className="tabular-nums font-semibold">
                    CHƯƠNG {hud.chapter}/{hud.totalChapters} · MÀN {hud.wave}/{hud.totalWaves}
                  </span>
                  <span className="text-[#7d6d58]">•</span>
                  <span className="tabular-nums text-[#f0ba65] font-semibold">
                    {hud.souls.toLocaleString('vi-VN')} Tro Hồn
                  </span>
                </>
              )}
              <span className="hidden md:inline text-[#7d6d58]">•</span>
              <span className="hidden md:inline text-[#d9c496] font-medium">
                {hud.equippedWeapon === 'dual_blades'
                  ? 'Song Đao'
                  : hud.equippedWeapon === 'dagger'
                    ? 'Dao Găm'
                    : hud.equippedWeapon === 'greathammer'
                      ? 'Búa Trảm'
                      : hud.equippedWeapon === 'bow'
                        ? 'Cung Săn'
                        : hud.equippedWeapon === 'spear'
                          ? 'Trường Thương'
                          : 'Trường Kiếm'}
              </span>
            </div>

            {hud.equippedWeapon === 'dagger' && (
              <div
                data-testid="hud-dagger-buff"
                className={`inline-flex items-center self-start px-1.5 py-0.5 mt-0.5 rounded-sm border text-[9px] sm:text-[10px] font-semibold tracking-wider uppercase hud-text-shadow ${
                  hud.daggerSpeedBuffTimer > 0
                    ? 'border-[#b87aff]/90 bg-[#251238]/90 text-[#ebd4ff]'
                    : 'border-[#7a6199]/65 bg-[#161020]/85 text-[#cab8e0]'
                }`}
              >
                {hud.daggerSpeedBuffTimer > 0
                  ? `Dao Găm · Tốc Đánh x1.6 (${hud.daggerSpeedBuffTimer.toFixed(1)}s)`
                  : `Dao Găm · Né ${hud.daggerDodgeStacks}/3 (+60% Tốc)`}
              </div>
            )}

            {hud.environmentEffect && (
              <div
                data-testid="hud-env-effect"
                className={`inline-flex items-center self-start px-1.5 py-0.5 mt-0.5 rounded-sm border text-[9px] sm:text-[10px] font-semibold tracking-wider uppercase hud-text-shadow ${
                  hud.chapter === 2
                    ? 'border-[#54b8ff]/70 bg-[#0d1c29]/85 text-[#a6e1ff]'
                    : hud.chapter === 3
                      ? 'border-[#ff6b2b]/75 bg-[#29110a]/85 text-[#ffb47a]'
                      : hud.chapter === 6
                        ? 'border-[#a875ff]/75 bg-[#19112b]/85 text-[#dfd0ff]'
                        : 'border-[#55a84f]/75 bg-[#0f1f11]/85 text-[#a9f09e]'
                }`}
              >
                {hud.environmentEffect}
              </div>
            )}
          </div>
        </div>

        {/* Top-Right Compact Utility Icons */}
        <div
          data-testid="top-utility-cluster"
          style={{ transform: `scale(${topUtilityScale})` }}
          className="flex flex-wrap sm:flex-nowrap items-center justify-end gap-1 sm:gap-2 max-w-[96px] sm:max-w-none pointer-events-auto shrink-0 origin-top-right"
        >
          <button
            type="button"
            tabIndex={-1}
            aria-label="Cài đặt giao diện"
            title="Cài đặt"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenSettings();
            }}
            className="flex items-center justify-center w-7 h-7 sm:w-10 sm:h-10 rounded-sm border border-[#5c4a35]/70 bg-[#141117]/85 text-[#bfb29d] hover:border-[#c99346] hover:text-[#fff0d4] transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={touchEnabled ? 'Ẩn nút cảm ứng' : 'Hiện nút cảm ứng'}
            title={touchEnabled ? 'Ẩn nút cảm ứng' : 'Hiện nút cảm ứng'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleTouchControls();
            }}
            className={`flex items-center justify-center w-7 h-7 sm:w-10 sm:h-10 rounded-sm border transition-colors cursor-pointer ${
              touchEnabled
                ? 'border-[#d49642] bg-[#2a1b14]/90 text-[#ffdba3]'
                : 'border-[#5c4a35]/70 bg-[#141117]/85 text-[#bfb29d] hover:border-[#c99346]'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
          </button>

          {showRotateControl && onToggleLandscapeRotate && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="toggle-rotate-hud-button"
              aria-label={landscapeRotated ? 'Xoay về màn hình dọc' : 'Xoay ngang màn hình'}
              title={landscapeRotated ? 'Xoay dọc' : 'Xoay ngang'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleLandscapeRotate();
              }}
              className={`flex items-center justify-center w-7 h-7 sm:w-10 sm:h-10 rounded-sm border transition-colors cursor-pointer ${
                landscapeRotated
                  ? 'border-[#56c8ff] bg-[#102430]/95 text-[#d9f6ff]'
                  : 'border-[#5c4a35]/70 bg-[#141117]/85 text-[#bfb29d] hover:border-[#c99346] hover:text-[#fff0d4]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            </button>
          )}

          <button
            type="button"
            tabIndex={-1}
            data-testid="toggle-fullscreen-hud-button"
            aria-label={isFullscreen ? 'Thu nhỏ màn hình' : 'Toàn màn hình'}
            title="Toàn màn hình"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleFullscreen();
            }}
            className={`flex items-center justify-center w-7 h-7 sm:w-10 sm:h-10 rounded-sm border transition-colors cursor-pointer ${
              isFullscreen
                ? 'border-[#d49642] bg-[#2a1b14]/90 text-[#ffe3b0]'
                : 'border-[#5c4a35]/70 bg-[#141117]/85 text-[#bfb29d] hover:border-[#c99346] hover:text-[#fff0d4]'
            }`}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={isMuted ? 'Bật âm thanh [M]' : 'Tắt âm thanh [M]'}
            title="Âm thanh [M]"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="flex items-center justify-center w-7 h-7 sm:w-10 sm:h-10 rounded-sm border border-[#5c4a35]/70 bg-[#141117]/85 text-[#bfb29d] hover:border-[#c99346] hover:text-[#fff0d4] transition-colors cursor-pointer"
          >
            {isMuted ? (
              <VolumeX className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Tạm dừng [Esc]"
            title="Tạm dừng [Esc]"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="flex items-center justify-center w-7 h-7 sm:w-10 sm:h-10 rounded-sm border border-[#5c4a35]/70 bg-[#141117]/85 text-[#bfb29d] hover:border-[#c99346] hover:text-[#fff0d4] transition-colors cursor-pointer"
          >
            <Pause className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
          </button>
        </div>
      </div>

      {/* Wave / Area Title Banner */}
      {hud.waveBannerTimer > 0 && (
        <div className="absolute top-[33%] md:top-[28%] lg:top-[24%] [@media(max-height:520px)]:top-[40%] inset-x-0 flex flex-col items-center pointer-events-none px-4">
          <div className="h-[1px] w-48 sm:w-96 bg-[#c99346]/60 mb-1.5" />
          <p className="font-souls text-sm sm:text-xl lg:text-2xl [@media(max-height:520px)]:text-sm max-w-4xl font-bold tracking-[0.14em] text-[#f5e7ce] hud-text-shadow text-center uppercase">
            {hud.waveBanner}
          </p>
          <div className="h-[1px] w-48 sm:w-96 bg-[#c99346]/60 mt-1.5" />
        </div>
      )}

      {/* Riposte / Action Cue Callout */}
      {(hud.canRiposte || hud.actionCue) && (
        <div className="absolute top-[44%] sm:top-[32%] inset-x-0 flex justify-center pointer-events-none px-4">
          <span className="font-souls px-4 py-1 text-xs sm:text-sm font-bold tracking-widest uppercase bg-[#1a100c]/85 border border-[#e39c44]/80 text-[#ffd98e] shadow-[0_4px_14px_rgba(0,0,0,0.85)]">
            {hud.canRiposte ? 'ĐỊCH MẤT THẾ — CHÉM NGAY ĐỂ CHÍ MẠNG!' : hud.actionCue}
          </span>
        </div>
      )}

      {/* Bow Charge Progress & Damage Gauge */}
      {hud.equippedWeapon === 'bow' && hud.bowChargeRatio > 0 && (
        <div
          data-testid="bow-charge-bar"
          className="absolute top-[55%] left-1/2 -translate-x-1/2 w-44 sm:w-56 pointer-events-none"
        >
          <div className="px-2.5 py-1.5 border border-[#84ad58]/85 bg-[#12160e]/90 shadow-[0_4px_16px_rgba(0,0,0,0.88)]">
            <div className="flex items-center justify-between text-[10px] sm:text-xs font-bold tracking-wider uppercase text-[#e4f5c6] mb-1">
              <span>Tụ Lực Cung</span>
              <span className="tabular-nums text-[#ffd666]">
                {hud.bowChargeDamage} DMG
              </span>
            </div>
            <div className="relative h-2 w-full bg-[#090d07] border border-[#567339] overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 transition-[width] duration-75"
                style={{
                  width: `${Math.round(hud.bowChargeRatio * 100)}%`,
                  background:
                    hud.bowChargeRatio >= 0.98
                      ? 'linear-gradient(90deg, #9ce043 0%, #ffd646 100%)'
                      : 'linear-gradient(90deg, #4b8f29 0%, #96d945 100%)',
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Lock-On Reticle projected in 3D space with Outer Poise Gauge Ring */}
      {hud.lockedTarget && hud.lockedTarget.visible && (() => {
        const lt = hud.lockedTarget;
        const maxPoise = Math.max(1, lt.maxPoise);
        const poiseRatio = Math.max(0, Math.min(1, lt.poise / maxPoise));
        const r = 16;
        const circ = 2 * Math.PI * r;
        const dashOffset = circ * (1 - poiseRatio);
        return (
          <div
            data-testid="lock-on-reticle"
            data-poise={`${lt.poise}/${lt.maxPoise}`}
            data-poise-ratio={poiseRatio.toFixed(3)}
            className="absolute pointer-events-none -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${lt.screenX}px`,
              top: `${lt.screenY}px`,
            }}
          >
            <svg viewBox="0 0 40 40" className="w-11 h-11" aria-hidden="true">
              {/* Base full white outer ring (completely white when enemy has 0 poise) */}
              <circle
                cx="20"
                cy="20"
                r={r}
                fill="none"
                stroke="#ffffff"
                strokeWidth="3"
                strokeOpacity="0.95"
              />
              {/* Yellow poise arc (complete circle when full poise, shrinks as poise drops) */}
              {poiseRatio > 0 && (
                <circle
                  cx="20"
                  cy="20"
                  r={r}
                  fill="none"
                  stroke="#ffd43b"
                  strokeWidth="3"
                  strokeDasharray={circ}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="butt"
                  transform="rotate(-90 20 20)"
                />
              )}
              {/* Inner targeting diamond & center dot */}
              <polygon
                points="20,10.5 29.5,20 20,29.5 10.5,20"
                fill="none"
                stroke={poiseRatio <= 0 || lt.stanceBroken ? '#ffffff' : '#ffe89c'}
                strokeWidth="1.4"
                strokeOpacity="0.85"
              />
              <circle
                cx="20"
                cy="20"
                r="3.1"
                fill={lt.stanceBroken || poiseRatio <= 0 ? '#ff5a1f' : '#ffffff'}
              />
            </svg>
          </div>
        );
      })()}

      {/* World-Projected Floating Combat Numbers */}
      {combatTexts.map(
        (ct) =>
          ct.visible && (
            <div
              key={ct.id}
              className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none font-souls font-bold tabular-nums hud-text-shadow whitespace-nowrap"
              style={{
                left: `${ct.screenX}px`,
                top: `${ct.screenY - (1.05 - ct.ttl) * 42}px`,
                opacity: Math.min(1, ct.ttl * 1.8),
                color:
                  ct.kind === 'crit' || ct.kind === 'parry'
                    ? '#ffd666'
                    : ct.kind === 'player_hit'
                      ? '#ff5a5a'
                      : ct.kind === 'heal'
                        ? '#7ee081'
                        : ct.kind === 'blocked'
                          ? '#a8c2e0'
                          : '#f5ebdc',
                fontSize:
                  ct.kind === 'crit' || ct.kind === 'parry' ? '1.15rem' : '0.95rem',
              }}
            >
              {ct.text}
            </div>
          ),
      )}

      {/* Boss Grab / Blade Clash QTE Minigame Bar */}
      {hud.qte && hud.qte.active && (() => {
        const isClash = hud.qte.mode === 'clash';
        const pct = Math.max(
          0,
          Math.min(100, (hud.qte.progress / Math.max(1, hud.qte.maxProgress)) * 100),
        );
        return (
          <div
            data-testid="qte-minigame-bar"
            data-qte-mode={hud.qte.mode}
            className={`absolute left-1/2 -translate-x-1/2 z-30 transition-all ${
              touchEnabled
                ? 'top-[22%] sm:top-[20%] w-[min(360px,84vw)] pointer-events-none'
                : 'bottom-24 sm:bottom-28 w-[min(480px,90vw)] pointer-events-auto'
            }`}
          >
            <div
              className={`px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-sm border-2 shadow-[0_8px_28px_rgba(0,0,0,0.92)] ${
                isClash
                  ? 'border-[#ffca58]/95 bg-[#1b120b]/95'
                  : 'border-[#a8e03c]/90 bg-[#11170e]/95'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span
                  className={`font-souls text-[11px] sm:text-xs font-bold tracking-widest uppercase hud-text-shadow ${
                    isClash ? 'text-[#ffd978]' : 'text-[#d8ff8a]'
                  }`}
                >
                  {hud.qte.promptLabel}
                </span>
                <span
                  className={`text-xs sm:text-sm font-bold tabular-nums shrink-0 ${
                    hud.qte.timeLeft <= 2.0 ? 'text-[#ff6a4a]' : 'text-[#ffe699]'
                  }`}
                >
                  {hud.qte.timeLeft.toFixed(1)}s
                </span>
              </div>

              {/* QTE Progress Fill Bar */}
              <div
                className={`relative h-4 sm:h-5 w-full overflow-hidden border ${
                  isClash
                    ? 'bg-[#120b06] border-[#a8772b]'
                    : 'bg-[#090d07] border-[#6e8c3a]'
                } ${touchEnabled ? 'mb-1' : 'mb-2.5'}`}
              >
                <div
                  className="absolute inset-y-0 left-0 transition-[width] duration-75"
                  style={{
                    width: `${pct}%`,
                    background: isClash
                      ? 'linear-gradient(90deg, #b84b18 0%, #f09e2b 58%, #ffe57a 100%)'
                      : 'linear-gradient(90deg, #4b8f29 0%, #86d938 65%, #ffe066 100%)',
                  }}
                />
                <div className="relative z-10 h-full flex items-center justify-center text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-[#fff9ea] hud-text-shadow tabular-nums">
                  {Math.round(pct)}%
                </div>
              </div>

              {touchEnabled ? (
                <p
                  data-testid="qte-mobile-hint"
                  className="text-center text-[10px] sm:text-xs font-bold tracking-wider uppercase text-[#ffe49e] hud-text-shadow"
                >
                  CHẠM LIÊN TỤC NÚT ĐÁNH THƯỜNG ĐANG NHẤP NHÁY!
                </p>
              ) : (
                <button
                  type="button"
                  data-testid="qte-mash-button"
                  aria-label="Nhấp liên tục phím E hoặc Chuột trái để giằng co"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.currentTarget.blur();
                    onQteMash?.();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.currentTarget.blur();
                    if (e.detail === 0) {
                      onQteMash?.();
                    }
                  }}
                  className={`w-full py-2 px-3 rounded-sm border flex items-center justify-center gap-3 active:scale-[0.98] font-souls text-xs sm:text-sm font-bold tracking-wider uppercase transition-all cursor-pointer ${
                    isClash
                      ? 'border-[#ffc857] bg-[#362010] hover:bg-[#4b2c15] text-[#fff1cc]'
                      : 'border-[#b4eb4b] bg-[#233817] hover:bg-[#314f20] text-[#f3ffe0]'
                  }`}
                >
                  {/* Blinking E Key Icon */}
                  <span
                    data-testid="qte-pc-key-e"
                    className="animate-qte-key inline-flex items-center justify-center w-8 h-8 rounded-sm border-2 border-[#ffe28a] bg-[#1b120b] text-[#ffe699] font-sans text-sm font-extrabold shadow-[0_2px_0_#946b28]"
                  >
                    E
                  </span>

                  <span className="text-[11px] sm:text-xs tracking-widest">
                    NHẤP LIÊN TỤC PHÍM E HOẶC CHUỘT TRÁI
                  </span>

                  {/* Blinking Left Mouse Click SVG Icon */}
                  <span
                    data-testid="qte-pc-left-mouse"
                    className="animate-qte-key inline-flex items-center justify-center w-8 h-8 rounded-sm border border-[#ffe28a]/80 bg-[#1b120b]"
                    aria-hidden="true"
                  >
                    <svg viewBox="0 0 24 28" className="w-5 h-6">
                      <rect
                        x="4"
                        y="2"
                        width="16"
                        height="24"
                        rx="8"
                        fill="#1d1814"
                        stroke="#ffe28a"
                        strokeWidth="1.8"
                      />
                      <path d="M12 2.5 H5.5 A7 7 0 0 0 4.5 9 V12 H12 Z" fill="#ffb83b" />
                      <line x1="12" y1="2.5" x2="12" y2="12" stroke="#ffe28a" strokeWidth="1.5" />
                      <line x1="4.5" y1="12" x2="19.5" y2="12" stroke="#ffe28a" strokeWidth="1.4" />
                    </svg>
                  </span>
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* Boss Health Bar (Bottom Center in landscape/desktop, upper-center in portrait mobile with touch controls) */}
      {hud.activeBoss && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none transition-all ${
            touchEnabled && !landscapeRotated
              ? 'top-[13%] sm:top-auto sm:bottom-5 w-[88vw] sm:w-[min(520px,54vw)]'
              : touchEnabled
                ? 'bottom-4 w-[min(460px,54%)]'
                : 'bottom-5 sm:bottom-7 w-[min(640px,88vw)]'
          }`}
        >
          <div className="flex items-baseline justify-between mb-1 px-0.5">
            <div className="flex items-baseline gap-2">
              <span className="text-[10px] font-bold tracking-widest uppercase px-1.5 py-0.5 border border-[#8f6c3d]/70 bg-[#1a1216]/90 text-[#f0ba65]">
                {hud.activeBoss.kind === 'boss' ? 'BOSS CHÍNH' : 'BOSS PHỤ'}
              </span>
              <span className="font-souls text-xs sm:text-base font-bold tracking-widest text-[#f2e2c4] hud-text-shadow">
                {hud.activeBoss.name}
              </span>
              <span className="hidden sm:inline text-[11px] tracking-wider uppercase text-[#c99b5b] hud-text-shadow">
                {hud.activeBoss.title}
                {hud.activeBoss.phase === 2 ? ' · GIAI ĐOẠN II' : ''}
              </span>
            </div>
            <span className="text-[11px] sm:text-xs font-semibold tabular-nums text-[#e6d6bc] hud-text-shadow">
              {hud.activeBoss.hp}
            </span>
          </div>
          <div className="relative h-3 sm:h-3.5 w-full bg-[#120b0e]/92 border border-[#8f6c3d] overflow-hidden shadow-[0_4px_16px_rgba(0,0,0,0.9)]">
            <div
              className="absolute inset-y-0 left-0 bg-[#e09d38] transition-[width] duration-300 ease-out"
              style={{ width: `${bossGhostPct}%` }}
            />
            <div
              className="absolute inset-y-0 left-0 transition-[width,background-color] duration-150 ease-out"
              style={{
                width: `${bossHpPct}%`,
                backgroundColor: hud.activeBoss.phase === 2 ? '#c42716' : '#96191f',
              }}
            />
          </div>
        </div>
      )}
      {/* Solo 1vs1 Opponent Health Bar */}
      {hud.soloMatch?.active && (
        <div
          data-testid="solo-opponent-hud"
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none transition-all ${
            touchEnabled && !landscapeRotated
              ? 'top-[13%] sm:top-auto sm:bottom-5 w-[88vw] sm:w-[min(520px,54vw)]'
              : touchEnabled
                ? 'bottom-4 w-[min(460px,54%)]'
                : 'bottom-5 sm:bottom-7 w-[min(640px,88vw)]'
          }`}
        >
          <div className="flex items-baseline justify-between mb-1 px-0.5">
            <div className="flex items-baseline gap-2">
              <span className="text-[10px] font-bold tracking-widest uppercase px-1.5 py-0.5 border border-[#4a9cc2]/80 bg-[#0e1c26]/95 text-[#9be8ff]">
                ĐỐI THỦ 1VS1
              </span>
              <span className="font-souls text-xs sm:text-base font-bold tracking-widest text-[#f2e2c4] hud-text-shadow">
                {hud.soloMatch.opponentName}
              </span>
            </div>
            <span className="text-[11px] sm:text-xs font-semibold tabular-nums text-[#e6d6bc] hud-text-shadow">
              {hud.soloMatch.opponentHp}/{hud.soloMatch.opponentMaxHp}
            </span>
          </div>
          <div className="relative h-3 sm:h-3.5 w-full bg-[#120b0e]/92 border border-[#4a9cc2] overflow-hidden shadow-[0_4px_16px_rgba(0,0,0,0.9)]">
            <div
              className="absolute inset-y-0 left-0 bg-[#277cb5] transition-[width] duration-75"
              style={{
                width: `${Math.max(
                  0,
                  Math.min(
                    100,
                    (hud.soloMatch.opponentHp / Math.max(1, hud.soloMatch.opponentMaxHp)) * 100,
                  ),
                )}%`,
              }}
            />
          </div>
        </div>
      )}
      {/* Skin Test Sandbox Switcher & Exit Control (Perimeter-anchored, unobstructed center) */}
      {hud.isSkinTestMode && (() => {
        const activeSkin = hud.skinTestSkinId
          ? WEAPON_SKIN_CATALOG[hud.skinTestSkinId]
          : WEAPON_SKIN_CATALOG[WEAPON_SKIN_ORDER[0]];
        const activeIndex = Math.max(0, WEAPON_SKIN_ORDER.indexOf(activeSkin.id));
        const cycleSkin = (dir: -1 | 1) => {
          const nextIdx =
            (activeIndex + dir + WEAPON_SKIN_ORDER.length) % WEAPON_SKIN_ORDER.length;
          onSwitchTestSkin?.(WEAPON_SKIN_ORDER[nextIdx]);
        };
        const getShortWeaponLabel = (wId: string) =>
          wId === 'dual_blades'
            ? 'Song Đao'
            : wId === 'dagger'
              ? 'Dao Găm'
              : wId === 'bow'
                ? 'Cung'
                : wId === 'greathammer'
                  ? 'Búa Trảm'
                  : wId === 'spear'
                    ? 'Giáo'
                    : 'Kiếm';

        if (touchEnabled) {
          return (
            <div
              data-testid="skin-test-bar"
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute top-[max(6.45rem,calc(env(safe-area-inset-top)+5.9rem))] sm:top-[max(4.15rem,calc(env(safe-area-inset-top)+3.65rem))] right-[max(0.5rem,env(safe-area-inset-right))] sm:right-[max(1.25rem,env(safe-area-inset-right))] z-30 pointer-events-auto flex flex-col items-end"
            >
              {skinDrawerOpen && (
                <button
                  type="button"
                  aria-label="Đóng bảng chọn skin"
                  onClick={() => setSkinDrawerOpen(false)}
                  className="fixed inset-0 z-10 bg-black/40 cursor-default"
                />
              )}

              <div className="relative z-20 flex items-center gap-1">
                <button
                  type="button"
                  data-testid="skin-test-prev-btn"
                  aria-label="Skin trước"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    cycleSkin(-1);
                  }}
                  className="min-w-[30px] min-h-[32px] px-1 flex items-center justify-center border border-[#735c3d]/90 bg-[#141018]/94 text-[#ebd8b5] hover:border-[#d49642] active:scale-95 cursor-pointer shadow-[0_4px_14px_rgba(0,0,0,0.85)]"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  data-testid="skin-test-toggle-btn"
                  aria-expanded={skinDrawerOpen}
                  aria-label="Mở danh sách chọn skin"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setSkinDrawerOpen((prev) => !prev);
                  }}
                  className="min-h-[32px] px-2 py-1 flex items-center gap-1 border bg-[#141018]/94 text-[10px] sm:text-[11px] font-bold tracking-wide shadow-[0_4px_14px_rgba(0,0,0,0.85)] cursor-pointer"
                  style={{
                    borderColor: activeSkin.accentHex,
                    color: activeSkin.accentHex,
                  }}
                >
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span className="max-w-[108px] sm:max-w-[180px] truncate">
                    {activeSkin.name}
                  </span>
                  <span className="text-[9px] text-[#bfa986] font-normal shrink-0">
                    {activeIndex + 1}/{WEAPON_SKIN_ORDER.length}
                  </span>
                  <ChevronDown
                    className={`w-3 h-3 shrink-0 transition-transform ${
                      skinDrawerOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                <button
                  type="button"
                  data-testid="skin-test-next-btn"
                  aria-label="Skin kế tiếp"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    cycleSkin(1);
                  }}
                  className="min-w-[30px] min-h-[32px] px-1 flex items-center justify-center border border-[#735c3d]/90 bg-[#141018]/94 text-[#ebd8b5] hover:border-[#d49642] active:scale-95 cursor-pointer shadow-[0_4px_14px_rgba(0,0,0,0.85)]"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  data-testid="exit-skin-test-btn"
                  aria-label="Thoát chế độ thử skin"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onExitSkinTest?.();
                  }}
                  className="min-h-[32px] px-2 py-1 flex items-center gap-1 border border-[#c94a4a]/85 bg-[#2b1416]/95 hover:bg-[#3d1b1e] text-[#ffd4d4] text-[10px] sm:text-[11px] font-bold uppercase tracking-wider shadow-[0_4px_14px_rgba(0,0,0,0.85)] cursor-pointer"
                >
                  <LogOut className="w-3 h-3 shrink-0" />
                  <span>Thoát</span>
                </button>
              </div>

              {skinDrawerOpen && (
                <div
                  data-testid="skin-test-dropdown"
                  className={`relative z-30 mt-1.5 w-[min(370px,calc(100vw-1rem))] ${
                    landscapeRotated ? 'max-h-[210px]' : 'max-h-[min(56dvh,260px)]'
                  } overflow-y-auto overscroll-contain border border-[#d49642]/85 bg-[#120e15]/98 shadow-[0_14px_34px_rgba(0,0,0,0.96)]`}
                >
                  <div className="sticky top-0 z-10 flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#19141d] border-b border-[#3a2d21]">
                    <span className="text-[10px] font-semibold text-[#e6cfab]">
                      Chọn Skin Thử ({WEAPON_SKIN_ORDER.length}) · Không lưu điểm
                    </span>
                    <button
                      type="button"
                      aria-label="Đóng"
                      onClick={() => setSkinDrawerOpen(false)}
                      className="p-1 text-[#bfa986] hover:text-[#fff2d6] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="p-1.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {WEAPON_SKIN_ORDER.map((skinId) => {
                      const skin = WEAPON_SKIN_CATALOG[skinId];
                      const active = hud.skinTestSkinId === skinId;
                      return (
                        <button
                          key={skinId}
                          type="button"
                          data-testid={`skin-test-switch-${skinId}`}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSwitchTestSkin?.(skinId);
                            setSkinDrawerOpen(false);
                          }}
                          className={`w-full min-h-[38px] px-2.5 py-1.5 border flex items-center justify-between gap-2 text-left text-[11px] font-bold tracking-wide transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#2a1c15] text-[#fff6dc]'
                              : 'border-[#4a3c2d]/85 bg-[#19141d] text-[#cfc2ad] hover:border-[#b5843b]'
                          }`}
                          style={
                            active
                              ? {
                                  borderColor: skin.accentHex,
                                  color: skin.accentHex,
                                }
                              : undefined
                          }
                        >
                          <span className="leading-tight break-words">{skin.name}</span>
                          <span className="text-[9px] uppercase tracking-wider text-[#9c8c76] shrink-0">
                            {getShortWeaponLabel(skin.weaponId)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        }

        return (
          <div
            data-testid="skin-test-bar"
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute inset-x-0 bottom-3 z-20 pointer-events-none flex justify-center px-3"
          >
            <div className="pointer-events-auto max-w-[min(1060px,96vw)] border border-[#d49642]/85 bg-[#120e15]/94 px-2.5 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.92)] flex flex-wrap items-center justify-center gap-1.5">
              <span className="hidden md:inline-flex items-center gap-1 px-1.5 text-[11px] font-semibold text-[#ffd98e] shrink-0">
                <Sparkles className="w-3.5 h-3.5 text-[#56c8ff]" />
                Thử Skin:
              </span>

              {WEAPON_SKIN_ORDER.map((skinId) => {
                const skin = WEAPON_SKIN_CATALOG[skinId];
                const active = hud.skinTestSkinId === skinId;
                return (
                  <button
                    key={skinId}
                    type="button"
                    data-testid={`skin-test-switch-${skinId}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSwitchTestSkin?.(skinId);
                    }}
                    className={`shrink-0 min-h-[32px] px-2.5 py-1 border flex items-center gap-1.5 text-[11px] font-bold tracking-wide transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#2a1c15] text-[#fff6dc]'
                        : 'border-[#4a3c2d] bg-[#19141d] text-[#cfc2ad] hover:border-[#b5843b]'
                    }`}
                    style={
                      active
                        ? {
                            borderColor: skin.accentHex,
                            color: skin.accentHex,
                          }
                        : undefined
                    }
                  >
                    <span>{skin.name}</span>
                    <span className="text-[9px] font-normal uppercase text-[#8f806b]">
                      {getShortWeaponLabel(skin.weaponId)}
                    </span>
                  </button>
                );
              })}

              <div className="w-px h-5 bg-[#4f3d2a] mx-0.5 shrink-0" />

              <button
                type="button"
                data-testid="exit-skin-test-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onExitSkinTest?.();
                }}
                className="shrink-0 min-h-[32px] px-2.5 py-1 flex items-center gap-1 border border-[#c94a4a]/85 bg-[#2b1416] hover:bg-[#3d1b1e] text-[#ffd4d4] text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Thoát Thử</span>
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
