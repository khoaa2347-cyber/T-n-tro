import React, { useRef, useState } from 'react';
import { RotateCcw, Smartphone, X } from 'lucide-react';
import { soulsHaptics } from '../game/haptics';
import { mapRectPercentForRotation } from '../utils/iosFullscreen';
import {
  clampHudButtonConfig,
  createDefaultHudLayout,
  HUD_CONTROL_META,
  HUD_CONTROL_ORDER,
  type HudControlId,
  type HudLayoutSettings,
} from '../game/hudLayout';

interface SettingsModalProps {
  hudLayout: HudLayoutSettings;
  touchEnabled: boolean;
  landscapeRotated?: boolean;
  onChangeLayout: (next: HudLayoutSettings) => void;
  onToggleTouchControls: () => void;
  onToggleLandscapeRotate?: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  hudLayout,
  touchEnabled,
  landscapeRotated = false,
  onChangeLayout,
  onToggleTouchControls,
  onToggleLandscapeRotate,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<HudControlId>('jump');
  const draggingId = useRef<HudControlId | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);

  const selectedCfg = hudLayout.controls[selectedId];
  const selectedMeta = HUD_CONTROL_META[selectedId];

  const updateControl = (id: HudControlId, patch: Partial<{ x: number; y: number; scale: number }>) => {
    const nextCfg = clampHudButtonConfig({
      ...hudLayout.controls[id],
      ...patch,
    });
    onChangeLayout({
      ...hudLayout,
      controls: {
        ...hudLayout.controls,
        [id]: nextCfg,
      },
    });
  };

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = previewRef.current;
    const id = draggingId.current;
    if (!el || !id) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const { xPct, yPct } = mapRectPercentForRotation(
      clientX,
      clientY,
      rect,
      landscapeRotated,
    );
    updateControl(id, { x: xPct, y: yPct });
  };

  const handleResetOne = () => {
    const isPortrait =
      !landscapeRotated &&
      typeof window !== 'undefined' &&
      window.innerHeight > window.innerWidth;
    const defaults = createDefaultHudLayout(isPortrait);
    updateControl(selectedId, defaults.controls[selectedId]);
  };

  const handleResetAll = () => {
    const isPortrait =
      !landscapeRotated &&
      typeof window !== 'undefined' &&
      window.innerHeight > window.innerWidth;
    onChangeLayout(createDefaultHudLayout(isPortrait));
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-4 bg-[#09070b]/84">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Cài đặt giao diện và kích thước nút"
        className="w-full max-w-4xl max-h-[95%] overflow-y-auto border border-[#8f6c3d] bg-[#141117] p-2.5 sm:p-3.5 lg:p-5 shadow-[0_20px_60px_rgba(0,0,0,0.95)] text-[#dfd3be]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-1.5 sm:pb-2 border-b border-[#6e5638]/60">
          <div className="min-w-0">
            <h2 className="font-souls text-base sm:text-lg lg:text-xl font-bold tracking-widest uppercase text-[#f5e7ce] truncate">
              Cài Đặt Giao Diện &amp; Nút Bấm
            </h2>
            <p className="text-xs text-[#a89b87] mt-0.5 hidden lg:block">
              Kéo thả trực tiếp các nút trên khung mô phỏng hoặc dùng thanh trượt để chỉnh vị trí và kích thước.
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng cài đặt"
            onClick={(e) => {
              e.currentTarget.blur();
              onClose();
            }}
            className="flex items-center justify-center w-8 h-8 border border-[#6e5638]/80 bg-[#1c1820] text-[#dfd1ba] hover:border-[#d49642] hover:text-[#fff3d6] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-2 sm:mt-3 grid grid-cols-1 md:grid-cols-12 gap-2.5 sm:gap-3.5 items-start">
          {/* Left: Interactive Live Screen Drag-and-Drop Preview */}
          <div className="md:col-span-7 flex flex-col gap-2">
            <div className="flex items-center justify-between text-[11px] sm:text-xs text-[#c7b89c]">
              <span className="font-semibold uppercase tracking-wider">
                Khung Kéo Thả Trực Tiếp
              </span>
              <span className="tabular-nums text-[#a89b87]">
                Đang chọn: <strong className="text-[#f5c76e]">{selectedMeta.label}</strong>
              </span>
            </div>

            <div
              ref={previewRef}
              data-testid="hud-layout-preview"
              onPointerMove={(e) => {
                if (draggingId.current) {
                  updateFromPointer(e.clientX, e.clientY);
                }
              }}
              onPointerUp={(e) => {
                if (draggingId.current) {
                  draggingId.current = null;
                  e.currentTarget.releasePointerCapture?.(e.pointerId);
                }
              }}
              onPointerCancel={() => {
                draggingId.current = null;
              }}
              className="relative w-full h-44 sm:h-48 md:h-[min(17.5rem,52dvh)] border border-[#6e5638] bg-[#0e0c11] overflow-hidden select-none touch-none"
            >
              {/* Reference Arena Grid Lines */}
              <div
                className="absolute inset-0 pointer-events-none opacity-20"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(201,147,70,0.3) 1px, transparent 1px), linear-gradient(to bottom, rgba(201,147,70,0.3) 1px, transparent 1px)',
                  backgroundSize: '12.5% 20%',
                }}
              />

              {/* Top-left ghost HP/Stamina bars reference */}
              <div className="absolute top-2 left-2 flex flex-col gap-1 pointer-events-none opacity-55">
                <div className="w-20 sm:w-28 h-1.5 bg-[#7a191e] border border-[#5c4830]" />
                <div className="w-18 sm:w-24 h-1 bg-[#3c6933] border border-[#4c4030]" />
                <div className="w-14 sm:w-20 h-1 bg-[#b5842e] border border-[#4c4030]" />
              </div>

              {/* Top-right ghost utility cluster scaled by topUtilityScale */}
              <div
                className="absolute top-2 right-2 flex items-center gap-1 pointer-events-none opacity-75 origin-top-right"
                style={{ transform: `scale(${hudLayout.topUtilityScale * 0.68})` }}
              >
                <div className="w-5 h-5 border border-[#8f6c3d] bg-[#1a161e]" />
                <div className="w-5 h-5 border border-[#8f6c3d] bg-[#1a161e]" />
                <div className="w-5 h-5 border border-[#8f6c3d] bg-[#1a161e]" />
                <div className="w-5 h-5 border border-[#8f6c3d] bg-[#1a161e]" />
              </div>

              {/* Draggable HUD Controls */}
              {HUD_CONTROL_ORDER.map((id) => {
                const cfg = hudLayout.controls[id];
                const meta = HUD_CONTROL_META[id];
                const isSelected = selectedId === id;
                const previewPx = Math.round(meta.baseSizePx * 0.48);

                return (
                  <button
                    key={id}
                    type="button"
                    data-preview-control={id}
                    aria-label={`Chỉnh vị trí ${meta.label}`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setSelectedId(id);
                      draggingId.current = id;
                      previewRef.current?.setPointerCapture?.(e.pointerId);
                    }}
                    style={{
                      left: `${cfg.x}%`,
                      top: `${cfg.y}%`,
                      width: `${previewPx}px`,
                      height: `${previewPx}px`,
                      transform: `translate(-50%, -50%) scale(${cfg.scale})`,
                    }}
                    className={`absolute rounded-full border-2 flex items-center justify-center text-center cursor-grab active:cursor-grabbing transition-colors ${
                      isSelected
                        ? 'z-20 border-[#ffd266] bg-[#3a2515] text-[#fff2cc] shadow-[0_0_0_2px_rgba(255,210,102,0.35)]'
                        : id === 'jump'
                          ? 'z-10 border-[#7ba865]/90 bg-[#152017] text-[#dcf2cc]'
                          : 'z-10 border-[#8f7146]/85 bg-[#1b151e] text-[#dfd1ba] hover:border-[#d49642]'
                    }`}
                  >
                    <span className="text-[8px] sm:text-[9px] font-bold leading-none px-0.5 whitespace-nowrap">
                      {meta.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Quick toggle for displaying touch buttons and haptic feedback */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="toggle-touch-in-settings"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleTouchControls();
                  }}
                  className={`px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    touchEnabled
                      ? 'border-[#d49642] bg-[#2c1c14] text-[#ffe6bd]'
                      : 'border-[#5c4a35] bg-[#19151d] text-[#bdb09a] hover:border-[#c99346]'
                  }`}
                >
                  {touchEnabled ? 'Nút cảm ứng: Đang Bật' : 'Nút cảm ứng: Đang Tắt'}
                </button>

                <button
                  type="button"
                  data-testid="toggle-haptics-in-settings"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    const nextEnabled = !hudLayout.hapticsEnabled;
                    onChangeLayout({
                      ...hudLayout,
                      hapticsEnabled: nextEnabled,
                    });
                    soulsHaptics.setEnabled(nextEnabled);
                    if (nextEnabled) {
                      soulsHaptics.trigger('attack_light');
                    }
                  }}
                  className={`px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    hudLayout.hapticsEnabled
                      ? 'border-[#d49642] bg-[#2c1c14] text-[#ffe6bd]'
                      : 'border-[#5c4a35] bg-[#19151d] text-[#bdb09a] hover:border-[#c99346]'
                  }`}
                >
                  {hudLayout.hapticsEnabled ? 'Rung phản hồi: Bật' : 'Rung phản hồi: Tắt'}
                </button>

                {onToggleLandscapeRotate && (
                  <button
                    type="button"
                    data-testid="toggle-landscape-in-settings"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onToggleLandscapeRotate();
                    }}
                    className={`flex items-center gap-1 px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      landscapeRotated
                        ? 'border-[#56c8ff] bg-[#102430] text-[#d9f6ff]'
                        : 'border-[#5c4a35] bg-[#19151d] text-[#bdb09a] hover:border-[#c99346]'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    {landscapeRotated ? 'Xoay ngang: Đang Bật' : 'Xoay màn hình ngang'}
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleResetAll();
                }}
                className="flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-semibold border border-[#5c4a35] bg-[#19151d] text-[#d6c6ad] hover:border-[#c99346] cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Đặt lại tất cả
              </button>
            </div>
          </div>

          {/* Right: Button Selector + Exact Sliders */}
          <div className="md:col-span-5 flex flex-col gap-1.5 sm:gap-2.5 border border-[#4f3e2b] bg-[#18141c] p-2 sm:p-3.5">
            <div>
              <div className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#b5a793] mb-1">
                Chọn Nút Cần Chỉnh
              </div>
              <div className="grid grid-cols-4 gap-1">
                {HUD_CONTROL_ORDER.map((id) => {
                  const active = selectedId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      data-select-control={id}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setSelectedId(id);
                      }}
                      className={`px-1.5 py-1 text-[10px] sm:text-[11px] font-semibold border text-center truncate cursor-pointer transition-colors ${
                        active
                          ? 'border-[#e0a24b] bg-[#301e16] text-[#ffe8c2]'
                          : 'border-[#4a3b2c] bg-[#120f15] text-[#b8aa95] hover:border-[#9e7744]'
                      }`}
                    >
                      {HUD_CONTROL_META[id].shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="h-[1px] bg-[#4f3e2b]/70" />

            {/* Size Slider */}
            <label className="flex flex-col gap-0.5 text-[11px] sm:text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#e6d6bc] truncate pr-2">
                  Kích thước: {selectedMeta.shortLabel}
                </span>
                <span className="tabular-nums font-bold text-[#f5c76e]">
                  {Math.round(selectedCfg.scale * 100)}%
                </span>
              </div>
              <input
                type="range"
                aria-label={`Kích thước ${selectedMeta.label}`}
                min={65}
                max={165}
                step={5}
                value={Math.round(selectedCfg.scale * 100)}
                onChange={(e) =>
                  updateControl(selectedId, { scale: Number(e.target.value) / 100 })
                }
                className="w-full accent-[#d49642] cursor-pointer"
              />
            </label>

            {/* Position X & Y Sliders */}
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-0.5 text-[11px] sm:text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#e6d6bc]">Ngang (X)</span>
                  <span className="tabular-nums font-bold text-[#e6c387]">
                    {selectedCfg.x.toFixed(0)}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label={`Vị trí ngang ${selectedMeta.label}`}
                  min={5}
                  max={95}
                  step={1}
                  value={Math.round(selectedCfg.x)}
                  onChange={(e) =>
                    updateControl(selectedId, { x: Number(e.target.value) })
                  }
                  className="w-full accent-[#d49642] cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-0.5 text-[11px] sm:text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#e6d6bc]">Dọc (Y)</span>
                  <span className="tabular-nums font-bold text-[#e6c387]">
                    {selectedCfg.y.toFixed(0)}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label={`Vị trí dọc ${selectedMeta.label}`}
                  min={14}
                  max={95}
                  step={1}
                  value={Math.round(selectedCfg.y)}
                  onChange={(e) =>
                    updateControl(selectedId, { y: Number(e.target.value) })
                  }
                  className="w-full accent-[#d49642] cursor-pointer"
                />
              </label>
            </div>

            <div className="h-[1px] bg-[#4f3e2b]/70" />

            {/* Top Utility Icons Scale */}
            <label className="flex flex-col gap-0.5 text-[11px] sm:text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#e6d6bc]">
                  Cụm nút góc trên
                </span>
                <span className="tabular-nums font-bold text-[#f5c76e]">
                  {Math.round(hudLayout.topUtilityScale * 100)}%
                </span>
              </div>
              <input
                type="range"
                aria-label="Kích thước cụm nút góc trên"
                min={75}
                max={140}
                step={5}
                value={Math.round(hudLayout.topUtilityScale * 100)}
                onChange={(e) =>
                  onChangeLayout({
                    ...hudLayout,
                    topUtilityScale: Number(e.target.value) / 100,
                  })
                }
                className="w-full accent-[#d49642] cursor-pointer"
              />
            </label>

            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleResetOne();
                }}
                className="flex-1 py-1.5 sm:py-2 px-2.5 text-[11px] sm:text-xs font-semibold uppercase tracking-wider border border-[#5c4a35] bg-[#141017] text-[#cfc0a7] hover:border-[#c99346] cursor-pointer whitespace-nowrap"
              >
                Đặt lại nút này
              </button>
              <button
                type="button"
                data-testid="save-settings-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onClose();
                }}
                className="font-souls flex-1 py-1.5 sm:py-2 px-2.5 text-[11px] sm:text-xs font-bold uppercase tracking-widest border border-[#d49642] bg-[#2e1a15] text-[#ffe8c2] hover:bg-[#42231c] cursor-pointer whitespace-nowrap"
              >
                Lưu &amp; Đóng
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
