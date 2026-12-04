import React, { useState } from 'react';
import { Check, Coins, Dices, Eye, Gem, Shield, Sparkles, Sword, X } from 'lucide-react';
import type { PlayerWeaponId, WeaponSkinId } from '../game/types';
import {
  getEquippedSkinForWeapon,
  type ShopProfile,
  SKIN_DUPLICATE_REFUND_GEMS,
  SKIN_GACHA_COST_GEMS,
  UPCOMING_SKINS,
  WEAPON_CATALOG,
  WEAPON_ORDER,
  WEAPON_SKIN_CATALOG,
  WEAPON_SKIN_ORDER,
  type WeaponSkinDefinition,
} from '../game/weaponShop';

export interface ShopSkinRollFeedback {
  ok: boolean;
  wonSkin: WeaponSkinDefinition | null;
  isDuplicate: boolean;
  refundedGems: number;
  error?: string;
}

interface ShopModalProps {
  profile: ShopProfile;
  isOnline?: boolean;
  isLoggedIn?: boolean;
  onBuyWeapon: (weaponId: PlayerWeaponId) => void;
  onEquipWeapon: (weaponId: PlayerWeaponId) => void;
  onRollSkin: () => Promise<ShopSkinRollFeedback>;
  onEquipWeaponSkin: (
    weaponId: PlayerWeaponId,
    skinId: WeaponSkinId | null,
  ) => void;
  onTestSkin: (skinId: WeaponSkinId) => void;
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  profile,
  isOnline = true,
  isLoggedIn = false,
  onBuyWeapon,
  onEquipWeapon,
  onRollSkin,
  onEquipWeaponSkin,
  onTestSkin,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'weapons' | 'skins'>('weapons');
  const [isRolling, setIsRolling] = useState(false);
  const [gachaFeedback, setGachaFeedback] =
    useState<ShopSkinRollFeedback | null>(null);

  const handleRollClick = async () => {
    if (isRolling || (profile.gems ?? 0) < SKIN_GACHA_COST_GEMS) return;
    setIsRolling(true);
    try {
      const res = await onRollSkin();
      setGachaFeedback(res);
    } catch (err) {
      setGachaFeedback({
        ok: false,
        wonSkin: null,
        isDuplicate: false,
        refundedGems: 0,
        error:
          err instanceof Error
            ? err.message
            : 'Không thể quay skin lúc này, vui lòng thử lại.',
      });
    } finally {
      setIsRolling(false);
    }
  };

  const canAffordGacha = (profile.gems ?? 0) >= SKIN_GACHA_COST_GEMS;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-4 bg-[#09070b]/86">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Cửa hàng vũ khí"
        data-testid="shop-modal"
        className="w-full max-w-4xl max-h-[94%] overflow-y-auto border border-[#8f6c3d] bg-[#141117] p-3 sm:p-5 shadow-[0_20px_60px_rgba(0,0,0,0.95)] text-[#dfd3be]"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#6e5638]/60">
          <div className="min-w-0">
            <h2 className="font-souls text-base sm:text-xl font-bold tracking-widest uppercase text-[#f5e7ce] truncate">
              Cửa Hàng Vũ Khí &amp; Skin
            </h2>
            <p className="text-[11px] sm:text-xs text-[#a89b87] mt-0.5 truncate">
              Mở khóa vũ khí bằng điểm và quay Skin Vũ Khí bằng 50 Gem.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              data-testid="shop-gems-display"
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 border border-[#4a9cc2]/80 bg-[#101d26] text-[#a6ebff] text-xs sm:text-sm font-bold tabular-nums"
            >
              <Gem className="w-4 h-4 text-[#56c8ff] shrink-0" />
              <span>{(profile.gems ?? 0).toLocaleString('vi-VN')} Gem</span>
            </div>
            <div
              data-testid="shop-points-display"
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 border border-[#b5843b]/80 bg-[#221912] text-[#ffd98e] text-xs sm:text-sm font-bold tabular-nums"
            >
              <Coins className="w-4 h-4 text-[#f2b84b] shrink-0" />
              <span>{profile.points.toLocaleString('vi-VN')} điểm</span>
            </div>
            <button
              type="button"
              aria-label="Đóng cửa hàng"
              onClick={(e) => {
                e.currentTarget.blur();
                onClose();
              }}
              className="flex items-center justify-center min-w-[44px] min-h-[44px] border border-[#6e5638]/80 bg-[#1c1820] text-[#dfd1ba] hover:border-[#d49642] hover:text-[#fff3d6] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="shop-tab-weapons"
            onClick={() => setActiveTab('weapons')}
            className={`min-h-[44px] px-4 py-2 border text-xs font-souls font-bold uppercase tracking-wider cursor-pointer ${
              activeTab === 'weapons'
                ? 'border-[#e0a24b] bg-[#2a1b14] text-[#ffe5ad]'
                : 'border-[#4a3c2d] bg-[#18141c] text-[#b5a793]'
            }`}
          >
            Vũ Khí Chiến Đấu
          </button>
          <button
            type="button"
            data-testid="shop-tab-skins"
            onClick={() => setActiveTab('skins')}
            className={`min-h-[44px] px-4 py-2 border text-xs font-souls font-bold uppercase tracking-wider cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'skins'
                ? 'border-[#56c8ff] bg-[#11222d] text-[#c7f2ff]'
                : 'border-[#4a3c2d] bg-[#18141c] text-[#b5a793]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Skin Vũ Khí</span>
          </button>
        </div>

        {activeTab === 'weapons' ? (
          /* Weapon Grid (2x2 on landscape phones & desktop, 1-col on narrow portrait) */
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3.5">
            {WEAPON_ORDER.map((weaponId) => {
              const def = WEAPON_CATALOG[weaponId];
              const isOwned = profile.unlockedWeapons.includes(weaponId);
              const isEquipped = profile.equippedWeapon === weaponId;
              const canAfford = profile.points >= def.price;
              const activeSkinId = getEquippedSkinForWeapon(profile, weaponId);
              const activeSkin = activeSkinId
                ? WEAPON_SKIN_CATALOG[activeSkinId]
                : null;

              return (
                <div
                  key={weaponId}
                  data-testid={`shop-weapon-${weaponId}`}
                  className={`flex flex-col justify-between p-3 sm:p-3.5 border transition-colors ${
                    isEquipped
                      ? 'border-[#e8aa4f] bg-[#241813]/95 shadow-[0_0_20px_rgba(212,150,66,0.16)]'
                      : isOwned
                        ? 'border-[#7a603c] bg-[#1a151d]'
                        : 'border-[#4a3c2d] bg-[#161218]'
                  }`}
                >
                  <div>
                    {/* Title + Price / Status */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {weaponId === 'sword' ? (
                            <Shield className="w-4 h-4 text-[#d4a359] shrink-0" />
                          ) : (
                            <Sword className="w-4 h-4 text-[#f0aa4f] shrink-0" />
                          )}
                          <h3 className="font-souls text-sm sm:text-base font-bold tracking-wider text-[#f5e7ce] truncate">
                            {def.name}
                          </h3>
                        </div>
                        <p className="text-[11px] text-[#afa18d] mt-0.5 leading-snug">
                          {def.tagline}
                        </p>
                        {activeSkin && (
                          <p
                            className="text-[11px] font-semibold mt-1"
                            style={{ color: activeSkin.accentHex }}
                          >
                            Skin đang gắn: {activeSkin.name}
                          </p>
                        )}
                      </div>

                      <span
                        className={`shrink-0 px-2 py-0.5 text-[11px] font-bold tabular-nums border ${
                          isEquipped
                            ? 'border-[#f0ba65] bg-[#362214] text-[#ffe1a6]'
                            : isOwned
                              ? 'border-[#5a7d4a] bg-[#182414] text-[#b4e09b]'
                              : canAfford
                                ? 'border-[#c48d3f] bg-[#291e12] text-[#ffd485]'
                                : 'border-[#4a3b2e] bg-[#1a1519] text-[#9e8e7a]'
                        }`}
                      >
                        {isEquipped
                          ? 'Đang dùng'
                          : isOwned
                            ? 'Đã sở hữu'
                            : def.price === 0
                              ? 'Miễn phí'
                              : `${def.price.toLocaleString('vi-VN')} điểm`}
                      </span>
                    </div>

                    {/* Concise 4-point Spec Breakdown */}
                    <div className="mt-2.5 grid grid-cols-1 gap-1 text-[11px] sm:text-xs text-[#cfc2ad] border-t border-[#4a3c2d]/70 pt-2">
                      <div>
                        <span className="text-[#d9a45b] font-semibold">Tốc độ: </span>
                        <span>{def.speedNote}</span>
                      </div>
                      <div>
                        <span className="text-[#d9a45b] font-semibold">Sát thương: </span>
                        <span>{def.damageNote}</span>
                      </div>
                      <div>
                        <span className="text-[#d9a45b] font-semibold">Thể lực: </span>
                        <span>{def.staminaNote}</span>
                      </div>
                      <div>
                        <span className="text-[#d9a45b] font-semibold">Đặc tính: </span>
                        <span>{def.specialNote}</span>
                      </div>
                    </div>
                  </div>

                  {/* Action Button */}
                  <div className="mt-3 pt-2 border-t border-[#3b3025]/70">
                    {isEquipped ? (
                      <button
                        type="button"
                        disabled
                        data-testid={`weapon-action-${weaponId}`}
                        className="w-full min-h-[44px] py-2 px-3 flex items-center justify-center gap-1.5 font-souls text-xs sm:text-sm font-bold tracking-wider uppercase border border-[#e0a24b]/80 bg-[#2f1e14] text-[#ffe4b3] opacity-90 cursor-default"
                      >
                        <Check className="w-4 h-4" />
                        Đang Trang Bị
                      </button>
                    ) : isOwned ? (
                      <button
                        type="button"
                        data-testid={`weapon-action-${weaponId}`}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onEquipWeapon(weaponId);
                        }}
                        className="w-full min-h-[44px] py-2 px-3 flex items-center justify-center gap-1.5 font-souls text-xs sm:text-sm font-bold tracking-wider uppercase border border-[#8f6c3d] bg-[#241b21] text-[#f5e7ce] hover:border-[#f0ba65] hover:bg-[#33221d] active:scale-[0.99] transition-colors cursor-pointer"
                      >
                        Trang Bị
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        data-testid={`weapon-action-${weaponId}`}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onBuyWeapon(weaponId);
                        }}
                        className={`w-full min-h-[44px] py-2 px-3 flex items-center justify-center gap-1.5 font-souls text-xs sm:text-sm font-bold tracking-wider uppercase border transition-colors ${
                          canAfford
                            ? 'border-[#d49642] bg-[#361e16] text-[#ffe8c2] hover:bg-[#4a281d] hover:border-[#f5bd67] cursor-pointer active:scale-[0.99]'
                            : 'border-[#45382e] bg-[#18141a] text-[#7e7262] cursor-not-allowed'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {canAfford
                          ? `Mua (${def.price.toLocaleString('vi-VN')} điểm)`
                          : `Chưa đủ điểm (${def.price.toLocaleString('vi-VN')})`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Weapon Skin Gacha & Cosmetic Skin Cards */
          <div data-testid="shop-skins-panel" className="mt-3 space-y-4">
            {/* 50-Gem Random Gacha Box */}
            <div className="border border-[#4a9cc2]/85 bg-[#0f1a22] p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-souls text-sm sm:text-base font-bold uppercase tracking-wider text-[#d9f6ff]">
                      Vòng Quay Skin Ngẫu Nhiên
                    </h3>
                    <span className="px-2 py-0.5 text-[10px] font-bold uppercase border border-[#72c482]/75 bg-[#13291b] text-[#a7f3b6]">
                      Chỉ làm đẹp hiệu ứng &amp; ngoại hình — Không cộng chỉ số
                    </span>
                  </div>
                  <p className="text-[11px] sm:text-xs text-[#a6c4d4] leading-relaxed">
                    Dùng <strong className="text-[#8ee4ff]">{SKIN_GACHA_COST_GEMS} Gem</strong> mỗi lượt quay. Trùng skin đã sở hữu hoàn lại{' '}
                    <strong className="text-[#ffe29a]">{SKIN_DUPLICATE_REFUND_GEMS} Gem</strong>.
                  </p>
                  <p className="text-[11px] text-[#84a9bd] leading-snug">
                    Tỉ lệ rơi:{' '}
                    {WEAPON_SKIN_ORDER.map(
                      (id) =>
                        `${WEAPON_SKIN_CATALOG[id].name} ${WEAPON_SKIN_CATALOG[id].rateLabel}`,
                    ).join(' · ')}
                  </p>
                  <p className="text-[11px] text-[#ffd98e] leading-snug">
                    Có thể bấm <strong>Thử Skin</strong> bên dưới để test hiệu ứng miễn phí (chỉ dùng trong Phòng Thử, không mang vào Play hay Solo 1vs1).
                  </p>
                  {isLoggedIn && !isOnline && (
                    <p
                      data-testid="shop-gacha-offline-note"
                      className="text-[11px] text-[#ffcf87] leading-snug"
                    >
                      Đang Offline: Quay Gacha tài khoản cần có mạng để xác thực máy chủ, nhưng bạn vẫn có thể mua/trang bị vũ khí bằng Tro Tàn và dùng Phòng Thử Skin bình thường.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  data-testid="roll-skin-gacha-btn"
                  disabled={!canAffordGacha || isRolling || (isLoggedIn && !isOnline)}
                  onClick={() => void handleRollClick()}
                  className={`min-h-[44px] px-4 py-2.5 flex items-center justify-center gap-2 font-souls text-xs sm:text-sm font-bold uppercase tracking-wider border shrink-0 transition-colors ${
                    canAffordGacha && !isRolling && !(isLoggedIn && !isOnline)
                      ? 'border-[#56c8ff] bg-[#16384d] text-[#e6f9ff] hover:bg-[#1e4b66] hover:border-[#8ee4ff] cursor-pointer active:scale-[0.99]'
                      : 'border-[#334854] bg-[#131b21] text-[#6d8594] cursor-not-allowed'
                  }`}
                >
                  <Dices className="w-4 h-4 shrink-0" />
                  <span>
                    {isLoggedIn && !isOnline
                      ? 'Cần Mạng Để Quay'
                      : isRolling
                        ? 'Đang Quay...'
                        : canAffordGacha
                          ? `Quay Ngẫu Nhiên (${SKIN_GACHA_COST_GEMS} Gem)`
                          : `Cần ${SKIN_GACHA_COST_GEMS} Gem`}
                  </span>
                </button>
              </div>

              {gachaFeedback && (
                <div
                  data-testid="skin-gacha-result"
                  className={`px-3 py-2.5 border text-xs sm:text-sm font-semibold ${
                    gachaFeedback.error || !gachaFeedback.ok
                      ? 'border-[#c94a4a] bg-[#2e1315] text-[#ffbdbd]'
                      : gachaFeedback.wonSkin
                        ? 'border-[#ffd84d] bg-[#261f10] text-[#fff0b5]'
                        : 'border-[#5c6a78] bg-[#151b22] text-[#c7d4e0]'
                  }`}
                >
                  {gachaFeedback.error || !gachaFeedback.ok ? (
                    <span>{gachaFeedback.error ?? 'Không thể quay skin.'}</span>
                  ) : gachaFeedback.wonSkin ? (
                    <span>
                      Chúc mừng trúng Skin{' '}
                      <strong style={{ color: gachaFeedback.wonSkin.accentHex }}>
                        {gachaFeedback.wonSkin.name}
                      </strong>{' '}
                      ({gachaFeedback.wonSkin.rateLabel})!
                      {gachaFeedback.isDuplicate
                        ? ` Đã sở hữu trước đó — hoàn lại ${gachaFeedback.refundedGems} Gem.`
                        : ' Đã mở khóa cho vũ khí tương ứng.'}
                    </span>
                  ) : (
                    <span>
                      Chưa trúng Skin lần này — thử lại với {SKIN_GACHA_COST_GEMS} Gem!
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* 5 Weapon Skin Cards Grid */}
            <div
              data-testid="shop-skins-grid"
              className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3"
            >
              {WEAPON_SKIN_ORDER.map((skinId) => {
                const skin = WEAPON_SKIN_CATALOG[skinId];
                const weaponDef = WEAPON_CATALOG[skin.weaponId];
                const owned = (profile.skins ?? []).includes(skin.id);
                const equipped =
                  getEquippedSkinForWeapon(profile, skin.weaponId) === skin.id;

                return (
                  <div
                    key={skin.id}
                    data-testid={`skin-card-${skin.id}`}
                    className={`flex flex-col justify-between p-3.5 border transition-colors ${
                      equipped
                        ? 'border-[#56c8ff] bg-[#13222b] shadow-[0_0_18px_rgba(86,200,255,0.14)]'
                        : owned
                          ? 'border-[#9f7d45] bg-[#1d181e]'
                          : 'border-[#4a3c2d] bg-[#161218]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0">
                          <h4
                            className="font-souls text-sm sm:text-base font-bold leading-tight break-words"
                            style={{ color: skin.accentHex }}
                          >
                            {skin.name}
                          </h4>
                          <div className="text-[11px] text-[#cbbca4] mt-0.5">
                            Vũ khí:{' '}
                            <span className="font-semibold text-[#f5e7ce]">
                              {weaponDef.name}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span className="px-2 py-0.5 text-[10px] font-bold uppercase border border-[#d49642]/70 bg-[#261b12] text-[#ffd98e]">
                            {skin.rarity} · {skin.rateLabel}
                          </span>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold uppercase border ${
                              equipped
                                ? 'border-[#56c8ff] bg-[#102938] text-[#b8f0ff]'
                                : owned
                                  ? 'border-[#72c482] bg-[#17301e] text-[#a4eba9]'
                                  : 'border-[#594833] bg-[#1c161e] text-[#a69884]'
                            }`}
                          >
                            {equipped
                              ? 'Đang trang bị'
                              : owned
                                ? 'Đã sở hữu'
                                : 'Chưa sở hữu'}
                          </span>
                        </div>
                      </div>

                      <p className="mt-2 text-xs text-[#cfc2ad] leading-relaxed">
                        {skin.description}
                      </p>
                    </div>

                    <div className="mt-3 pt-2 border-t border-[#3b3025]/70 flex flex-wrap gap-2">
                      {owned ? (
                        <button
                          type="button"
                          data-testid={`skin-action-${skin.id}`}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onEquipWeaponSkin(
                              skin.weaponId,
                              equipped ? null : skin.id,
                            );
                          }}
                          className={`flex-1 min-w-[130px] min-h-[44px] py-2 px-3 flex items-center justify-center gap-1.5 font-souls text-xs sm:text-sm font-bold tracking-wider uppercase border transition-colors cursor-pointer ${
                            equipped
                              ? 'border-[#8f6c3d] bg-[#241b21] text-[#ffd98e] hover:border-[#f0ba65] hover:bg-[#33221d]'
                              : 'border-[#56c8ff] bg-[#132c3b] text-[#d9f6ff] hover:bg-[#1a3d52]'
                          }`}
                        >
                          <Check className="w-4 h-4" />
                          {equipped ? 'Tháo Skin' : 'Trang Bị'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled
                          data-testid={`skin-action-${skin.id}`}
                          className="flex-1 min-w-[130px] min-h-[44px] py-2 px-2.5 flex items-center justify-center gap-1.5 font-souls text-[11px] sm:text-xs font-bold tracking-wider uppercase border border-[#45382e] bg-[#18141a] text-[#8a7c6b] cursor-not-allowed"
                        >
                          Chưa sở hữu ({SKIN_GACHA_COST_GEMS} Gem)
                        </button>
                      )}

                      <button
                        type="button"
                        data-testid={`skin-test-${skin.id}`}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onTestSkin(skin.id);
                        }}
                        className="min-w-[118px] min-h-[44px] py-2 px-3 flex items-center justify-center gap-1.5 font-souls text-xs sm:text-sm font-bold tracking-wider uppercase border border-[#d49642]/85 bg-[#291b13] text-[#ffe4ab] hover:border-[#ffd275] hover:bg-[#382418] active:scale-[0.99] transition-colors cursor-pointer"
                      >
                        <Eye className="w-4 h-4 shrink-0" />
                        <span>Thử Skin</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Upcoming Armor Showcase */}
            <div className="pt-2 border-t border-[#4a3c2d]/70 space-y-2">
              <h4 className="font-souls text-xs uppercase tracking-wider text-[#b5a793]">
                Giáp Chiến Binh (Sắp Ra Mắt)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {UPCOMING_SKINS.filter((s) => s.id !== 'ash_default').map(
                  (skin) => {
                    const owned = (profile.skins ?? ['ash_default']).includes(
                      skin.id,
                    );
                    return (
                      <div
                        key={skin.id}
                        className="p-3 border border-[#3d3126] bg-[#151218]/80 opacity-85"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-souls text-xs sm:text-sm font-bold text-[#e6d8c0]">
                              {skin.name}
                            </div>
                            <div className="text-[11px] text-[#c79858]">
                              Độ hiếm: {skin.rarity}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 text-[10px] font-bold uppercase border border-[#56c8ff]/60 bg-[#10222d] text-[#9be8ff]">
                            {owned ? 'Đã sở hữu' : 'Sắp ra mắt'}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[11px] text-[#b3a692] leading-snug">
                          {skin.description}
                        </p>
                      </div>
                    );
                  },
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

