import { useState } from 'react';
import { Check, Shirt, X } from 'lucide-react';
import { SHOP_ITEMS } from '../game/storyAndShops';
import { SHOP_ZONES } from '../game/worldConfig';
import type { ClothingSlot, HudSnapshot, ShopId, ShopItem } from '../game/types';

interface Props {
  shopId: ShopId;
  hud: HudSnapshot;
  onBuy: (item: ShopItem) => void;
  onEquipClothing?: (itemId: string) => void;
  onClose: () => void;
}

const CLOTHING_TABS: Array<{ id: 'all' | ClothingSlot; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'shirt', label: 'Shirts' },
  { id: 'cap', label: 'Caps' },
  { id: 'pants', label: 'Pants' },
  { id: 'shorts', label: 'Shorts' },
  { id: 'shoes', label: 'Shoes' },
];

export function ShopModal({ shopId, hud, onBuy, onEquipClothing, onClose }: Props) {
  const [clothingTab, setClothingTab] = useState<'all' | ClothingSlot>('all');
  const zone = SHOP_ZONES.find((z) => z.id === shopId);
  const allItems = SHOP_ITEMS.filter((i) => i.shop === shopId);
  const isClothing = shopId === 'clothing';
  const items =
    isClothing && clothingTab !== 'all'
      ? allItems.filter((i) => i.clothingSlot === clothingTab)
      : allItems;

  const isEquipped = (item: ShopItem) => {
    if (item.kind !== 'clothing') return false;
    return (
      hud.equippedOutfit.shirt === item.id ||
      hud.equippedOutfit.cap === item.id ||
      hud.equippedOutfit.bottom === item.id ||
      hud.equippedOutfit.shoes === item.id
    );
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/72 pointer-events-auto">
      <div className="w-full max-w-2xl rounded-xl border border-white/20 bg-[#12171f] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/12">
          <div>
            <div className="flex items-center gap-2">
              {isClothing && <Shirt size={20} className="text-fuchsia-400" />}
              <h2
                className="text-3xl font-extrabold italic uppercase tracking-wide text-white leading-none"
                style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
              >
                {zone?.name ?? (isClothing ? 'Tri-City Threads' : 'Shop')}
              </h2>
            </div>
            <p className="text-xs text-white/70 mt-1">
              {zone?.subtitle ?? (isClothing ? 'Shirts · Caps · Pants · Shorts · Shoes' : '')}
            </p>
          </div>
          <div className="flex items-center gap-5">
            <div className="text-right">
              <div className="text-[10px] text-white/55 font-medium">Available Cash</div>
              <div className="font-mono tabular-nums text-xl font-bold text-emerald-400">
                ${hud.cash.toLocaleString()}
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="Close Shop"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {isClothing && (
          <div className="flex items-center gap-1.5 px-5 py-3 border-b border-white/10 bg-[#0f141c] overflow-x-auto">
            {CLOTHING_TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setClothingTab(t.id)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-bold tracking-wide transition-colors whitespace-nowrap cursor-pointer ${
                  clothingTab === t.id
                    ? 'bg-fuchsia-500 text-white'
                    : 'bg-white/6 text-white/70 hover:bg-white/12 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-5 max-h-[60vh] overflow-y-auto">
          {items.map((item) => {
            const ownedWeapon = item.kind === 'weapon' && item.weaponId && hud.ownedWeapons.includes(item.weaponId);
            const ownedUpgrade =
              item.kind === 'upgrade' &&
              item.upgradeKey &&
              hud.upgrades[item.upgradeKey];
            const ownedClothing = item.kind === 'clothing' && hud.ownedClothes.includes(item.id);
            const wearing = isEquipped(item);
            const alreadyOwned = Boolean(ownedWeapon || ownedUpgrade);
            const canAfford = hud.cash >= item.price;

            return (
              <div
                key={item.id}
                className={`flex flex-col justify-between gap-3 p-4 rounded-lg border ${
                  wearing
                    ? 'bg-fuchsia-950/35 border-fuchsia-400/50'
                    : 'bg-[#19202b] border-white/10'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {item.paintSwatch && (
                        <span
                          className="w-5 h-5 rounded-md border border-white/40 shrink-0 shadow-inner"
                          style={{
                            backgroundColor: item.paintSwatch,
                            outline:
                              item.clothingAccentHex !== undefined
                                ? `2px solid #${item.clothingAccentHex.toString(16).padStart(6, '0')}`
                                : undefined,
                          }}
                        />
                      )}
                      <h3 className="font-bold text-sm text-white truncate">{item.name}</h3>
                    </div>
                    <span className="font-mono tabular-nums text-sm font-bold text-amber-300 shrink-0">
                      {ownedClothing ? (wearing ? 'ON' : 'OWNED') : `$${item.price.toLocaleString()}`}
                    </span>
                  </div>
                  <p className="text-xs text-white/70 mt-1.5 leading-relaxed">{item.description}</p>
                </div>

                {item.kind === 'clothing' && ownedClothing ? (
                  <button
                    disabled={wearing}
                    onClick={() => onEquipClothing?.(item.id)}
                    className={`w-full py-2 rounded-md text-xs font-bold tracking-wide transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 ${
                      wearing
                        ? 'bg-fuchsia-600/40 text-fuchsia-200 border border-fuchsia-400/40 cursor-default'
                        : 'bg-white/12 hover:bg-fuchsia-500 text-white cursor-pointer'
                    }`}
                  >
                    {wearing && <Check size={14} />}
                    {wearing ? 'Equipped' : 'Wear Now'}
                  </button>
                ) : (
                  <button
                    disabled={alreadyOwned || !canAfford}
                    onClick={() => onBuy(item)}
                    className={`w-full py-2 rounded-md text-xs font-bold tracking-wide transition-colors whitespace-nowrap ${
                      alreadyOwned
                        ? 'bg-emerald-900/40 text-emerald-300 border border-emerald-500/30 cursor-default'
                        : canAfford
                        ? isClothing
                          ? 'bg-fuchsia-500 hover:bg-fuchsia-400 text-white cursor-pointer'
                          : 'bg-amber-500 hover:bg-amber-400 text-[#12100a] cursor-pointer'
                        : 'bg-white/8 text-white/40 cursor-not-allowed'
                    }`}
                  >
                    {alreadyOwned
                      ? 'Owned'
                      : canAfford
                      ? isClothing
                        ? 'Buy & Wear'
                        : 'Purchase'
                      : 'Need More Cash'}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="px-6 py-3 border-t border-white/10 bg-[#0d1117] flex items-center justify-between text-xs text-white/65">
          <span>Press Esc or B to exit shop</span>
          <span className="font-mono tabular-nums">
            {isClothing
              ? `Wardrobe ${hud.ownedClothes.length} items`
              : `Health ${Math.round(hud.health)}% · Armor ${Math.round(hud.armor)}%`}
          </span>
        </div>
      </div>
    </div>
  );
}
