import React, {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  ArrowRight,
  Award,
  Check,
  ChevronLeft,
  Coins,
  Crown,
  Gift,
  History,
  Info,
  Layers,
  Lock,
  Sparkles,
  X,
} from 'lucide-react';
import {AppSettings, CardChestId, CardRarity, GamificationState} from '../types';
import {formatDigits} from '../lib/jalali';
import {
  CARD_CHESTS,
  CARD_RARITY_LABELS,
  CARD_RARITY_ORDER,
  CARD_SETS,
  CARD_SET_BY_ID,
  CardChestDef,
  CardSetDef,
  CardSetId,
  CollectibleCardDef,
  getActiveAlbumMilestones,
  getCardsInSet,
} from '../lib/cardCollectionCatalog';
import {
  CARD_PITY_LIMIT,
  ChestDrawResult,
  claimAlbumMilestoneBonus,
  claimSetCompletionBonus,
  computeChestEffectiveProbabilities,
  createCardCollectionAuthority,
  createDrawIdempotencyKey,
  getGlobalAlbumStats,
  normalizeCardCollectionState,
} from '../lib/cardCollectionEngine';
import {FramedCardArtwork, RARITY_META} from '../lib/cosmetics';
import {CardFlipZoomOverlay, ZoomedCardPayload} from './CardFlipZoomOverlay';
import {playCelebrationSound, playCoinSound, triggerHaptic} from '../lib/feedback';
import {registerBackHandler} from '../lib/native';
import {VirtualWindowGrid, VirtualWindowList} from './VirtualList';

interface CardCollectionViewProps {
  todayKey: string;
  gamification: GamificationState;
  settings: AppSettings;
  onUpdateGamification: (next: GamificationState) => void;
  onNotifyToast: (
    title: string,
    message?: string,
    type?: 'info' | 'success' | 'warning' | 'error' | 'reward'
  ) => void;
  initialSetId?: CardSetId | null;
  onOpenCoinsHistory?: () => void;
  onClose?: () => void;
}

type CardsPageTab = 'sets' | 'chests' | 'progress' | 'history';

const DISPLAY_RARITIES: CardRarity[] = ['common', 'rare', 'epic', 'legendary'];

const CARDS_PAGE_TABS: Array<{
  id: CardsPageTab;
  label: string;
  icon: React.FC<{className?: string}>;
}> = [
  {id: 'sets', label: 'مجموعه‌ها', icon: Layers},
  {id: 'chests', label: 'صندوقچه‌ها', icon: Gift},
  {id: 'progress', label: 'پیشرفت', icon: Award},
  {id: 'history', label: 'تاریخچه', icon: History},
];

const CollectionCardTile: React.FC<{
  card: CollectibleCardDef;
  setId: CardSetId;
  owned: boolean;
  isLifted: boolean;
  registerRef: (tileKey: string, node: HTMLElement | null) => void;
  onOpenZoom: (card: CollectibleCardDef, tileKey: string, el: HTMLElement) => void;
}> = React.memo(({card, setId, owned, isLifted, registerRef, onOpenZoom}) => {
  const rarity = RARITY_META[card.rarity];
  const tileKey = `set:${setId}:${card.id}`;

  if (owned) {
    return (
      <div
        className="app-card p-2 flex flex-col justify-between gap-2 border"
        style={{borderColor: rarity.border}}
      >
        <button
          type="button"
          ref={(node) => registerRef(tileKey, node)}
          onClick={(e) => onOpenZoom(card, tileKey, e.currentTarget)}
          aria-label={`بزرگ‌نمایی کارت ${card.title}`}
          className={`w-full cursor-zoom-in transition-transform active:scale-[0.97] focus:outline-none ${
            isLifted ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <FramedCardArtwork
            cardId={card.id}
            rarity={card.rarity}
            title={card.title}
            imageSrc={card.imageSrc}
          />
        </button>
        <div className="flex items-center justify-between gap-1 px-1">
          <span className="text-[10px] font-black" style={{color: rarity.color}}>
            {rarity.label}
          </span>
          <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-emerald-500">
            <Check className="h-3 w-3" />
            <span>جمع‌آوری شد</span>
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="app-card p-2 flex flex-col justify-between gap-2 border border-[var(--border-subtle)]">
      <div className="w-full overflow-hidden grayscale contrast-95 opacity-75 select-none pointer-events-none">
        <FramedCardArtwork
          cardId={card.id}
          rarity={card.rarity}
          title={card.title}
          imageSrc={card.imageSrc}
        />
      </div>
      <div
        className="min-h-[30px] px-2 app-control border text-[10.5px] font-black flex items-center justify-center"
        style={{
          color: rarity.color,
          backgroundColor: rarity.bg,
          borderColor: rarity.border,
        }}
      >
        <span>{rarity.label}</span>
      </div>
    </div>
  );
});
CollectionCardTile.displayName = 'CollectionCardTile';

export const CardCollectionView: React.FC<CardCollectionViewProps> = React.memo(({
  todayKey,
  gamification,
  settings,
  onUpdateGamification,
  onNotifyToast,
  initialSetId = null,
  onOpenCoinsHistory,
  onClose,
}) => {
  const num = settings.numeralSystem;
  const authority = useMemo(() => createCardCollectionAuthority(), []);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const actionLockRef = useRef(false);

  const cardState = useMemo(
    () => normalizeCardCollectionState(gamification.cardCollection, gamification.profile.ownedIds),
    [gamification.cardCollection, gamification.profile.ownedIds]
  );

  const ownedSet = useMemo(() => new Set(cardState.collectedCardIds), [cardState.collectedCardIds]);
  const albumStats = useMemo(() => getGlobalAlbumStats(cardState), [cardState]);

  // Compute live dynamically-redistributed effective probabilities per chest
  const chestDistributions = useMemo(() => {
    const map = new Map<CardChestId, ReturnType<typeof computeChestEffectiveProbabilities>>();
    for (const chest of CARD_CHESTS) {
      map.set(
        chest.id,
        computeChestEffectiveProbabilities(cardState.collectedCardIds, chest.probabilities)
      );
    }
    return map;
  }, [cardState.collectedCardIds]);

  const anyDist = chestDistributions.get('silver')!;
  const isAlbumComplete = anyDist.isAlbumComplete;

  // Per-rarity global counts for the Progress tab
  const rarityTotals = useMemo(() => {
    const totals: Record<CardRarity, {owned: number; total: number}> = {
      legendary: {owned: 0, total: 0},
      epic: {owned: 0, total: 0},
      rare: {owned: 0, total: 0},
      common: {owned: 0, total: 0},
    };
    for (const s of CARD_SETS) {
      for (const c of getCardsInSet(s.id)) {
        totals[c.rarity].total += 1;
        if (ownedSet.has(c.id)) totals[c.rarity].owned += 1;
      }
    }
    return totals;
  }, [ownedSet]);

  const [activeSetId, setActiveSetId] = useState<CardSetId | null>(initialSetId);
  const [activeTab, setActiveTab] = useState<CardsPageTab>('sets');
  const [rarityFilter, setRarityFilter] = useState<'all' | CardRarity>('all');

  const [isDrawing, setIsDrawing] = useState(false);
  const [drawReveal, setDrawReveal] = useState<{
    stage: 'shaking' | 'revealed';
    chest: CardChestDef;
    outcome: Extract<ChestDrawResult, {ok: true}>;
  } | null>(null);

  const [zoomedCard, setZoomedCard] = useState<ZoomedCardPayload | null>(null);
  const [hiddenCardKey, setHiddenCardKey] = useState<string | null>(null);
  const cardTileRefs = useRef<Map<string, HTMLElement>>(new Map());
  const [rulesModalOpen, setRulesModalOpen] = useState(false);

  const openCardZoom = (card: CollectibleCardDef, tileKey: string, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setHiddenCardKey(tileKey);
    setZoomedCard({
      id: card.id,
      key: tileKey,
      rarity: card.rarity,
      title: card.title,
      imageSrc: card.imageSrc,
      rect: {left: r.left, top: r.top, width: r.width, height: r.height},
    });
  };

  // Check if there are unclaimed milestone or set bonuses (subtle dot indicator on Progress tab)
  const unclaimedBonusCount = useMemo(() => {
    const claimedMilestones = new Set(cardState.claimedMilestoneIds ?? []);
    const activeMilestones = getActiveAlbumMilestones(albumStats.totalCards);
    const milestoneReady = activeMilestones.filter(
      (m) => albumStats.collectedCards >= m.targetCards && !claimedMilestones.has(m.id)
    ).length;
    const setReady = CARD_SETS.filter((s) => {
      const total = getCardsInSet(s.id).length;
      const owned = cardState.completedCountsBySet[s.id] ?? 0;
      return total > 0 && owned >= total && !cardState.claimedSetBonusIds.includes(s.id);
    }).length;
    return milestoneReady + setReady;
  }, [
    albumStats.collectedCards,
    albumStats.totalCards,
    cardState.claimedMilestoneIds,
    cardState.claimedSetBonusIds,
    cardState.completedCountsBySet,
  ]);

  // Always start scroll cleanly at the very top whenever opening a set or switching tabs
  useLayoutEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    } else if (typeof window !== 'undefined') {
      window.scrollTo({top: 0, behavior: 'auto'});
    }
  }, [activeSetId, activeTab]);

  // Lock background page scroll when rendered as a dedicated full-screen page
  useEffect(() => {
    if (!onClose || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  // Android hardware back & Escape key handling for full-screen page / set navigation
  useEffect(() => {
    if (!onClose) return;
    const unregister = registerBackHandler(() => {
      if (activeSetId) {
        setActiveSetId(null);
        setRarityFilter('all');
      } else {
        onClose();
      }
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (drawReveal) {
        if (drawReveal.stage === 'revealed') setDrawReveal(null);
        return;
      }
      if (zoomedCard) {
        setZoomedCard(null);
        return;
      }
      if (rulesModalOpen) {
        setRulesModalOpen(false);
        return;
      }
      if (activeSetId) {
        setActiveSetId(null);
        setRarityFilter('all');
        return;
      }
      onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      unregister();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose, activeSetId, drawReveal, zoomedCard, rulesModalOpen]);

  useEffect(() => {
    if (!rulesModalOpen) return;
    return registerBackHandler(() => setRulesModalOpen(false));
  }, [rulesModalOpen]);

  useEffect(() => {
    if (!drawReveal) return;
    return registerBackHandler(() => {
      if (drawReveal.stage === 'revealed') {
        setDrawReveal(null);
      }
    });
  }, [drawReveal]);

  const openSet = (setId: CardSetId) => {
    setRarityFilter('all');
    setActiveSetId(setId);
  };

  const exitSet = () => {
    setActiveSetId(null);
    setRarityFilter('all');
  };

  const handleOpenChest = async (chest: CardChestDef) => {
    if (isDrawing || actionLockRef.current) return;
    if (isAlbumComplete) {
      onNotifyToast('کلکسیون کامل شد!', 'همه کارت‌ها جمع‌آوری شدند.', 'success');
      return;
    }
    if (gamification.coins < chest.cost) {
      onNotifyToast(
        'سکه کافی نیست',
        formatDigits(`${chest.cost - gamification.coins} سکه دیگر لازم است.`, num),
        'warning'
      );
      return;
    }

    actionLockRef.current = true;
    setIsDrawing(true);
    try {
      const idempKey = createDrawIdempotencyKey();
      const res = await authority.drawFromChest(gamification, chest.id, todayKey, idempKey);
      if (!res.ok) {
        onNotifyToast('امکان باز کردن صندوقچه نیست', res.message, 'warning');
        setIsDrawing(false);
        actionLockRef.current = false;
        return;
      }

      onUpdateGamification(res.nextGamification);
      triggerHaptic([25, 40, 25], settings.hapticsEnabled);
      const shakeMs = settings.performanceMode ? 450 : 880;
      setDrawReveal({stage: 'shaking', chest, outcome: res.result});

      window.setTimeout(() => {
        if (
          res.result.drawnCard.rarity === 'legendary' ||
          res.result.drawnCard.rarity === 'epic'
        ) {
          playCelebrationSound(settings.soundEnabled);
        } else {
          playCoinSound(settings.soundEnabled);
        }
        triggerHaptic([35, 30, 75], settings.hapticsEnabled);
        setDrawReveal((cur) => (cur ? {...cur, stage: 'revealed'} : null));
        setIsDrawing(false);
        actionLockRef.current = false;
      }, shakeMs);
    } catch {
      setIsDrawing(false);
      actionLockRef.current = false;
      onNotifyToast('خطا در باز کردن صندوقچه', 'دوباره تلاش کنید.', 'error');
    }
  };

  const handleClaimSetBonus = (setId: CardSetId) => {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    try {
      const res = claimSetCompletionBonus(gamification, setId, todayKey);
      if (!res.ok) {
        onNotifyToast('امکان دریافت نیست', res.message, 'warning');
        return;
      }
      onUpdateGamification(res.nextGamification);
      playCelebrationSound(settings.soundEnabled);
      triggerHaptic([35, 45, 70], settings.hapticsEnabled);
      onNotifyToast(
        formatDigits(`مجموعه کامل شد (+${res.bonus.coins} سکه)`, num),
        undefined,
        'reward'
      );
    } finally {
      window.setTimeout(() => {
        actionLockRef.current = false;
      }, 280);
    }
  };

  const handleClaimMilestoneBonus = (milestoneId: string) => {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    try {
      const res = claimAlbumMilestoneBonus(gamification, milestoneId, todayKey);
      if (!res.ok) {
        onNotifyToast('امکان دریافت نیست', res.message, 'warning');
        return;
      }
      onUpdateGamification(res.nextGamification);
      playCelebrationSound(settings.soundEnabled);
      triggerHaptic([35, 45, 70], settings.hapticsEnabled);
      onNotifyToast(
        formatDigits(`نقطه عطف دریافت شد (+${res.coins} سکه)`, num),
        undefined,
        'reward'
      );
    } finally {
      window.setTimeout(() => {
        actionLockRef.current = false;
      }, 280);
    }
  };

  const activeSet: CardSetDef | null = activeSetId ? CARD_SET_BY_ID.get(activeSetId) ?? null : null;

  const registerTileRef = useCallback((tileKey: string, node: HTMLElement | null) => {
    if (node) cardTileRefs.current.set(tileKey, node);
    else cardTileRefs.current.delete(tileKey);
  }, []);

  const filteredActiveSetCards = useMemo(() => {
    if (!activeSet) return [];
    const cardsInSet = getCardsInSet(activeSet.id);
    return cardsInSet
      .filter((c) => (rarityFilter === 'all' ? true : c.rarity === rarityFilter))
      .sort((a, b) => {
        const rarityDiff =
          CARD_RARITY_ORDER.indexOf(a.rarity) - CARD_RARITY_ORDER.indexOf(b.rarity);
        if (rarityDiff !== 0) return rarityDiff;
        const ownedA = ownedSet.has(a.id) ? 0 : 1;
        const ownedB = ownedSet.has(b.id) ? 0 : 1;
        return ownedA - ownedB;
      });
  }, [activeSet, rarityFilter, ownedSet]);

  // ==================== OPENED CATEGORY VIEW ====================
  const renderSetDetailView = (setDef: CardSetDef) => {
    const cardsInSet = getCardsInSet(setDef.id);
    const collectedCount = cardState.completedCountsBySet[setDef.id] ?? 0;
    const isComplete = cardsInSet.length > 0 && collectedCount >= cardsInSet.length;
    const bonusClaimed = cardState.claimedSetBonusIds.includes(setDef.id);
    const filteredCards = filteredActiveSetCards;

    return (
      <div className="space-y-3.5">
        {/* Category Banner — starts directly at the top, ZERO progress bar beneath */}
        <div className="rounded-2xl overflow-hidden border border-[var(--border-subtle)] bg-slate-950">
          <div className="relative h-32 sm:h-40 overflow-hidden bg-slate-950">
            <img
              src={setDef.bannerSrc}
              alt={setDef.title}
              decoding="async"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
              draggable={false}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(4,7,14,0.12) 0%, rgba(4,7,14,0.42) 50%, rgba(4,7,14,0.92) 88%, rgba(4,7,14,0.98) 100%)',
              }}
            />

            {!onClose && (
              <button
                type="button"
                onClick={exitSet}
                className="absolute top-3 right-3 h-9 px-3 rounded-xl bg-black/55 backdrop-blur-md border border-white/20 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer hover:bg-black/75"
              >
                <ArrowRight className="h-4 w-4" />
                <span>بازگشت</span>
              </button>
            )}

            <div className="absolute bottom-3 right-3.5 left-3.5 flex items-end justify-between gap-2 text-white">
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-black truncate">{setDef.title}</h2>
                <p className="text-[11px] sm:text-xs text-white/80 truncate">{setDef.subtitle}</p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-black/50 backdrop-blur-sm border border-white/15 text-xs font-black tabular-nums shrink-0">
                {formatDigits(`${collectedCount} / ${cardsInSet.length}`, num)}
              </span>
            </div>
          </div>

          {isComplete && !bonusClaimed && (
            <div className="p-2.5 bg-[var(--bg-surface)] flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-emerald-500">
                مجموعه کامل شد — جایزه آماده دریافت است
              </span>
              <button
                type="button"
                onClick={() => handleClaimSetBonus(setDef.id)}
                className="h-8 px-3 app-control btn-accent-grad text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Award className="h-3.5 w-3.5" />
                <span>{formatDigits(`دریافت +${setDef.completionBonus.coins}`, num)}</span>
              </button>
            </div>
          )}
        </div>

        {/* Strict Single-Line Rarity Filter Bar (no wrap, no sub-type tags) */}
        <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setRarityFilter('all')}
            className={`min-h-[34px] px-2.5 py-1 app-control text-[10.5px] sm:text-[11px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-all tabular-nums ${
              rarityFilter === 'all'
                ? 'btn-accent-grad'
                : 'glass-inset text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {formatDigits(`همه (${cardsInSet.length})`, num)}
          </button>
          {CARD_RARITY_ORDER.map((r) => {
            const count = cardsInSet.filter((c) => c.rarity === r).length;
            if (count === 0) return null;
            const active = rarityFilter === r;
            const meta = RARITY_META[r];
            return (
              <button
                key={r}
                type="button"
                onClick={() => setRarityFilter(r)}
                className={`min-h-[34px] px-2.5 py-1 app-control text-[10.5px] sm:text-[11px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-all tabular-nums border ${
                  active
                    ? 'text-white'
                    : 'glass-inset text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                style={
                  active
                    ? {backgroundColor: meta.color, borderColor: meta.color}
                    : {borderColor: 'transparent'}
                }
              >
                {formatDigits(`${CARD_RARITY_LABELS[r]} (${count})`, num)}
              </button>
            );
          })}
        </div>

        {/* Virtualized Set Card Grid */}
        <VirtualWindowGrid
          items={filteredCards}
          itemKey={(card) => card.id}
          getColumnCount={(w) => (w >= 760 ? 4 : w >= 480 ? 3 : 2)}
          estimateRowHeight={(colW) => Math.round(colW * (456 / 320) + 54)}
          gap={10}
          virtualizeThreshold={12}
          scrollContainerRef={onClose ? scrollContainerRef : undefined}
          renderItem={(card) => (
            <CollectionCardTile
              card={card}
              setId={setDef.id}
              owned={ownedSet.has(card.id)}
              isLifted={hiddenCardKey === `set:${setDef.id}:${card.id}`}
              registerRef={registerTileRef}
              onOpenZoom={openCardZoom}
            />
          )}
        />
      </div>
    );
  };

  // ==================== TAB 1: SETS (CLEAN BANNERS, ZERO PROGRESS BAR) ====================
  const renderSetsTab = () => (
    <section className="space-y-3">
      <div className="px-0.5 flex items-center justify-between gap-2">
        <span className="text-xs font-extrabold text-[var(--text-secondary)]">
          {formatDigits(`${CARD_SETS.length} دسته موضوعی`, num)}
        </span>
        <span className="text-[11px] font-bold text-[var(--text-muted)] tabular-nums">
          {formatDigits(`${albumStats.collectedCards} / ${albumStats.totalCards} کارت`, num)}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {CARD_SETS.map((setDef) => {
          const cardsInSet = getCardsInSet(setDef.id);
          const ownedCount = cardState.completedCountsBySet[setDef.id] ?? 0;
          const totalCount = cardsInSet.length;
          const isDone = totalCount > 0 && ownedCount >= totalCount;
          const bonusClaimed = cardState.claimedSetBonusIds.includes(setDef.id);

          return (
            <div
              key={setDef.id}
              className="rounded-2xl overflow-hidden border border-[var(--border-subtle)] bg-slate-950 flex flex-col shadow-sm"
            >
              <button
                type="button"
                onClick={() => openSet(setDef.id)}
                className="relative h-32 sm:h-36 w-full overflow-hidden text-right cursor-pointer group bg-slate-950 block"
              >
                <img
                  src={setDef.bannerSrc}
                  alt={setDef.title}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  draggable={false}
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(4,7,14,0.08) 0%, rgba(4,7,14,0.38) 46%, rgba(4,7,14,0.92) 86%, rgba(4,7,14,0.98) 100%)',
                  }}
                />
                <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-lg bg-black/60 backdrop-blur-sm text-white text-[10.5px] font-black tabular-nums">
                  {formatDigits(`${ownedCount}/${totalCount}`, num)}
                </div>
                <div className="absolute bottom-2.5 right-3 left-3 text-white flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-black truncate">{setDef.title}</div>
                    <div className="text-[10.5px] text-white/75 truncate">{setDef.subtitle}</div>
                  </div>
                  <ChevronLeft className="h-4 w-4 text-white/85 shrink-0 transition-transform group-hover:-translate-x-0.5" />
                </div>
              </button>

              {isDone && !bonusClaimed && (
                <div className="p-2 bg-[var(--bg-surface)]">
                  <button
                    type="button"
                    onClick={() => handleClaimSetBonus(setDef.id)}
                    className="w-full h-8 app-control btn-accent-grad text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Award className="h-3.5 w-3.5" />
                    <span>
                      {formatDigits(`دریافت جایزه (${setDef.completionBonus.coins} سکه)`, num)}
                    </span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );

  // ==================== TAB 2: CHESTS ====================
  const renderChestsTab = () => (
    <div className="space-y-3.5">
      {/* Compact Pity & Unowned Strip */}
      <div className="grid grid-cols-2 gap-2">
        <div className="app-card p-3 text-center space-y-0.5">
          <div className="inline-flex items-center justify-center gap-1.5 text-base font-black text-amber-500 tabular-nums">
            <Crown className="h-4 w-4 shrink-0" />
            <span>{formatDigits(`${cardState.pityCounter} / ${CARD_PITY_LIMIT}`, num)}</span>
          </div>
          <div className="text-[10.5px] font-bold text-[var(--text-muted)]">
            شمارنده تضمین افسانه‌ای
          </div>
        </div>
        <div className="app-card p-3 text-center space-y-0.5">
          <div className="inline-flex items-center justify-center gap-1.5 text-base font-black text-[var(--accent)] tabular-nums">
            <Layers className="h-4 w-4 shrink-0" />
            <span>{formatDigits(anyDist.totalUnowned, num)}</span>
          </div>
          <div className="text-[10.5px] font-bold text-[var(--text-muted)]">کارت باقی‌مانده</div>
        </div>
      </div>

      {isAlbumComplete && (
        <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center gap-2 text-xs font-black text-emerald-500">
          <Check className="h-4.5 w-4.5 shrink-0" />
          <span>
            {formatDigits(
              `تبریک! تمام ${albumStats.totalCards} کارت کلکسیونی جمع‌آوری شد و امکان کشیدن کارت جدید غیرفعال است.`,
              num
            )}
          </span>
        </div>
      )}

      {/* 3 Chests: Bronze, Silver, Gold */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {CARD_CHESTS.map((chest) => {
          const dist = chestDistributions.get(chest.id)!;
          const canAfford = gamification.coins >= chest.cost;
          const disabled = isDrawing || isAlbumComplete || !canAfford;

          return (
            <div
              key={chest.id}
              className="app-card p-4 border border-[var(--border-subtle)] flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2.5 min-w-0">
                  {chest.id === 'gold' ? (
                    <Crown
                      className="h-6 w-6 shrink-0 mt-0.5"
                      style={{color: chest.accentFrom}}
                    />
                  ) : (
                    <Gift
                      className="h-6 w-6 shrink-0 mt-0.5"
                      style={{color: chest.accentFrom}}
                    />
                  )}
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-black text-[var(--text-primary)]">
                      {chest.title}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] leading-snug">
                      {chest.subtitle}
                    </div>
                  </div>
                </div>

                <div className="inline-flex items-center gap-1 text-xs font-black text-amber-500 tabular-nums shrink-0 pt-0.5">
                  <Coins className="h-3.5 w-3.5" />
                  <span>{formatDigits(chest.cost, num)}</span>
                </div>
              </div>

              {/* 4-Rarity Odds Grid */}
              <div className="grid grid-cols-4 gap-1.5 text-center">
                {DISPLAY_RARITIES.map((r) => {
                  const basePct = chest.probabilities[r];
                  const effPct = dist.effectiveWeights[r];
                  const rem = dist.countsByRarity[r];
                  const meta = RARITY_META[r];
                  const changed = !isAlbumComplete && Math.abs(effPct - basePct) > 0.05;

                  return (
                    <div
                      key={r}
                      className="py-1.5 px-1 rounded-xl border"
                      style={{
                        backgroundColor: rem > 0 ? meta.bg : 'transparent',
                        borderColor: rem > 0 ? meta.border : 'var(--border-subtle)',
                        opacity: rem > 0 ? 1 : 0.4,
                      }}
                    >
                      <div
                        className="text-[11px] font-black tabular-nums"
                        style={{color: meta.color}}
                      >
                        {formatDigits(
                          `${Number((isAlbumComplete ? basePct : effPct).toFixed(1))}٪`,
                          num
                        )}
                      </div>
                      <div className="text-[9.5px] font-bold text-[var(--text-secondary)]">
                        {CARD_RARITY_LABELS[r]}
                      </div>
                      {changed && rem > 0 && (
                        <div className="text-[8.5px] text-[var(--text-muted)] tabular-nums">
                          {formatDigits(`پایه ${basePct}٪`, num)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => void handleOpenChest(chest)}
                disabled={disabled}
                className={`w-full min-h-[44px] px-3 app-control text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all disabled:opacity-45 disabled:cursor-not-allowed ${
                  !disabled ? 'text-white shadow-md' : 'glass-inset text-[var(--text-muted)]'
                }`}
                style={
                  !disabled
                    ? {
                        background: `linear-gradient(135deg, ${chest.accentFrom}, ${chest.accentTo})`,
                      }
                    : undefined
                }
              >
                {isAlbumComplete ? (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    <span>تمام کارت‌ها تکمیل شده</span>
                  </>
                ) : canAfford ? (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{formatDigits(`باز کردن (${chest.cost} سکه)`, num)}</span>
                  </>
                ) : (
                  <>
                    <Coins className="h-3.5 w-3.5" />
                    <span>{formatDigits(`نیاز به ${chest.cost - gamification.coins} سکه بیشتر`, num)}</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Rules Button */}
      <div className="flex justify-center pt-1">
        <button
          type="button"
          onClick={() => setRulesModalOpen(true)}
          className="min-h-[40px] px-4 app-control glass-inset text-xs font-extrabold text-[var(--accent)] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Info className="h-4 w-4" />
          <span>قوانین صندوقچه و جزئیات شانس</span>
        </button>
      </div>
    </div>
  );

  // ==================== TAB 3: PROGRESS & MILESTONES ====================
  const renderProgressTab = () => {
    const activeMilestones = getActiveAlbumMilestones(albumStats.totalCards);
    const claimedMilestones = new Set(cardState.claimedMilestoneIds ?? []);

    return (
      <div className="space-y-3.5">
        {/* Global Album Progress */}
        <section className="app-card p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-extrabold">
            <span className="text-[var(--text-primary)]">پیشرفت کل آلبوم</span>
            <span className="text-[var(--accent)] tabular-nums">
              {formatDigits(
                `${albumStats.collectedCards} از ${albumStats.totalCards} (${albumStats.percent}٪)`,
                num
              )}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{width: `${albumStats.percent}%`, background: 'var(--accent-grad)'}}
            />
          </div>
          <div className="text-[11px] font-bold text-[var(--text-muted)] tabular-nums">
            {formatDigits(
              `${albumStats.completedSetsCount} از ${albumStats.totalSetsCount} مجموعه تکمیل شده است`,
              num
            )}
          </div>

          {/* 4-Rarity Breakdown */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--border-subtle)]">
            {CARD_RARITY_ORDER.map((r) => {
              const meta = RARITY_META[r];
              const stat = rarityTotals[r];
              const pct = stat.total > 0 ? Math.round((stat.owned / stat.total) * 100) : 0;
              return (
                <div
                  key={r}
                  className="p-2.5 rounded-xl glass-inset border space-y-1.5"
                  style={{borderColor: meta.border}}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-black" style={{color: meta.color}}>
                      {CARD_RARITY_LABELS[r]}
                    </span>
                    <span className="text-[10.5px] font-extrabold text-[var(--text-primary)] tabular-nums">
                      {formatDigits(`${stat.owned}/${stat.total}`, num)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{width: `${pct}%`, backgroundColor: meta.color}}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Global Milestone Rewards */}
        {activeMilestones.length > 0 && (
          <section className="app-card p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)]">
                <Award className="h-4 w-4 text-amber-500" />
                <span>جوایز نقاط عطف کلکسیون</span>
              </span>
              <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {formatDigits(`${claimedMilestones.size} / ${activeMilestones.length}`, num)}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {activeMilestones.map((m) => {
                const reached = albumStats.collectedCards >= m.targetCards;
                const isClaimed = claimedMilestones.has(m.id);

                if (reached && !isClaimed) {
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleClaimMilestoneBonus(m.id)}
                      className="p-2.5 rounded-xl btn-accent-grad text-white text-center space-y-0.5 cursor-pointer shadow-sm transition-transform active:scale-[0.98]"
                    >
                      <div className="text-[11px] font-black tabular-nums">
                        {formatDigits(m.title, num)}
                      </div>
                      <div className="text-[10px] font-extrabold inline-flex items-center justify-center gap-1">
                        <Coins className="h-3 w-3" />
                        <span>{formatDigits(`دریافت +${m.rewardCoins}`, num)}</span>
                      </div>
                    </button>
                  );
                }

                return (
                  <div
                    key={m.id}
                    className={`p-2.5 rounded-xl border text-center space-y-0.5 ${
                      isClaimed
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
                        : 'glass-inset border-[var(--border-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    <div className="text-[11px] font-black tabular-nums flex items-center justify-center gap-1">
                      {isClaimed ? (
                        <Check className="h-3 w-3 shrink-0" />
                      ) : (
                        <Lock className="h-2.5 w-2.5 shrink-0 opacity-70" />
                      )}
                      <span>{formatDigits(m.title, num)}</span>
                    </div>
                    <div className="text-[10px] font-bold tabular-nums opacity-90">
                      {isClaimed ? 'دریافت شد' : formatDigits(`+${m.rewardCoins} سکه`, num)}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Per-Set Completion Bonuses */}
        <section className="app-card p-4 space-y-2.5">
          <h3 className="text-xs font-extrabold text-[var(--text-primary)]">
            جوایز تکمیل هر مجموعه
          </h3>
          <div className="space-y-2">
            {CARD_SETS.map((setDef) => {
              const total = getCardsInSet(setDef.id).length;
              const owned = cardState.completedCountsBySet[setDef.id] ?? 0;
              const pct = total > 0 ? Math.round((owned / total) * 100) : 0;
              const isDone = total > 0 && owned >= total;
              const claimed = cardState.claimedSetBonusIds.includes(setDef.id);

              return (
                <div
                  key={setDef.id}
                  className="p-2.5 rounded-xl glass-inset flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => openSet(setDef.id)}
                    className="min-w-0 flex-1 text-right space-y-1 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                      <span className="text-[var(--text-primary)] truncate">{setDef.title}</span>
                      <span className="text-[10.5px] text-[var(--text-muted)] tabular-nums shrink-0">
                        {formatDigits(`${owned}/${total}`, num)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{width: `${pct}%`, backgroundColor: setDef.accentColor}}
                      />
                    </div>
                  </button>

                  {isDone && !claimed ? (
                    <button
                      type="button"
                      onClick={() => handleClaimSetBonus(setDef.id)}
                      className="h-8 px-2.5 app-control btn-accent-grad text-[10.5px] font-black shrink-0 cursor-pointer tabular-nums"
                    >
                      {formatDigits(`+${setDef.completionBonus.coins}`, num)}
                    </button>
                  ) : claimed ? (
                    <span className="text-[10.5px] font-extrabold text-emerald-500 inline-flex items-center gap-0.5 shrink-0">
                      <Check className="h-3.5 w-3.5" />
                      <span>دریافت شد</span>
                    </span>
                  ) : (
                    <span className="text-[10.5px] font-bold text-amber-500/90 tabular-nums shrink-0">
                      {formatDigits(`${setDef.completionBonus.coins} سکه`, num)}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  };

  // ==================== TAB 4: HISTORY ====================
  const renderHistoryTab = () => (
    <section className="app-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-black text-[var(--text-primary)]">تاریخچه دریافت کارت‌ها</h3>
        <span className="text-[11px] font-bold text-[var(--text-muted)] tabular-nums">
          {formatDigits(`${cardState.drawHistory.length} مورد`, num)}
        </span>
      </div>

      {cardState.drawHistory.length === 0 ? (
        <div className="py-10 text-center space-y-3">
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            هنوز صندوقچه کارتی باز نکرده‌ای. با سکه‌هایت یکی از صندوقچه‌های برنزی، نقره‌ای یا طلایی را باز کن.
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('chests')}
            className="h-10 px-4 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Gift className="h-4 w-4" />
            <span>رفتن به صندوقچه‌ها</span>
          </button>
        </div>
      ) : (
        <VirtualWindowList
          items={cardState.drawHistory.slice(0, 50)}
          itemKey={(entry) => entry.id}
          estimateSize={56}
          gap={8}
          virtualizeThreshold={14}
          scrollContainerRef={onClose ? scrollContainerRef : undefined}
          renderItem={(entry) => {
            const rarity = RARITY_META[entry.rarity];
            const setTitle = CARD_SET_BY_ID.get(entry.setId as CardSetId)?.title ?? '';
            const chestLabel =
              entry.method === 'chest_bronze'
                ? 'صندوقچه برنزی'
                : entry.method === 'chest_silver'
                ? 'صندوقچه نقره‌ای'
                : entry.method === 'chest_gold'
                ? 'صندوقچه طلایی'
                : 'کارت‌کشی';
            return (
              <div className="p-2.5 app-control glass-inset flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{backgroundColor: rarity.color}}
                    />
                    <span className="text-xs font-extrabold text-[var(--text-primary)] truncate">
                      {entry.cardTitle}
                    </span>
                    {entry.isPity && (
                      <span className="text-[9.5px] font-black text-amber-500 shrink-0">
                        · تضمین ۲۰
                      </span>
                    )}
                  </div>
                  <div className="text-[10.5px] text-[var(--text-muted)] truncate">
                    {setTitle} · {chestLabel} · {formatDigits(entry.jalaliDate, num)}
                  </div>
                </div>
                <span className="text-[10.5px] font-black shrink-0" style={{color: rarity.color}}>
                  {rarity.label}
                </span>
              </div>
            );
          }}
        />
      )}
    </section>
  );

  const mainBody = activeSet
    ? renderSetDetailView(activeSet)
    : activeTab === 'sets'
    ? renderSetsTab()
    : activeTab === 'chests'
    ? renderChestsTab()
    : activeTab === 'progress'
    ? renderProgressTab()
    : renderHistoryTab();

  // ==================== PORTAL MODALS ====================
  const modals =
    typeof document !== 'undefined' &&
    createPortal(
      <>
        {/* 1. Single Card Reveal Modal */}
        <AnimatePresence>
          {drawReveal && (
            <motion.div
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              exit={{opacity: 0}}
              className="fixed inset-0 z-[88] bg-black/82 backdrop-blur-sm flex items-center justify-center p-5 keyboard-safe-overlay"
              onClick={() => drawReveal.stage === 'revealed' && setDrawReveal(null)}
            >
              <motion.div
                initial={{scale: 0.9, opacity: 0}}
                animate={{scale: 1, opacity: 1}}
                exit={{scale: 0.92, opacity: 0}}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-sm app-card-strong rounded-3xl p-5 text-center space-y-4 keyboard-safe-sheet"
              >
                {drawReveal.stage === 'shaking' ? (
                  <>
                    <motion.div
                      animate={{
                        rotate: [-10, 10, -12, 12, -6, 6, 0],
                        scale: [1, 1.07, 0.97, 1.1, 1],
                      }}
                      transition={{duration: 0.85, repeat: Infinity}}
                      className="mx-auto h-24 w-24 rounded-3xl flex items-center justify-center shadow-2xl text-white"
                      style={{
                        background: `linear-gradient(135deg, ${drawReveal.chest.accentFrom}, ${drawReveal.chest.accentTo})`,
                      }}
                    >
                      <Gift className="h-12 w-12" />
                    </motion.div>
                    <div className="space-y-1">
                      <h3 className="text-base font-black text-[var(--text-primary)]">
                        در حال گشودن {drawReveal.chest.title}...
                      </h3>
                      <p className="text-xs text-[var(--text-muted)]">
                        انتخاب ۱ کارت تصادفی جدید از آلبوم کلکسیونی
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-center gap-2 flex-wrap">
                      <span
                        className="px-2.5 py-1 rounded-lg text-[11px] font-black border"
                        style={{
                          color: RARITY_META[drawReveal.outcome.drawnCard.rarity].color,
                          backgroundColor: RARITY_META[drawReveal.outcome.drawnCard.rarity].bg,
                          borderColor: RARITY_META[drawReveal.outcome.drawnCard.rarity].border,
                        }}
                      >
                        {RARITY_META[drawReveal.outcome.drawnCard.rarity].label}
                      </span>
                      {drawReveal.outcome.isPityTriggered && (
                        <span className="px-2.5 py-1 rounded-lg text-[11px] font-black bg-amber-500/20 text-amber-400 border border-amber-500/40">
                          کارت افسانه‌ای تضمینی!
                        </span>
                      )}
                    </div>

                    <div className="mx-auto w-44">
                      <FramedCardArtwork
                        cardId={drawReveal.outcome.drawnCard.id}
                        rarity={drawReveal.outcome.drawnCard.rarity}
                        title={drawReveal.outcome.drawnCard.title}
                        imageSrc={drawReveal.outcome.drawnCard.imageSrc}
                        size="modal"
                      />
                    </div>

                    <div className="space-y-1">
                      <h3 className="text-base font-black text-[var(--text-primary)]">
                        {drawReveal.outcome.drawnCard.title}
                      </h3>
                      <p className="text-xs font-bold text-[var(--text-muted)]">
                        {CARD_SET_BY_ID.get(drawReveal.outcome.drawnCard.setId)?.title} ·{' '}
                        {drawReveal.chest.title}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {!isAlbumComplete && gamification.coins >= drawReveal.chest.cost && (
                        <button
                          type="button"
                          onClick={() => {
                            const c = drawReveal.chest;
                            setDrawReveal(null);
                            void handleOpenChest(c);
                          }}
                          className="flex-1 min-h-[44px] app-control btn-accent-grad text-xs font-black cursor-pointer"
                        >
                          {formatDigits(`باز کردن مجدد (${drawReveal.chest.cost} سکه)`, num)}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDrawReveal(null)}
                        className="flex-1 min-h-[44px] app-control glass-inset text-xs font-extrabold text-[var(--text-primary)] cursor-pointer"
                      >
                        افزودن به آلبوم
                      </button>
                    </div>
                  </>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 2. In-Place FLIP Zoom for Owned Cards */}
        <CardFlipZoomOverlay
          zoomedCard={zoomedCard}
          tileRefs={cardTileRefs}
          onClose={() => setZoomedCard(null)}
          onExitComplete={() => setHiddenCardKey(null)}
          lockBodyScroll={!onClose}
          performanceMode={settings.performanceMode}
        />

        {/* 3. Rules & Remaining Rarity Counts Modal */}
        <AnimatePresence>
          {rulesModalOpen && (
            <motion.div
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              exit={{opacity: 0}}
              className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 keyboard-safe-overlay"
              onClick={() => setRulesModalOpen(false)}
            >
              <motion.div
                initial={{opacity: 0, y: 20}}
                animate={{opacity: 1, y: 0}}
                exit={{opacity: 0, y: 20}}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md app-card-strong rounded-3xl p-5 space-y-4 keyboard-safe-sheet"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-black text-[var(--text-primary)]">
                    قوانین صندوقچه و وضعیت کارت‌های باقی‌مانده
                  </h3>
                  <button
                    type="button"
                    onClick={() => setRulesModalOpen(false)}
                    aria-label="بستن"
                    className="h-9 w-9 rounded-xl glass-inset flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {CARD_RARITY_ORDER.map((r) => {
                    const rem = anyDist.countsByRarity[r];
                    const meta = RARITY_META[r];
                    return (
                      <div
                        key={r}
                        className="p-2.5 rounded-xl glass-inset border flex items-center justify-between"
                        style={{borderColor: rem > 0 ? meta.border : 'var(--border-subtle)'}}
                      >
                        <span className="text-xs font-black" style={{color: meta.color}}>
                          {CARD_RARITY_LABELS[r]}
                        </span>
                        <span className="text-xs font-extrabold tabular-nums text-[var(--text-primary)]">
                          {formatDigits(`${rem} باقی`, num)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-[var(--text-secondary)] leading-relaxed space-y-1.5">
                  <p>
                    • <strong>نحوه عملکرد صندوقچه‌ها:</strong> هر صندوقچه دقیقاً ۱ کارت تصادفی غیرتکراری از کل ۷ مجموعه باز می‌کند و با اتمام هر سطح نایابی، درصد آن بین سطوح باقی‌مانده توزیع می‌شود.
                  </p>
                  <p>
                    • <strong>استخر مشترک و بدون تکراری:</strong> تمام مجموعه‌ها در یک قرعه‌کشی مشترک هستند و کارت‌های دریافت‌شده مجدداً وارد قرعه‌کشی نمی‌شوند.
                  </p>
                  <p>
                    • <strong>تضمین ۲۰اُمین تلاش:</strong> پس از ۲۰ تلاش بدون کارت افسانه‌ای، دریافت یک کارت افسانه‌ای تضمین شده و شمارنده تضمین به صفر برمی‌گردد.
                  </p>
                  <p>
                    • <strong>تکمیل آلبوم:</strong> پس از جمع‌آوری تمام{' '}
                    {formatDigits(albumStats.totalCards, num)} کارت، باز کردن صندوقچه جدید غیرفعال
                    می‌شود.
                  </p>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </>,
      document.body
    );

  // ==================== FULL-SCREEN DEDICATED PAGE SHELL ====================
  if (onClose) {
    return (
      <motion.div
        dir="rtl"
        initial={{opacity: 0, y: 18}}
        animate={{opacity: 1, y: 0}}
        exit={{opacity: 0, y: 18}}
        transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
        className="fixed inset-0 z-[72] flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]"
      >
        {/* Sticky Top Bar: Right = Back/Title, Left = X Close Button */}
        <header className="shrink-0 z-20 pt-safe-tight border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/92 backdrop-blur-md">
          <div className="max-w-5xl mx-auto px-3.5 sm:px-5 h-14 flex items-center justify-between gap-3">
            {/* Right side (RTL start) */}
            <div className="flex items-center gap-2 min-w-0">
              {activeSet ? (
                <button
                  type="button"
                  onClick={exitSet}
                  className="min-h-[40px] px-2.5 -mr-1.5 rounded-xl glass-inset text-xs font-extrabold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer hover:text-[var(--accent)] transition-colors whitespace-nowrap shrink-0"
                >
                  <ArrowRight className="h-4 w-4 shrink-0" />
                  <span>مجموعه‌ها</span>
                </button>
              ) : (
                <h1 className="text-base font-black text-[var(--text-primary)] whitespace-nowrap shrink-0">
                  کلکسیون کارت‌ها
                </h1>
              )}
              {activeSet && (
                <span className="text-sm font-black text-[var(--text-primary)] truncate">
                  {activeSet.title}
                </span>
              )}
            </div>

            {/* Left side (RTL end): Coin count + X Close button */}
            <div className="flex items-center gap-2 shrink-0">
              {!activeSet && (
                <button
                  type="button"
                  disabled={!onOpenCoinsHistory}
                  onClick={() => onOpenCoinsHistory?.()}
                  title={onOpenCoinsHistory ? 'مشاهده تاریخچه سکه‌ها' : 'موجودی سکه قابل خرج'}
                  className={`flex items-center gap-1.5 ${
                    onOpenCoinsHistory
                      ? 'cursor-pointer hover:opacity-90 active:scale-[0.97] transition-all'
                      : 'cursor-default'
                  }`}
                >
                  {(gamification.pendingCoins ?? 0) > 0 && (
                    <div
                      className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-500/80 glass-inset border border-amber-500/25 rounded-lg px-2 py-1 tabular-nums"
                      title="سکه‌های بلوکه‌شده تا ثبت گزارش شبانه"
                    >
                      <Lock className="h-3 w-3 shrink-0" />
                      <span>{formatDigits(`+${gamification.pendingCoins ?? 0}`, num)}</span>
                    </div>
                  )}
                  <div className="inline-flex items-center gap-1 text-xs font-black text-amber-500 tabular-nums px-2 py-1">
                    <Coins className="h-3.5 w-3.5 shrink-0" />
                    <span>{formatDigits(gamification.coins, num)}</span>
                  </div>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="بستن صفحه کارت‌ها"
                className="h-10 w-10 min-h-[40px] min-w-[40px] rounded-xl glass-inset border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:scale-95 transition-all cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* 4-Tab Bar (shown only on top-level, hidden inside an opened category!) */}
          {!activeSet && (
            <div className="max-w-5xl mx-auto px-3.5 sm:px-5 pb-2.5">
              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl glass-inset border border-[var(--border-subtle)]">
                {CARDS_PAGE_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  const showBadge = tab.id === 'progress' && unclaimedBonusCount > 0;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative min-h-[38px] px-1.5 rounded-lg text-[10.5px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-all ${
                        isActive
                          ? 'btn-accent-grad shadow-sm'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{tab.label}</span>
                      {showBadge && (
                        <span className="text-[9px] font-black px-1 rounded bg-amber-500 text-white leading-tight tabular-nums">
                          {formatDigits(unclaimedBonusCount, num)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </header>

        {/* Dedicated Scrollable Body — resets scrollTop to 0 when entering any set or switching tabs */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto overscroll-contain px-3.5 sm:px-5 pt-3.5 pb-10"
        >
          <div className="max-w-5xl mx-auto">{mainBody}</div>
        </div>

        {modals}
      </motion.div>
    );
  }

  // Fallback inline rendering (when onClose is not supplied)
  return (
    <div className="space-y-4">
      {!activeSet && (
        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl glass-inset border border-[var(--border-subtle)]">
          {CARDS_PAGE_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[38px] px-1.5 rounded-lg text-[10.5px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-all ${
                  isActive
                    ? 'btn-accent-grad shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      )}
      {mainBody}
      {modals}
    </div>
  );
});
CardCollectionView.displayName = 'CardCollectionView';
