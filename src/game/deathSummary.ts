import type { HudSnapshot } from './types';
import { WEAPON_CATALOG } from './weaponShop';

export interface DeathSummaryModel {
  locationLabel: string;
  defeatCause: string;
  weaponName: string;
  elapsedFormatted: string;
  damageDealt: number;
  damageTaken: number;
  parryCount: number;
  perfectDodgeCount: number;
  enemiesDefeated: number;
  souls: number;
  dps: number;
  dealtSharePercent: number;
  activeBossName: string | null;
  activeBossRemainingPercent: number | null;
  bossReached: boolean;
  tacticalHints: string[];
}

export function formatRunDuration(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function computeDamageExchangeStats(
  damageDealt: number,
  damageTaken: number,
  elapsedTime: number,
): { dps: number; dealtSharePercent: number } {
  const safeDealt = Math.max(0, Math.round(damageDealt));
  const safeTaken = Math.max(0, Math.round(damageTaken));
  const safeTime = Math.max(1, elapsedTime);
  const dps = Math.round((safeDealt / safeTime) * 10) / 10;
  const totalExchange = safeDealt + safeTaken;
  const dealtSharePercent =
    totalExchange > 0 ? Math.round((safeDealt / totalExchange) * 100) : 50;
  return { dps, dealtSharePercent };
}

export function buildDeathSummaryModel(hud: HudSnapshot): DeathSummaryModel {
  const weaponDef = WEAPON_CATALOG[hud.equippedWeapon] ?? WEAPON_CATALOG.sword;
  const { dps, dealtSharePercent } = computeDamageExchangeStats(
    hud.damageDealt,
    hud.damageTaken,
    hud.elapsedTime,
  );

  const activeBossRemainingPercent =
    hud.activeBoss && hud.activeBoss.maxHp > 0
      ? Math.max(
          1,
          Math.min(100, Math.ceil((hud.activeBoss.hp / hud.activeBoss.maxHp) * 100)),
        )
      : null;

  const tacticalHints: string[] = [];

  if (hud.activeBoss && activeBossRemainingPercent !== null) {
    if (activeBossRemainingPercent <= 25) {
      tacticalHints.push(
        `${hud.activeBoss.name} chỉ còn ${activeBossRemainingPercent}% Sinh Lực — bạn có thể chọn "Tái Đấu Màn Boss" để dứt điểm ngay.`,
      );
    } else {
      tacticalHints.push(
        `Hãy quan sát nhịp vung vũ khí của ${hud.activeBoss.name} trước khi tung chuỗi đánh để tránh bị phản kích.`,
      );
    }
  }

  if (hud.parryCount === 0) {
    tacticalHints.push(
      'Chưa thực hiện được cú Phản Đòn nào — thử bấm Shift hoặc L ngay trước khi đòn đánh địch chạm tới để phá Tư Thế nhanh.',
    );
  } else if (hud.parryCount >= 3) {
    tacticalHints.push(
      `Khả năng Phản Đòn rất tốt (${hud.parryCount} lần) — tận dụng khoảnh khắc địch Vỡ Thế để tung đòn chí mạng.`,
    );
  }

  if (hud.perfectDodgeCount === 0 && hud.damageTaken >= 100) {
    tacticalHints.push(
      'Kết hợp lăn né (Space) hoặc nhảy (C) khi gặp đòn quét ngang để kích hoạt khung bất tử (i-frame) và giữ máu cho Boss.',
    );
  }

  if (hud.enemiesDefeated === 0 && tacticalHints.length < 3) {
    tacticalHints.push(
      'Khóa mục tiêu (Tab / Q) và giữ khoảng cách hợp lý thay vì lao vào giữa đám đông ngay đầu màn.',
    );
  }

  if (tacticalHints.length === 0) {
    tacticalHints.push(
      'Quản lý Thể Lực (Stamina) chặt chẽ và luôn chừa đủ lực cho một cú lăn né sau mỗi combo.',
    );
  }

  const locationLabel = `Chương ${hud.chapter}/${hud.totalChapters} · Màn ${hud.wave}/${hud.totalWaves}`;
  const defeatCause =
    hud.defeatCause?.trim() ||
    (hud.activeBoss
      ? `Ngã xuống trước ${hud.activeBoss.name}`
      : 'Sinh lực cạn kiệt trong giao tranh');

  return {
    locationLabel,
    defeatCause,
    weaponName: weaponDef.name,
    elapsedFormatted: formatRunDuration(hud.elapsedTime),
    damageDealt: Math.max(0, Math.round(hud.damageDealt)),
    damageTaken: Math.max(0, Math.round(hud.damageTaken)),
    parryCount: Math.max(0, Math.round(hud.parryCount)),
    perfectDodgeCount: Math.max(0, Math.round(hud.perfectDodgeCount)),
    enemiesDefeated: Math.max(0, Math.round(hud.enemiesDefeated)),
    souls: Math.max(0, Math.round(hud.souls)),
    dps,
    dealtSharePercent,
    activeBossName: hud.activeBoss?.name ?? null,
    activeBossRemainingPercent,
    bossReached: hud.bossReached,
    tacticalHints: tacticalHints.slice(0, 3),
  };
}

export function formatDeathSummaryShareText(summary: DeathSummaryModel): string {
  const lines = [
    '⚔️ TÀN TRO THÁNH ĐIỆN · Tổng Kết Chiến Trận',
    `📍 ${summary.locationLabel} — ${summary.defeatCause}`,
    `🗡️ Vũ khí: ${summary.weaponName} | ⏱️ ${summary.elapsedFormatted}`,
    `💥 Tổng sát thương: ${summary.damageDealt.toLocaleString('vi-VN')}`,
    `🛡️ Phản đòn (Parry): ${summary.parryCount}`,
    `💀 Kẻ địch hạ gục: ${summary.enemiesDefeated}`,
  ];

  if (summary.activeBossName && summary.activeBossRemainingPercent !== null) {
    lines.push(
      `👑 ${summary.activeBossName}: còn ${summary.activeBossRemainingPercent}% Sinh Lực`,
    );
  }

  lines.push('#TanTroThanhDien #SoulsLike');
  return lines.join('\n');
}

