import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Check,
  RotateCcw,
  Share2,
  Shield,
  Skull,
  Sword,
  Timer,
} from 'lucide-react';
import { buildDeathSummaryModel, formatDeathSummaryShareText } from '../game/deathSummary';
import type { HudSnapshot } from '../game/types';
import { copyTextToClipboard } from '../utils/clipboard';

interface DeathSummaryModalProps {
  hud: HudSnapshot;
  onRestart: () => void;
  onRetryBoss: () => void;
  onReturnTitle: () => void;
}

type DeathSummaryTab = 'overview' | 'analysis';
type ShareStatus = 'idle' | 'copied' | 'error';

export const DeathSummaryModal: React.FC<DeathSummaryModalProps> = ({
  hud,
  onRestart,
  onRetryBoss,
  onReturnTitle,
}) => {
  const [step, setStep] = useState<'summary' | 'respawn'>('summary');
  const [activeTab, setActiveTab] = useState<DeathSummaryTab>('overview');
  const [shareStatus, setShareStatus] = useState<ShareStatus>('idle');
  const shareTimerRef = useRef<number | null>(null);

  const summary = useMemo(() => buildDeathSummaryModel(hud), [hud]);
  const shareText = useMemo(() => formatDeathSummaryShareText(summary), [summary]);

  // Reset back to summary stage on every fresh defeat transition
  useEffect(() => {
    setStep('summary');
    setActiveTab('overview');
    setShareStatus('idle');
  }, [hud.screen, hud.outcome, hud.elapsedTime]);

  useEffect(() => {
    return () => {
      if (shareTimerRef.current !== null) {
        window.clearTimeout(shareTimerRef.current);
      }
    };
  }, []);

  const handleShare = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    const ok = await copyTextToClipboard(shareText);
    setShareStatus(ok ? 'copied' : 'error');
    if (shareTimerRef.current !== null) {
      window.clearTimeout(shareTimerRef.current);
    }
    shareTimerRef.current = window.setTimeout(() => {
      setShareStatus('idle');
      shareTimerRef.current = null;
    }, 2500);
  };

  // Allow Enter (after short post-death guard) to advance from Death Summary -> Respawn Menu
  useEffect(() => {
    if (step !== 'summary') return;
    const mountedAt = Date.now();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || Date.now() - mountedAt < 250) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        setStep('respawn');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [step]);

  if (step === 'respawn') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#08060a]/85">
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu hồi sinh"
          data-testid="respawn-menu-modal"
          className="w-full max-w-md max-h-[94%] overflow-y-auto border border-[#8f6c3d] bg-[#141016]/96 p-5 sm:p-7 shadow-[0_22px_60px_rgba(0,0,0,0.95)] text-center"
        >
          <h2 className="font-souls text-xl sm:text-2xl font-extrabold tracking-[0.11em] uppercase text-[#e6c387] hud-text-shadow [text-wrap:balance]">
            CHỌN HƯỚNG HỒI SINH
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-[#b5a793] tabular-nums">
            {summary.locationLabel}
          </p>

          <div className="h-[1px] w-full bg-[#6e5638]/60 my-4 sm:my-5" />

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              data-start="true"
              data-testid="respawn-restart-button"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="font-souls w-full min-h-[44px] py-3 px-5 text-sm font-bold tracking-widest uppercase border border-[#d49642] bg-[#2e1a15] text-[#ffe8c2] hover:bg-[#42231c] transition-colors cursor-pointer"
            >
              Thử Lại Từ Đầu
            </button>

            {summary.bossReached && (
              <button
                type="button"
                data-testid="respawn-retry-boss-button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRetryBoss();
                }}
                className="font-souls w-full min-h-[44px] py-3 px-5 text-sm font-bold tracking-widest uppercase border border-[#9c5a2c] bg-[#241614] text-[#ffd4a3] hover:bg-[#36201b] transition-colors cursor-pointer"
              >
                Tái Đấu Màn Boss
              </button>
            )}

            <button
              type="button"
              data-testid="respawn-return-title-button"
              onClick={(e) => {
                e.currentTarget.blur();
                onReturnTitle();
              }}
              className="w-full min-h-[44px] py-2.5 px-5 text-xs font-semibold tracking-wider uppercase border border-[#4d4033] bg-[#120f14] text-[#b0a28d] hover:text-[#f0e2c9] transition-colors cursor-pointer"
            >
              Về Màn Hình Chính
            </button>
          </div>

          <div className="mt-4 pt-3 border-t border-[#473a2b]/60">
            <button
              type="button"
              data-testid="back-to-death-summary-button"
              onClick={() => setStep('summary')}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 text-xs font-medium text-[#cbb99d] hover:text-[#ffe5b0] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Xem Lại Tổng Kết Lượt Chơi</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#08060a]/85">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tổng kết lượt chơi thất bại"
        data-testid="death-summary-modal"
        className="w-full max-w-xl max-h-[94%] overflow-y-auto border border-[#8f6c3d] bg-[#141016]/96 p-4 sm:p-7 shadow-[0_22px_60px_rgba(0,0,0,0.95)] text-[#dfd3be]"
      >
        {/* Header */}
        <div className="text-center">
          <h2 className="font-souls text-2xl sm:text-4xl font-extrabold tracking-[0.14em] uppercase text-[#c93434] hud-text-shadow">
            BẠN ĐÃ NGÃ XUỐNG
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-[#c4b59f] tabular-nums">
            {summary.locationLabel} · {summary.defeatCause}
          </p>
        </div>

        {/* Interactive Mode Switcher */}
        <div
          role="tablist"
          aria-label="Chế độ xem tổng kết"
          className="mt-4 grid grid-cols-2 gap-1.5 p-1 border border-[#4f3e2b] bg-[#0e0b10]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'overview'}
            data-testid="death-summary-tab-overview"
            onClick={() => setActiveTab('overview')}
            className={`min-h-[44px] px-3 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'overview'
                ? 'bg-[#2a1b15] text-[#ffe5b0] border border-[#b57e3a]'
                : 'text-[#a89a86] hover:text-[#e6d7be] border border-transparent'
            }`}
          >
            Tổng Kết Lượt Chơi
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'analysis'}
            data-testid="death-summary-tab-analysis"
            onClick={() => setActiveTab('analysis')}
            className={`min-h-[44px] px-3 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1.5 ${
              activeTab === 'analysis'
                ? 'bg-[#2a1b15] text-[#ffe5b0] border border-[#b57e3a]'
                : 'text-[#a89a86] hover:text-[#e6d7be] border border-transparent'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 shrink-0" />
            <span>Phân Tích &amp; Mẹo</span>
          </button>
        </div>

        {activeTab === 'overview' ? (
          <div data-testid="death-summary-overview" className="mt-4 space-y-3">
            {/* 3 Primary Requested Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div
                data-testid="stat-damage-dealt"
                className="border border-[#59442e] bg-[#1a151c] p-3 text-center"
              >
                <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-[#b5a58f]">
                  <Sword className="w-3.5 h-3.5 text-[#f08b52]" />
                  <span>Tổng Sát Thương</span>
                </div>
                <div className="mt-1 font-souls text-2xl font-extrabold tabular-nums text-[#ffe6c4]">
                  {summary.damageDealt.toLocaleString('vi-VN')}
                </div>
              </div>

              <div
                data-testid="stat-parry-count"
                className="border border-[#59442e] bg-[#1a151c] p-3 text-center"
              >
                <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-[#b5a58f]">
                  <Shield className="w-3.5 h-3.5 text-[#f5c76e]" />
                  <span>Phản Đòn (Parry)</span>
                </div>
                <div className="mt-1 font-souls text-2xl font-extrabold tabular-nums text-[#f5c76e]">
                  {summary.parryCount}
                </div>
              </div>

              <div
                data-testid="stat-enemies-defeated"
                className="border border-[#59442e] bg-[#1a151c] p-3 text-center"
              >
                <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-[#b5a58f]">
                  <Skull className="w-3.5 h-3.5 text-[#9ee3a4]" />
                  <span>Kẻ Địch Hạ Gục</span>
                </div>
                <div className="mt-1 font-souls text-2xl font-extrabold tabular-nums text-[#c8f7d0]">
                  {summary.enemiesDefeated}
                </div>
              </div>
            </div>

            {/* Secondary Run Strip */}
            <div className="grid grid-cols-3 gap-2 border-t border-b border-[#4d3c2b]/70 py-3 text-center">
              <div>
                <div className="inline-flex items-center justify-center gap-1 text-[11px] text-[#9c8e7a]">
                  <Timer className="w-3 h-3" />
                  <span>Thời Gian</span>
                </div>
                <div className="mt-0.5 font-souls text-base sm:text-lg font-bold tabular-nums text-[#f0e0c5]">
                  {summary.elapsedFormatted}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-[#9c8e7a]">Né / Chịu Đòn</div>
                <div className="mt-0.5 font-souls text-base sm:text-lg font-bold tabular-nums text-[#f0e0c5]">
                  {summary.perfectDodgeCount} / {summary.damageTaken}
                </div>
              </div>

              <div>
                <div className="text-[11px] text-[#9c8e7a]">
                  {summary.activeBossRemainingPercent !== null ? 'Máu Boss Còn' : 'Tro Hồn'}
                </div>
                <div className="mt-0.5 font-souls text-base sm:text-lg font-bold tabular-nums text-[#ffd2b5]">
                  {summary.activeBossRemainingPercent !== null
                    ? `${summary.activeBossRemainingPercent}%`
                    : summary.souls.toLocaleString('vi-VN')}
                </div>
              </div>
            </div>

            {summary.activeBossName && summary.activeBossRemainingPercent !== null && (
              <div className="bg-[#1a1316] border border-[#5c2c2c]/80 p-2.5 text-left">
                <div className="flex items-center justify-between text-xs text-[#e0b8b8] mb-1.5 tabular-nums">
                  <span className="font-semibold truncate">{summary.activeBossName}</span>
                  <span>Còn {summary.activeBossRemainingPercent}% HP</span>
                </div>
                <div className="h-2 w-full bg-[#0d0a0c] overflow-hidden">
                  <div
                    className="h-full bg-[#b52b2b]"
                    style={{ width: `${summary.activeBossRemainingPercent}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        ) : (
          <div data-testid="death-summary-analysis" className="mt-4 space-y-3 text-left">
            {/* Combat Exchange Breakdown */}
            <div className="border border-[#4f3e2b] bg-[#18131a] p-3 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#cbb99d] tabular-nums">
                <span>Vũ khí: <strong className="text-[#ffe5b0]">{summary.weaponName}</strong></span>
                <span>DPS: <strong className="text-[#ffe5b0]">{summary.dps}</strong> / giây</span>
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] text-[#a89a86] mb-1 tabular-nums">
                  <span>Sát thương gây ra ({summary.damageDealt.toLocaleString('vi-VN')})</span>
                  <span>Phải chịu ({summary.damageTaken.toLocaleString('vi-VN')})</span>
                </div>
                <div className="h-2 w-full bg-[#5c2020] overflow-hidden">
                  <div
                    className="h-full bg-[#d49642]"
                    style={{ width: `${summary.dealtSharePercent}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Tactical Tips */}
            <div className="border border-[#3e6b4a]/70 bg-[#121c16] p-3 space-y-1.5">
              <div className="text-xs font-bold text-[#9de6a8]">
                Gợi Ý Cho Lượt Tiếp Theo
              </div>
              <ul className="space-y-1.5 text-xs text-[#cbe3cf] leading-relaxed">
                {summary.tacticalHints.map((hint) => (
                  <li key={hint} className="flex items-start gap-2">
                    <span className="text-[#8ee393] mt-0.5">•</span>
                    <span>{hint}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* Footer Actions: Primary CTA + Share Stats */}
        <div className="mt-5 flex flex-col sm:flex-row-reverse gap-2.5">
          <button
            type="button"
            data-testid="proceed-to-respawn-button"
            onClick={(e) => {
              e.currentTarget.blur();
              setStep('respawn');
            }}
            className="font-souls w-full sm:flex-1 min-h-[46px] py-3 px-5 text-sm font-bold tracking-widest uppercase border border-[#d49642] bg-[#2e1a15] text-[#ffe8c2] hover:bg-[#42231c] transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
          >
            <span>Tiếp Tục · Menu Hồi Sinh</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>

          <button
            type="button"
            data-testid="share-death-summary-button"
            aria-label={
              shareStatus === 'copied'
                ? 'Đã sao chép tổng kết lượt chơi vào khay nhớ tạm'
                : 'Chia sẻ tổng kết lượt chơi lên mạng xã hội'
            }
            onClick={handleShare}
            className={`w-full sm:w-auto sm:min-w-[148px] min-h-[46px] py-3 px-4 text-xs sm:text-sm font-semibold tracking-wider uppercase border transition-colors cursor-pointer inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap ${
              shareStatus === 'copied'
                ? 'border-[#4c9a64] bg-[#14261a] text-[#a7f3be]'
                : shareStatus === 'error'
                  ? 'border-[#b34444] bg-[#261414] text-[#f5b5b5]'
                  : 'border-[#6e5638] bg-[#1a141c] text-[#e6d7be] hover:border-[#b57e3a] hover:bg-[#241b22] hover:text-[#ffe8c2]'
            }`}
          >
            {shareStatus === 'copied' ? (
              <>
                <Check className="w-4 h-4 shrink-0" />
                <span>Đã Sao Chép!</span>
              </>
            ) : shareStatus === 'error' ? (
              <>
                <Share2 className="w-4 h-4 shrink-0" />
                <span>Lỗi Sao Chép</span>
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4 shrink-0" />
                <span>Chia Sẻ</span>
              </>
            )}
          </button>
        </div>

        <span className="sr-only" aria-live="polite">
          {shareStatus === 'copied'
            ? 'Đã sao chép thống kê lượt chơi vào khay nhớ tạm.'
            : shareStatus === 'error'
              ? 'Không thể sao chép thống kê vào khay nhớ tạm.'
              : ''}
        </span>
      </div>
    </div>
  );
};
