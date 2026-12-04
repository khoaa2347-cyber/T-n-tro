import React, { useRef, useState } from 'react';
import {
  ArrowUp,
  Crosshair,
  Flame,
  RotateCw,
  Shield,
  Sword,
  Swords,
} from 'lucide-react';
import type { SoulsEngine } from '../game/engine';
import type { HudLayoutSettings } from '../game/hudLayout';
import type { PlayerWeaponId, QteState } from '../game/types';
import {
  mapJoystickVectorForRotation,
  mapPointerDeltaForRotation,
} from '../utils/iosFullscreen';

interface MobileTouchControlsProps {
  engineRef: React.RefObject<SoulsEngine | null>;
  flasks: number;
  lockedOn: boolean;
  equippedWeapon: PlayerWeaponId;
  hudLayout: HudLayoutSettings;
  qte?: QteState | null;
  landscapeRotated?: boolean;
}

export const MobileTouchControls: React.FC<MobileTouchControlsProps> = ({
  engineRef,
  flasks,
  lockedOn,
  equippedWeapon,
  hudLayout,
  qte,
  landscapeRotated = false,
}) => {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [guardActive, setGuardActive] = useState(false);

  const stickPointerId = useRef<number | null>(null);
  const stickCenter = useRef({ x: 0, y: 0 });
  const camPointerId = useRef<number | null>(null);
  const camLastPos = useRef({ x: 0, y: 0 });

  const maxRadius = 42;
  const c = hudLayout.controls;

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (stickPointerId.current !== null) return;
    const rect = e.currentTarget.getBoundingClientRect();
    stickPointerId.current = e.pointerId;
    stickCenter.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateStick(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (stickPointerId.current !== e.pointerId) return;
    updateStick(e.clientX, e.clientY);
  };

  const handleStickEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (stickPointerId.current !== e.pointerId) return;
    stickPointerId.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    setKnobOffset({ x: 0, y: 0 });
    engineRef.current?.setVirtualJoystick(0, 0);
  };

  const updateStick = (cx: number, cy: number) => {
    const scale = Math.max(0.5, c.joystick.scale);
    const mapped = mapJoystickVectorForRotation(
      cx,
      cy,
      stickCenter.current.x,
      stickCenter.current.y,
      landscapeRotated,
    );
    const dx = mapped.dx / scale;
    const dy = mapped.dy / scale;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxRadius, dist);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;
    setKnobOffset({ x: ox, y: oy });
    engineRef.current?.setVirtualJoystick(ox / maxRadius, oy / maxRadius);
  };

  // Right-half swipe camera orbit
  const handleCamDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camPointerId.current !== null) return;
    camPointerId.current = e.pointerId;
    camLastPos.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleCamMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camPointerId.current !== e.pointerId) return;
    const rawDx = e.clientX - camLastPos.current.x;
    const rawDy = e.clientY - camLastPos.current.y;
    camLastPos.current = { x: e.clientX, y: e.clientY };
    const mapped = mapPointerDeltaForRotation(rawDx, rawDy, landscapeRotated);
    engineRef.current?.addCameraOrbitDelta(mapped.dx * 1.4, mapped.dy * 1.2);
  };

  const handleCamEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (camPointerId.current !== e.pointerId) return;
    camPointerId.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const posStyle = (id: keyof typeof c): React.CSSProperties => ({
    left: `${c[id].x}%`,
    top: `${c[id].y}%`,
    transform: `translate(-50%, -50%) scale(${c[id].scale})`,
  });

  const lightLabel =
    equippedWeapon === 'bow'
      ? 'Bắn'
      : equippedWeapon === 'greathammer'
        ? 'Đập'
        : equippedWeapon === 'spear'
          ? 'Đâm'
          : 'Chém';
  const heavyLabel = equippedWeapon === 'bow' ? '3 Tên' : 'Nặng';

  return (
    <div
      data-testid="touch-controls-overlay"
      className="fixed inset-0 z-15 pointer-events-none touch-zone"
    >
      {/* Right-half camera swipe zone (behind buttons) */}
      <div
        className="absolute top-14 right-0 bottom-0 w-1/2 pointer-events-auto touch-zone"
        onPointerDown={handleCamDown}
        onPointerMove={handleCamMove}
        onPointerUp={handleCamEnd}
        onPointerCancel={handleCamEnd}
      />

      {/* Virtual Analog Stick */}
      <div
        data-control-id="joystick"
        style={posStyle('joystick')}
        className="absolute w-28 h-28 rounded-full border-2 border-[#8c7047]/65 bg-[#120e14]/55 flex items-center justify-center pointer-events-auto touch-zone"
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickEnd}
        onPointerCancel={handleStickEnd}
        aria-label="Cần điều khiển di chuyển"
      >
        <div
          className="w-11 h-11 rounded-full border border-[#e0aa58] bg-[#36241a]/90 shadow-[0_2px_10px_rgba(0,0,0,0.85)] pointer-events-none"
          style={{
            transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
          }}
        />
      </div>

      {/* Lock-On */}
      <button
        type="button"
        tabIndex={-1}
        data-control-id="lockon"
        style={posStyle('lockon')}
        aria-label="Khóa mục tiêu"
        onPointerDown={(e) => {
          e.stopPropagation();
          engineRef.current?.triggerAction('lockon');
        }}
        className={`absolute w-11 h-11 rounded-full border flex flex-col items-center justify-center transition-colors pointer-events-auto touch-zone cursor-pointer ${
          lockedOn
            ? 'border-[#ffd266] bg-[#382716]/90 text-[#ffe08a]'
            : 'border-[#7d6240]/80 bg-[#141016]/85 text-[#d6c6ad]'
        }`}
      >
        <Crosshair className="w-4 h-4" />
        <span className="text-[8px] font-bold uppercase tracking-tighter">Khóa</span>
      </button>

      {/* Healing Flask */}
      <button
        type="button"
        tabIndex={-1}
        data-control-id="heal"
        style={posStyle('heal')}
        aria-label="Bình Tàn Tro Hồi Máu"
        onPointerDown={(e) => {
          e.stopPropagation();
          engineRef.current?.triggerAction('heal');
        }}
        className="absolute w-12 h-12 rounded-full border border-[#a87938]/85 bg-[#1d1412]/85 text-[#ffbe6b] flex flex-col items-center justify-center active:opacity-85 pointer-events-auto touch-zone cursor-pointer"
      >
        <Flame className="w-4 h-4" />
        <span className="text-[9px] font-bold tabular-nums">{flasks}</span>
      </button>

      {/* Guard / Parry */}
      <button
        type="button"
        tabIndex={-1}
        data-control-id="guard"
        style={posStyle('guard')}
        aria-label="Đỡ và Phản đòn"
        onPointerDown={(e) => {
          e.stopPropagation();
          setGuardActive(true);
          engineRef.current?.setGuardHeld(true);
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          setGuardActive(false);
          engineRef.current?.setGuardHeld(false);
        }}
        onPointerLeave={() => {
          setGuardActive(false);
          engineRef.current?.setGuardHeld(false);
        }}
        onPointerCancel={() => {
          setGuardActive(false);
          engineRef.current?.setGuardHeld(false);
        }}
        className={`absolute w-13 h-13 rounded-full border flex flex-col items-center justify-center transition-colors pointer-events-auto touch-zone cursor-pointer ${
          guardActive
            ? 'border-[#ffe08a] bg-[#332717]/95 text-[#fff0c2]'
            : 'border-[#8f7146]/85 bg-[#161219]/88 text-[#dfd1ba]'
        }`}
      >
        <Shield className="w-5 h-5" />
        <span className="text-[9px] font-bold uppercase">Đỡ/Phản</span>
      </button>

      {/* Dodge Roll */}
      <button
        type="button"
        tabIndex={-1}
        data-control-id="roll"
        style={posStyle('roll')}
        aria-label="Né tránh"
        onPointerDown={(e) => {
          e.stopPropagation();
          engineRef.current?.triggerAction('roll');
        }}
        className="absolute w-14 h-14 rounded-full border-2 border-[#a88248]/90 bg-[#1a151c]/90 text-[#f2e2c6] flex flex-col items-center justify-center active:opacity-80 pointer-events-auto touch-zone cursor-pointer"
      >
        <RotateCw className="w-5 h-5" />
        <span className="text-[9px] font-bold uppercase">Né</span>
      </button>

      {/* Jump (also converts any attack press mid-air into Jump Plunge Slam except Bow) */}
      <button
        type="button"
        tabIndex={-1}
        data-control-id="jump"
        style={posStyle('jump')}
        aria-label="Nhảy"
        onPointerDown={(e) => {
          e.stopPropagation();
          engineRef.current?.triggerAction('jump');
        }}
        className="absolute w-13 h-13 rounded-full border-2 border-[#7ba865]/90 bg-[#151e16]/90 text-[#dcf2cc] flex flex-col items-center justify-center active:opacity-80 pointer-events-auto touch-zone cursor-pointer"
      >
        <ArrowUp className="w-5 h-5" />
        <span className="text-[9px] font-bold uppercase">Nhảy</span>
      </button>

      {/* Heavy Attack (or 3-Arrow Backstep on Bow) */}
      <button
        type="button"
        tabIndex={-1}
        data-control-id="heavy"
        style={posStyle('heavy')}
        aria-label={equippedWeapon === 'bow' ? 'Nhảy lùi bắn 3 tên' : 'Đòn Nặng'}
        onPointerDown={(e) => {
          e.stopPropagation();
          engineRef.current?.triggerAction('heavy');
        }}
        className="absolute w-13 h-13 rounded-full border border-[#b55528]/90 bg-[#261412]/90 text-[#ffb58a] flex flex-col items-center justify-center active:opacity-80 pointer-events-auto touch-zone cursor-pointer"
      >
        <Swords className="w-5 h-5" />
        <span className="text-[9px] font-bold uppercase">{heavyLabel}</span>
      </button>

      {/* Primary Attack (Hold-to-Charge for Bow, Instant Strike for Melee — enlarges & blinks in place during Boss QTE) */}
      {(() => {
        const qteActive = Boolean(qte?.active);
        const qtePct = qteActive
          ? Math.round(
              Math.max(
                0,
                Math.min(100, ((qte?.progress ?? 0) / Math.max(1, qte?.maxProgress ?? 100)) * 100),
              ),
            )
          : 0;
        const lightStyle: React.CSSProperties = {
          left: `${c.light.x}%`,
          top: `${c.light.y}%`,
          transform: `translate(-50%, -50%) scale(${c.light.scale * (qteActive ? 1.38 : 1)})`,
        };
        return (
          <button
            type="button"
            tabIndex={-1}
            data-control-id="light"
            data-qte-mash-active={qteActive ? 'true' : 'false'}
            style={lightStyle}
            aria-label={
              qteActive
                ? 'Chạm liên tục để giằng co với Boss'
                : equippedWeapon === 'bow'
                  ? 'Giữ để tụ lực bắn cung'
                  : 'Tấn công nhanh'
            }
            onPointerDown={(e) => {
              e.stopPropagation();
              if (qteActive) {
                engineRef.current?.mashQte();
              } else {
                engineRef.current?.setBowChargeHeld(true);
              }
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              if (!qteActive) {
                engineRef.current?.setBowChargeHeld(false);
              }
            }}
            onPointerCancel={() => {
              if (!qteActive) {
                engineRef.current?.setBowChargeHeld(false);
              }
            }}
            onPointerLeave={() => {
              if (!qteActive) {
                engineRef.current?.setBowChargeHeld(false);
              }
            }}
            className={`absolute w-16 h-16 rounded-full border-2 flex flex-col items-center justify-center active:scale-95 pointer-events-auto touch-zone cursor-pointer transition-[transform,background-color,border-color] duration-150 ${
              qteActive
                ? 'z-30 animate-qte-mash-btn border-[#ffe47a] bg-[#752612]/95 text-[#fff7d1]'
                : 'border-[#d49642] bg-[#301915]/92 text-[#ffe8c2] shadow-[0_4px_16px_rgba(0,0,0,0.85)] active:opacity-80'
            }`}
          >
            {qteActive ? (
              <>
                <Swords className="w-6 h-6 text-[#ffe88c]" />
                <span className="text-[10px] font-extrabold uppercase tracking-wider leading-none mt-0.5">
                  NHẤP!
                </span>
                <span className="text-[9px] font-bold tabular-nums text-[#ffd56e] leading-none mt-0.5">
                  {qtePct}%
                </span>
              </>
            ) : (
              <>
                <Sword className="w-6 h-6" />
                <span className="text-[10px] font-bold uppercase">{lightLabel}</span>
              </>
            )}
          </button>
        );
      })()}
    </div>
  );
};
