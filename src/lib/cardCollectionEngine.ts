import {
  CardChestId,
  CardCollectionAdminConfig,
  CardCollectionState,
  CardDrawProbabilities,
  CardRarity,
  DEFAULT_CARD_DRAW_PROBABILITIES,
  DEFAULT_CARD_PITY_THRESHOLD,
  DrawHistoryEntry,
  GamificationState,
  createDefaultCardCollectionState,
} from '../types';
import {dateKeyToJalaliKey, getTodayDateKey} from './jalali';
import {appendCoinHistory} from './gamification';
import {
  ALBUM_MILESTONE_BY_ID,
  CARD_CHEST_BY_ID,
  CARD_DEF_BY_ID,
  CARD_RARITY_ORDER,
  CARD_SETS,
  CARD_SET_BY_ID,
  COLLECTIBLE_CARDS,
  CardChestDef,
  CardSetId,
  CollectibleCardDef,
  computeCompletedCountsBySet,
} from './cardCollectionCatalog';

export const CARD_PITY_LIMIT = DEFAULT_CARD_PITY_THRESHOLD;

const RARITIES_ASC: CardRarity[] = ['common', 'rare', 'epic', 'legendary'];

function clampPositive(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

function normalizeDrawRarity(raw: unknown, cardId?: string): CardRarity {
  if (cardId) {
    const def = CARD_DEF_BY_ID.get(cardId);
    if (def) return def.rarity;
  }
  if (raw === 'legendary' || raw === 'epic' || raw === 'rare' || raw === 'common') {
    return raw;
  }
  if (raw === 'uncommon') return 'rare';
  return 'common';
}

export function sanitizeAdminConfig(
  raw?: Partial<CardCollectionAdminConfig>
): CardCollectionAdminConfig {
  const p = raw?.probabilities as Partial<CardDrawProbabilities & {uncommon?: number}> | undefined;
  const legendary = clampPositive(p?.legendary, DEFAULT_CARD_DRAW_PROBABILITIES.legendary);
  const epic = clampPositive(p?.epic, DEFAULT_CARD_DRAW_PROBABILITIES.epic);
  const rare = clampPositive(p?.rare, DEFAULT_CARD_DRAW_PROBABILITIES.rare);
  const common = clampPositive(p?.common, DEFAULT_CARD_DRAW_PROBABILITIES.common);
  const sum = legendary + epic + rare + common;

  const probabilities: CardDrawProbabilities =
    sum > 0
      ? {legendary, epic, rare, common}
      : {...DEFAULT_CARD_DRAW_PROBABILITIES};

  return {
    probabilities,
    pityThreshold: CARD_PITY_LIMIT,
    version: typeof raw?.version === 'number' && Number.isFinite(raw.version) ? raw.version : 2,
    updatedAt: typeof raw?.updatedAt === 'number' ? raw.updatedAt : 0,
  };
}

export function normalizeCardCollectionState(
  raw?: Partial<CardCollectionState>,
  legacyOwnedIds?: string[]
): CardCollectionState {
  const config = sanitizeAdminConfig(raw?.config);

  const collectedSet = new Set<string>();
  if (Array.isArray(raw?.collectedCardIds)) {
    for (const id of raw.collectedCardIds) {
      if (typeof id === 'string' && CARD_DEF_BY_ID.has(id)) {
        collectedSet.add(id);
      }
    }
  }
  if (Array.isArray(legacyOwnedIds)) {
    for (const id of legacyOwnedIds) {
      if (typeof id === 'string' && CARD_DEF_BY_ID.has(id)) {
        collectedSet.add(id);
      }
    }
  }
  const collectedCardIds = Array.from(collectedSet);

  const pityCounter =
    typeof raw?.pityCounter === 'number' && Number.isFinite(raw.pityCounter)
      ? Math.max(0, Math.min(CARD_PITY_LIMIT - 1, Math.floor(raw.pityCounter)))
      : 0;

  const claimedSetBonusIds = Array.isArray(raw?.claimedSetBonusIds)
    ? Array.from(
        new Set(
          raw.claimedSetBonusIds.filter(
            (id): id is string => typeof id === 'string' && CARD_SET_BY_ID.has(id as CardSetId)
          )
        )
      )
    : [];

  const claimedMilestoneIds = Array.isArray(raw?.claimedMilestoneIds)
    ? Array.from(
        new Set(
          raw.claimedMilestoneIds.filter(
            (id): id is string => typeof id === 'string' && ALBUM_MILESTONE_BY_ID.has(id)
          )
        )
      )
    : [];

  const drawHistory: DrawHistoryEntry[] = Array.isArray(raw?.drawHistory)
    ? raw.drawHistory
        .filter(
          (entry) =>
            entry &&
            typeof entry === 'object' &&
            typeof entry.id === 'string' &&
            typeof entry.cardId === 'string'
        )
        .map((entry) => ({
          ...entry,
          rarity: normalizeDrawRarity(entry.rarity, entry.cardId),
        }))
        .slice(0, 120)
    : [];

  const idempotencyKeys = Array.isArray(raw?.idempotencyKeys)
    ? raw.idempotencyKeys.filter((k): k is string => typeof k === 'string').slice(0, 60)
    : [];

  return {
    collectedCardIds,
    drawTickets: 0,
    stardust: 0,
    pityCounter,
    completedCountsBySet: computeCompletedCountsBySet(collectedCardIds),
    claimedSetBonusIds,
    claimedMilestoneIds,
    drawHistory,
    idempotencyKeys,
    config,
  };
}

export interface EffectiveDistributionSnapshot {
  availableRarities: CardRarity[];
  effectiveWeights: CardDrawProbabilities;
  countsByRarity: Record<CardRarity, number>;
  totalUnowned: number;
  isAlbumComplete: boolean;
}

/**
 * Dynamic Probability Redistribution:
 * All 7 sets form one unified global pool of unowned cards.
 * If all cards of a rarity tier are already owned, its probability weight is
 * redistributed proportionally across the remaining rarities with unowned cards,
 * always summing to 100%.
 */
export function computeChestEffectiveProbabilities(
  collectedCardIds: string[],
  baseProbabilities: CardDrawProbabilities
): EffectiveDistributionSnapshot {
  const owned = new Set(collectedCardIds);
  const countsByRarity: Record<CardRarity, number> = {
    legendary: 0,
    epic: 0,
    rare: 0,
    common: 0,
  };

  let totalUnowned = 0;
  for (const card of COLLECTIBLE_CARDS) {
    if (!card.active || owned.has(card.id)) continue;
    countsByRarity[card.rarity] += 1;
    totalUnowned += 1;
  }

  const availableRarities = CARD_RARITY_ORDER.filter((r) => countsByRarity[r] > 0);
  if (availableRarities.length === 0) {
    return {
      availableRarities: [],
      effectiveWeights: {legendary: 0, epic: 0, rare: 0, common: 0},
      countsByRarity,
      totalUnowned: 0,
      isAlbumComplete: true,
    };
  }

  let availableBaseWeightSum = 0;
  for (const r of availableRarities) {
    availableBaseWeightSum += baseProbabilities[r] ?? 0;
  }

  const effectiveWeights: CardDrawProbabilities = {
    legendary: 0,
    epic: 0,
    rare: 0,
    common: 0,
  };

  if (availableBaseWeightSum <= 0) {
    const equalPct = 100 / availableRarities.length;
    for (const r of availableRarities) {
      effectiveWeights[r] = Number(equalPct.toFixed(4));
    }
  } else {
    for (const r of availableRarities) {
      effectiveWeights[r] = Number(
        (((baseProbabilities[r] ?? 0) / availableBaseWeightSum) * 100).toFixed(4)
      );
    }
  }

  return {
    availableRarities,
    effectiveWeights,
    countsByRarity,
    totalUnowned,
    isAlbumComplete: false,
  };
}

function secureRandomUnit(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] / 4294967296;
  }
  return Math.random();
}

export function sampleRarityFromDistribution(
  availableRarities: CardRarity[],
  effectiveWeights: CardDrawProbabilities,
  rand: () => number = secureRandomUnit
): CardRarity {
  const ordered = RARITIES_ASC.filter((r) => availableRarities.includes(r));
  const total = ordered.reduce((acc, r) => acc + Math.max(0, effectiveWeights[r]), 0);
  if (total <= 0) {
    return ordered[0] ?? 'common';
  }
  const roll = rand() * total;
  let cumulative = 0;
  for (const r of ordered) {
    cumulative += Math.max(0, effectiveWeights[r]);
    if (roll < cumulative) {
      return r;
    }
  }
  return ordered[ordered.length - 1];
}

export type ChestDrawResult =
  | {
      ok: true;
      chest: CardChestDef;
      drawnCard: CollectibleCardDef;
      isPityTriggered: boolean;
      nextState: CardCollectionState;
      nextGamification: GamificationState;
      effectiveProbabilities: CardDrawProbabilities;
    }
  | {
      ok: false;
      reason: 'insufficient_coins' | 'album_complete' | 'duplicate_request' | 'invalid_chest';
      message: string;
    };

/**
 * Unified 3-Chest Card Draw Engine:
 * - Single card revealed per chest draw
 * - All 7 card sets share one global pool (zero duplicates)
 * - Chest-specific base percentages with dynamic redistribution
 * - 20-draw Legendary pity guarantee (resets to 0 on any Legendary)
 * - Disabled automatically once all active cards in the album are collected
 */
export function executeChestCardDraw(
  gamification: GamificationState,
  chestId: CardChestId,
  dateKey: string,
  idempotencyKey?: string,
  rand: () => number = secureRandomUnit
): ChestDrawResult {
  const chest = CARD_CHEST_BY_ID.get(chestId);
  if (!chest) {
    return {
      ok: false,
      reason: 'invalid_chest',
      message: 'صندوقچه انتخاب‌شده معتبر نیست.',
    };
  }

  const state = normalizeCardCollectionState(
    gamification.cardCollection ?? createDefaultCardCollectionState(),
    gamification.profile.ownedIds
  );

  if (idempotencyKey && state.idempotencyKeys.includes(idempotencyKey)) {
    return {
      ok: false,
      reason: 'duplicate_request',
      message: 'این درخواست قبلاً پردازش شده است.',
    };
  }

  const distribution = computeChestEffectiveProbabilities(
    state.collectedCardIds,
    chest.probabilities
  );
  if (distribution.isAlbumComplete || distribution.availableRarities.length === 0) {
    return {
      ok: false,
      reason: 'album_complete',
      message: 'تبریک! تمام کارت‌های کلکسیونی مجموعه‌ها را جمع‌آوری کرده‌ای.',
    };
  }

  if (gamification.coins < chest.cost) {
    return {
      ok: false,
      reason: 'insufficient_coins',
      message: `برای باز کردن ${chest.title} به ${chest.cost - gamification.coins} سکه بیشتر نیاز داری.`,
    };
  }

  const owned = new Set(state.collectedCardIds);
  const nextAttempt = state.pityCounter + 1;
  const isPityTriggered = nextAttempt >= CARD_PITY_LIMIT;

  let chosenRarity: CardRarity;
  if (isPityTriggered) {
    chosenRarity = distribution.availableRarities.includes('legendary')
      ? 'legendary'
      : distribution.availableRarities[0];
  } else {
    chosenRarity = sampleRarityFromDistribution(
      distribution.availableRarities,
      distribution.effectiveWeights,
      rand
    );
  }

  const candidates = COLLECTIBLE_CARDS.filter(
    (c) => c.active && c.rarity === chosenRarity && !owned.has(c.id)
  );
  if (candidates.length === 0) {
    return {
      ok: false,
      reason: 'album_complete',
      message: 'کارت جدیدی در این مجموعه باقی نمانده است.',
    };
  }

  const chosenIndex = Math.min(candidates.length - 1, Math.floor(rand() * candidates.length));
  const drawnCard = candidates[chosenIndex];

  const nextCollectedIds = [...state.collectedCardIds, drawnCard.id];
  const nextPityCounter = chosenRarity === 'legendary' || isPityTriggered ? 0 : nextAttempt;
  const methodTag: DrawHistoryEntry['method'] =
    chest.id === 'bronze'
      ? 'chest_bronze'
      : chest.id === 'silver'
      ? 'chest_silver'
      : 'chest_gold';

  const nextHistoryEntry: DrawHistoryEntry = {
    id: `draw_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    cardId: drawnCard.id,
    cardTitle: drawnCard.title,
    setId: drawnCard.setId,
    rarity: drawnCard.rarity,
    isPity: isPityTriggered,
    drawnAt: Date.now(),
    jalaliDate: dateKeyToJalaliKey(dateKey),
    method: methodTag,
    chestId: chest.id,
    chestCost: chest.cost,
    effectiveProbabilities: distribution.effectiveWeights,
  };

  const nextState: CardCollectionState = {
    ...state,
    collectedCardIds: nextCollectedIds,
    drawTickets: 0,
    stardust: 0,
    pityCounter: nextPityCounter,
    completedCountsBySet: computeCompletedCountsBySet(nextCollectedIds),
    drawHistory: [nextHistoryEntry, ...state.drawHistory].slice(0, 120),
    idempotencyKeys: idempotencyKey
      ? [idempotencyKey, ...state.idempotencyKeys].slice(0, 60)
      : state.idempotencyKeys,
  };

  const purchase = {
    id: `pur_card_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type: 'lootbox' as const,
    itemTitle: chest.title,
    resultTitle: `کارت ${drawnCard.title}`,
    cost: chest.cost,
    purchasedAt: Date.now(),
    jalaliDate: dateKeyToJalaliKey(dateKey),
  };

  const nextCoinHistory = appendCoinHistory(gamification.coinHistory, {
    amount: -chest.cost,
    status: 'spent',
    category: 'cards',
    title: `باز کردن ${chest.title}: ${drawnCard.title}`,
    dateKey,
  });

  const nextGamification = syncGamificationWithCardCollection(
    {
      ...gamification,
      coins: Math.max(0, gamification.coins - chest.cost),
      purchases: [purchase, ...gamification.purchases].slice(0, 60),
      coinHistory: nextCoinHistory,
    },
    nextState
  );

  return {
    ok: true,
    chest,
    drawnCard,
    isPityTriggered,
    nextState,
    nextGamification,
    effectiveProbabilities: distribution.effectiveWeights,
  };
}

export function claimSetCompletionBonus(
  gam: GamificationState,
  setId: CardSetId,
  dateKey = getTodayDateKey()
):
  | {
      ok: true;
      bonus: {coins: number};
      setTitle: string;
      nextGamification: GamificationState;
    }
  | {ok: false; message: string} {
  const setDef = CARD_SET_BY_ID.get(setId);
  if (!setDef) {
    return {ok: false, message: 'مجموعه موردنظر یافت نشد.'};
  }
  const cardState = normalizeCardCollectionState(gam.cardCollection, gam.profile.ownedIds);
  if (cardState.claimedSetBonusIds.includes(setId)) {
    return {ok: false, message: 'جایزه تکمیل این مجموعه قبلاً دریافت شده است.'};
  }
  const cardsInSet = COLLECTIBLE_CARDS.filter((c) => c.active && c.setId === setId);
  const ownedCount = cardState.completedCountsBySet[setId] ?? 0;
  if (ownedCount < cardsInSet.length) {
    return {ok: false, message: 'ابتدا تمام کارت‌های این مجموعه را تکمیل کن.'};
  }

  const nextCardState: CardCollectionState = {
    ...cardState,
    claimedSetBonusIds: [...cardState.claimedSetBonusIds, setId],
  };

  return {
    ok: true,
    bonus: setDef.completionBonus,
    setTitle: setDef.title,
    nextGamification: {
      ...syncGamificationWithCardCollection(gam, nextCardState),
      coins: gam.coins + setDef.completionBonus.coins,
      coinHistory: appendCoinHistory(gam.coinHistory, {
        amount: setDef.completionBonus.coins,
        status: 'spendable',
        category: 'cards',
        title: `جایزه تکمیل مجموعه کارت: ${setDef.title}`,
        dateKey,
      }),
    },
  };
}

export function claimAlbumMilestoneBonus(
  gam: GamificationState,
  milestoneId: string,
  dateKey = getTodayDateKey()
):
  | {
      ok: true;
      coins: number;
      milestoneTitle: string;
      nextGamification: GamificationState;
    }
  | {ok: false; message: string} {
  const milestone = ALBUM_MILESTONE_BY_ID.get(milestoneId);
  if (!milestone) {
    return {ok: false, message: 'نقطه عطف موردنظر یافت نشد.'};
  }
  const cardState = normalizeCardCollectionState(gam.cardCollection, gam.profile.ownedIds);
  const claimed = cardState.claimedMilestoneIds ?? [];
  if (claimed.includes(milestoneId)) {
    return {ok: false, message: 'جایزه این نقطه عطف قبلاً دریافت شده است.'};
  }
  const stats = getGlobalAlbumStats(cardState);
  if (stats.collectedCards < milestone.targetCards) {
    return {
      ok: false,
      message: `برای دریافت این جایزه باید حداقل ${milestone.targetCards} کارت جمع‌آوری کرده باشی.`,
    };
  }

  const nextCardState: CardCollectionState = {
    ...cardState,
    claimedMilestoneIds: [...claimed, milestoneId],
  };

  return {
    ok: true,
    coins: milestone.rewardCoins,
    milestoneTitle: milestone.title,
    nextGamification: {
      ...syncGamificationWithCardCollection(gam, nextCardState),
      coins: gam.coins + milestone.rewardCoins,
      coinHistory: appendCoinHistory(gam.coinHistory, {
        amount: milestone.rewardCoins,
        status: 'spendable',
        category: 'cards',
        title: `جایزه نقطه عطف آلبوم: ${milestone.title}`,
        dateKey,
      }),
    },
  };
}

/**
 * Keeps gamification.profile.ownedIds and cardCollection.collectedCardIds bidirectionally synced.
 */
export function syncGamificationWithCardCollection(
  gam: GamificationState,
  nextCardState: CardCollectionState
): GamificationState {
  const normalized = normalizeCardCollectionState(nextCardState, nextCardState.collectedCardIds);
  const mergedOwnedIds = Array.from(
    new Set([...gam.profile.ownedIds, ...normalized.collectedCardIds])
  );
  return {
    ...gam,
    profile: {
      ...gam.profile,
      ownedIds: mergedOwnedIds,
    },
    cardCollection: normalized,
  };
}

export function getGlobalAlbumStats(state: CardCollectionState): {
  totalCards: number;
  collectedCards: number;
  percent: number;
  completedSetsCount: number;
  totalSetsCount: number;
} {
  const activeCards = COLLECTIBLE_CARDS.filter((c) => c.active);
  const ownedSet = new Set(state.collectedCardIds);
  const collectedCards = activeCards.filter((c) => ownedSet.has(c.id)).length;
  const totalCards = activeCards.length;
  const percent = totalCards > 0 ? Math.round((collectedCards / totalCards) * 100) : 0;

  let completedSetsCount = 0;
  for (const s of CARD_SETS) {
    const inSet = activeCards.filter((c) => c.setId === s.id);
    if (inSet.length > 0 && inSet.every((c) => ownedSet.has(c.id))) {
      completedSetsCount += 1;
    }
  }

  return {
    totalCards,
    collectedCards,
    percent,
    completedSetsCount,
    totalSetsCount: CARD_SETS.length,
  };
}

// ============================================================================
// CONCURRENCY LOCK (PREVENT DOUBLE-TAP RACE CONDITIONS) & AUTHORITY ADAPTER
// ============================================================================

let drawMutexChain: Promise<void> = Promise.resolve();

export function withCardCollectionLock<T>(task: () => Promise<T> | T): Promise<T> {
  const run = drawMutexChain.then(() => task());
  drawMutexChain = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

export function createDrawIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `idemp_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export interface CardCollectionAuthority {
  drawFromChest: (
    gamification: GamificationState,
    chestId: CardChestId,
    dateKey: string,
    idempotencyKey?: string
  ) => Promise<
    | {
        ok: true;
        result: Extract<ChestDrawResult, {ok: true}>;
        nextGamification: GamificationState;
      }
    | {ok: false; message: string}
  >;
}

export function createCardCollectionAuthority(): CardCollectionAuthority {
  return {
    drawFromChest: (gamification, chestId, dateKey, idempotencyKey) =>
      withCardCollectionLock(async () => {
        const key = idempotencyKey ?? createDrawIdempotencyKey();
        const result = executeChestCardDraw(gamification, chestId, dateKey, key);
        if (!result.ok) {
          return {ok: false, message: result.message};
        }
        return {
          ok: true,
          result,
          nextGamification: result.nextGamification,
        };
      }),
  };
}
