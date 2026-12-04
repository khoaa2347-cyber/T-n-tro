import React from 'react';
import type { HudSnapshot } from '../game/types';
import { DeathSummaryModal } from './DeathSummaryModal';

interface StatusModalsProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onRetryBoss: () => void;
  onReturnTitle: () => void;
  onOpenSettings: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const StatusModals: React.FC<StatusModalsProps> = ({
  hud,
  onResume,
  onRestart,
  onRetryBoss,
  onReturnTitle,
  onOpenSettings,
}) => {
  if (hud.screen === 'paused') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0a080c]/75">
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tạm dừng trò chơi"
          className="w-full max-w-md max-h-[94%] overflow-y-auto border border-[#8f6c3d] bg-[#141117]/95 p-5 sm:p-6 shadow-[0_18px_50px_rgba(0,0,0,0.9)]"
        >
          <h2 className="font-souls text-xl sm:text-2xl font-bold tracking-widest text-center text-[#f2e2c4] uppercase">
            Tạm Dừng
          </h2>
          <div className="h-[1px] w-full bg-[#6e5638]/60 my-3 sm:my-4" />

          {/* Compact Combat Guide */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-[#bfb29d] mb-4 sm:mb-5">
            <div><strong className="text-[#e6c387]">WASD / Cần ảo:</strong> Di chuyển</div>
            <div><strong className="text-[#e6c387]">Space / Né:</strong> Lăn né (i-frame)</div>
            <div><strong className="text-[#e6c387]">C / Nhảy:</strong> Nhảy (né chém ngang)</div>
            <div><strong className="text-[#e6c387]">Nhảy + Đánh:</strong> Chém từ trên xuống</div>
            <div><strong className="text-[#e6c387]">Chuột Trái / J:</strong> Đánh / Giữ tụ Cung</div>
            <div><strong className="text-[#e6c387]">Chuột Phải / K:</strong> Đòn nặng / Lùi 3 Tên</div>
            <div><strong className="text-[#e6c387]">Shift / L:</strong> Đỡ &amp; Phản đòn</div>
            <div><strong className="text-[#e6c387]">R / F · Tab / Q:</strong> Hồi máu · Khóa</div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onResume();
              }}
              className="font-souls w-full py-2.5 text-sm font-bold tracking-widest uppercase border border-[#d49642] bg-[#2e1a15] text-[#ffe8c2] hover:bg-[#42231c] cursor-pointer"
            >
              Tiếp Tục Chiến Đấu
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              className="w-full py-2.5 text-xs font-semibold tracking-wider uppercase border border-[#8f6c3d] bg-[#211a1d] text-[#f0dab3] hover:border-[#d49642] cursor-pointer"
            >
              Cài Đặt Nút &amp; Giao Diện
            </button>
            {!hud.soloMatch?.active && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                className="w-full py-2.5 text-xs font-semibold tracking-wider uppercase border border-[#6e5638] bg-[#1c1820] text-[#dfd1ba] hover:border-[#c99346] cursor-pointer"
              >
                {hud.isSkinTestMode ? 'Làm Mới Phòng Thử Skin' : 'Chơi Lại Từ Đầu'}
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onReturnTitle();
              }}
              className="w-full py-2.5 text-xs font-semibold tracking-wider uppercase border border-[#473c30] bg-[#120f14] text-[#a69882] hover:text-[#dfd1ba] cursor-pointer"
            >
              {hud.soloMatch?.active
                ? 'Rời Trận Solo & Về Menu'
                : hud.isSkinTestMode
                  ? 'Thoát Chế Độ Thử Skin'
                  : 'Về Màn Hình Chính'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (hud.screen === 'gameover') {
    const isVictory = hud.outcome === 'victory';
    const isTest = Boolean(hud.isSkinTestMode);

    if (!isVictory && !isTest && !hud.soloMatch?.active) {
      return (
        <DeathSummaryModal
          hud={hud}
          onRestart={onRestart}
          onRetryBoss={onRetryBoss}
          onReturnTitle={onReturnTitle}
        />
      );
    }

    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#08060a]/80">
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isVictory ? 'Chiến thắng' : 'Bạn đã ngã xuống'}
          className="w-full max-w-lg max-h-[94%] overflow-y-auto border border-[#8f6c3d] bg-[#141016]/96 p-5 sm:p-8 shadow-[0_22px_60px_rgba(0,0,0,0.95)] text-center"
        >
          <h2
            className={`font-souls text-2xl sm:text-4xl font-extrabold tracking-[0.16em] uppercase hud-text-shadow ${
              isVictory ? 'text-[#f5c76e]' : 'text-[#b52626]'
            }`}
          >
            {isTest
              ? 'KẾT THÚC LƯỢT THỬ SKIN'
              : isVictory
                ? 'TOÀN BỘ THÁNH ĐIỆN ĐÃ ĐƯỢC GIẢI PHÓNG'
                : 'BẠN ĐÃ NGÃ XUỐNG'}
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm tracking-wider uppercase text-[#b5a793]">
            {isTest
              ? 'Chế độ thử miễn phí — Không lưu điểm & không mang vào Play hay Solo'
              : isVictory
                ? 'Chinh phục toàn bộ 5 Chương · Vệ Thần và Vua Cá Sấu Kroxar đã ngã'
                : `Gục ngã tại Chương ${hud.chapter}/${hud.totalChapters} · Màn ${hud.wave}/${hud.totalWaves}`}
          </p>

          <div className="h-[1px] w-full bg-[#6e5638]/60 my-5" />

          {/* 3 Tabular-Nums Run Metric Tiles */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 mb-6">
            <div className="border border-[#4f3e2b] bg-[#1c161e] p-2.5 sm:p-3">
              <div className="text-[10px] uppercase tracking-wider text-[#9c8e7a]">
                Thời Gian
              </div>
              <div className="mt-1 font-souls text-lg sm:text-xl font-bold tabular-nums text-[#f0e0c5]">
                {formatTime(hud.elapsedTime)}
              </div>
            </div>

            <div className="border border-[#4f3e2b] bg-[#1c161e] p-2.5 sm:p-3">
              <div className="text-[10px] uppercase tracking-wider text-[#9c8e7a]">
                Phản Đòn / Né
              </div>
              <div className="mt-1 font-souls text-lg sm:text-xl font-bold tabular-nums text-[#f5c76e]">
                {hud.parryCount} / {hud.perfectDodgeCount}
              </div>
            </div>

            <div className="border border-[#4f3e2b] bg-[#1c161e] p-2.5 sm:p-3">
              <div className="text-[10px] uppercase tracking-wider text-[#9c8e7a]">
                {isTest ? 'Chế Độ' : isVictory ? 'Sát Thương' : hud.activeBoss ? 'Máu Boss Còn' : 'Tro Hồn'}
              </div>
              <div className="mt-1 font-souls text-lg sm:text-xl font-bold tabular-nums text-[#f0e0c5]">
                {isTest
                  ? 'Thử Skin'
                  : isVictory
                    ? hud.damageDealt
                    : hud.activeBoss
                      ? `${Math.ceil((hud.activeBoss.hp / hud.activeBoss.maxHp) * 100)}%`
                      : hud.souls}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="font-souls flex-1 py-3 px-5 text-sm font-bold tracking-widest uppercase border border-[#d49642] bg-[#2e1a15] text-[#ffe8c2] hover:bg-[#42231c] cursor-pointer"
            >
              {isTest ? 'Thử Lại Phòng Tập' : isVictory ? 'Chiến Đấu Lại' : 'Thử Lại Từ Đầu'}
            </button>

            {!isTest && !isVictory && hud.bossReached && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRetryBoss();
                }}
                className="font-souls flex-1 py-3 px-5 text-sm font-bold tracking-widest uppercase border border-[#9c5a2c] bg-[#241614] text-[#ffd4a3] hover:bg-[#36201b] cursor-pointer"
              >
                Tái Đấu Màn Boss
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onReturnTitle();
              }}
              className="py-3 px-5 text-xs font-semibold tracking-wider uppercase border border-[#4d4033] bg-[#120f14] text-[#b0a28d] hover:text-[#f0e2c9] cursor-pointer"
            >
              {isTest ? 'Thoát Thử' : 'Màn Chính'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
