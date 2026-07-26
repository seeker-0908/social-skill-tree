'use client';

/**
 * ============================================================================
 * LIFE RPG — RewardShop
 * ============================================================================
 * Two tabs: Shop (browse the catalog, confirm a purchase in a modal) and
 * Inventory (equip owned cosmetics, redeem real-world rewards once claimed
 * in real life). Purchases go through an explicit confirm step rather than
 * a single click — spending gold should feel deliberate.
 * ============================================================================
 */

import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Coins, Package, ShoppingBag } from 'lucide-react';

import type { InventoryEntry, PurchaseRecord, ShopItem } from '@/types/game';
import { RARITY_COLORS } from '@/lib/game-config';
import { useCharacter, useGameEvents, useGameStore, useStoreHydration } from '@/store/useGameStore';
import { useSound } from '@/hooks/useSound';
import { resolveIcon } from '@/lib/icons';

const RULE = '#26314A';
const INK_BG = '#0B0F19';
const PANEL_BG = '#131A2A';
const SURFACE = '#1B2438';
const TEXT = '#E8ECF4';
const MUTED = '#8B96AE';
const GOLD = '#D4A343';

export default function RewardShop() {
  const hasHydrated = useStoreHydration();
  const character = useCharacter();
  const shopItems = useGameStore((s) => s.shopItems);
  const inventory = useGameStore((s) => s.inventory);
  const purchaseHistory = useGameStore((s) => s.purchaseHistory);
  const purchaseItem = useGameStore((s) => s.purchaseItem);
  const redeemPurchase = useGameStore((s) => s.redeemPurchase);
  const toggleEquipCosmetic = useGameStore((s) => s.toggleEquipCosmetic);
  const events = useGameEvents();
  const dismissEvent = useGameStore((s) => s.dismissEvent);
  const { play } = useSound();

  const [tab, setTab] = useState<'shop' | 'inventory'>('shop');
  const [confirmItem, setConfirmItem] = useState<ShopItem | null>(null);

  useEffect(() => {
    const relevant = events.filter((e) => e.type === 'ITEM_PURCHASED');
    if (relevant.length === 0) return;
    relevant.forEach((event) => {
      play('purchase');
      confetti({ particleCount: 50, spread: 45, origin: { y: 0.6 }, colors: [GOLD, '#f0cf7a'] });
      dismissEvent(event.id);
    });
  }, [events, play, dismissEvent]);

  const activeItems = useMemo(() => shopItems.filter((i) => i.isActive), [shopItems]);

  const ownedByItemId = useMemo(() => {
    const map = new Map<string, InventoryEntry>();
    inventory.forEach((entry) => map.set(entry.itemId, entry));
    return map;
  }, [inventory]);

  const handleConfirmPurchase = () => {
    if (!confirmItem) return;
    const success = purchaseItem(confirmItem.id);
    if (!success) play('error');
    setConfirmItem(null);
  };

  if (!hasHydrated) return <RewardShopSkeleton />;

  return (
    <section className="w-full rounded-2xl border p-6" style={{ borderColor: RULE, backgroundColor: PANEL_BG }}>
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="h-px w-6" style={{ backgroundColor: `${GOLD}99` }} />
          <h2 className="font-serif text-lg font-semibold" style={{ color: TEXT }}>
            Reward Shop
          </h2>
        </div>
        <div
          className="flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-sm"
          style={{ borderColor: RULE, backgroundColor: INK_BG, color: GOLD }}
        >
          <Coins className="h-4 w-4" /> {character.gold}
        </div>
      </div>

      <div className="mb-4 flex gap-1.5">
        <button
          onClick={() => setTab('shop')}
          className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition"
          style={{ backgroundColor: tab === 'shop' ? GOLD : INK_BG, color: tab === 'shop' ? INK_BG : MUTED }}
        >
          <ShoppingBag className="h-3 w-3" /> Shop
        </button>
        <button
          onClick={() => setTab('inventory')}
          className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition"
          style={{ backgroundColor: tab === 'inventory' ? GOLD : INK_BG, color: tab === 'inventory' ? INK_BG : MUTED }}
        >
          <Package className="h-3 w-3" /> Inventory {inventory.length > 0 && `(${inventory.length})`}
        </button>
      </div>

      {tab === 'shop' ? (
        activeItems.length === 0 ? (
          <div className="rounded-xl border border-dashed p-8 text-center text-sm" style={{ borderColor: RULE, color: MUTED }}>
            The shop is empty. Add items directly to the store to stock it.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {activeItems.map((item) => {
              const owned = ownedByItemId.get(item.id);
              return (
                <ShopItemCard
                  key={item.id}
                  item={item}
                  owned={owned}
                  affordable={character.gold >= item.cost}
                  levelMet={character.level >= item.requiredLevel}
                  maxedOut={item.maxOwnable !== null && (owned?.quantity ?? 0) >= item.maxOwnable}
                  onSelect={() => setConfirmItem(item)}
                />
              );
            })}
          </div>
        )
      ) : (
        <InventoryList
          inventory={inventory}
          shopItems={shopItems}
          purchaseHistory={purchaseHistory}
          onToggleEquip={(id) => {
            toggleEquipCosmetic(id);
            play('itemEquip');
          }}
          onRedeem={(id) => {
            redeemPurchase(id);
            play('coinCollect');
          }}
        />
      )}

      <AnimatePresence>
        {confirmItem && (
          <PurchaseModal item={confirmItem} gold={character.gold} onCancel={() => setConfirmItem(null)} onConfirm={handleConfirmPurchase} />
        )}
      </AnimatePresence>
    </section>
  );
}

function ShopItemCard({
  item,
  owned,
  affordable,
  levelMet,
  maxedOut,
  onSelect,
}: {
  item: ShopItem;
  owned?: InventoryEntry;
  affordable: boolean;
  levelMet: boolean;
  maxedOut: boolean;
  onSelect: () => void;
}) {
  const Icon = resolveIcon(item.icon);
  const rarityColor = RARITY_COLORS[item.rarity];
  const disabled = !affordable || !levelMet || maxedOut;

  return (
    <div className="flex flex-col justify-between rounded-xl border p-3.5" style={{ borderColor: `${rarityColor}40`, backgroundColor: INK_BG }}>
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg" style={{ backgroundColor: `${rarityColor}22`, color: rarityColor }}>
            <Icon className="h-4 w-4" />
          </div>
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase"
            style={{ color: rarityColor, backgroundColor: `${rarityColor}1a` }}
          >
            {item.rarity}
          </span>
        </div>
        <p className="mt-2 text-sm font-medium" style={{ color: TEXT }}>
          {item.name}
        </p>
        <p className="mt-0.5 text-xs" style={{ color: MUTED }}>
          {item.description}
        </p>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <span className="flex items-center gap-1 font-mono text-sm" style={{ color: GOLD }}>
          <Coins className="h-3.5 w-3.5" /> {item.cost}
        </span>
        <button
          onClick={onSelect}
          disabled={disabled}
          className="rounded-md px-3 py-1 text-xs font-semibold transition disabled:cursor-not-allowed"
          style={{ backgroundColor: disabled ? RULE : GOLD, color: disabled ? MUTED : INK_BG, opacity: disabled ? 0.6 : 1 }}
        >
          {maxedOut ? 'Owned' : !levelMet ? `Lv ${item.requiredLevel}` : 'Buy'}
        </button>
      </div>
      {owned && owned.quantity > 0 && !maxedOut && (
        <p className="mt-1.5 text-[10px]" style={{ color: MUTED }}>
          Owned ×{owned.quantity}
        </p>
      )}
    </div>
  );
}

function PurchaseModal({
  item,
  gold,
  onCancel,
  onConfirm,
}: {
  item: ShopItem;
  gold: number;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const Icon = resolveIcon(item.icon);
  const canAfford = gold >= item.cost;
  const rarityColor = RARITY_COLORS[item.rarity];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
      style={{ backgroundColor: 'rgba(0,0,0,0.7)' }}
      onClick={onCancel}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.92, y: 16 }}
        transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border p-6 shadow-2xl"
        style={{ borderColor: `${GOLD}66`, backgroundColor: PANEL_BG }}
        role="dialog"
        aria-modal="true"
        aria-label={`Confirm purchase of ${item.name}`}
      >
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl" style={{ backgroundColor: `${rarityColor}22`, color: rarityColor }}>
            <Icon className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-serif text-base font-semibold" style={{ color: TEXT }}>
              {item.name}
            </h3>
            <p className="text-xs" style={{ color: MUTED }}>
              {item.description}
            </p>
          </div>
        </div>

        <div className="my-4 h-px" style={{ backgroundColor: RULE }} />

        <div className="space-y-1.5 font-mono text-sm">
          <div className="flex justify-between" style={{ color: MUTED }}>
            <span>Your gold</span>
            <span style={{ color: TEXT }}>{gold}</span>
          </div>
          <div className="flex justify-between" style={{ color: MUTED }}>
            <span>Cost</span>
            <span className="text-red-400">-{item.cost}</span>
          </div>
          <div className="flex justify-between border-t pt-1.5 font-semibold" style={{ borderColor: RULE, color: TEXT }}>
            <span>Remaining</span>
            <span>{gold - item.cost}</span>
          </div>
        </div>

        {!canAfford && <p className="mt-3 text-xs text-red-400">Not enough gold yet — keep questing.</p>}

        <div className="mt-5 flex gap-2">
          <button
            onClick={onCancel}
            className="flex-1 rounded-md border py-2 text-sm font-medium transition"
            style={{ borderColor: RULE, color: MUTED }}
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={!canAfford}
            className="flex-1 rounded-md py-2 text-sm font-semibold transition disabled:cursor-not-allowed"
            style={{ backgroundColor: canAfford ? GOLD : RULE, color: canAfford ? INK_BG : MUTED, opacity: canAfford ? 1 : 0.7 }}
          >
            Confirm Purchase
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function InventoryList({
  inventory,
  shopItems,
  purchaseHistory,
  onToggleEquip,
  onRedeem,
}: {
  inventory: InventoryEntry[];
  shopItems: ShopItem[];
  purchaseHistory: PurchaseRecord[];
  onToggleEquip: (itemId: string) => void;
  onRedeem: (purchaseId: string) => void;
}) {
  const unredeemedRewards = useMemo(
    () =>
      purchaseHistory.filter((p) => !p.redeemed && shopItems.find((i) => i.id === p.itemId)?.type === 'real_world_reward'),
    [purchaseHistory, shopItems],
  );

  if (inventory.length === 0) {
    return (
      <div className="rounded-xl border border-dashed p-8 text-center text-sm" style={{ borderColor: RULE, color: MUTED }}>
        Your inventory is empty. Earn gold and visit the Shop tab.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {unredeemedRewards.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest" style={{ color: MUTED }}>
            Ready to Claim
          </p>
          <ul className="space-y-2">
            {unredeemedRewards.map((purchase) => (
              <li
                key={purchase.id}
                className="flex items-center justify-between rounded-xl border p-3"
                style={{ borderColor: `${GOLD}4d`, backgroundColor: INK_BG }}
              >
                <span className="text-sm" style={{ color: TEXT }}>
                  {purchase.itemNameSnapshot}
                </span>
                <button
                  onClick={() => onRedeem(purchase.id)}
                  className="rounded-md px-3 py-1 text-xs font-semibold transition hover:brightness-110"
                  style={{ backgroundColor: GOLD, color: INK_BG }}
                >
                  Redeem
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest" style={{ color: MUTED }}>
          Owned Items
        </p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {inventory.map((entry) => {
            const item = shopItems.find((i) => i.id === entry.itemId);
            if (!item) return null;
            const Icon = resolveIcon(item.icon);
            return (
              <li
                key={entry.itemId}
                className="flex items-center justify-between gap-2 rounded-xl border p-3"
                style={{ borderColor: RULE, backgroundColor: INK_BG }}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" style={{ color: RARITY_COLORS[item.rarity] }} />
                  <div className="min-w-0">
                    <p className="truncate text-sm" style={{ color: TEXT }}>
                      {item.name}
                    </p>
                    <p className="text-[10px]" style={{ color: MUTED }}>
                      ×{entry.quantity}
                    </p>
                  </div>
                </div>
                {item.cosmeticSlot && (
                  <button
                    onClick={() => onToggleEquip(entry.itemId)}
                    className="shrink-0 rounded-md px-2.5 py-1 text-[10px] font-semibold transition"
                    style={{ backgroundColor: entry.equipped ? GOLD : RULE, color: entry.equipped ? INK_BG : MUTED }}
                  >
                    {entry.equipped ? 'Equipped' : 'Equip'}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function RewardShopSkeleton() {
  return (
    <section className="w-full animate-pulse rounded-2xl border p-6" style={{ borderColor: RULE, backgroundColor: PANEL_BG }}>
      <div className="mb-5 h-6 w-40 rounded" style={{ backgroundColor: SURFACE }} />
      <div className="grid gap-3 sm:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-32 rounded-xl" style={{ backgroundColor: SURFACE }} />
        ))}
      </div>
    </section>
  );
}
