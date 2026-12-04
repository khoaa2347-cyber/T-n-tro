import React, { useMemo, useState } from 'react';
import { BookOpen, Coins, EyeOff, Gem, Heart, Shield, Sparkles, Sword, X } from 'lucide-react';
import {
  type BestiaryEntryViewModel,
  type BestiaryProgressMap,
  buildBestiaryViewModels,
  countEncounteredBosses,
} from '../game/bestiary';
import type { EnemyArchetype } from '../game/types';

interface BestiaryModalProps {
  open: boolean;
  progress: BestiaryProgressMap;
  onClose: () => void;
}

type BestiaryFilter = 'all' | 'boss' | 'miniboss' | 'encountered';

const CHAPTER_THEMES: Record<
  number,
  { accent: string; border: string; bg: string; elementLabel: string }
> = {
  0: {
    accent: '#f0b65b',
    border: 'border-[#b5843b]/70',
    bg: 'bg-[#221712]',
    elementLabel: 'Tro Tàn Thánh Điện',
  },
  1: {
    accent: '#7cd8ff',
    border: 'border-[#4a97bd]/70',
    bg: 'bg-[#101c24]',
    elementLabel: 'Huyết Băng',
  },
  2: {
    accent: '#ff7b47',
    border: 'border-[#c45633]/70',
    bg: 'bg-[#241310]',
    elementLabel: 'Lò Rèn Dung Nham',
  },
  3: {
    accent: '#8ee393',
    border: 'border-[#4c9658]/70',
    bg: 'bg-[#111f14]',
    elementLabel: 'Rừng Thẳm Hoang Dã',
  },
  4: {
    accent: '#a9cf65',
    border: 'border-[#6d8740]/70',
    bg: 'bg-[#181e12]',
    elementLabel: 'Đầm Lầy Độc',
  },
  5: {
    accent: '#c7b5ff',
    border: 'border-[#7c69b5]/70',
    bg: 'bg-[#171324]',
    elementLabel: 'Cổ Tự Sương Mù',
  },
};

const BossSigilSvg: React.FC<{ chapterIndex: number; kind: 'boss' | 'miniboss'; encountered: boolean }> = ({
  chapterIndex,
  kind,
  encountered,
}) => {
  const theme = CHAPTER_THEMES[chapterIndex] ?? CHAPTER_THEMES[0];
  const stroke = encountered ? theme.accent : '#5a4e42';
  const fill = encountered ? '#18141c' : '#121014';

  return (
    <svg viewBox="0 0 64 64" className="w-12 h-12 sm:w-14 sm:h-14 shrink-0" aria-hidden="true">
      <polygon
        points={kind === 'boss' ? '32,3 57,17 57,47 32,61 7,47 7,17' : '32,6 56,32 32,58 8,32'}
        fill={fill}
        stroke={stroke}
        strokeWidth="2"
      />
      {!encountered ? (
        <>
          <circle cx="32" cy="27" r="7" fill="none" stroke="#6f6152" strokeWidth="2" />
          <path d="M22 44 Q32 36 42 44" fill="none" stroke="#6f6152" strokeWidth="2" />
        </>
      ) : chapterIndex === 1 ? (
        <>
          <line x1="32" y1="12" x2="32" y2="52" stroke={stroke} strokeWidth="2" />
          <line x1="15" y1="22" x2="49" y2="42" stroke={stroke} strokeWidth="1.8" />
          <line x1="49" y1="22" x2="15" y2="42" stroke={stroke} strokeWidth="1.8" />
          <circle cx="32" cy="32" r="4.5" fill={stroke} />
        </>
      ) : chapterIndex === 2 ? (
        <>
          <path d="M20 44 L32 14 L44 44 Z" fill="none" stroke={stroke} strokeWidth="2" />
          <circle cx="32" cy="35" r="5" fill={stroke} />
        </>
      ) : chapterIndex === 3 ? (
        <>
          <path d="M22 46 Q32 16 42 46" fill="none" stroke={stroke} strokeWidth="2.2" />
          <line x1="32" y1="14" x2="32" y2="50" stroke={stroke} strokeWidth="2" />
          <circle cx="32" cy="28" r="4" fill={stroke} />
        </>
      ) : chapterIndex === 4 ? (
        <>
          <path d="M18 28 L26 42 L32 30 L38 42 L46 28" fill="none" stroke={stroke} strokeWidth="2.2" />
          <circle cx="25" cy="22" r="2.5" fill={stroke} />
          <circle cx="39" cy="22" r="2.5" fill={stroke} />
        </>
      ) : chapterIndex === 5 ? (
        <>
          <path d="M36 16 A14 14 0 1 0 36 48 A10 10 0 1 1 36 16 Z" fill={stroke} />
          <line x1="20" y1="20" x2="46" y2="46" stroke={stroke} strokeWidth="1.8" />
        </>
      ) : (
        <>
          <line x1="32" y1="12" x2="32" y2="50" stroke={stroke} strokeWidth="2.4" />
          <line x1="21" y1="26" x2="43" y2="26" stroke={stroke} strokeWidth="2.4" />
          <circle cx="32" cy="26" r="4.2" fill={stroke} />
        </>
      )}
    </svg>
  );
};

export const BestiaryModal: React.FC<BestiaryModalProps> = ({
  open,
  progress,
  onClose,
}) => {
  const [filter, setFilter] = useState<BestiaryFilter>('all');
  const allEntries = useMemo(() => buildBestiaryViewModels(progress), [progress]);
  const encounteredCount = useMemo(() => countEncounteredBosses(progress), [progress]);

  const filteredEntries = useMemo(() => {
    return allEntries.filter((item) => {
      if (filter === 'boss') return item.definition.kind === 'boss';
      if (filter === 'miniboss') return item.definition.kind === 'miniboss';
      if (filter === 'encountered') return item.encountered;
      return true;
    });
  }, [allEntries, filter]);

  const [selectedArchetype, setSelectedArchetype] = useState<EnemyArchetype | null>(() => {
    const firstEncountered = allEntries.find((e) => e.encountered);
    return firstEncountered?.definition.archetype ?? allEntries[0]?.definition.archetype ?? null;
  });

  if (!open) return null;

  const selectedEntry: BestiaryEntryViewModel | null =
    filteredEntries.find((e) => e.definition.archetype === selectedArchetype) ??
    filteredEntries[0] ??
    null;

  const selectedTheme =
    CHAPTER_THEMES[selectedEntry?.definition.chapterIndex ?? 0] ?? CHAPTER_THEMES[0];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-4 bg-[#09070b]/88">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sổ Tay Quái Vật"
        data-testid="bestiary-modal"
        className="w-full max-w-5xl max-h-[94%] flex flex-col overflow-hidden border border-[#8f6c3d] bg-[#141117] p-3 sm:p-5 shadow-[0_20px_60px_rgba(0,0,0,0.95)] text-[#dfd3be]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2.5 pb-3 border-b border-[#6e5638]/60 shrink-0">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <BookOpen className="w-5 h-5 text-[#f0ba52] shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <h2 className="font-souls text-base sm:text-xl font-bold tracking-widest uppercase text-[#f5e7ce] truncate">
                Sổ Tay Quái Vật
              </h2>
              <p className="text-[11px] sm:text-xs text-[#a89b87] mt-0.5 leading-snug tabular-nums">
                Đã chạm trán:{' '}
                <strong className="text-[#ffe099]">
                  {encounteredCount}/{allEntries.length}
                </strong>{' '}
                <span className="hidden sm:inline" aria-hidden="true">
                  ·{' '}
                </span>
                <span className="block sm:inline">
                  Chỉ số &amp; chiến lợi phẩm mở khóa ngay khi gặp Boss
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Đóng sổ tay quái vật"
            data-testid="close-bestiary-button"
            onClick={(e) => {
              e.currentTarget.blur();
              onClose();
            }}
            className="flex items-center justify-center min-w-[44px] min-h-[44px] border border-[#6e5638]/80 bg-[#1c1820] text-[#dfd1ba] hover:border-[#d49642] hover:text-[#fff3d6] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
          {(
            [
              { id: 'all', label: `Tất cả (${allEntries.length})` },
              {
                id: 'boss',
                label: `Boss Chính (${allEntries.filter((e) => e.definition.kind === 'boss').length})`,
              },
              {
                id: 'miniboss',
                label: `Boss Phụ (${allEntries.filter((e) => e.definition.kind === 'miniboss').length})`,
              },
              { id: 'encountered', label: `Đã chạm trán (${encounteredCount})` },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`bestiary-filter-${tab.id}`}
                onClick={() => setFilter(tab.id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-sm border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
                  active
                    ? 'border-[#d49642] bg-[#2a1b14] text-[#ffe5b0]'
                    : 'border-[#594833]/75 bg-[#19151d] text-[#b5a793] hover:border-[#8f6c3d] hover:text-[#f0dfc4]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Body: Roster + Inspector */}
        <div className="mt-3 flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[0.95fr_1.35fr] gap-3 overflow-hidden">
          {/* Left Column: Boss List */}
          <div
            data-testid="bestiary-roster-list"
            className="overflow-y-auto pr-1 space-y-1.5 border border-[#4a3b2c]/70 bg-[#0f0d12] p-2 max-h-[168px] md:max-h-none"
          >
            {filteredEntries.length === 0 ? (
              <div className="p-4 text-center text-xs text-[#9c8e7b] leading-relaxed">
                Chưa có Boss nào trong danh mục này. Hãy bước vào Thánh Điện và đối mặt với kẻ thù để ghi chép vào Sổ Tay!
              </div>
            ) : (
              filteredEntries.map((item) => {
                const isSelected =
                  selectedEntry?.definition.archetype === item.definition.archetype;
                const chapterLabel = item.definition.chapterTitle.split('·')[0].trim();
                const kindLabel =
                  item.definition.kind === 'boss' ? 'Boss Chính' : 'Boss Phụ';

                return (
                  <button
                    key={item.definition.archetype}
                    type="button"
                    data-testid={`bestiary-entry-${item.definition.archetype}`}
                    onClick={() => setSelectedArchetype(item.definition.archetype)}
                    className={`w-full text-left px-3 py-2.5 min-h-[48px] rounded-sm border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'border-[#e0a24b] bg-[#261914] text-[#fff0d1]'
                        : item.encountered
                          ? 'border-[#4a3b2c]/80 bg-[#17131a] text-[#dfd3be] hover:border-[#8f6c3d]'
                          : 'border-[#332922]/70 bg-[#131015] text-[#84786a] hover:border-[#594833]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-souls text-xs sm:text-sm font-bold tracking-wide truncate">
                        {item.encountered
                          ? item.definition.name
                          : `??? · ${kindLabel} ${chapterLabel}`}
                      </div>
                      <div className="text-[11px] opacity-80 truncate mt-0.5 tabular-nums">
                        {chapterLabel} · {kindLabel}
                        {item.encountered && item.stats
                          ? ` · ${item.stats.hp} HP`
                          : ' · Chưa chạm trán'}
                      </div>
                    </div>

                    <div className="shrink-0 text-right text-[11px] tabular-nums">
                      {item.encountered ? (
                        <span className="text-[#9de6a8] font-semibold">
                          Hạ: {item.defeated}
                        </span>
                      ) : (
                        <EyeOff className="w-4 h-4 text-[#6d6054]" />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right Column: Boss Detail Inspector */}
          <div
            data-testid="bestiary-detail-panel"
            className="overflow-y-auto border border-[#4a3b2c]/70 bg-[#0f0d12] p-3 sm:p-4"
          >
            {!selectedEntry ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-4 text-xs text-[#9c8e7b]">
                Chọn một mục từ danh sách bên trái để xem thông tin chi tiết.
              </div>
            ) : !selectedEntry.encountered ? (
              <div
                data-testid="bestiary-locked-detail"
                className="h-full flex flex-col items-center justify-center text-center p-4 sm:p-6"
              >
                <BossSigilSvg
                  chapterIndex={selectedEntry.definition.chapterIndex}
                  kind={selectedEntry.definition.kind}
                  encountered={false}
                />
                <h3 className="mt-3 font-souls text-base sm:text-lg font-bold tracking-wider uppercase text-[#c4b49c]">
                  Hồ Sơ Chưa Giải Mã
                </h3>
                <p className="mt-2 text-xs sm:text-sm text-[#9c8e7b] max-w-md leading-relaxed">
                  Thực thể này xuất hiện tại{' '}
                  <strong className="text-[#e3c38d]">
                    {selectedEntry.definition.chapterTitle}
                  </strong>{' '}
                  ({selectedEntry.definition.stageTitle}).
                </p>
                <p className="mt-2 text-xs text-[#7d7061] max-w-sm leading-relaxed">
                  Chỉ số chiến đấu, điểm yếu và danh sách vật phẩm rơi ra sẽ tự động được ghi lại ngay khi bạn chạm trán kẻ địch này trong chiến dịch.
                </p>
              </div>
            ) : (
              <div data-testid="bestiary-unlocked-detail" className="space-y-4">
                {/* Identity Header */}
                <div className="flex items-start gap-3 pb-3 border-b border-[#3c2f23]">
                  <BossSigilSvg
                    chapterIndex={selectedEntry.definition.chapterIndex}
                    kind={selectedEntry.definition.kind}
                    encountered={true}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-semibold text-[#b8a58c] truncate">
                      {selectedEntry.definition.chapterTitle} ·{' '}
                      {selectedEntry.definition.kind === 'boss'
                        ? 'Boss Chính'
                        : 'Boss Phụ'}
                    </div>
                    <h3 className="font-souls text-lg sm:text-2xl font-extrabold tracking-wide text-[#ffe8be] mt-0.5 leading-tight">
                      {selectedEntry.definition.name}
                    </h3>
                    <div className="text-xs text-[#c7b59a] mt-0.5">
                      {selectedEntry.definition.stageTitle} · {selectedTheme.elementLabel}
                    </div>
                  </div>
                </div>

                {/* Combat Stats Grid */}
                {selectedEntry.stats && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="border border-[#4a3b2c]/75 bg-[#17131a] p-2.5">
                      <div className="flex items-center gap-1 text-[11px] text-[#a89a86]">
                        <Heart className="w-3.5 h-3.5 text-[#e65c5c]" />
                        <span>Sinh Lực</span>
                      </div>
                      <div className="mt-1 font-souls text-base font-bold text-[#ffcfcf] tabular-nums">
                        {selectedEntry.stats.hp.toLocaleString('vi-VN')} HP
                      </div>
                    </div>

                    <div className="border border-[#4a3b2c]/75 bg-[#17131a] p-2.5">
                      <div className="flex items-center gap-1 text-[11px] text-[#a89a86]">
                        <Shield className="w-3.5 h-3.5 text-[#f0ba52]" />
                        <span>Tư Thế</span>
                      </div>
                      <div className="mt-1 font-souls text-base font-bold text-[#ffe5a3] tabular-nums">
                        {selectedEntry.stats.poise} Poise
                      </div>
                    </div>

                    <div className="border border-[#4a3b2c]/75 bg-[#17131a] p-2.5">
                      <div className="flex items-center gap-1 text-[11px] text-[#a89a86]">
                        <Sword className="w-3.5 h-3.5 text-[#f08b52]" />
                        <span>Sát Thương</span>
                      </div>
                      <div className="mt-1 font-souls text-base font-bold text-[#ffd2b5] tabular-nums">
                        {selectedEntry.stats.damageRange}
                      </div>
                    </div>

                    <div className="border border-[#4a3b2c]/75 bg-[#17131a] p-2.5">
                      <div className="flex items-center gap-1 text-[11px] text-[#a89a86]">
                        <Sparkles className="w-3.5 h-3.5 text-[#7ee38e]" />
                        <span>Gặp / Hạ</span>
                      </div>
                      <div className="mt-1 font-souls text-base font-bold text-[#c8f7d0] tabular-nums">
                        {selectedEntry.encounters} / {selectedEntry.defeated}
                      </div>
                    </div>
                  </div>
                )}

                {/* Lore & Tactical Notes */}
                <div className="space-y-2">
                  <h4 className="font-souls text-xs font-bold tracking-wider uppercase text-[#e6c280]">
                    Hồ Sơ &amp; Chiến Thuật
                  </h4>
                  <p className="text-xs sm:text-sm text-[#d8cbb8] leading-relaxed">
                    {selectedEntry.lore}
                  </p>
                  <p className="text-xs text-[#b8e2c0] bg-[#132018] border border-[#3e6b4a]/70 p-2.5 leading-relaxed">
                    <strong className="text-[#8ef0a3]">Mẹo đối đầu:</strong>{' '}
                    {selectedEntry.tacticTip}
                  </p>
                </div>

                {/* Special Combat Traits */}
                {selectedEntry.traits.length > 0 && (
                  <div className="space-y-1.5">
                    <h4 className="font-souls text-xs font-bold tracking-wider uppercase text-[#e6c280]">
                      Đặc Tính Chiến Đấu
                    </h4>
                    <ul className="space-y-1 text-xs text-[#cfc0aa]">
                      {selectedEntry.traits.map((trait) => (
                        <li key={trait} className="flex items-start gap-2">
                          <span className="text-[#d49642] mt-0.5">•</span>
                          <span>{trait}</span>
                        </li>
                      ))}
                      {selectedEntry.stats?.shielded && (
                        <li className="flex items-start gap-2">
                          <span className="text-[#d49642] mt-0.5">•</span>
                          <span>Mang khiên cứng chắn sát thương đòn đánh nhẹ từ chính diện</span>
                        </li>
                      )}
                      {selectedEntry.stats && selectedEntry.stats.evasionChance > 0 && (
                        <li className="flex items-start gap-2">
                          <span className="text-[#d49642] mt-0.5">•</span>
                          <span className="tabular-nums">
                            Tỷ lệ né đòn nội tại:{' '}
                            {Math.round(selectedEntry.stats.evasionChance * 100)}%
                          </span>
                        </li>
                      )}
                    </ul>
                  </div>
                )}

                {/* Loot Drops */}
                <div className="space-y-2 pt-1">
                  <h4 className="font-souls text-xs font-bold tracking-wider uppercase text-[#e6c280]">
                    Chiến Lợi Phẩm Rơi Ra (Loot Drops)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedEntry.lootDrops.map((loot) => (
                      <div
                        key={loot.label}
                        className={`border p-2.5 flex flex-col gap-1 ${
                          loot.rarity === 'gem'
                            ? 'border-[#4385a8]/75 bg-[#0e1b24]'
                            : loot.rarity === 'ash'
                              ? 'border-[#b5843b]/75 bg-[#211811]'
                              : loot.rarity === 'recovery'
                                ? 'border-[#548c62]/75 bg-[#121f16]'
                                : 'border-[#7c69b5]/75 bg-[#181424]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {loot.rarity === 'gem' ? (
                            <Gem className="w-4 h-4 text-[#56c8ff] shrink-0" />
                          ) : loot.rarity === 'ash' ? (
                            <Coins className="w-4 h-4 text-[#f0ba52] shrink-0" />
                          ) : (
                            <Sparkles className="w-4 h-4 text-[#8ee393] shrink-0" />
                          )}
                          <span className="text-[11px] sm:text-xs text-[#c7b8a0] leading-snug">
                            {loot.label}
                          </span>
                        </div>
                        <div className="pl-6 text-xs sm:text-sm font-bold text-[#ffe5a3] tabular-nums leading-snug">
                          {loot.amount}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
