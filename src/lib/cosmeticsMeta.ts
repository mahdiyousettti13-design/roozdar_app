import type {AccentPresetId} from '../types';

export type CosmeticRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export type CosmeticCategory =
  | 'avatar'
  | 'frame'
  | 'card'
  | 'title'
  | 'theme'
  | 'banner'
  | 'effect'
  | 'app_icon';

export type CardThemeCategory =
  | 'characters'
  | 'organizations'
  | 'missiles'
  | 'drones'
  | 'weapons'
  | 'fighters'
  | 'helicopters';

export const CARD_SUBCATEGORY_META: Array<{
  id: CardThemeCategory;
  label: string;
}> = [
  {id: 'characters', label: 'شخصیت‌ها و شهدا'},
  {id: 'organizations', label: 'ارگان‌های نظامی'},
  {id: 'missiles', label: 'موشک‌ها'},
  {id: 'drones', label: 'پهپادها'},
  {id: 'weapons', label: 'اسلحه‌ها'},
  {id: 'fighters', label: 'جنگنده‌ها'},
  {id: 'helicopters', label: 'بالگردها'},
];

export const RARITY_META: Record<
  CosmeticRarity,
  {
    label: string;
    color: string;
    bg: string;
    border: string;
    glow: string;
  }
> = {
  common: {
    label: 'معمولی',
    color: '#94a3b8',
    bg: 'rgba(148, 163, 184, 0.14)',
    border: 'rgba(148, 163, 184, 0.36)',
    glow: 'rgba(148, 163, 184, 0.25)',
  },
  uncommon: {
    label: 'نامتعارف',
    color: '#2dd4bf',
    bg: 'rgba(45, 212, 191, 0.14)',
    border: 'rgba(45, 212, 191, 0.42)',
    glow: 'rgba(45, 212, 191, 0.34)',
  },
  rare: {
    label: 'کمیاب',
    color: '#0ea5e9',
    bg: 'rgba(14, 165, 233, 0.15)',
    border: 'rgba(14, 165, 233, 0.44)',
    glow: 'rgba(14, 165, 233, 0.36)',
  },
  epic: {
    label: 'حماسی',
    color: '#a855f7',
    bg: 'rgba(168, 85, 247, 0.16)',
    border: 'rgba(168, 85, 247, 0.48)',
    glow: 'rgba(168, 85, 247, 0.42)',
  },
  legendary: {
    label: 'افسانه‌ای',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.18)',
    border: 'rgba(245, 158, 11, 0.58)',
    glow: 'rgba(245, 158, 11, 0.52)',
  },
};

export interface CosmeticItem {
  id: string;
  category: CosmeticCategory;
  name: string;
  description: string;
  rarity: CosmeticRarity;
  price: number;
  starter?: boolean;
  /** Standard relative path inside src/assets/ (kebab-case ASCII) */
  imagePath?: string;
  /** Resolved Vite asset URL for image-backed items (avatars & collectible cards) */
  imageSrc?: string;
  /** Sub-category for collectible cards */
  cardCategory?: CardThemeCategory;
  /** Operational/thematic role sub-tag for collectible cards */
  cardSubType?: string;
  /** Only for theme items */
  themePresetId?: AccentPresetId;
  themePreview?: [string, string, string];
  /** Only for title items */
  titleText?: string;
  /** Only for Android launcher app icon items */
  appIconKey?: string;
}

export const APP_ICON_KEY_BY_ID: Record<string, string> = {
  ai_royal_blue: 'royal_blue',
  ai_teal: 'teal',
  ai_emerald: 'emerald',
  ai_coral: 'coral',
  ai_amber: 'amber',
  ai_flame: 'flame',
  ai_violet: 'violet',
  ai_magenta: 'magenta',
  ai_crimson: 'crimson',
  ai_gold: 'gold',
};

export function getAppIconKeyById(id?: string): string {
  return (id && APP_ICON_KEY_BY_ID[id]) || 'royal_blue';
}

export const PRESTIGE_THEME_CATALOG: CosmeticItem[] = [
  {
    id: 'pt_silver',
    category: 'theme',
    name: 'نقره‌ای تیتانیوم',
    description: 'تم مونوکروم نقره‌ای و خاکستری مدرن',
    rarity: 'common',
    price: 650,
    themePresetId: 'silver',
    themePreview: ['#27272a', '#52525b', '#a1a1aa'],
  },
  {
    id: 'pt_amber',
    category: 'theme',
    name: 'کهربایی گرم',
    description: 'طیف طلایی-کهربایی انرژی‌بخش در تمام صفحات',
    rarity: 'common',
    price: 780,
    themePresetId: 'amber',
    themePreview: ['#451a03', '#d97706', '#fbbf24'],
  },
  {
    id: 'pt_copper',
    category: 'theme',
    name: 'مس تاکتیکی',
    description: 'ترکیب مسی گرم و نارنجی صنعتی',
    rarity: 'common',
    price: 920,
    themePresetId: 'prestige_copper',
    themePreview: ['#431407', '#c2410c', '#fb923c'],
  },
  {
    id: 'pt_violet',
    category: 'theme',
    name: 'بنفش کهکشانی',
    description: 'هویت بنفش-نیلی شیشه‌ای و چشم‌نواز',
    rarity: 'rare',
    price: 1700,
    themePresetId: 'violet',
    themePreview: ['#1e1b4b', '#6366f1', '#a855f7'],
  },
  {
    id: 'pt_emerald',
    category: 'theme',
    name: 'سبز زمردی',
    description: 'طراوت سبز زمردی برای تمرکز طولانی‌مدت',
    rarity: 'rare',
    price: 1950,
    themePresetId: 'emerald',
    themePreview: ['#064e3b', '#059669', '#34d399'],
  },
  {
    id: 'pt_sunset',
    category: 'theme',
    name: 'نارنجی غروب',
    description: 'گرادیان گرم غروب خورشید روی کارت‌های شیشه‌ای',
    rarity: 'rare',
    price: 2250,
    themePresetId: 'sunset',
    themePreview: ['#431407', '#ea580c', '#fb923c'],
  },
  {
    id: 'pt_turquoise',
    category: 'theme',
    name: 'فیروزه‌ای ایرانی',
    description: 'رنگ فیروزه‌ای اصیل و آرامش‌بخش',
    rarity: 'rare',
    price: 2600,
    themePresetId: 'prestige_turquoise',
    themePreview: ['#042f2e', '#0d9488', '#2dd4bf'],
  },
  {
    id: 'pt_lavender',
    category: 'theme',
    name: 'اسطوخودوس شفق',
    description: 'بنفش یاسی لطیف با هاله‌های نورانی',
    rarity: 'rare',
    price: 2950,
    themePresetId: 'prestige_lavender',
    themePreview: ['#2e1065', '#8b5cf6', '#c4b5fd'],
  },
  {
    id: 'pt_rosegold',
    category: 'theme',
    name: 'رزگلد لوکس',
    description: 'ترکیب صورتی-رزگلد مدرن و خاص',
    rarity: 'epic',
    price: 4900,
    themePresetId: 'rosegold',
    themePreview: ['#500724', '#e11d74', '#f472b6'],
  },
  {
    id: 'pt_crimson',
    category: 'theme',
    name: 'سرخ آتشین',
    description: 'انرژی و هیجان سرخ یاقوتی در کل برنامه',
    rarity: 'epic',
    price: 5400,
    themePresetId: 'crimson',
    themePreview: ['#450a0a', '#dc2626', '#f87171'],
  },
  {
    id: 'pt_night_emerald',
    category: 'theme',
    name: 'زمرد شب',
    description: 'پس‌زمینه تاریک اختصاصی با درخشش سبز جواهری',
    rarity: 'epic',
    price: 6200,
    themePresetId: 'prestige_night_emerald',
    themePreview: ['#03110d', '#10b981', '#34d399'],
  },
  {
    id: 'pt_dark_ruby',
    category: 'theme',
    name: 'یاقوت تیره',
    description: 'ترکیب مخملی زرشکی تاریک و درخشش یاقوتی',
    rarity: 'epic',
    price: 6900,
    themePresetId: 'prestige_dark_ruby',
    themePreview: ['#120408', '#e11d48', '#fb7185'],
  },
  {
    id: 'pt_obsidian_rose',
    category: 'theme',
    name: 'رز آبسیدین',
    description: 'زمینه مشکی-رز با حاشیه‌های درخشان صورتی',
    rarity: 'epic',
    price: 7600,
    themePresetId: 'prestige_obsidian_rose',
    themePreview: ['#0c0609', '#fb7185', '#ec4899'],
  },
  {
    id: 'pt_matrix',
    category: 'theme',
    name: 'ماتریکس سایبری',
    description: 'تم مشکی-سبز فسفری مخصوص عاشقان کد و تکنولوژی',
    rarity: 'epic',
    price: 8400,
    themePresetId: 'prestige_matrix',
    themePreview: ['#020b05', '#22c55e', '#4ade80'],
  },
  {
    id: 'pt_cyberpunk',
    category: 'theme',
    name: 'سایبرپانک نئونی',
    description: 'طیف نئونی سرخابی-فیروزه‌ای روی پس‌زمینه سایبری',
    rarity: 'legendary',
    price: 13800,
    themePresetId: 'prestige_cyberpunk',
    themePreview: ['#080617', '#ec4899', '#06b6d4'],
  },
  {
    id: 'pt_amethyst',
    category: 'theme',
    name: 'آمتیست سلطنتی',
    description: 'تم پرستیژ بنفش-ارغوانی عمیق با درخشش کریستالی',
    rarity: 'legendary',
    price: 16500,
    themePresetId: 'prestige_amethyst',
    themePreview: ['#090414', '#a855f7', '#d946ef'],
  },
  {
    id: 'pt_solar_emperor',
    category: 'theme',
    name: 'امپراتور خورشید',
    description: 'تم افسانه‌ای آتشفشانی با گرادیان طلایی-نارنجی-سرخ',
    rarity: 'legendary',
    price: 19500,
    themePresetId: 'prestige_solar_emperor',
    themePreview: ['#0f0602', '#f97316', '#eab308'],
  },
  {
    id: 'pt_royal_gold',
    category: 'theme',
    name: 'مشکی-طلایی سلطنتی',
    description: 'لاکچری‌ترین تم برنامه با ترکیب آبسیدین و طلای ۲۴ عیار',
    rarity: 'legendary',
    price: 25000,
    themePresetId: 'prestige_royal_gold',
    themePreview: ['#080705', '#eab308', '#facc15'],
  },
];
