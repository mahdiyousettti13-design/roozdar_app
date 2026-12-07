import {CardChestId, CardDrawProbabilities, CardRarity} from '../types';
import {CARD_CATALOG, CardThemeCategory, RARITY_META} from './cosmetics';
import setCharactersBanner from '../assets/images/set_characters_banner_1796338464927.webp';
import setOrganizationsBanner from '../assets/images/set_organizations_banner_1796338465303.webp';
import setMissilesBanner from '../assets/images/set_missiles_banner_1796338465871.webp';
import setDronesBanner from '../assets/images/set_drones_banner_1796338466283.webp';
import setWeaponsBanner from '../assets/images/set_weapons_banner_1796339046554.webp';
import setFightersBanner from '../assets/images/set_fighters_banner_1796338466466.webp';
import setHelicoptersBanner from '../assets/images/set_helicopters_banner_1796338468527.webp';

export type CardSetId = CardThemeCategory;

export interface CardChestDef {
  id: CardChestId;
  title: string;
  subtitle: string;
  cost: number;
  accentFrom: string;
  accentTo: string;
  probabilities: CardDrawProbabilities;
}

export const CARD_CHESTS: CardChestDef[] = [
  {
    id: 'bronze',
    title: 'صندوقچه برنزی',
    subtitle: 'شروع اقتصادی برای شکار کارت‌های کلکسیونی',
    cost: 350,
    accentFrom: '#92400e',
    accentTo: '#d97706',
    probabilities: {
      common: 60,
      rare: 30,
      epic: 8,
      legendary: 2,
    },
  },
  {
    id: 'silver',
    title: 'صندوقچه نقره‌ای',
    subtitle: 'تعادل عالی برای شکار کارت‌های کمیاب و حماسی',
    cost: 500,
    accentFrom: '#475569',
    accentTo: '#0ea5e9',
    probabilities: {
      common: 30,
      rare: 40,
      epic: 20,
      legendary: 10,
    },
  },
  {
    id: 'gold',
    title: 'صندوقچه طلایی',
    subtitle: 'بالاترین شانس دریافت کارت‌های حماسی و افسانه‌ای',
    cost: 1000,
    accentFrom: '#b45309',
    accentTo: '#facc15',
    probabilities: {
      common: 10,
      rare: 40,
      epic: 30,
      legendary: 20,
    },
  },
];

export const CARD_CHEST_BY_ID = new Map<CardChestId, CardChestDef>(
  CARD_CHESTS.map((c) => [c.id, c])
);

export interface CardSetDef {
  id: CardSetId;
  title: string;
  subtitle: string;
  bannerPath: string;
  bannerSrc: string;
  accentColor: string;
  completionBonus: {
    coins: number;
  };
}

export interface CollectibleCardDef {
  id: string;
  title: string;
  setId: CardSetId;
  subType: string;
  rarity: CardRarity;
  imagePath: string;
  imageSrc: string;
  active: boolean;
}

export const CARD_SETS: CardSetDef[] = [
  {
    id: 'characters',
    title: 'شخصیت‌ها و شهدا',
    subtitle: 'چهره‌های ماندگار، فرماندهان و نخبگان تاریخ‌ساز',
    bannerPath: 'images/set_characters_banner_1796338464927.webp',
    bannerSrc: setCharactersBanner,
    accentColor: '#0d9488',
    completionBonus: {coins: 1200},
  },
  {
    id: 'organizations',
    title: 'ارگان‌های نظامی',
    subtitle: 'یگان‌ها و نیروهای راهبردی دفاع و بازدارندگی',
    bannerPath: 'images/set_organizations_banner_1796338465303.webp',
    bannerSrc: setOrganizationsBanner,
    accentColor: '#dc2626',
    completionBonus: {coins: 750},
  },
  {
    id: 'missiles',
    title: 'موشک‌ها',
    subtitle: 'سامانه‌های بالستیک، کروز و هایپرسونیک نقطه‌زن',
    bannerPath: 'images/set_missiles_banner_1796338465871.webp',
    bannerSrc: setMissilesBanner,
    accentColor: '#7c3aed',
    completionBonus: {coins: 700},
  },
  {
    id: 'drones',
    title: 'پهپادها',
    subtitle: 'پرنده‌های هوشمند شناسایی، تهاجمی و دوربرد',
    bannerPath: 'images/set_drones_banner_1796338466283.webp',
    bannerSrc: setDronesBanner,
    accentColor: '#0284c7',
    completionBonus: {coins: 800},
  },
  {
    id: 'weapons',
    title: 'اسلحه‌ها',
    subtitle: 'جنگ‌افزارها و تجهیزات تاکتیکی میدان',
    bannerPath: 'images/set_weapons_banner_1796339046554.webp',
    bannerSrc: setWeaponsBanner,
    accentColor: '#64748b',
    completionBonus: {coins: 900},
  },
  {
    id: 'fighters',
    title: 'جنگنده‌ها',
    subtitle: 'پروازهای مافوق صوت، رادارگریز و برتری هوایی',
    bannerPath: 'images/set_fighters_banner_1796338466466.webp',
    bannerSrc: setFightersBanner,
    accentColor: '#eab308',
    completionBonus: {coins: 650},
  },
  {
    id: 'helicopters',
    title: 'بالگردها',
    subtitle: 'بالگردهای زرهی، تهاجمی و پشتیبانی نزدیک',
    bannerPath: 'images/set_helicopters_banner_1796338468527.webp',
    bannerSrc: setHelicoptersBanner,
    accentColor: '#16a34a',
    completionBonus: {coins: 850},
  },
];

function toCardRarity(raw: string): CardRarity {
  if (raw === 'legendary' || raw === 'epic' || raw === 'rare' || raw === 'common') {
    return raw;
  }
  if (raw === 'uncommon') return 'rare';
  return 'rare';
}

export const COLLECTIBLE_CARDS: CollectibleCardDef[] = CARD_CATALOG.filter(
  (item) => item.category === 'card' && Boolean(item.cardCategory)
).map((item) => {
  const rarity = toCardRarity(item.rarity);
  return {
    id: item.id,
    title: item.name,
    setId: item.cardCategory ?? 'characters',
    subType: item.cardSubType ?? 'کارت کلکسیونی',
    rarity,
    imagePath: item.imagePath ?? '',
    imageSrc: item.imageSrc ?? '',
    active: true,
  };
});

export const CARD_DEF_BY_ID = new Map<string, CollectibleCardDef>(
  COLLECTIBLE_CARDS.map((c) => [c.id, c])
);

export const CARD_SET_BY_ID = new Map<CardSetId, CardSetDef>(
  CARD_SETS.map((s) => [s.id, s])
);

export const CARD_RARITY_ORDER: CardRarity[] = ['common', 'rare', 'epic', 'legendary'];

export const CARD_RARITY_LABELS: Record<CardRarity, string> = {
  legendary: RARITY_META.legendary.label,
  epic: RARITY_META.epic.label,
  rare: RARITY_META.rare.label,
  common: RARITY_META.common.label,
};

export function getCardsInSet(setId: CardSetId): CollectibleCardDef[] {
  return COLLECTIBLE_CARDS.filter((c) => c.active && c.setId === setId);
}

export function computeCompletedCountsBySet(
  collectedCardIds: string[]
): Record<string, number> {
  const owned = new Set(collectedCardIds);
  const counts: Record<string, number> = {};
  for (const s of CARD_SETS) {
    counts[s.id] = 0;
  }
  for (const card of COLLECTIBLE_CARDS) {
    if (card.active && owned.has(card.id)) {
      counts[card.setId] = (counts[card.setId] ?? 0) + 1;
    }
  }
  return counts;
}

export interface AlbumMilestoneDef {
  id: string;
  targetCards: number;
  title: string;
  rewardCoins: number;
}

export const ALBUM_MILESTONES: AlbumMilestoneDef[] = [
  {id: 'milestone_25', targetCards: 25, title: '۲۵ کارت', rewardCoins: 200},
  {id: 'milestone_50', targetCards: 50, title: '۵۰ کارت', rewardCoins: 350},
  {id: 'milestone_100', targetCards: 100, title: '۱۰۰ کارت', rewardCoins: 650},
  {id: 'milestone_150', targetCards: 150, title: '۱۵۰ کارت', rewardCoins: 1000},
  {id: 'milestone_200', targetCards: 200, title: '۲۰۰ کارت', rewardCoins: 1500},
  {id: 'milestone_250', targetCards: 250, title: '۲۵۰ کارت', rewardCoins: 2200},
  {id: 'milestone_300', targetCards: 300, title: '۳۰۰ کارت', rewardCoins: 3500},
];

export const ALBUM_MILESTONE_BY_ID = new Map<string, AlbumMilestoneDef>(
  ALBUM_MILESTONES.map((m) => [m.id, m])
);

export function getActiveAlbumMilestones(totalCards: number): AlbumMilestoneDef[] {
  return ALBUM_MILESTONES.filter((m) => m.targetCards <= totalCards);
}
