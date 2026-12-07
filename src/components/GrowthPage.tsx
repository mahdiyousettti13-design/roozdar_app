import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  Calendar,
  Check,
  ChevronLeft,
  Coins,
  Compass,
  Crown,
  Dices,
  Flame,
  Gift,
  History,
  Image,
  Layers,
  Lock,
  Package,
  Palette,
  Pencil,
  Plus,
  Shield,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Swords,
  Target,
  Timer,
  Trash2,
  TrendingUp,
  UserCircle2,
  Wand2,
  X,
} from 'lucide-react';
import {
  AccentPresetId,
  AppIconName,
  AppSettings,
  CustomAchievement,
  DayRecord,
  GamificationState,
  LootBoxItem,
  LootBoxPrize,
  NightReflection,
  RoutineItem,
  ShopRewardItem,
  VoiceNoteAttachment,
} from '../types';
import {dateKeyToJalaliKey, formatDigits} from '../lib/jalali';
import {
  AUTO_ACHIEVEMENTS,
  AchievementMetricsSnapshot,
  CompletionSeriesPoint,
  FocusSeriesPoint,
  LEVEL_50_CATALOG,
  LEVEL_STAGES,
  MoodSeriesPoint,
  StreakSummary,
  appendCoinHistory,
  getOverallLevelInfo,
  getSkillLevelInfo,
  getUnlockedLevelTitles,
  resolveEquippedLevelDef,
} from '../lib/gamification';
import {runGrowthAnalyticsWorker} from '../lib/analyticsWorker';
import {computeGrowthAnalyticsSync} from '../workers/analytics.worker';
import {VirtualWindowGrid, VirtualWindowList} from './VirtualList';
import {
  ALL_COSMETICS,
  APP_ICON_CATALOG,
  AVATAR_CATALOG,
  AppIconArtwork,
  AvatarArtwork,
  BANNER_CATALOG,
  BannerArtwork,
  CARD_CATALOG,
  CARD_SUBCATEGORY_META,
  CardThemeCategory,
  CosmeticCategory,
  CosmeticItem,
  CrateRollResult,
  EFFECT_CATALOG,
  FRAME_CATALOG,
  FramedAvatar,
  FramedCardArtwork,
  LEVEL_TITLE_CATALOG,
  PRESTIGE_THEME_CATALOG,
  RARITY_META,
  SUPPLY_CRATES,
  SupplyCrateDef,
  rollSupplyCrate,
} from '../lib/cosmetics';
import {APP_ICON_LIST, AppIcon} from '../lib/icons';
import {playCelebrationSound, playCoinSound, triggerHaptic} from '../lib/feedback';
import {registerBackHandler} from '../lib/native';
import {applyNativeAppIcon} from '../lib/widgetBridge';
import {ProfileHonorCard} from './ProfileHonorCard';
import {BossQuestCard} from './BossQuestCard';
import {ObstaclesAnalysisView} from './ObstaclesAnalysisView';
import {CardCollectionView} from './CardCollectionView';
import {CardFlipZoomOverlay, ZoomedCardPayload} from './CardFlipZoomOverlay';
import {
  normalizeCardCollectionState,
  syncGamificationWithCardCollection,
} from '../lib/cardCollectionEngine';
import {
  CompletionTrendChart,
  FocusBarChart,
  MonthlyScoreHeatmap,
  MoodTrendChart,
  SkillsRadarChart,
} from './GrowthCharts';
import {RewardInline} from './RewardBadge';
import {HistoryDetailSheet} from './HistoryDayCard';
import {HistoryPage} from './HistoryPage';
import {MonthlyDomainComparisonChart} from './MonthlyDomainComparisonChart';
import {MonthlyWheelReviewSection} from './MonthlyWheelReviewSection';
import {DimensionsGoalsAnalyticsView} from './DimensionsGoalsAnalyticsView';

export type GrowthSubTab =
  | 'profile'
  | 'boss'
  | 'achievements'
  | 'shop'
  | 'stats'
  | 'history'
  | 'obstacles';
type ShopCategoryTab =
  | 'crates'
  | 'avatar'
  | 'frame'
  | 'card'
  | 'theme'
  | 'banner'
  | 'effect'
  | 'app_icon'
  | 'custom';

export type GrowthPageSection = 'rewards' | 'progress';

export type StatsAccordionId =
  | 'dimensions_goals'
  | 'overview_heatmap'
  | 'wheel_review'
  | 'domain_comparison'
  | 'skills'
  | 'charts';

interface StatsSectionCardProps {
  id: StatsAccordionId;
  activeSection: StatsAccordionId | null;
  onOpen: (id: StatsAccordionId) => void;
  onBack: () => void;
  icon: React.ReactNode;
  title: string;
  dataTour?: string;
  children: React.ReactNode;
}

const StatsAccordionCard: React.FC<StatsSectionCardProps> = ({
  id,
  activeSection,
  onOpen,
  onBack,
  icon,
  title,
  dataTour,
  children,
}) => {
  if (activeSection !== null && activeSection !== id) {
    return null;
  }

  if (activeSection === id) {
    return (
      <motion.section
        key={`${id}-fullpage`}
        data-tour={dataTour}
        initial={{opacity: 0, x: -16}}
        animate={{opacity: 1, x: 0}}
        transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
        className="space-y-3"
      >
        <div className="sticky sticky-top-safe z-20 app-card-glass border border-[var(--border-strong)] rounded-2xl p-3 flex items-center gap-2.5 shadow-sm">
          <button
            type="button"
            onClick={onBack}
            aria-label="بازگشت به آمار"
            className="h-9 px-2.5 rounded-xl glass-inset border border-[var(--border-subtle)] hover:border-[var(--accent)] flex items-center gap-1.5 text-xs font-extrabold text-[var(--text-primary)] hover:text-[var(--accent)] cursor-pointer shrink-0 transition-colors active:scale-[0.96]"
          >
            <ArrowRight className="h-4 w-4" />
            <span>بازگشت</span>
          </button>

          <span className="text-[var(--accent)] shrink-0 flex items-center">{icon}</span>

          <h2 className="text-sm sm:text-[15px] font-black text-[var(--text-primary)] leading-tight truncate min-w-0 flex-1">
            {title}
          </h2>
        </div>

        <div className="space-y-4">{children}</div>
      </motion.section>
    );
  }

  return (
    <section
      data-tour={dataTour}
      className="app-card overflow-hidden transition-all hover:border-[var(--accent)]/40"
    >
      <button
        type="button"
        onClick={() => onOpen(id)}
        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right cursor-pointer hover:bg-[var(--bg-glass-control)]/45 active:scale-[0.99] transition-all"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <span className="text-[var(--accent)] shrink-0 flex items-center">{icon}</span>
          <h2 className="text-sm sm:text-[15px] font-black text-[var(--text-primary)] leading-snug truncate">
            {title}
          </h2>
        </div>

        <ChevronLeft className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
      </button>
    </section>
  );
};

interface GrowthPageProps {
  isActive?: boolean;
  section?: GrowthPageSection;
  todayKey: string;
  days: Record<string, DayRecord>;
  routines: RoutineItem[];
  settings: AppSettings;
  gamification: GamificationState;
  forcedSubTab?: {tab: string; token: number};
  onUpdateGamification: (next: GamificationState) => void;
  onEquipPrestigeTheme: (presetId: AccentPresetId) => void;
  onClaimCustomAchievement: (achId: string) => void;
  onStartPlanning?: () => void;
  onOpenGoalsManager?: () => void;
  onSettlePendingDay?: (dateKey: string) => void;
  onSaveHistoryReflection?: (dateKey: string, reflection: NightReflection) => void;
  onUpdateHistoryVoiceNotes?: (dateKey: string, voiceNotes: VoiceNoteAttachment[]) => void;
  onOpenCoinsHistory?: () => void;
  onNotifyToast: (
    title: string,
    message?: string,
    type?: 'info' | 'success' | 'warning' | 'error' | 'reward'
  ) => void;
}

const SHOP_CATEGORY_TABS: Array<{
  id: ShopCategoryTab;
  label: string;
  icon: React.FC<{className?: string}>;
  wide?: boolean;
}> = [
  {id: 'crates', label: 'صندوق تجهیزات', icon: Gift},
  {id: 'avatar', label: 'آواتار', icon: UserCircle2},
  {id: 'card', label: 'کارت‌ها', icon: Layers},
  {id: 'frame', label: 'قاب', icon: Shield},
  {id: 'theme', label: 'تم ویژه', icon: Palette},
  {id: 'banner', label: 'بنر', icon: Image},
  {id: 'effect', label: 'افکت', icon: Wand2},
  {id: 'app_icon', label: 'آیکون برنامه', icon: Smartphone},
  {id: 'custom', label: 'پاداش شخصی', icon: ShoppingBag},
];

const EMPTY_STREAK_SUMMARY: StreakSummary = {
  taskStreak: 0,
  bestTaskStreak: 0,
  reflectionStreak: 0,
  totalFocusMinutes: 0,
  totalCompletedTasks: 0,
  perfectDaysCount: 0,
  focusSessionsCount: 0,
};

const ShopCosmeticTile: React.FC<{
  item: CosmeticItem;
  scopeKey: string;
  owned: boolean;
  equipped: boolean;
  canAfford: boolean;
  isLifted: boolean;
  equippedAvatarId: string;
  num: AppSettings['numeralSystem'];
  registerRef: (tileKey: string, node: HTMLElement | null) => void;
  onZoom: (kind: 'avatar' | 'frame' | 'banner', id: string, tileKey: string, el: HTMLElement) => void;
  onAction: (item: CosmeticItem, owned: boolean) => void;
}> = React.memo(
  ({
    item,
    scopeKey,
    owned,
    equipped,
    canAfford,
    isLifted,
    equippedAvatarId,
    num,
    registerRef,
    onZoom,
    onAction,
  }) => {
    const rarity = RARITY_META[item.rarity];
    const isTitle = item.category === 'title';
    const isAvatar = item.category === 'avatar';
    const isFrame = item.category === 'frame';
    const isAppIcon = item.category === 'app_icon';
    const isTheme = item.category === 'theme';
    const hideNameAndDesc = isAvatar || isFrame || isAppIcon || isTheme;
    const tileKey = `${scopeKey}:${item.id}`;

    return (
      <div
        className={`app-card flex flex-col justify-between border transition-colors ${
          hideNameAndDesc ? 'p-1.5 sm:p-2 gap-1.5' : 'p-3 gap-2.5'
        }`}
        style={{
          borderColor: equipped
            ? 'var(--accent)'
            : owned
            ? rarity.border
            : 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center justify-between gap-1 px-0.5">
          {hideNameAndDesc ? (
            <span
              className="text-[9.5px] font-black leading-none truncate"
              style={{color: rarity.color}}
            >
              {rarity.label}
            </span>
          ) : (
            <span
              className="px-2 py-0.5 rounded-md text-[10px] font-extrabold border"
              style={{
                backgroundColor: rarity.bg,
                borderColor: rarity.border,
                color: rarity.color,
              }}
            >
              {rarity.label}
            </span>
          )}
          {equipped && (
            <span className="inline-flex items-center gap-0.5 text-[9.5px] font-black text-emerald-500 shrink-0">
              <Check className="h-3 w-3" />
              {!hideNameAndDesc && 'فعال'}
            </span>
          )}
        </div>

        <div
          className={`flex items-center justify-center ${
            hideNameAndDesc ? 'py-0.5' : 'py-1.5'
          }`}
        >
          {isAvatar && (
            <button
              type="button"
              ref={(node) => registerRef(tileKey, node)}
              onClick={(e) => onZoom('avatar', item.id, tileKey, e.currentTarget)}
              aria-label="بزرگ‌نمایی آواتار"
              className={`w-full aspect-square overflow-hidden rounded-xl flex items-center justify-center cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] transition-transform active:scale-[0.96] ${
                isLifted ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
            >
              <AvatarArtwork avatarId={item.id} />
            </button>
          )}

          {isFrame && (
            <div className="py-1.5 flex items-center justify-center">
              <button
                type="button"
                ref={(node) => registerRef(tileKey, node)}
                onClick={(e) => onZoom('frame', item.id, tileKey, e.currentTarget)}
                aria-label="بزرگ‌نمایی قاب"
                className={`flex items-center justify-center rounded-[22px] cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] transition-transform active:scale-[0.96] ${
                  isLifted ? 'opacity-0 pointer-events-none' : 'opacity-100'
                }`}
              >
                <FramedAvatar
                  avatarId={equippedAvatarId}
                  frameId={item.id}
                  sizeClass="h-16 w-16 sm:h-20 sm:w-20"
                />
              </button>
            </div>
          )}

          {item.category === 'title' && (
            <div className="py-3 w-full flex items-center justify-center">
              <span
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-black border"
                style={{
                  backgroundColor: rarity.bg,
                  borderColor: rarity.border,
                  color: rarity.color,
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{item.titleText ?? item.name}</span>
              </span>
            </div>
          )}

          {item.category === 'theme' && item.themePreview && (
            <div
              className="w-full h-14 rounded-xl border border-white/15 p-2 flex items-end justify-between overflow-hidden"
              style={{
                background: `linear-gradient(135deg, ${item.themePreview[0]} 0%, ${item.themePreview[1]}55 60%, ${item.themePreview[2]}88 100%)`,
              }}
            >
              <div className="flex items-center gap-1">
                {item.themePreview.map((hex, i) => (
                  <span
                    key={i}
                    className="h-4 w-4 rounded-full border border-white/40"
                    style={{backgroundColor: hex}}
                  />
                ))}
              </div>
              {!owned && <Lock className="h-3.5 w-3.5 text-white/80" />}
            </div>
          )}

          {item.category === 'banner' && (
            <button
              type="button"
              ref={(node) => registerRef(tileKey, node)}
              onClick={(e) => onZoom('banner', item.id, tileKey, e.currentTarget)}
              aria-label="بزرگ‌نمایی بنر"
              className={`relative w-full h-14 rounded-xl overflow-hidden border border-white/15 cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] transition-transform active:scale-[0.97] ${
                isLifted ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
            >
              <BannerArtwork bannerId={item.id} />
            </button>
          )}

          {item.category === 'effect' && (
            <Wand2 className="h-9 w-9" style={{color: rarity.color}} />
          )}

          {item.category === 'app_icon' && (
            <div className="py-1 flex items-center justify-center">
              <AppIconArtwork iconId={item.id} className="h-14 w-14 sm:h-16 sm:w-16" />
            </div>
          )}
        </div>

        {!hideNameAndDesc && (
          <div className="space-y-0.5 text-center">
            <div className="text-xs font-black text-[var(--text-primary)] truncate">
              {item.name}
            </div>
            {!['banner', 'theme', 'effect', 'app_icon'].includes(item.category) &&
              item.description && (
                <div className="text-[10px] text-[var(--text-muted)] line-clamp-2 leading-relaxed">
                  {item.description}
                </div>
              )}
          </div>
        )}

        <button
          type="button"
          onClick={() => onAction(item, owned)}
          disabled={!owned && !canAfford}
          className={`w-full app-control font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer transition-all disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap ${
            hideNameAndDesc
              ? 'min-h-[30px] px-1.5 text-[10px]'
              : 'min-h-[34px] px-2 text-[11px]'
          } ${
            equipped
              ? 'glass-inset text-emerald-500 border border-emerald-500/40'
              : owned
              ? 'glass-inset border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent)]'
              : canAfford
              ? 'btn-accent-grad'
              : 'glass-inset text-[var(--text-muted)]'
          }`}
        >
          {equipped ? (
            <>
              <Check className={hideNameAndDesc ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5'} />
              <span>{hideNameAndDesc ? 'فعال' : 'تجهیز شده'}</span>
            </>
          ) : owned ? (
            <span>{hideNameAndDesc ? 'انتخاب' : 'تجهیز کن'}</span>
          ) : isTitle ? (
            <>
              <Lock className="h-3.5 w-3.5" />
              <span>با XP باز می‌شود</span>
            </>
          ) : (
            <>
              <Coins className={hideNameAndDesc ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5'} />
              <span className="tabular-nums">
                {formatDigits(hideNameAndDesc ? `${item.price}` : `${item.price} سکه`, num)}
              </span>
            </>
          )}
        </button>
      </div>
    );
  }
);
ShopCosmeticTile.displayName = 'ShopCosmeticTile';

const ShopCardTile: React.FC<{
  card: CosmeticItem;
  isOwnedView: boolean;
  owned: boolean;
  isLifted: boolean;
  registerRef: (tileKey: string, node: HTMLElement | null) => void;
  onZoom: (card: CosmeticItem, tileKey: string, el: HTMLElement) => void;
}> = React.memo(({card, isOwnedView, owned, isLifted, registerRef, onZoom}) => {
  const rarity = RARITY_META[card.rarity];
  const tileKey = `${isOwnedView ? 'owned' : 'shop'}:card:${card.id}`;

  return (
    <div
      className="app-card p-2 flex flex-col justify-between gap-2 border transition-colors"
      style={{
        borderColor: owned ? rarity.border : 'var(--border-subtle)',
      }}
    >
      {owned ? (
        <button
          type="button"
          ref={(node) => registerRef(tileKey, node)}
          onClick={(e) => onZoom(card, tileKey, e.currentTarget)}
          aria-label={`بزرگ‌نمایی کارت ${card.name}`}
          className={`w-full cursor-zoom-in transition-transform active:scale-[0.97] focus:outline-none ${
            isLifted ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <FramedCardArtwork cardId={card.id} />
        </button>
      ) : (
        <div className="w-full overflow-hidden grayscale contrast-95 opacity-75 select-none pointer-events-none">
          <FramedCardArtwork cardId={card.id} />
        </div>
      )}

      <div
        className="w-full min-h-[30px] px-2 app-control border text-[10.5px] font-black inline-flex items-center justify-center gap-1"
        style={{
          color: rarity.color,
          backgroundColor: rarity.bg,
          borderColor: rarity.border,
        }}
      >
        {owned && <Check className="h-3 w-3 shrink-0 text-emerald-500" />}
        <span>{rarity.label}</span>
      </div>
    </div>
  );
});
ShopCardTile.displayName = 'ShopCardTile';

export const GrowthPage: React.FC<GrowthPageProps> = React.memo(({
  isActive = true,
  section = 'rewards',
  todayKey,
  days,
  routines,
  settings,
  gamification,
  forcedSubTab,
  onUpdateGamification,
  onEquipPrestigeTheme,
  onClaimCustomAchievement,
  onStartPlanning,
  onOpenGoalsManager,
  onSettlePendingDay,
  onSaveHistoryReflection,
  onUpdateHistoryVoiceNotes,
  onOpenCoinsHistory,
  onNotifyToast,
}) => {
  const num = settings.numeralSystem;
  const gamOn = settings.gamificationEnabled;
  const purchaseLockRef = useRef(false);
  const effectiveSection: GrowthPageSection = gamOn ? section : 'progress';
  const defaultSubTab: GrowthSubTab =
    effectiveSection === 'rewards' ? 'profile' : gamOn ? 'boss' : 'stats';

  const [subTab, setSubTab] = useState<GrowthSubTab>(defaultSubTab);
  const [activeStatsSection, setActiveStatsSection] = useState<StatsAccordionId | null>(null);
  const [shopCategory, setShopCategory] = useState<ShopCategoryTab>('crates');
  const [cardsPageOpen, setCardsPageOpen] = useState(false);
  const [showAllRanks, setShowAllRanks] = useState(false);
  const [titlesExpanded, setTitlesExpanded] = useState(false);
  const activeSubTab: GrowthSubTab =
    effectiveSection === 'rewards'
      ? subTab === 'profile' || subTab === 'shop' || subTab === 'achievements'
        ? subTab
        : 'profile'
      : gamOn
      ? subTab === 'boss' || subTab === 'stats' || subTab === 'history' || subTab === 'obstacles'
        ? subTab
        : 'boss'
      : subTab === 'history' || subTab === 'obstacles'
      ? subTab
      : 'stats';

  useEffect(() => {
    if (!forcedSubTab) return;
    const t = forcedSubTab.tab;
    if (t === 'history') {
      setSubTab('history');
      setActiveStatsSection(null);
    } else if (t === 'stats') {
      setSubTab('stats');
      setActiveStatsSection(null);
    } else if (t === 'stats_dimensions_goals') {
      setSubTab('stats');
      setActiveStatsSection('dimensions_goals');
    } else if (t === 'stats_heatmap') {
      setSubTab('stats');
      setActiveStatsSection('overview_heatmap');
    } else if (t === 'stats_wheel_review') {
      setSubTab('stats');
      setActiveStatsSection('wheel_review');
    } else if (t === 'stats_domain_comparison') {
      setSubTab('stats');
      setActiveStatsSection('domain_comparison');
    } else if (t === 'stats_skills') {
      setSubTab('stats');
      setActiveStatsSection(gamOn && gamification.skills.length > 0 ? 'skills' : null);
    } else if (
      t === 'stats_completion_chart' ||
      t === 'stats_mood_chart' ||
      t === 'stats_focus_chart'
    ) {
      setSubTab('stats');
      setActiveStatsSection('charts');
    } else if (t === 'profile') {
      setSubTab('profile');
      setTitlesExpanded(false);
      setShowAllRanks(false);
    } else if (t === 'profile_ranks') {
      setSubTab('profile');
      setTitlesExpanded(true);
      setShowAllRanks(true);
    } else if (t === 'shop' || t === 'shop_crates') {
      setSubTab('shop');
      setCardsPageOpen(false);
      setShopCategory('crates');
    } else if (
      t === 'shop_avatar' ||
      t === 'shop_frame' ||
      t === 'shop_theme' ||
      t === 'shop_banner' ||
      t === 'shop_effect' ||
      t === 'shop_app_icon' ||
      t === 'shop_custom'
    ) {
      setSubTab('shop');
      setCardsPageOpen(false);
      setShopCategory(t.replace('shop_', '') as ShopCategoryTab);
    } else {
      setActiveStatsSection(null);
      setSubTab(t as GrowthSubTab);
    }
  }, [forcedSubTab?.token, forcedSubTab?.tab, gamOn, gamification.skills.length]);
  const [ownedAssetCategory, setOwnedAssetCategory] = useState<CosmeticCategory>('avatar');
  const [shopCardSubCat, setShopCardSubCat] = useState<'all' | CardThemeCategory>('all');
  const [ownedCardSubCat, setOwnedCardSubCat] = useState<'all' | CardThemeCategory>('all');
  const [zoomedCard, setZoomedCard] = useState<ZoomedCardPayload | null>(null);
  const [hiddenCardKey, setHiddenCardKey] = useState<string | null>(null);
  const cardTileRefs = useRef<Map<string, HTMLElement>>(new Map());
  const [zoomedCosmetic, setZoomedCosmetic] = useState<{
    kind: 'avatar' | 'frame' | 'banner';
    id: string;
    key: string;
    rect: {left: number; top: number; width: number; height: number};
  } | null>(null);
  const [hiddenCosmeticKey, setHiddenCosmeticKey] = useState<string | null>(null);
  const cosmeticTileRefs = useRef<Map<string, HTMLElement>>(new Map());
  const [heatmapInspectDateKey, setHeatmapInspectDateKey] = useState<string | null>(null);
  const [completionRange, setCompletionRange] = useState<7 | 30>(7);

  const openCardZoom = (card: CosmeticItem, tileKey: string, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    setHiddenCardKey(tileKey);
    setZoomedCard({
      id: card.id,
      key: tileKey,
      rarity: card.rarity,
      title: card.name,
      imageSrc: card.imageSrc,
      rect: {left: r.left, top: r.top, width: r.width, height: r.height},
    });
  };

  const openCosmeticZoom = (
    kind: 'avatar' | 'frame' | 'banner',
    id: string,
    tileKey: string,
    el: HTMLElement
  ) => {
    const r = el.getBoundingClientRect();
    setHiddenCosmeticKey(tileKey);
    setZoomedCosmetic({
      kind,
      id,
      key: tileKey,
      rect: {left: r.left, top: r.top, width: r.width, height: r.height},
    });
  };

  const closeCosmeticZoom = () => {
    setZoomedCosmetic(null);
  };

  const openFullCardsPage = (subCat: 'all' | CardThemeCategory = 'all') => {
    setShopCardSubCat(subCat);
    setCardsPageOpen(true);
  };

  const getCosmeticDisplayLabel = (item: CosmeticItem) => {
    if (item.name && item.name.trim()) return item.name;
    if (item.category === 'avatar') return 'آواتار';
    if (item.category === 'frame') return 'قاب پروفایل';
    if (item.category === 'app_icon') return 'آیکون برنامه';
    return 'آیتم کلکسیونی';
  };

  // --- Supply Crate Opening Modal State ---
  const [openingCrate, setOpeningCrate] = useState<{
    crate: SupplyCrateDef;
    stage: 'shaking' | 'revealed';
    result: CrateRollResult;
  } | null>(null);

  // --- Personal Reward Modal State ---
  const [rewardModalOpen, setRewardModalOpen] = useState(false);
  const [editingRewardId, setEditingRewardId] = useState<string | null>(null);
  const [rwTitle, setRwTitle] = useState('');
  const [rwDesc, setRwDesc] = useState('');
  const [rwCost, setRwCost] = useState('50');
  const [rwIcon, setRwIcon] = useState<AppIconName>('gift');

  // --- Custom Loot Box Editor Modal State ---
  const [lootModalOpen, setLootModalOpen] = useState(false);
  const [editingLootId, setEditingLootId] = useState<string | null>(null);
  const [lbTitle, setLbTitle] = useState('');
  const [lbDesc, setLbDesc] = useState('');
  const [lbCost, setLbCost] = useState('45');
  const [lbIcon, setLbIcon] = useState<AppIconName>('gift');
  const [lbPrizes, setLbPrizes] = useState<LootBoxPrize[]>([]);
  const [newPrizeTitle, setNewPrizeTitle] = useState('');
  const [newPrizeWeight, setNewPrizeWeight] = useState('25');

  // --- Custom Loot Box Opening Animation State ---
  const [openingBox, setOpeningBox] = useState<{
    box: LootBoxItem;
    stage: 'shaking' | 'revealed';
    winner: LootBoxPrize;
  } | null>(null);

  // --- Custom Achievement Modal State ---
  const [achModalOpen, setAchModalOpen] = useState(false);
  const [achTitle, setAchTitle] = useState('');
  const [achDesc, setAchDesc] = useState('');
  const [achXp, setAchXp] = useState('100');
  const [achCoins, setAchCoins] = useState('50');


  useEffect(() => {
    if (!isActive || !zoomedCosmetic) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const unregister = registerBackHandler(() => setZoomedCosmetic(null));
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomedCosmetic(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      unregister();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isActive, zoomedCosmetic]);

  useEffect(() => {
    if (!isActive || !openingCrate) return;
    return registerBackHandler(() => {
      if (openingCrate.stage === 'revealed') setOpeningCrate(null);
    });
  }, [isActive, openingCrate]);

  useEffect(() => {
    if (!isActive || !rewardModalOpen) return;
    return registerBackHandler(() => setRewardModalOpen(false));
  }, [isActive, rewardModalOpen]);

  useEffect(() => {
    if (!isActive || !lootModalOpen) return;
    return registerBackHandler(() => setLootModalOpen(false));
  }, [isActive, lootModalOpen]);

  useEffect(() => {
    if (!isActive || !openingBox) return;
    return registerBackHandler(() => {
      if (openingBox.stage === 'revealed') setOpeningBox(null);
    });
  }, [isActive, openingBox]);

  useEffect(() => {
    if (!isActive || !achModalOpen) return;
    return registerBackHandler(() => setAchModalOpen(false));
  }, [isActive, achModalOpen]);

  useEffect(() => {
    if (!isActive || activeSubTab !== 'stats' || activeStatsSection === null) return;
    return registerBackHandler(() => setActiveStatsSection(null));
  }, [isActive, activeSubTab, activeStatsSection]);

  // --- Computed Analytics (Offloaded to Web Worker while kept-alive tab skips when hidden) ---
  const levelInfo = useMemo(
    () => getOverallLevelInfo(gamification.totalXp),
    [gamification.totalXp]
  );

  const [workerAnalytics, setWorkerAnalytics] = useState<{
    hasSummary: boolean;
    hasSeries: boolean;
    summary: StreakSummary;
    achievementMetrics: AchievementMetricsSnapshot | null;
    completionSeries: CompletionSeriesPoint[];
    moodSeries: MoodSeriesPoint[];
    focusSeries: FocusSeriesPoint[];
  }>({
    hasSummary: false,
    hasSeries: false,
    summary: EMPTY_STREAK_SUMMARY,
    achievementMetrics: null,
    completionSeries: [],
    moodSeries: [],
    focusSeries: [],
  });
  const workerReqRef = useRef(0);

  const needSummary =
    isActive &&
    (activeSubTab === 'profile' ||
      activeSubTab === 'stats' ||
      activeSubTab === 'achievements');
  const needMetrics = isActive && activeSubTab === 'achievements';
  const needSeries = isActive && activeSubTab === 'stats';

  const syncFallback = useMemo(() => {
    const missingSummary = needSummary && !workerAnalytics.hasSummary;
    const missingMetrics = needMetrics && workerAnalytics.achievementMetrics === null;
    const missingSeries = needSeries && !workerAnalytics.hasSeries;
    if (!missingSummary && !missingMetrics && !missingSeries) return null;
    return computeGrowthAnalyticsSync({
      days,
      routines,
      includeRoutinesInProgress: settings.includeRoutinesInProgress,
      weeklyOffDays: settings.weeklyOffDays,
      gamification,
      todayKey,
      completionRange,
      num,
      needSummary: missingSummary,
      needMetrics: missingMetrics,
      needSeries: missingSeries,
    });
  }, [
    needSummary,
    needMetrics,
    needSeries,
    workerAnalytics.hasSummary,
    workerAnalytics.achievementMetrics,
    workerAnalytics.hasSeries,
    days,
    routines,
    settings.includeRoutinesInProgress,
    settings.weeklyOffDays,
    gamification,
    todayKey,
    completionRange,
    num,
  ]);

  useEffect(() => {
    if (!needSummary && !needMetrics && !needSeries) return;
    const reqId = ++workerReqRef.current;
    void runGrowthAnalyticsWorker({
      days,
      routines,
      includeRoutinesInProgress: settings.includeRoutinesInProgress,
      weeklyOffDays: settings.weeklyOffDays,
      gamification,
      todayKey,
      completionRange,
      num,
      needSummary,
      needMetrics,
      needSeries,
    }).then((res) => {
      if (reqId !== workerReqRef.current) return;
      setWorkerAnalytics((prev) => ({
        hasSummary: prev.hasSummary || res.summary !== null,
        hasSeries: prev.hasSeries || res.completionSeries !== null,
        summary: res.summary ?? prev.summary,
        achievementMetrics: res.achievementMetrics ?? prev.achievementMetrics,
        completionSeries: res.completionSeries ?? prev.completionSeries,
        moodSeries: res.moodSeries ?? prev.moodSeries,
        focusSeries: res.focusSeries ?? prev.focusSeries,
      }));
    });
  }, [
    needSummary,
    needMetrics,
    needSeries,
    days,
    routines,
    settings.includeRoutinesInProgress,
    settings.weeklyOffDays,
    gamification,
    todayKey,
    completionRange,
    num,
  ]);

  const summary = workerAnalytics.hasSummary
    ? workerAnalytics.summary
    : (syncFallback?.summary ?? workerAnalytics.summary);
  const achievementMetrics =
    workerAnalytics.achievementMetrics ?? syncFallback?.achievementMetrics ?? null;
  const completionSeries = workerAnalytics.hasSeries
    ? workerAnalytics.completionSeries
    : (syncFallback?.completionSeries ?? workerAnalytics.completionSeries);
  const moodSeries = workerAnalytics.hasSeries
    ? workerAnalytics.moodSeries
    : (syncFallback?.moodSeries ?? workerAnalytics.moodSeries);
  const focusSeries = workerAnalytics.hasSeries
    ? workerAnalytics.focusSeries
    : (syncFallback?.focusSeries ?? workerAnalytics.focusSeries);

  const profile = gamification.profile;
  const ownedSet = useMemo(() => new Set(profile.ownedIds), [profile.ownedIds]);
  const unlockedTitleIdSet = useMemo(
    () => new Set(getUnlockedLevelTitles(gamification.totalXp).map((l) => l.titleId)),
    [gamification.totalXp]
  );
  const resolvedEquippedTitleId = useMemo(
    () => resolveEquippedLevelDef(profile.equippedTitle, gamification.totalXp).titleId,
    [profile.equippedTitle, gamification.totalXp]
  );

  const ownedAssetsByCategory = useMemo(() => {
    const isOwned = (c: CosmeticItem) => Boolean(c.starter || ownedSet.has(c.id));
    return {
      avatar: AVATAR_CATALOG.filter(isOwned),
      frame: FRAME_CATALOG.filter(isOwned),
      card: CARD_CATALOG.filter(isOwned),
      title: LEVEL_TITLE_CATALOG.filter((t) => unlockedTitleIdSet.has(t.id)),
      theme: PRESTIGE_THEME_CATALOG.filter(isOwned),
      banner: BANNER_CATALOG.filter(isOwned),
      effect: EFFECT_CATALOG.filter(isOwned),
      app_icon: APP_ICON_CATALOG.filter(isOwned),
    };
  }, [ownedSet, unlockedTitleIdSet]);
  const totalCollectibles = useMemo(
    () => ALL_COSMETICS.filter((c) => !c.starter).length,
    []
  );
  const ownedCollectiblesCount = useMemo(
    () => ALL_COSMETICS.filter((c) => !c.starter && ownedSet.has(c.id)).length,
    [ownedSet]
  );

  // --- Profile Handlers ---
  const handleUpdateDisplayName = (nextName: string) => {
    onUpdateGamification({
      ...gamification,
      profile: {
        ...profile,
        displayName: nextName,
      },
    });
    onNotifyToast('نام پروفایل ذخیره شد', undefined, 'success');
  };

  // --- Collectible Cosmetics Handlers ---
  const isCosmeticEquipped = (item: CosmeticItem): boolean => {
    switch (item.category) {
      case 'avatar':
        return profile.equippedAvatar === item.id;
      case 'frame':
        return profile.equippedFrame === item.id;
      case 'title':
        return resolvedEquippedTitleId === item.id;
      case 'banner':
        return profile.equippedBanner === item.id;
      case 'effect':
        return profile.equippedEffect === item.id;
      case 'app_icon':
        return (profile.equippedAppIcon || 'ai_royal_blue') === item.id;
      case 'theme':
        return Boolean(item.themePresetId && settings.accentPreset === item.themePresetId);
      default:
        return false;
    }
  };

  const equipCosmetic = (item: CosmeticItem, baseGam: GamificationState = gamification) => {
    if (item.category === 'card') {
      return;
    }
    if (item.category === 'theme' && item.themePresetId) {
      onEquipPrestigeTheme(item.themePresetId);
      triggerHaptic(15, settings.hapticsEnabled);
      onNotifyToast('تم ویژه فعال شد!', undefined, 'reward');
      return;
    }

    const nextProfile = {...baseGam.profile};
    if (item.category === 'avatar') nextProfile.equippedAvatar = item.id;
    else if (item.category === 'frame') nextProfile.equippedFrame = item.id;
    else if (item.category === 'title') nextProfile.equippedTitle = item.id;
    else if (item.category === 'banner') nextProfile.equippedBanner = item.id;
    else if (item.category === 'effect') nextProfile.equippedEffect = item.id;
    else if (item.category === 'app_icon') nextProfile.equippedAppIcon = item.id;

    onUpdateGamification({
      ...baseGam,
      profile: nextProfile,
    });
    if (item.category === 'app_icon') {
      void applyNativeAppIcon(item.appIconKey || 'royal_blue');
    }
    triggerHaptic(12, settings.hapticsEnabled);
    const label = getCosmeticDisplayLabel(item);
    onNotifyToast(
      item.category === 'app_icon' ? 'آیکون جدید برنامه فعال شد' : `«${label}» تجهیز شد`,
      item.category === 'app_icon' ? 'تغییر آیکون روی گوشی چند لحظه زمان می‌برد.' : undefined,
      'success'
    );
  };

  const buyAndEquipCosmetic = (item: CosmeticItem) => {
    if (purchaseLockRef.current) return;
    if (item.category === 'title') {
      if (unlockedTitleIdSet.has(item.id)) {
        equipCosmetic(item);
      } else {
        onNotifyToast('با ارتقای سطح باز می‌شود', 'با کسب XP آزاد می‌شود.', 'info');
      }
      return;
    }
    if (ownedSet.has(item.id)) {
      if (item.category !== 'card') {
        equipCosmetic(item);
      }
      return;
    }
    if (gamification.coins < item.price) {
      onNotifyToast(
        'سکه کافی نیست',
        formatDigits(`${item.price - gamification.coins} سکه دیگر لازم است.`, num),
        'warning'
      );
      return;
    }

    purchaseLockRef.current = true;
    try {
      const itemLabel = getCosmeticDisplayLabel(item);
      const purchase = {
        id: `pur_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'reward' as const,
        itemTitle:
          item.category === 'card' ? `کارت کلکسیونی: ${itemLabel}` : `کلکسیون: ${itemLabel}`,
        cost: item.price,
        purchasedAt: Date.now(),
        jalaliDate: dateKeyToJalaliKey(todayKey),
      };

      const nextOwnedIds = Array.from(new Set([...profile.ownedIds, item.id]));
      const nextProfile = {
        ...profile,
        ownedIds: nextOwnedIds,
      };
      if (item.category === 'avatar') nextProfile.equippedAvatar = item.id;
      else if (item.category === 'frame') nextProfile.equippedFrame = item.id;
      else if (item.category === 'banner') nextProfile.equippedBanner = item.id;
      else if (item.category === 'effect') nextProfile.equippedEffect = item.id;
      else if (item.category === 'app_icon') nextProfile.equippedAppIcon = item.id;

      const syncedGam = syncGamificationWithCardCollection(
        {
          ...gamification,
          coins: gamification.coins - item.price,
          profile: nextProfile,
          purchases: [purchase, ...gamification.purchases].slice(0, 60),
          coinHistory: appendCoinHistory(gamification.coinHistory, {
            amount: -item.price,
            status: 'spent',
            category: 'shop',
            title: `خرید از فروشگاه: ${purchase.itemTitle}`,
            dateKey: todayKey,
          }),
        },
        normalizeCardCollectionState(gamification.cardCollection, nextOwnedIds)
      );
      onUpdateGamification(syncedGam);

      if (item.category === 'theme' && item.themePresetId) {
        onEquipPrestigeTheme(item.themePresetId);
      } else if (item.category === 'app_icon') {
        void applyNativeAppIcon(item.appIconKey || 'royal_blue');
      }

      playCoinSound(settings.soundEnabled);
      triggerHaptic([20, 30, 25], settings.hapticsEnabled);
      onNotifyToast(
        item.category === 'card'
          ? `کارت «${itemLabel}» باز شد`
          : item.category === 'app_icon'
          ? `آیکون «${itemLabel}» فعال شد`
          : `«${itemLabel}» باز و فعال شد`,
        RARITY_META[item.rarity].label,
        'reward'
      );
    } finally {
      window.setTimeout(() => {
        purchaseLockRef.current = false;
      }, 320);
    }
  };

  const openSupplyCrateNow = (crate: SupplyCrateDef) => {
    if (purchaseLockRef.current || openingCrate) return;
    if (gamification.coins < crate.cost) {
      onNotifyToast(
        'سکه کافی نیست',
        formatDigits(`${crate.cost - gamification.coins} سکه دیگر لازم است.`, num),
        'warning'
      );
      return;
    }

    purchaseLockRef.current = true;
    try {
      const result = rollSupplyCrate(crate, profile.ownedIds);
      const nextCoins = Math.max(0, gamification.coins - crate.cost + result.refundCoins);
      const nextOwned = result.isDuplicate
        ? profile.ownedIds
        : Array.from(new Set([...profile.ownedIds, result.item.id]));

      const rolledLabel = getCosmeticDisplayLabel(result.item);
      const purchase = {
        id: `pur_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'lootbox' as const,
        itemTitle: crate.name,
        resultTitle: result.isDuplicate
          ? `${rolledLabel} (تکراری +${result.refundCoins} سکه)`
          : rolledLabel,
        cost: crate.cost,
        purchasedAt: Date.now(),
        jalaliDate: dateKeyToJalaliKey(todayKey),
      };

      let nextHistory = appendCoinHistory(gamification.coinHistory, {
        amount: -crate.cost,
        status: 'spent',
        category: 'shop',
        title: `باز کردن ${crate.name}: ${rolledLabel}`,
        dateKey: todayKey,
      });
      if (result.isDuplicate && result.refundCoins > 0) {
        nextHistory = appendCoinHistory(nextHistory, {
          amount: result.refundCoins,
          status: 'spendable',
          category: 'shop',
          title: `بازپرداخت آیتم تکراری ${crate.name}: ${rolledLabel}`,
          dateKey: todayKey,
        });
      }

      const syncedCrateGam = syncGamificationWithCardCollection(
        {
          ...gamification,
          coins: nextCoins,
          profile: {
            ...profile,
            ownedIds: nextOwned,
          },
          purchases: [purchase, ...gamification.purchases].slice(0, 60),
          coinHistory: nextHistory,
        },
        normalizeCardCollectionState(gamification.cardCollection, nextOwned)
      );
      onUpdateGamification(syncedCrateGam);

      triggerHaptic([25, 45, 25], settings.hapticsEnabled);
      const shakeDelay = settings.performanceMode ? 480 : 900;
      setOpeningCrate({crate, stage: 'shaking', result});

      window.setTimeout(() => {
        if (result.item.rarity === 'legendary' || result.item.rarity === 'epic') {
          playCelebrationSound(settings.soundEnabled);
        } else {
          playCoinSound(settings.soundEnabled);
        }
        triggerHaptic([35, 30, 70], settings.hapticsEnabled);
        setOpeningCrate((cur) => (cur ? {...cur, stage: 'revealed'} : null));
        purchaseLockRef.current = false;
      }, shakeDelay);
    } catch {
      purchaseLockRef.current = false;
    }
  };

  // --- Personal Real-Life Shop Handlers ---
  const openNewReward = () => {
    setEditingRewardId(null);
    setRwTitle('');
    setRwDesc('');
    setRwCost('50');
    setRwIcon('gift');
    setRewardModalOpen(true);
  };

  const openEditReward = (item: ShopRewardItem) => {
    setEditingRewardId(item.id);
    setRwTitle(item.title);
    setRwDesc(item.description);
    setRwCost(String(item.cost));
    setRwIcon(item.icon);
    setRewardModalOpen(true);
  };

  const saveReward = (e: React.FormEvent) => {
    e.preventDefault();
    const title = rwTitle.trim();
    const cost = Math.max(1, Math.round(Number(rwCost) || 10));
    if (!title) return;

    if (editingRewardId) {
      onUpdateGamification({
        ...gamification,
        shopItems: gamification.shopItems.map((it) =>
          it.id === editingRewardId
            ? {...it, title, description: rwDesc.trim(), cost, icon: rwIcon}
            : it
        ),
      });
      onNotifyToast('پاداش ویرایش شد.', undefined, 'success');
    } else {
      const next: ShopRewardItem = {
        id: `shop_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title,
        description: rwDesc.trim(),
        icon: rwIcon,
        cost,
        createdAt: Date.now(),
      };
      onUpdateGamification({
        ...gamification,
        shopItems: [...gamification.shopItems, next],
      });
      onNotifyToast('پاداش جدید اضافه شد.', undefined, 'success');
    }
    setRewardModalOpen(false);
  };

  const deleteReward = (id: string) => {
    onUpdateGamification({
      ...gamification,
      shopItems: gamification.shopItems.filter((it) => it.id !== id),
    });
  };

  const buyReward = (item: ShopRewardItem) => {
    if (purchaseLockRef.current) return;
    if (gamification.coins < item.cost) {
      onNotifyToast(
        'سکه کافی نیست',
        formatDigits(`${item.cost - gamification.coins} سکه دیگر لازم است.`, num),
        'warning'
      );
      return;
    }
    purchaseLockRef.current = true;
    try {
      const purchase = {
        id: `pur_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'reward' as const,
        itemTitle: item.title,
        cost: item.cost,
        purchasedAt: Date.now(),
        jalaliDate: dateKeyToJalaliKey(todayKey),
      };
      onUpdateGamification({
        ...gamification,
        coins: gamification.coins - item.cost,
        purchases: [purchase, ...gamification.purchases].slice(0, 60),
        coinHistory: appendCoinHistory(gamification.coinHistory, {
          amount: -item.cost,
          status: 'spent',
          category: 'shop',
          title: `خرید پاداش شخصی: ${item.title}`,
          dateKey: todayKey,
        }),
      });
      playCoinSound(settings.soundEnabled);
      triggerHaptic([20, 30, 20], settings.hapticsEnabled);
      onNotifyToast('پاداش خریداری شد', item.title, 'reward');
    } finally {
      window.setTimeout(() => {
        purchaseLockRef.current = false;
      }, 320);
    }
  };

  // --- Custom Loot Box Handlers ---
  const openNewLootBox = () => {
    setEditingLootId(null);
    setLbTitle('');
    setLbDesc('');
    setLbCost('45');
    setLbIcon('gift');
    setLbPrizes([
      {id: 'pr_1', title: '۲۰ دقیقه استراحت دلخواه', weight: 50, icon: 'coffee'},
      {id: 'pr_2', title: 'تماشای یک فیلم یا قسمت سریال', weight: 30, icon: 'film'},
      {id: 'pr_3', title: 'جایزه ویژه طلایی!', weight: 20, icon: 'sparkles'},
    ]);
    setNewPrizeTitle('');
    setNewPrizeWeight('20');
    setLootModalOpen(true);
  };

  const openEditLootBox = (box: LootBoxItem) => {
    setEditingLootId(box.id);
    setLbTitle(box.title);
    setLbDesc(box.description);
    setLbCost(String(box.cost));
    setLbIcon(box.icon);
    setLbPrizes(box.prizes.map((p) => ({...p})));
    setNewPrizeTitle('');
    setNewPrizeWeight('20');
    setLootModalOpen(true);
  };

  const addDraftPrize = () => {
    const title = newPrizeTitle.trim();
    if (!title) return;
    const weight = Math.max(1, Math.round(Number(newPrizeWeight) || 10));
    setLbPrizes((prev) => [
      ...prev,
      {
        id: `pr_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        title,
        weight,
        icon: 'sparkles',
      },
    ]);
    setNewPrizeTitle('');
  };

  const saveLootBox = (e: React.FormEvent) => {
    e.preventDefault();
    const title = lbTitle.trim();
    if (!title || lbPrizes.length === 0) {
      onNotifyToast('عنوان و جایزه را وارد کنید', undefined, 'warning');
      return;
    }
    const cost = Math.max(1, Math.round(Number(lbCost) || 20));
    if (editingLootId) {
      onUpdateGamification({
        ...gamification,
        lootBoxes: gamification.lootBoxes.map((b) =>
          b.id === editingLootId
            ? {...b, title, description: lbDesc.trim(), cost, icon: lbIcon, prizes: lbPrizes}
            : b
        ),
      });
      onNotifyToast('جعبه شانس ویرایش شد.', undefined, 'success');
    } else {
      const next: LootBoxItem = {
        id: `loot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title,
        description: lbDesc.trim(),
        icon: lbIcon,
        cost,
        prizes: lbPrizes,
      };
      onUpdateGamification({
        ...gamification,
        lootBoxes: [...gamification.lootBoxes, next],
      });
      onNotifyToast('جعبه شانس جدید ساخته شد.', undefined, 'success');
    }
    setLootModalOpen(false);
  };

  const deleteLootBox = (id: string) => {
    onUpdateGamification({
      ...gamification,
      lootBoxes: gamification.lootBoxes.filter((b) => b.id !== id),
    });
  };

  const openLootBoxNow = (box: LootBoxItem) => {
    if (purchaseLockRef.current || openingBox) return;
    if (box.prizes.length === 0) return;
    if (gamification.coins < box.cost) {
      onNotifyToast(
        'سکه کافی نیست',
        formatDigits(`${box.cost - gamification.coins} سکه دیگر لازم است.`, num),
        'warning'
      );
      return;
    }

    purchaseLockRef.current = true;
    try {
      const totalWeight = box.prizes.reduce((s, p) => s + Math.max(1, p.weight), 0);
      let roll = Math.random() * totalWeight;
      let winner = box.prizes[box.prizes.length - 1];
      for (const p of box.prizes) {
        roll -= Math.max(1, p.weight);
        if (roll <= 0) {
          winner = p;
          break;
        }
      }

      const purchase = {
        id: `pur_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'lootbox' as const,
        itemTitle: box.title,
        resultTitle: winner.title,
        cost: box.cost,
        purchasedAt: Date.now(),
        jalaliDate: dateKeyToJalaliKey(todayKey),
      };

      onUpdateGamification({
        ...gamification,
        coins: gamification.coins - box.cost,
        purchases: [purchase, ...gamification.purchases].slice(0, 60),
        coinHistory: appendCoinHistory(gamification.coinHistory, {
          amount: -box.cost,
          status: 'spent',
          category: 'shop',
          title: `جعبه شانس ${box.title}: ${winner.title}`,
          dateKey: todayKey,
        }),
      });

      triggerHaptic([30, 50, 30], settings.hapticsEnabled);
      setOpeningBox({box, stage: 'shaking', winner});

      window.setTimeout(() => {
        playCelebrationSound(settings.soundEnabled);
        triggerHaptic([40, 30, 80], settings.hapticsEnabled);
        setOpeningBox((cur) => (cur ? {...cur, stage: 'revealed'} : null));
        purchaseLockRef.current = false;
      }, settings.performanceMode ? 550 : 1050);
    } catch {
      purchaseLockRef.current = false;
    }
  };

  // --- Custom Achievement Handlers ---
  const saveCustomAchievement = (e: React.FormEvent) => {
    e.preventDefault();
    const title = achTitle.trim();
    if (!title) return;
    const next: CustomAchievement = {
      id: `cach_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      description: achDesc.trim(),
      xpReward: Math.max(0, Math.round(Number(achXp) || 0)),
      coinReward: Math.max(0, Math.round(Number(achCoins) || 0)),
      unlocked: false,
    };
    onUpdateGamification({
      ...gamification,
      customAchievements: [next, ...gamification.customAchievements],
    });
    setAchTitle('');
    setAchDesc('');
    setAchModalOpen(false);
    onNotifyToast('نقطه عطف شخصی اضافه شد.', undefined, 'success');
  };

  const deleteCustomAchievement = (id: string) => {
    onUpdateGamification({
      ...gamification,
      customAchievements: gamification.customAchievements.filter((a) => a.id !== id),
    });
  };

  const focusHours = Math.floor(summary.totalFocusMinutes / 60);
  const focusRemMins = summary.totalFocusMinutes % 60;
  const focusDurationLabel =
    focusHours > 0
      ? formatDigits(`${focusHours} س و ${focusRemMins} د`, num)
      : formatDigits(`${focusRemMins} دقیقه`, num);

  const registerCosmeticRef = useCallback((tileKey: string, node: HTMLElement | null) => {
    if (node) cosmeticTileRefs.current.set(tileKey, node);
    else cosmeticTileRefs.current.delete(tileKey);
  }, []);

  const registerCardRef = useCallback((tileKey: string, node: HTMLElement | null) => {
    if (node) cardTileRefs.current.set(tileKey, node);
    else cardTileRefs.current.delete(tileKey);
  }, []);

  const handleCosmeticZoomStable = useCallback(
    (kind: 'avatar' | 'frame' | 'banner', id: string, tileKey: string, el: HTMLElement) => {
      openCosmeticZoom(kind, id, tileKey, el);
    },
    []
  );

  const handleCardZoomStable = useCallback(
    (card: CosmeticItem, tileKey: string, el: HTMLElement) => {
      openCardZoom(card, tileKey, el);
    },
    []
  );

  // --- Helper: Render a Virtualized Cosmetic Catalog Grid ---
  const renderCosmeticCatalog = (items: CosmeticItem[], scopeKey: string = 'shop') => {
    const isThreeCol =
      items.length > 0 &&
      (items[0].category === 'avatar' ||
        items[0].category === 'frame' ||
        items[0].category === 'app_icon');

    return (
      <VirtualWindowGrid
        items={items}
        itemKey={(item) => item.id}
        getColumnCount={() => (isThreeCol ? 3 : 2)}
        estimateRowHeight={(colW) =>
          isThreeCol ? Math.round(colW + 58) : 148
        }
        gap={isThreeCol ? 8 : 10}
        virtualizeThreshold={12}
        renderItem={(item) => {
          const isTitle = item.category === 'title';
          const owned = isTitle ? unlockedTitleIdSet.has(item.id) : ownedSet.has(item.id);
          const equipped = isCosmeticEquipped(item);
          const canAfford = !isTitle && gamification.coins >= item.price;
          const tileKey = `${scopeKey}:${item.id}`;

          return (
            <ShopCosmeticTile
              item={item}
              scopeKey={scopeKey}
              owned={owned}
              equipped={equipped}
              canAfford={canAfford}
              isLifted={hiddenCosmeticKey === tileKey}
              equippedAvatarId={profile.equippedAvatar}
              num={num}
              registerRef={registerCosmeticRef}
              onZoom={handleCosmeticZoomStable}
              onAction={(it, isOwned) => (isOwned ? equipCosmetic(it) : buyAndEquipCosmetic(it))}
            />
          );
        }}
      />
    );
  };

  // --- Helper: Render Collectible Cards Section with 7 Thematic Filters across 4 Rarities ---
  const renderCardsCatalog = (
    items: CosmeticItem[],
    activeSubCat: 'all' | CardThemeCategory,
    onChangeSubCat: (next: 'all' | CardThemeCategory) => void,
    isOwnedView: boolean
  ) => {
    const subCatCounts: Record<string, number> = {};
    for (const c of items) {
      if (c.cardCategory) {
        subCatCounts[c.cardCategory] = (subCatCounts[c.cardCategory] ?? 0) + 1;
      }
    }

    const filtered =
      activeSubCat === 'all'
        ? items
        : items.filter((c) => c.cardCategory === activeSubCat);

    const commonCards: CosmeticItem[] = [];
    const rareCards: CosmeticItem[] = [];
    const epicCards: CosmeticItem[] = [];
    const legendaryCards: CosmeticItem[] = [];
    for (const c of filtered) {
      if (c.rarity === 'common') commonCards.push(c);
      else if (c.rarity === 'rare') rareCards.push(c);
      else if (c.rarity === 'epic') epicCards.push(c);
      else if (c.rarity === 'legendary') legendaryCards.push(c);
    }

    const rarityTiers: Array<{
      key: 'common' | 'rare' | 'epic' | 'legendary';
      title: string;
      textColor: string;
      dotClass: string;
      isCrown?: boolean;
      cards: CosmeticItem[];
    }> = [
      {
        key: 'common',
        title: 'کارت‌های معمولی',
        textColor: 'text-slate-400',
        dotClass: 'bg-slate-400',
        cards: commonCards,
      },
      {
        key: 'rare',
        title: 'کارت‌های کمیاب',
        textColor: 'text-sky-400',
        dotClass: 'bg-sky-400',
        cards: rareCards,
      },
      {
        key: 'epic',
        title: 'کارت‌های حماسی',
        textColor: 'text-purple-400',
        dotClass: 'bg-purple-400',
        cards: epicCards,
      },
      {
        key: 'legendary',
        title: 'کارت‌های افسانه‌ای',
        textColor: 'text-amber-400',
        dotClass: 'bg-amber-400',
        isCrown: true,
        cards: legendaryCards,
      },
    ];

    return (
      <div className="space-y-3.5">
        {isOwnedView && (
          <div className="p-2.5 app-control glass-inset flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-[var(--text-secondary)]">
              باز کردن صندوقچه‌های برنزی، نقره‌ای و طلایی کارت
            </span>
            <button
              type="button"
              onClick={() => {
                openFullCardsPage(activeSubCat);
              }}
              className="h-8 px-3 app-control btn-accent-grad text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Layers className="h-3.5 w-3.5" />
              <span>صندوقچه‌ها و آلبوم</span>
            </button>
          </div>
        )}

        {/* 7 Thematic Sub-Category Tabs + All */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onChangeSubCat('all')}
            className={`min-h-[34px] px-2.5 py-1 app-control text-[11px] font-extrabold cursor-pointer transition-all tabular-nums ${
              activeSubCat === 'all'
                ? 'btn-accent-grad'
                : 'glass-inset text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {formatDigits(`همه (${items.length})`, num)}
          </button>
          {CARD_SUBCATEGORY_META.map((sub) => {
            const subCount = subCatCounts[sub.id] ?? 0;
            const active = activeSubCat === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => onChangeSubCat(sub.id)}
                className={`min-h-[34px] px-2.5 py-1 app-control text-[11px] font-extrabold cursor-pointer transition-all tabular-nums ${
                  active
                    ? 'btn-accent-grad'
                    : 'glass-inset text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {formatDigits(`${sub.label} (${subCount})`, num)}
              </button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <div className="py-5 px-3 rounded-2xl glass-inset text-center space-y-2.5">
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              {isOwnedView
                ? 'هنوز کارتی در این دسته‌بندی جمع‌آوری نکرده‌ای.'
                : 'کارتی در این دسته‌بندی یافت نشد.'}
            </p>
            {isOwnedView && (
              <button
                type="button"
                onClick={() => {
                  openFullCardsPage(activeSubCat);
                }}
                className="h-9 px-4 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>رفتن به صندوقچه‌های کارت</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {rarityTiers.map((tier) => {
              if (tier.cards.length === 0) return null;
              return (
                <div key={tier.key} className="space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className={`inline-flex items-center gap-1.5 text-xs font-black ${tier.textColor}`}>
                      {tier.isCrown ? (
                        <Crown className={`h-3.5 w-3.5 ${tier.textColor}`} />
                      ) : (
                        <span className={`h-2 w-2 rounded-full ${tier.dotClass}`} />
                      )}
                      <span>{tier.title}</span>
                    </span>
                    <span className="text-[11px] font-bold text-[var(--text-muted)] tabular-nums">
                      {formatDigits(`${tier.cards.length} کارت`, num)}
                    </span>
                  </div>
                  <VirtualWindowGrid
                    items={tier.cards}
                    itemKey={(c) => c.id}
                    getColumnCount={(w) => (w >= 560 ? 3 : 2)}
                    estimateRowHeight={(colW) => Math.round(colW * (456 / 320) + 52)}
                    gap={10}
                    virtualizeThreshold={9}
                    renderItem={(card) => (
                      <ShopCardTile
                        card={card}
                        isOwnedView={isOwnedView}
                        owned={ownedSet.has(card.id)}
                        isLifted={hiddenCardKey === `${isOwnedView ? 'owned' : 'shop'}:card:${card.id}`}
                        registerRef={registerCardRef}
                        onZoom={handleCardZoomStable}
                      />
                    )}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  // --- Preview Widget for Revealed Crate Item ---
  const renderRevealedPreview = (item: CosmeticItem) => {
    if (item.category === 'avatar') {
      return (
        <div className="mx-auto h-24 w-24 overflow-hidden rounded-2xl shadow-md flex items-center justify-center">
          <AvatarArtwork avatarId={item.id} />
        </div>
      );
    }
    if (item.category === 'frame') {
      return (
        <div className="flex justify-center">
          <FramedAvatar avatarId={profile.equippedAvatar} frameId={item.id} sizeClass="h-24 w-24" />
        </div>
      );
    }
    if (item.category === 'card') {
      return (
        <div className="mx-auto w-40">
          <FramedCardArtwork cardId={item.id} size="modal" />
        </div>
      );
    }
    if (item.category === 'banner') {
      return (
        <div className="relative mx-auto w-full h-24 rounded-2xl overflow-hidden border border-white/25">
          <BannerArtwork bannerId={item.id} />
        </div>
      );
    }
    if (item.category === 'app_icon') {
      return (
        <div className="flex justify-center">
          <AppIconArtwork iconId={item.id} className="h-24 w-24" />
        </div>
      );
    }
    const rarity = RARITY_META[item.rarity];
    return (
      <div
        className="mx-auto h-24 w-24 rounded-3xl flex items-center justify-center border-2"
        style={{backgroundColor: rarity.bg, borderColor: rarity.border, color: rarity.color}}
      >
        {item.category === 'title' ? (
          <Crown className="h-11 w-11" />
        ) : (
          <Wand2 className="h-11 w-11" />
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-28">
      {/* Section-Scoped Sub-Tabs (Rewards: 3 tabs | Progress: 4 tabs or 3 without gamification) */}
      <div
        data-tour={effectiveSection === 'rewards' ? 'growth-subtabs-strip' : 'progress-subtabs-strip'}
        className={`app-card p-1 grid gap-1 ${
          effectiveSection === 'progress' && gamOn ? 'grid-cols-4' : 'grid-cols-3'
        }`}
      >
        {(
          (effectiveSection === 'rewards'
            ? [
                {id: 'profile', label: 'پروفایل', icon: UserCircle2},
                {id: 'shop', label: 'فروشگاه', icon: ShoppingBag},
                {id: 'achievements', label: 'دستاوردها', icon: Award},
              ]
            : gamOn
            ? [
                {id: 'boss', label: 'نبرد باس', icon: Swords},
                {id: 'stats', label: 'آمار', icon: BarChart3},
                {id: 'history', label: 'تاریخچه', icon: History},
                {id: 'obstacles', label: 'آسیب‌شناسی', icon: AlertTriangle},
              ]
            : [
                {id: 'stats', label: 'آمار', icon: BarChart3},
                {id: 'history', label: 'تاریخچه', icon: History},
                {id: 'obstacles', label: 'آسیب‌شناسی', icon: AlertTriangle},
              ]) as Array<{
            id: GrowthSubTab;
            label: string;
            icon: React.FC<{className?: string}>;
          }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-tour={
                tab.id === 'obstacles'
                  ? 'growth-subtab-obstacles'
                  : tab.id === 'achievements'
                  ? 'growth-subtab-achievements'
                  : tab.id === 'history'
                  ? 'growth-subtab-history'
                  : undefined
              }
              onClick={() => {
                setSubTab(tab.id);
                if (tab.id !== 'stats' || activeSubTab === 'stats') {
                  setActiveStatsSection(null);
                }
              }}
              className={`min-h-[42px] px-1.5 app-control text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1 transition-all whitespace-nowrap cursor-pointer ${
                active
                  ? 'btn-accent-grad'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate leading-tight">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================== SUB-TAB 1: PROFILE & OWNED USER ASSETS ==================== */}
      {activeSubTab === 'profile' && gamOn && (
        <div className="space-y-4">
          {/* Competitive Profile Honor Card */}
          <ProfileHonorCard
            gamification={gamification}
            levelInfo={levelInfo}
            summary={summary}
            numeralSystem={num}
            onUpdateDisplayName={handleUpdateDisplayName}
            onOpenCoinsHistory={onOpenCoinsHistory}
            titlesExpanded={titlesExpanded}
            onToggleTitles={() => setTitlesExpanded((v) => !v)}
            onNotifyToast={onNotifyToast}
          />

          {/* Collapsible 50-Level EXP & Auto-Titles Hierarchy Card (Collapsed by default) */}
          <AnimatePresence initial={false}>
            {titlesExpanded && (
              <motion.section
                initial={{opacity: 0, height: 0}}
                animate={{opacity: 1, height: 'auto'}}
                exit={{opacity: 0, height: 0}}
                transition={{duration: 0.22}}
                className="overflow-hidden"
              >
                <div className="app-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Crown className="h-4.5 w-4.5 text-emerald-500 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[var(--text-primary)] truncate">
                    {formatDigits(`سطح ${levelInfo.level} · لقب: ${levelInfo.title}`, num)}
                  </div>
                  <div className="text-[10.5px] font-bold text-[var(--text-muted)] truncate">
                    {formatDigits(`سطح ${levelInfo.level} · ${levelInfo.stage.label}`, num)}
                  </div>
                </div>
              </div>

              {levelInfo.nextLevel && (
                <span className="px-2.5 py-1 rounded-lg glass-inset text-[10.5px] font-extrabold text-[var(--accent)] tabular-nums shrink-0">
                  {formatDigits(`بعدی: سطح ${levelInfo.nextLevel}`, num)}
                </span>
              )}
            </div>

            <div className="space-y-1">
              <div className="h-2 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${levelInfo.percent}%`,
                    background: 'var(--accent-grad)',
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[10.5px] font-bold text-[var(--text-muted)] tabular-nums gap-2">
                <span>
                  {formatDigits(`مجموع فعلی: ${levelInfo.totalXp.toLocaleString('en-US')} XP`, num)}
                </span>
                <span className="truncate">
                  {levelInfo.nextLevel && levelInfo.nextLevelTitle
                    ? formatDigits(
                        `${levelInfo.xpToNextLevel.toLocaleString('en-US')} XP تا «${levelInfo.nextLevelTitle}»`,
                        num
                      )
                    : ''}
                </span>
              </div>
            </div>

            {/* Expandable 50-Title Roadmap + Unlimited Level Progression */}
            <div className="pt-1 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setShowAllRanks((v) => !v)}
                className="w-full h-9 px-3 app-control glass-inset text-xs font-extrabold text-[var(--accent)] flex items-center justify-between gap-2 cursor-pointer hover:border-[var(--accent)] transition-colors"
              >
                <span className="flex items-center gap-1.5">
                  <Award className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {showAllRanks
                      ? 'بستن نقشه سطوح و لقب‌ها'
                      : formatDigits('مشاهده نقشه لقب‌های XP و سطوح نامحدود', num)}
                  </span>
                </span>
                <span className="text-[10.5px] font-bold text-[var(--text-muted)]">
                  {showAllRanks ? 'بستن' : 'نمایش همه'}
                </span>
              </button>

              <AnimatePresence initial={false}>
                {showAllRanks && (
                  <motion.div
                    initial={{opacity: 0, height: 0}}
                    animate={{opacity: 1, height: 'auto'}}
                    exit={{opacity: 0, height: 0}}
                    transition={{duration: 0.22}}
                    className="overflow-hidden"
                  >
                    <div data-tour="profile-ranks-roadmap" className="pt-3 space-y-3 max-h-[420px] overflow-y-auto pr-0.5">
                      {LEVEL_STAGES.map((stage) => {
                        const stageLevels = LEVEL_50_CATALOG.filter((l) => l.stageId === stage.id);
                        return (
                          <div key={stage.id} className="space-y-1.5">
                            <div className="flex items-center justify-between px-1">
                              <span className="text-[11px] font-black text-[var(--accent)]">
                                {stage.label}
                              </span>
                              <span className="text-[10px] font-bold text-[var(--text-muted)] tabular-nums">
                                {formatDigits(`سطح ${stage.minLevel} تا ${stage.maxLevel}`, num)}
                              </span>
                            </div>

                            <div className="space-y-1.5">
                              {stageLevels.map((lv) => {
                                const isCurrent = levelInfo.level === lv.level;
                                const isUnlocked = levelInfo.totalXp >= lv.minXp;
                                const xpRemaining = Math.max(0, lv.minXp - levelInfo.totalXp);
                                const isTitleEquipped = resolvedEquippedTitleId === lv.titleId;

                                return (
                                  <div
                                    key={lv.titleId}
                                    className="cv-auto-sm px-3 py-2 rounded-xl border flex items-center justify-between gap-2 transition-colors"
                                    style={
                                      isCurrent
                                        ? {
                                            backgroundColor: 'var(--accent-soft)',
                                            borderColor: 'var(--accent)',
                                          }
                                        : isUnlocked
                                        ? {
                                            backgroundColor: 'rgba(16, 185, 129, 0.08)',
                                            borderColor: 'rgba(16, 185, 129, 0.28)',
                                          }
                                        : {
                                            backgroundColor: 'var(--bg-glass-inset)',
                                            borderColor: 'var(--border-subtle)',
                                          }
                                    }
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <div
                                        className="h-7 w-7 rounded-lg flex items-center justify-center text-[11px] font-black tabular-nums shrink-0"
                                        style={
                                          isCurrent
                                            ? {
                                                background: 'var(--accent-grad)',
                                                color: '#ffffff',
                                              }
                                            : isUnlocked
                                            ? {
                                                backgroundColor: 'rgba(16, 185, 129, 0.18)',
                                                color: '#10b981',
                                              }
                                            : {
                                                backgroundColor: 'var(--bg-surface)',
                                                color: 'var(--text-muted)',
                                              }
                                        }
                                      >
                                        {formatDigits(lv.level, num)}
                                      </div>

                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                          <span
                                            className={`text-xs font-extrabold truncate ${
                                              isCurrent
                                                ? 'text-[var(--accent)]'
                                                : isUnlocked
                                                ? 'text-[var(--text-primary)]'
                                                : 'text-[var(--text-secondary)]'
                                            }`}
                                          >
                                            {lv.title}
                                          </span>
                                          {isTitleEquipped && (
                                            <span className="text-[9.5px] font-black text-emerald-500">
                                              (تجهیز شده)
                                            </span>
                                          )}
                                        </div>

                                        <div className="text-[10px] font-bold text-[var(--text-muted)] tabular-nums">
                                          {isCurrent
                                            ? 'سطح فعلی شما'
                                            : isUnlocked
                                            ? 'آزاد شده با XP'
                                            : formatDigits(
                                                `${xpRemaining.toLocaleString('en-US')} XP دیگر تا آزادسازی`,
                                                num
                                              )}
                                        </div>
                                      </div>
                                    </div>

                                    <span
                                      dir="ltr"
                                      style={{
                                        unicodeBidi: 'isolate',
                                        ...(isCurrent
                                          ? {
                                              backgroundColor: 'var(--bg-surface)',
                                              borderColor: 'var(--accent)',
                                              color: 'var(--accent)',
                                            }
                                          : isUnlocked
                                          ? {
                                              backgroundColor: 'rgba(16, 185, 129, 0.14)',
                                              borderColor: 'rgba(16, 185, 129, 0.3)',
                                              color: '#10b981',
                                            }
                                          : {
                                              backgroundColor: 'var(--bg-surface)',
                                              borderColor: 'var(--border-strong)',
                                              color: 'var(--text-primary)',
                                            }),
                                      }}
                                      className="px-2 py-1 rounded-lg text-[10.5px] font-black tabular-nums border shrink-0"
                                    >
                                      {formatDigits(`${lv.minXp.toLocaleString('en-US')} XP`, num)}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}

                      {/* Endless Level Progression Stage (51+) */}
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-[11px] font-black text-[var(--accent)]">
                            مرحله نامحدود: ارتقای بی‌انتها
                          </span>
                          <span className="text-[10px] font-bold text-[var(--text-muted)] tabular-nums">
                            {formatDigits('سطح ۵۱ به بالا (بدون سقف)', num)}
                          </span>
                        </div>
                        <div
                          className="px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2"
                          style={
                            levelInfo.level > 50
                              ? {
                                  backgroundColor: 'var(--accent-soft)',
                                  borderColor: 'var(--accent)',
                                }
                              : {
                                  backgroundColor: 'var(--bg-glass-inset)',
                                  borderColor: 'var(--border-subtle)',
                                }
                          }
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="h-7 w-7 rounded-lg flex items-center justify-center text-[11px] font-black tabular-nums shrink-0"
                              style={
                                levelInfo.level > 50
                                  ? {background: 'var(--accent-grad)', color: '#ffffff'}
                                  : {backgroundColor: 'var(--bg-surface)', color: 'var(--text-muted)'}
                              }
                            >
                              {levelInfo.level > 50 ? formatDigits(levelInfo.level, num) : '∞'}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-[var(--text-primary)] truncate">
                                {levelInfo.level > 50
                                  ? formatDigits(`سطح فعلی: ${levelInfo.level} · ${levelInfo.title}`, num)
                                  : 'ادامه صعود نامحدود پس از سطح ۵۰'}
                              </div>
                              <div className="text-[10px] font-bold text-[var(--text-muted)] tabular-nums">
                                {levelInfo.level >= 50 && levelInfo.nextLevel
                                  ? formatDigits(
                                      `${levelInfo.xpToNextLevel.toLocaleString('en-US')} XP تا سطح ${levelInfo.nextLevel}`,
                                      num
                                    )
                                  : 'پس از سطح ۵۰ نیز با هر کسب XP سطح شما همچنان بالاتر می‌رود'}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* Owned User Assets Manager (Avatars, Frames, Auto-Titles, Themes, Banners, Effects) */}
          <section data-tour="profile-owned-assets" className="app-card p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Package className="h-4.5 w-4.5 text-[var(--accent)] shrink-0" />
                <div className="min-w-0">
                  <h2 className="text-sm font-black text-[var(--text-primary)] truncate">
                    دارایی‌های من
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    {formatDigits(
                      `${ownedCollectiblesCount} از ${totalCollectibles} آیتم کلکسیونی + ${ownedAssetsByCategory.title.length} لقب سطح`,
                      num
                    )}
                  </p>
                </div>
              </div>
              {ownedAssetCategory !== 'title' && (
                <button
                  type="button"
                  onClick={() => {
                    if (ownedAssetCategory === 'card') {
                      openFullCardsPage(ownedCardSubCat);
                    } else {
                      setShopCategory(ownedAssetCategory);
                      setSubTab('shop');
                    }
                  }}
                  className="h-8 px-2.5 app-control glass-inset border border-[var(--border-strong)] text-[11px] font-bold text-[var(--accent)] inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  <span>فروشگاه</span>
                </button>
              )}
            </div>

            {/* Owned Asset Category Switcher (Text-Only Filters without Icons) */}
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  {id: 'avatar', label: 'آواتار'},
                  {id: 'card', label: 'کارت‌ها'},
                  {id: 'frame', label: 'قاب'},
                  {id: 'title', label: 'لقب'},
                  {id: 'theme', label: 'تم'},
                  {id: 'banner', label: 'بنر'},
                  {id: 'effect', label: 'افکت'},
                  {id: 'app_icon', label: 'آیکون'},
                ] as Array<{
                  id: CosmeticCategory;
                  label: string;
                }>
              ).map((cat) => {
                const active = ownedAssetCategory === cat.id;
                const count = ownedAssetsByCategory[cat.id].length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setOwnedAssetCategory(cat.id)}
                    className={`min-h-[34px] px-1.5 app-control text-[10.5px] font-extrabold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                      active
                        ? 'btn-accent-grad'
                        : 'glass-inset text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="truncate">{cat.label}</span>
                    <span className="text-[9.5px] opacity-80 tabular-nums">
                      ({formatDigits(count, num)})
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Owned Items Grid */}
            {ownedAssetCategory === 'card' ? (
              renderCardsCatalog(
                ownedAssetsByCategory.card,
                ownedCardSubCat,
                setOwnedCardSubCat,
                true
              )
            ) : ownedAssetsByCategory[ownedAssetCategory].length === 0 ? (
              <div className="py-5 px-3 rounded-2xl glass-inset text-center space-y-2.5">
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  هنوز آیتمی در این دسته باز نکرده‌ای. از بخش فروشگاه یا صندوق تجهیزات می‌توانی آیتم‌های ویژه آزاد کنی.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShopCategory(
                      ownedAssetCategory === 'title' ? 'crates' : ownedAssetCategory
                    );
                    setSubTab('shop');
                  }}
                  className="h-9 px-4 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  <span>مشاهده در فروشگاه</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {ownedAssetCategory === 'title' && (
                  <div className="p-2.5 app-control glass-inset text-[11px] font-bold text-[var(--text-secondary)] leading-relaxed">
                    لقب‌های اختصاصی با کسب XP در ۵۰ سطح اول آزاد می‌شوند و پس از سطح ۵۰ نیز ارتقای سطح شما بدون سقف و محدودیت ادامه پیدا می‌کند. هر کدام از لقب‌های بازشده را می‌توانی اینجا تجهیز کنی.
                  </div>
                )}
                {ownedAssetCategory === 'theme' &&
                  settings.accentPreset.startsWith('prestige_') && (
                    <div className="p-2.5 app-control glass-inset flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[var(--text-secondary)]">
                        می‌خواهی به تم پایه برنامه برگردی؟
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onEquipPrestigeTheme('ocean');
                          onNotifyToast('تم پایه اقیانوسی فعال شد', undefined, 'info');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[11px] font-extrabold text-[var(--text-primary)] cursor-pointer"
                      >
                        تم پیش‌فرض
                      </button>
                    </div>
                  )}
                {renderCosmeticCatalog(ownedAssetsByCategory[ownedAssetCategory], 'owned')}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== SUB-TAB 2: BOSS BATTLE ARENA ==================== */}
      {activeSubTab === 'boss' && gamOn && (
        <div className="space-y-4">
          <BossQuestCard bossState={gamification.bossState} num={num} />
        </div>
      )}

      {/* ==================== SUB-TAB 2: COLLECTIBLES SHOP & SUPPLY CRATES ==================== */}
      {activeSubTab === 'shop' && gamOn && (
        <div className="space-y-4">
          {/* Compact Wallet Strip */}
          <button
            type="button"
            data-tour="growth-shop-section"
            onClick={() => onOpenCoinsHistory?.()}
            disabled={!onOpenCoinsHistory}
            title="مشاهده تاریخچه درآمد و خرج سکه‌ها"
            className={`w-full app-card px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-right transition-colors ${
              onOpenCoinsHistory ? 'cursor-pointer hover:border-amber-500/50' : 'cursor-default'
            }`}
          >
            <span className="text-xs font-bold text-[var(--text-muted)]">
              موجودی قابل خرج فروشگاه
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              {(gamification.pendingCoins ?? 0) > 0 && (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg glass-inset border border-amber-500/30 text-[10.5px] font-extrabold text-amber-500/90 tabular-nums"
                  title="این سکه‌ها با ثبت گزارش شبانه آزاد و قابل خرج می‌شوند"
                >
                  <Lock className="h-3 w-3 shrink-0" />
                  <span>{formatDigits(`+${gamification.pendingCoins ?? 0} بلوکه‌شده تا گزارش شبانه`, num)}</span>
                </span>
              )}
              <div className="inline-flex items-center gap-1.5 text-sm font-black tabular-nums text-[var(--text-primary)]">
                <Coins className="h-4 w-4 text-amber-500 shrink-0" />
                <span>{formatDigits(`${gamification.coins} سکه`, num)}</span>
              </div>
            </div>
          </button>

          {/* Shop Category Selector (9 items cleanly fitted in balanced 3x3 grid) */}
          <div data-tour="shop-category-grid" className="grid grid-cols-3 gap-1.5">
            {SHOP_CATEGORY_TABS.map((cat) => {
              const Icon = cat.icon;
              const active = cat.id === 'card' ? cardsPageOpen : shopCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  data-tour={cat.id === 'card' ? 'shop-card-btn' : undefined}
                  onClick={() => {
                    if (cat.id === 'card') {
                      openFullCardsPage('all');
                    } else {
                      setShopCategory(cat.id);
                    }
                  }}
                  className={`min-h-[34px] px-1.5 py-1 app-control text-[9.5px] sm:text-[10.5px] font-extrabold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                    cat.wide ? 'col-span-2' : ''
                  } ${
                    active
                      ? 'btn-accent-grad'
                      : 'app-card text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
                  <span className="truncate max-w-full">{cat.label}</span>
                </button>
              );
            })}
          </div>

          {/* 1) Supply Crates */}
          {shopCategory === 'crates' && (
            <section data-tour="shop-crates-panel" className="space-y-3">
              <div className="px-1 space-y-0.5">
                <h2 className="text-sm font-black text-[var(--text-primary)]">
                  صندوق‌های تجهیزات پروفایل
                </h2>
                <p className="text-[11px] text-[var(--text-muted)]">
                  آواتار، قاب، تم، بنر و افکت‌های پروفایل (جدا از صندوقچه‌های کارت) — آیتم تکراری ۴۵٪ سکه برمی‌گرداند!
                </p>
              </div>

              <div className="space-y-3">
                {SUPPLY_CRATES.map((crate) => {
                  const canAfford = gamification.coins >= crate.cost;
                  const rarity = RARITY_META[crate.rarity];
                  return (
                    <div
                      key={crate.id}
                      className="app-card p-4 space-y-3 border"
                      style={{borderColor: rarity.border}}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          {crate.id === 'crate_legendary' ? (
                            <Crown
                              className="h-5 w-5 shrink-0 mt-0.5"
                              style={{color: crate.accentFrom}}
                            />
                          ) : (
                            <Gift
                              className="h-5 w-5 shrink-0 mt-0.5"
                              style={{color: crate.accentFrom}}
                            />
                          )}
                          <div className="min-w-0 space-y-0.5">
                            <div className="text-sm font-black text-[var(--text-primary)]">
                              {crate.name}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                              {crate.subtitle}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Drop-rate Chances Strip */}
                      <div className="grid grid-cols-5 gap-1 text-center">
                        {(
                          [
                            {key: 'common', label: 'معمولی'},
                            {key: 'uncommon', label: 'نامتعارف'},
                            {key: 'rare', label: 'کمیاب'},
                            {key: 'epic', label: 'حماسی'},
                            {key: 'legendary', label: 'افسانه‌ای'},
                          ] as const
                        ).map((tier) => {
                          const w = crate.weights[tier.key];
                          const meta = RARITY_META[tier.key];
                          return (
                            <div
                              key={tier.key}
                              className="py-1.5 px-1 rounded-lg border text-[9.5px]"
                              style={{
                                backgroundColor: w > 0 ? meta.bg : 'transparent',
                                borderColor: w > 0 ? meta.border : 'var(--border-subtle)',
                                opacity: w > 0 ? 1 : 0.4,
                              }}
                            >
                              <div className="font-black tabular-nums" style={{color: meta.color}}>
                                {formatDigits(`${w}٪`, num)}
                              </div>
                              <div className="text-[9px] font-bold text-[var(--text-muted)] truncate">
                                {tier.label}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="inline-flex items-center gap-1 text-xs font-black text-amber-500 tabular-nums">
                          <Coins className="h-4 w-4" />
                          {formatDigits(`${crate.cost} سکه`, num)}
                        </span>
                        <button
                          type="button"
                          onClick={() => openSupplyCrateNow(crate)}
                          disabled={!canAfford}
                          className={`min-h-[38px] px-4 app-control text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-45 disabled:cursor-not-allowed ${
                            canAfford ? 'text-white shadow-md' : 'glass-inset text-[var(--text-muted)]'
                          }`}
                          style={
                            canAfford
                              ? {
                                  background: `linear-gradient(135deg, ${crate.accentFrom}, ${crate.accentTo})`,
                                }
                              : undefined
                          }
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>{canAfford ? 'باز کردن صندوق' : 'سکه ناکافی'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 2) Avatars */}
          {shopCategory === 'avatar' && (
            <div data-tour="shop-avatars-panel">{renderCosmeticCatalog(AVATAR_CATALOG, 'shop')}</div>
          )}

          {/* 3) Frames */}
          {shopCategory === 'frame' && (
            <div data-tour="shop-frames-panel">{renderCosmeticCatalog(FRAME_CATALOG, 'shop')}</div>
          )}

          {/* 4) Collectible Cards opens in a dedicated full-screen page via portal */}

          {/* 5) Prestige UI Themes */}
          {shopCategory === 'theme' && (
            <div data-tour="shop-themes-panel" className="space-y-2.5">
              <p className="text-[11px] text-[var(--text-muted)] px-1">
                تم‌های پرستیژ پس از خرید برای همیشه باز می‌شوند و از بخش تنظیمات نیز در دسترس‌اند.
              </p>
              {renderCosmeticCatalog(PRESTIGE_THEME_CATALOG)}
            </div>
          )}

          {/* 6) Banners */}
          {shopCategory === 'banner' && (
            <div data-tour="shop-banners-panel">{renderCosmeticCatalog(BANNER_CATALOG)}</div>
          )}

          {/* 7) Check & 100% Effects */}
          {shopCategory === 'effect' && (
            <div data-tour="shop-effects-panel">{renderCosmeticCatalog(EFFECT_CATALOG)}</div>
          )}

          {/* 8) Android Home-Screen App Icon Styles */}
          {shopCategory === 'app_icon' && (
            <div data-tour="shop-app-icons-panel" className="space-y-2.5">
              <div className="app-card p-3 flex items-start gap-2.5 border border-[var(--accent)]/25">
                <Smartphone className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" />
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  با خرید و فعال‌سازی هر طرح، آیکون نمایش برنامه روزدار در صفحه اصلی گوشی اندرویدی شما تغییر می‌کند. در برخی گوشی‌ها اعمال آیکون جدید چند ثانیه پس از خروج از برنامه انجام می‌شود.
                </p>
              </div>
              {renderCosmeticCatalog(APP_ICON_CATALOG, 'shop')}
            </div>
          )}

          {/* 8) Personal Real-Life Rewards & Custom Loot Boxes + Purchase History */}
          {shopCategory === 'custom' && (
            <div data-tour="shop-custom-panel" className="space-y-4">
              {/* Personal Reward Shop */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="h-4 w-4 text-[var(--accent)]" />
                    <h2 className="text-sm font-black text-[var(--text-primary)]">
                      پاداش‌های شخصی دنیای واقعی
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={openNewReward}
                    className="h-8 px-3 app-control btn-accent-grad text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>پاداش جدید</span>
                  </button>
                </div>

                {gamification.shopItems.length === 0 ? (
                  <div className="app-card p-5 text-center space-y-3">
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      می‌توانی تفریح‌ها یا هدیه‌های واقعی دلخواهت (مثل قهوه، فیلم یا خرید کتاب) را اینجا تعریف کنی و با سکه‌هایت بخری.
                    </p>
                    <button
                      type="button"
                      onClick={openNewReward}
                      className="h-9 px-4 app-control btn-accent-grad text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>افزودن اولین پاداش</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {gamification.shopItems.map((item) => {
                      const canAfford = gamification.coins >= item.cost;
                      return (
                        <div key={item.id} className="app-card p-3.5 space-y-2.5">
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex items-start gap-2 min-w-0">
                              <AppIcon
                                name={item.icon}
                                className="h-5 w-5 text-[var(--accent)] shrink-0 mt-0.5"
                              />
                              <div className="min-w-0 space-y-0.5">
                                <div className="text-sm font-extrabold text-[var(--text-primary)] break-words">
                                  {item.title}
                                </div>
                                {item.description && (
                                  <div className="text-xs text-[var(--text-muted)] leading-relaxed">
                                    {item.description}
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => openEditReward(item)}
                                aria-label="ویرایش پاداش"
                                className="h-8 w-8 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteReward(item.id)}
                                aria-label="حذف پاداش"
                                className="h-8 w-8 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                            <span className="inline-flex items-center gap-1 text-xs font-black text-amber-500 tabular-nums">
                              <Coins className="h-3.5 w-3.5" />
                              {formatDigits(`${item.cost} سکه`, num)}
                            </span>
                            <button
                              type="button"
                              onClick={() => buyReward(item)}
                              disabled={!canAfford}
                              className={`h-8 px-3.5 app-control text-xs font-bold cursor-pointer transition-all disabled:opacity-45 disabled:cursor-not-allowed ${
                                canAfford
                                  ? 'btn-accent-grad'
                                  : 'glass-inset text-[var(--text-muted)]'
                              }`}
                            >
                              {canAfford ? 'خرید پاداش' : 'سکه ناکافی'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Custom Personal Loot Boxes */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Dices className="h-4 w-4 text-[var(--accent)]" />
                    <h2 className="text-sm font-black text-[var(--text-primary)]">
                      جعبه‌های شانس شخصی
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={openNewLootBox}
                    className="h-8 px-3 app-control glass-inset border border-[var(--border-strong)] text-xs font-bold text-[var(--accent)] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>جعبه جدید</span>
                  </button>
                </div>

                {gamification.lootBoxes.length === 0 ? (
                  <div className="app-card p-5 text-center space-y-3">
                    <p className="text-xs text-[var(--text-muted)]">
                      جعبه شانس شخصی تعریف نشده است. می‌توانی جوایز تصادفی دلخواهت را اینجا بسازی.
                    </p>
                    <button
                      type="button"
                      onClick={openNewLootBox}
                      className="h-9 px-4 app-control glass-inset border border-[var(--border-strong)] text-xs font-bold text-[var(--accent)] inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--accent)] transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>ساخت اولین جعبه شانس</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {gamification.lootBoxes.map((box) => {
                      const canAfford = gamification.coins >= box.cost;
                      const totalW = box.prizes.reduce((s, p) => s + Math.max(1, p.weight), 0);
                      return (
                        <div key={box.id} className="app-card p-3.5 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2 min-w-0">
                              <AppIcon
                                name={box.icon}
                                className="h-5 w-5 text-[var(--accent)] shrink-0 mt-0.5"
                              />
                              <div className="min-w-0 space-y-0.5">
                                <div className="text-sm font-black text-[var(--text-primary)]">
                                  {box.title}
                                </div>
                                {box.description && (
                                  <div className="text-xs text-[var(--text-muted)]">
                                    {box.description}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => openEditLootBox(box)}
                                aria-label="ویرایش جعبه شانس"
                                className="h-8 w-8 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteLootBox(box.id)}
                                aria-label="حذف جعبه شانس"
                                className="h-8 w-8 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="space-y-1 p-2.5 app-control glass-inset">
                            {box.prizes.map((pr) => {
                              const pct = Math.round((Math.max(1, pr.weight) / totalW) * 100);
                              return (
                                <div
                                  key={pr.id}
                                  className="flex items-center justify-between gap-2 text-[11.5px]"
                                >
                                  <span className="text-[var(--text-secondary)] truncate">
                                    • {pr.title}
                                  </span>
                                  <span className="font-bold text-[var(--accent)] tabular-nums shrink-0">
                                    {formatDigits(`${pct}٪`, num)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 text-xs font-black text-amber-500 tabular-nums">
                              <Coins className="h-3.5 w-3.5" />
                              {formatDigits(`${box.cost} سکه`, num)}
                            </span>
                            <button
                              type="button"
                              onClick={() => openLootBoxNow(box)}
                              disabled={!canAfford}
                              className={`h-8 px-3.5 app-control text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                                canAfford
                                  ? 'btn-accent-grad'
                                  : 'glass-inset text-[var(--text-muted)]'
                              }`}
                            >
                              <Gift className="h-3.5 w-3.5" />
                              <span>باز کردن جعبه</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Purchase History */}
              <section className="app-card p-4 space-y-3">
                <h2 className="text-sm font-black text-[var(--text-primary)]">
                  تاریخچه خریدها و صندوق‌ها
                </h2>
                {gamification.purchases.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] text-center py-3">
                    هنوز خریدی ثبت نشده است.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {gamification.purchases.slice(0, 15).map((p) => (
                      <li
                        key={p.id}
                        className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)] last:border-b-0 last:pb-0 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[var(--text-primary)] truncate">
                            {p.type === 'lootbox'
                              ? `${p.itemTitle}: ${p.resultTitle}`
                              : p.itemTitle}
                          </div>
                          <div className="text-[10.5px] text-[var(--text-muted)] tabular-nums">
                            {formatDigits(p.jalaliDate, num)}
                          </div>
                        </div>
                        <span className="font-black text-amber-500 shrink-0">
                          <RewardInline coins={-p.cost} numeralSystem={num} />
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </div>
      )}

      {/* ==================== SUB-TAB 3: STATS ACCORDION INDEX (SETTINGS-STYLE) ==================== */}
      {activeSubTab === 'stats' && (
        <div data-tour="stats-accordion-index" className="space-y-2.5">
          {/* Section 0: Life Dimensions & Goals Deep Analytics */}
          <StatsAccordionCard
            id="dimensions_goals"
            activeSection={activeStatsSection}
            onOpen={setActiveStatsSection}
            onBack={() => setActiveStatsSection(null)}
            icon={<Target className="h-4.5 w-4.5" />}
            title="تحلیل ابعاد زندگی و اهداف"
            dataTour="stats-dimensions-goals"
          >
            <DimensionsGoalsAnalyticsView
              todayKey={todayKey}
              days={days}
              routines={routines}
              gamification={gamification}
              settings={settings}
              onOpenGoalsManager={onOpenGoalsManager}
            />
          </StatsAccordionCard>

          {/* Section 1: Streaks & Thermal Heatmap */}
          <StatsAccordionCard
            id="overview_heatmap"
            activeSection={activeStatsSection}
            onOpen={setActiveStatsSection}
            onBack={() => setActiveStatsSection(null)}
            icon={<Calendar className="h-4.5 w-4.5" />}
            title="استریک‌ها و تقویم حرارتی"
          >
            {/* Streaks & Focus KPI Strip */}
            <section data-tour="growth-stats-charts" className="grid grid-cols-3 gap-2.5">
              <div className="app-card p-3.5 text-center space-y-1">
                <div className="inline-flex items-center justify-center gap-1 text-xl font-black text-amber-500 tabular-nums">
                  <Flame className="h-4.5 w-4.5" />
                  <span>{formatDigits(summary.taskStreak, num)}</span>
                </div>
                <div className="text-[11px] font-bold text-[var(--text-muted)]">
                  استریک کارها (روز)
                </div>
              </div>

              <div className="app-card p-3.5 text-center space-y-1">
                <div className="inline-flex items-center justify-center gap-1 text-xl font-black text-[var(--accent)] tabular-nums">
                  <Sparkles className="h-4.5 w-4.5" />
                  <span>{formatDigits(summary.reflectionStreak, num)}</span>
                </div>
                <div className="text-[11px] font-bold text-[var(--text-muted)]">
                  استریک بخش شب
                </div>
              </div>

              <div className="app-card p-3.5 text-center space-y-1">
                <div className="inline-flex items-center justify-center gap-1 text-base font-black text-emerald-500 tabular-nums pt-0.5">
                  <Timer className="h-4 w-4" />
                  <span>{focusDurationLabel}</span>
                </div>
                <div className="text-[11px] font-bold text-[var(--text-muted)]">
                  مجموع تمرکز
                </div>
              </div>
            </section>

            {/* Jalali Monthly Thermal Score Heatmap Calendar */}
            <section data-tour="stats-heatmap" className="app-card p-4">
              <MonthlyScoreHeatmap
                todayKey={todayKey}
                days={days}
                routines={routines}
                includeRoutines={settings.includeRoutinesInProgress}
                habits={gamification.habits}
                numeralSystem={num}
                onInspectDay={setHeatmapInspectDateKey}
              />
            </section>
          </StatsAccordionCard>

          {/* Section 2: Monthly Wheel of Life Review */}
          <StatsAccordionCard
            id="wheel_review"
            activeSection={activeStatsSection}
            onOpen={setActiveStatsSection}
            onBack={() => setActiveStatsSection(null)}
            icon={<Compass className="h-4.5 w-4.5" />}
            title="ارزیابی چرخ زندگی (ماهانه)"
            dataTour="stats-wheel-review"
          >
            <MonthlyWheelReviewSection
              todayKey={todayKey}
              gamification={gamification}
              numeralSystem={num}
              onUpdateGamification={onUpdateGamification}
              onNotifyToast={onNotifyToast}
            />
          </StatsAccordionCard>

          {/* Section 3: Monthly Domain Comparison */}
          <StatsAccordionCard
            id="domain_comparison"
            activeSection={activeStatsSection}
            onOpen={setActiveStatsSection}
            onBack={() => setActiveStatsSection(null)}
            icon={<BarChart3 className="h-4.5 w-4.5" />}
            title="مقایسه عملکرد ماهانه"
            dataTour="stats-domain-comparison"
          >
            <MonthlyDomainComparisonChart
              todayKey={todayKey}
              days={days}
              routines={routines}
              skills={gamification.skills}
              goals={gamification.goals}
              habits={gamification.habits}
              focusSessions={gamification.focusSessions}
              chelles={gamification.chelles ?? []}
              numeralSystem={num}
            />
          </StatsAccordionCard>

          {/* Section 4: Skills Balance & Progress */}
          {gamOn && gamification.skills.length > 0 && (
            <StatsAccordionCard
              id="skills"
              activeSection={activeStatsSection}
              onOpen={setActiveStatsSection}
              onBack={() => setActiveStatsSection(null)}
              icon={<Sparkles className="h-4.5 w-4.5" />}
              title={`تعادل و پیشرفت مهارت‌ها (${formatDigits(gamification.skills.length, num)})`}
              dataTour="growth-skills-section"
            >
              <section className="app-card p-4 space-y-2">
                <div>
                  <h2 className="text-sm font-black text-[var(--text-primary)]">
                    نمودار تعادل مهارت‌ها
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    تشخیص سریع نقاط قوت و مهارت‌های نیازمند توجه (مدیریت مهارت‌ها در تب مدیریت)
                  </p>
                </div>
                <SkillsRadarChart skills={gamification.skills} numeralSystem={num} />
              </section>

              <section className="app-card p-4 space-y-2.5">
                <h2 className="text-sm font-black text-[var(--text-primary)]">
                  پیشرفت مهارت‌ها ({formatDigits(gamification.skills.length, num)})
                </h2>
                <div className="grid grid-cols-1 gap-2">
                  {gamification.skills.map((skill) => {
                    const info = getSkillLevelInfo(skill.xp);
                    return (
                      <div key={skill.id} className="p-3 app-control glass-inset space-y-2">
                        <div className="flex items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <AppIcon
                              name={skill.icon}
                              className="h-4.5 w-4.5 shrink-0"
                              style={{color: skill.color}}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-[var(--text-primary)] truncate">
                                {skill.name}
                              </div>
                              <div className="text-[10.5px] text-[var(--text-muted)] tabular-nums">
                                {formatDigits(`${skill.completedCount} کار تکمیل‌شده`, num)}
                              </div>
                            </div>
                          </div>

                          <div className="text-left shrink-0 tabular-nums">
                            <div className="text-xs font-black" style={{color: skill.color}}>
                              {formatDigits(`سطح ${info.level}`, num)}
                            </div>
                            <div
                              dir="ltr"
                              style={{unicodeBidi: 'isolate'}}
                              className="text-[10px] font-bold text-[var(--text-muted)] tabular-nums"
                            >
                              {formatDigits(
                                `${info.currentXpInLevel}/${info.xpNeededForNext} XP`,
                                num
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="h-1.5 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{width: `${info.percent}%`, backgroundColor: skill.color}}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </StatsAccordionCard>
          )}

          {/* Section 5: Completion, Mood & Focus Trend Charts */}
          <StatsAccordionCard
            id="charts"
            activeSection={activeStatsSection}
            onOpen={setActiveStatsSection}
            onBack={() => setActiveStatsSection(null)}
            icon={<TrendingUp className="h-4.5 w-4.5" />}
            title="نمودارهای روند و تمرکز"
          >
            {/* SVG Analytics Chart 1: Completion % Trend (7d / 30d) */}
            <section data-tour="stats-completion-chart" className="app-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-black text-[var(--text-primary)]">
                  روند درصد انجام کارها
                </h2>
                <div className="flex items-center gap-1 p-0.5 app-control glass-inset">
                  <button
                    type="button"
                    onClick={() => setCompletionRange(7)}
                    className={`px-2.5 py-1 text-[11px] font-bold app-control cursor-pointer transition-all ${
                      completionRange === 7 ? 'btn-accent-grad' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {formatDigits('۷ روز', num)}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompletionRange(30)}
                    className={`px-2.5 py-1 text-[11px] font-bold app-control cursor-pointer transition-all ${
                      completionRange === 30 ? 'btn-accent-grad' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {formatDigits('۳۰ روز', num)}
                  </button>
                </div>
              </div>
              <CompletionTrendChart data={completionSeries} numeralSystem={num} />
            </section>

            {/* SVG Analytics Chart 2: Daily Mood Trend */}
            <section data-tour="stats-mood-chart" className="app-card p-4 space-y-3">
              <div>
                <h2 className="text-sm font-black text-[var(--text-primary)]">
                  روند حال و ایموجی روزانه
                </h2>
                <p className="text-[11px] text-[var(--text-muted)]">
                  برگرفته از امتیازهای ثبت‌شده در جمع‌بندی شبانه
                </p>
              </div>
              <MoodTrendChart data={moodSeries} />
            </section>

            {/* SVG Analytics Chart 3: Weekly Focus Minutes */}
            <section data-tour="stats-focus-chart" className="app-card p-4 space-y-3">
              <div>
                <h2 className="text-sm font-black text-[var(--text-primary)]">
                  دقایق تمرکز در هفته اخیر
                </h2>
                <p className="text-[11px] text-[var(--text-muted)]">
                  ثبت‌شده از طریق پومودورو و کرنومتر تمرکز
                </p>
              </div>
              <FocusBarChart data={focusSeries} numeralSystem={num} />
            </section>
          </StatsAccordionCard>
        </div>
      )}

      {/* ==================== SUB-TAB: STANDALONE DAY HISTORY ARCHIVE ==================== */}
      {activeSubTab === 'history' && (
        <HistoryPage
          days={days}
          routines={routines}
          chelles={gamification.chelles ?? []}
          goals={gamification.goals}
          habits={gamification.habits}
          settings={settings}
          todayKey={todayKey}
          onSettlePendingDay={onSettlePendingDay}
          onSaveHistoryReflection={onSaveHistoryReflection}
          onUpdateHistoryVoiceNotes={onUpdateHistoryVoiceNotes}
          embedded
          onStartPlanning={onStartPlanning}
        />
      )}

      {/* ==================== SUB-TAB 4: DEDICATED ACHIEVEMENTS (100 AUTO + CUSTOM) ==================== */}
      {activeSubTab === 'achievements' && gamOn && achievementMetrics && (() => {
        const unlockedTotal = AUTO_ACHIEVEMENTS.filter(
          (d) => Boolean(gamification.unlockedAchievements[d.id])
        ).length;
        const overallAchPct = Math.round((unlockedTotal / AUTO_ACHIEVEMENTS.length) * 100);
        const filteredAuto = [...AUTO_ACHIEVEMENTS]
          .map((def, idx) => {
            const unlocked = Boolean(gamification.unlockedAchievements[def.id]);
            const prog = def.getProgress(achievementMetrics);
            const ratio = unlocked
              ? 1
              : Math.min(0.999999, Math.max(0, prog.current / Math.max(1, prog.target)));
            return {def, unlocked, ratio, idx};
          })
          .sort((a, b) => {
            if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
            if (b.ratio !== a.ratio) return b.ratio - a.ratio;
            return a.idx - b.idx;
          })
          .map((entry) => entry.def);

        return (
          <div data-tour="growth-achievements-view" className="space-y-4">
            {/* Clean Unboxed Achievements Summary + Personal Achievement Button & Progress Bar */}
            <div data-tour="growth-achievements-summary" className="space-y-2.5 px-0.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Award className="h-4.5 w-4.5 text-[var(--accent)] shrink-0" />
                  <div className="min-w-0">
                    <h2 className="text-sm font-black text-[var(--text-primary)] truncate">
                      تالار دستاوردها
                    </h2>
                    <p className="text-[11px] font-bold text-[var(--text-muted)] tabular-nums">
                      {formatDigits(
                        `${unlockedTotal} از ${AUTO_ACHIEVEMENTS.length} آزاد شده (${overallAchPct}٪)`,
                        num
                      )}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setAchModalOpen(true)}
                  className="h-8 px-2.5 app-control btn-accent-grad text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>ساخت دستاورد شخصی</span>
                </button>
              </div>

              <div className="h-2 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{width: `${overallAchPct}%`, background: 'var(--accent-grad)'}}
                />
              </div>
            </div>

            {/* Custom Personal Milestones */}
            {gamification.customAchievements.length > 0 && (
              <section className="app-card p-4 space-y-2.5">
                <div className="text-xs font-black text-[var(--text-primary)]">
                  نقاط عطف شخصی شما ({formatDigits(gamification.customAchievements.length, num)})
                </div>
                <div className="space-y-2">
                  {gamification.customAchievements.map((ca) => (
                    <div
                      key={ca.id}
                      className="p-3 app-control glass-inset flex items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-extrabold text-[var(--text-primary)]">
                          {ca.title}
                        </div>
                        {ca.description && (
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {ca.description}
                          </div>
                        )}
                        <div className="text-[10.5px] font-bold text-[var(--accent)]">
                          <RewardInline
                            xp={ca.xpReward}
                            coins={ca.coinReward}
                            numeralSystem={num}
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {ca.unlocked ? (
                          <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-500">
                            <Check className="h-4 w-4" />
                            <span>کسب شد</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onClaimCustomAchievement(ca.id)}
                            className="h-8 px-2.5 app-control btn-accent-grad text-[11px] font-bold cursor-pointer whitespace-nowrap"
                          >
                            دریافت جایزه
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteCustomAchievement(ca.id)}
                          aria-label="حذف دستاورد شخصی"
                          className="h-8 w-8 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Automatic Achievements List (100 Milestones) */}
            <section className="app-card p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-black text-[var(--text-primary)]">
                  جوایز و دستاوردهای خودکار
                </h3>
                <span className="text-[11px] font-bold text-[var(--text-muted)] tabular-nums">
                  {formatDigits(`نمایش ${filteredAuto.length} مورد`, num)}
                </span>
              </div>

              {filteredAuto.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] text-center py-6">
                  دستاوردی با این فیلتر یافت نشد.
                </p>
              ) : (
                <VirtualWindowList
                  items={filteredAuto}
                  itemKey={(def) => def.id}
                  estimateSize={86}
                  gap={8}
                  virtualizeThreshold={14}
                  renderItem={(def) => {
                    const unlocked = Boolean(gamification.unlockedAchievements[def.id]);
                    const prog = def.getProgress(achievementMetrics);
                    const pct = Math.min(100, Math.round((prog.current / prog.target) * 100));
                    return (
                      <div
                        className={`p-3 app-control glass-inset space-y-2 border ${
                          unlocked ? 'border-emerald-500/40' : 'border-transparent'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <AppIcon
                              name={def.icon}
                              className="h-4.5 w-4.5 shrink-0"
                              style={{color: unlocked ? '#10b981' : 'var(--accent)'}}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-[var(--text-primary)]">
                                {def.title}
                              </div>
                              <div className="text-[11px] text-[var(--text-muted)]">
                                {def.description}
                              </div>
                            </div>
                          </div>

                          <div className="text-left shrink-0 tabular-nums">
                            {unlocked ? (
                              <span className="inline-flex items-center gap-0.5 text-[11px] font-black text-emerald-500">
                                <Check className="h-3.5 w-3.5" />
                                باز شد
                              </span>
                            ) : (
                              <span className="text-[11px] font-bold text-[var(--text-muted)]">
                                {formatDigits(`${prog.current}/${prog.target}`, num)}
                              </span>
                            )}
                            <div className="text-[10px] font-bold">
                              <RewardInline
                                coins={def.coinReward}
                                xp={def.xpReward}
                                coinsFirst
                                numeralSystem={num}
                              />
                            </div>
                          </div>
                        </div>

                        {!unlocked && (
                          <div className="h-1.5 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{width: `${pct}%`, background: 'var(--accent-grad)'}}
                            />
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
              )}
            </section>
          </div>
        );
      })()}

      {/* ==================== SUB-TAB 5: OBSTACLES ANALYSIS ==================== */}
      {activeSubTab === 'obstacles' && (
        <ObstaclesAnalysisView
          dataTour="growth-obstacles-view"
          days={days}
          skills={gamification.skills}
          goals={gamification.goals}
          settings={settings}
        />
      )}

      {/* ==================== PORTALED MODALS ==================== */}
      {typeof document !== 'undefined' &&
        createPortal(
          <>
            {/* Supply Crate Opening Modal */}
            <AnimatePresence>
              {openingCrate && (
                <motion.div
                  initial={{opacity: 0}}
                  animate={{opacity: 1}}
                  exit={{opacity: 0}}
                  className="fixed inset-0 z-[80] bg-black/75 flex items-center justify-center p-5 keyboard-safe-overlay"
                  onClick={() => openingCrate.stage === 'revealed' && setOpeningCrate(null)}
                >
                  <motion.div
                    initial={{scale: 0.92, opacity: 0}}
                    animate={{scale: 1, opacity: 1}}
                    exit={{scale: 0.92, opacity: 0}}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-sm app-card-strong rounded-3xl p-6 text-center space-y-5 border keyboard-safe-sheet"
                    style={{
                      borderColor:
                        openingCrate.stage === 'revealed'
                          ? RARITY_META[openingCrate.result.item.rarity].border
                          : 'var(--border-strong)',
                    }}
                  >
                    {openingCrate.stage === 'shaking' ? (
                      <>
                        <motion.div
                          animate={
                            settings.performanceMode
                              ? {scale: [1, 1.06, 1]}
                              : {
                                  rotate: [-8, 8, -10, 10, -6, 6, 0],
                                  scale: [1, 1.08, 0.96, 1.1, 1],
                                }
                          }
                          transition={{duration: 0.75, repeat: Infinity}}
                          className="mx-auto h-24 w-24 rounded-3xl flex items-center justify-center text-white shadow-xl"
                          style={{
                            background: `linear-gradient(135deg, ${openingCrate.crate.accentFrom}, ${openingCrate.crate.accentTo})`,
                          }}
                        >
                          <Gift className="h-12 w-12" />
                        </motion.div>
                        <div className="space-y-1">
                          <h3 className="text-lg font-black text-[var(--text-primary)]">
                            در حال باز کردن {openingCrate.crate.name}...
                          </h3>
                          <p className="text-xs text-[var(--text-muted)]">
                            آماده دیدن غنیمت جدیدت باش!
                          </p>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex justify-center">
                          <span
                            className="px-3 py-1 rounded-lg text-xs font-black border"
                            style={{
                              backgroundColor: RARITY_META[openingCrate.result.item.rarity].bg,
                              borderColor: RARITY_META[openingCrate.result.item.rarity].border,
                              color: RARITY_META[openingCrate.result.item.rarity].color,
                            }}
                          >
                            {RARITY_META[openingCrate.result.item.rarity].label}
                          </span>
                        </div>

                        {renderRevealedPreview(openingCrate.result.item)}

                        <div className="space-y-1.5">
                          {!['card', 'avatar', 'frame', 'app_icon', 'theme'].includes(
                            openingCrate.result.item.category
                          ) &&
                            openingCrate.result.item.name && (
                              <h3 className="text-xl font-black text-[var(--text-primary)]">
                                {openingCrate.result.item.name}
                              </h3>
                            )}
                          {!['avatar', 'frame', 'banner', 'theme', 'effect'].includes(
                            openingCrate.result.item.category
                          ) &&
                            openingCrate.result.item.description && (
                              <p className="text-xs text-[var(--text-muted)]">
                                {openingCrate.result.item.description}
                              </p>
                            )}
                          {openingCrate.result.isDuplicate && (
                            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs font-black text-amber-500 mt-1">
                              <Coins className="h-4 w-4 shrink-0" />
                              <RewardInline
                                prefix="بازگشت تکراری:"
                                coins={openingCrate.result.refundCoins}
                                numeralSystem={num}
                              />
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {!openingCrate.result.isDuplicate &&
                            openingCrate.result.item.category !== 'card' && (
                              <button
                                type="button"
                                onClick={() => {
                                  equipCosmetic(openingCrate.result.item);
                                  setOpeningCrate(null);
                                }}
                                className="flex-1 min-h-[44px] app-control btn-accent-grad font-extrabold text-xs cursor-pointer"
                              >
                                تجهیز همین الان
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() => setOpeningCrate(null)}
                            className={`${
                              openingCrate.result.isDuplicate ||
                              openingCrate.result.item.category === 'card'
                                ? 'w-full btn-accent-grad'
                                : 'px-4 glass-inset text-[var(--text-primary)]'
                            } min-h-[44px] app-control font-extrabold text-xs cursor-pointer`}
                          >
                            {openingCrate.result.isDuplicate ||
                            openingCrate.result.item.category === 'card'
                              ? 'عالیه!'
                              : 'بستن'}
                          </button>
                        </div>
                      </>
                    )}
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* In-Place FLIP Zoom for Owned Cards */}
            <CardFlipZoomOverlay
              zoomedCard={zoomedCard}
              tileRefs={cardTileRefs}
              onClose={() => setZoomedCard(null)}
              onExitComplete={() => setHiddenCardKey(null)}
              performanceMode={settings.performanceMode}
            />

            {/* Personal Reward Editor Modal */}
            <AnimatePresence>
              {rewardModalOpen && (
                <motion.div
                  initial={{opacity: 0}}
                  animate={{opacity: 1}}
                  exit={{opacity: 0}}
                  className="fixed inset-0 z-[70] bg-black/65 flex items-end sm:items-center justify-center p-4 keyboard-safe-overlay"
                  onClick={() => setRewardModalOpen(false)}
                >
                  <motion.form
                    initial={{opacity: 0, y: 24, scale: 0.96}}
                    animate={{opacity: 1, y: 0, scale: 1}}
                    exit={{opacity: 0, y: 20, scale: 0.96}}
                    onSubmit={saveReward}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-md max-h-[88dvh] overflow-y-auto app-card-strong rounded-3xl p-5 space-y-4 keyboard-safe-sheet"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                        {editingRewardId ? 'ویرایش پاداش' : 'افزودن پاداش جدید'}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setRewardModalOpen(false)}
                        className="h-9 w-9 flex items-center justify-center app-control text-[var(--text-muted)] cursor-pointer"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">
                        عنوان پاداش
                      </span>
                      <input
                        type="text"
                        value={rwTitle}
                        onChange={(e) => setRwTitle(e.target.value)}
                        placeholder="مثلاً: ۱ ساعت بازی یا فیلم دلخواه"
                        className="w-full min-h-[42px] px-3 app-control glass-inset text-sm text-[var(--text-primary)]"
                        required
                        autoFocus
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">
                        توضیحات (اختیاری)
                      </span>
                      <input
                        type="text"
                        value={rwDesc}
                        onChange={(e) => setRwDesc(e.target.value)}
                        placeholder="توضیح کوتاه..."
                        className="w-full min-h-[42px] px-3 app-control glass-inset text-sm text-[var(--text-primary)]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">
                        قیمت (سکه)
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={100000}
                        value={rwCost}
                        onChange={(e) => setRwCost(e.target.value)}
                        className="w-full min-h-[42px] px-3 app-control glass-inset text-sm font-bold tabular-nums text-[var(--text-primary)]"
                        dir="ltr"
                        required
                      />
                    </label>

                    <div className="space-y-1.5">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">آیکون</span>
                      <div className="grid grid-cols-6 gap-1.5">
                        {APP_ICON_LIST.slice(0, 18).map((ic) => (
                          <button
                            key={ic.id}
                            type="button"
                            onClick={() => setRwIcon(ic.id)}
                            className={`h-10 app-control flex items-center justify-center cursor-pointer transition-all ${
                              rwIcon === ic.id
                                ? 'btn-accent-grad'
                                : 'glass-inset text-[var(--text-secondary)]'
                            }`}
                          >
                            <AppIcon name={ic.id} className="h-4.5 w-4.5" />
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full min-h-[46px] app-control btn-accent-grad font-extrabold text-sm cursor-pointer"
                    >
                      ذخیره پاداش
                    </button>
                  </motion.form>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Custom Loot Box Editor Modal */}
            <AnimatePresence>
              {lootModalOpen && (
                <motion.div
                  initial={{opacity: 0}}
                  animate={{opacity: 1}}
                  exit={{opacity: 0}}
                  className="fixed inset-0 z-[70] bg-black/65 flex items-end sm:items-center justify-center p-4 keyboard-safe-overlay"
                  onClick={() => setLootModalOpen(false)}
                >
                  <motion.form
                    initial={{opacity: 0, y: 24, scale: 0.96}}
                    animate={{opacity: 1, y: 0, scale: 1}}
                    exit={{opacity: 0, y: 20, scale: 0.96}}
                    onSubmit={saveLootBox}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-md max-h-[90dvh] overflow-y-auto app-card-strong rounded-3xl p-5 space-y-4 keyboard-safe-sheet"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                        {editingLootId ? 'ویرایش جعبه شانس' : 'ساخت جعبه شانس شخصی'}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setLootModalOpen(false)}
                        className="h-9 w-9 flex items-center justify-center app-control text-[var(--text-muted)] cursor-pointer"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">
                        عنوان جعبه
                      </span>
                      <input
                        type="text"
                        value={lbTitle}
                        onChange={(e) => setLbTitle(e.target.value)}
                        placeholder="مثلاً: جعبه شانس آخر هفته"
                        className="w-full min-h-[42px] px-3 app-control glass-inset text-sm text-[var(--text-primary)]"
                        required
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="block space-y-1">
                        <span className="text-xs font-bold text-[var(--text-secondary)]">
                          قیمت باز کردن (سکه)
                        </span>
                        <input
                          type="number"
                          min={1}
                          value={lbCost}
                          onChange={(e) => setLbCost(e.target.value)}
                          className="w-full min-h-[42px] px-3 app-control glass-inset text-sm font-bold tabular-nums text-[var(--text-primary)]"
                          dir="ltr"
                          required
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-bold text-[var(--text-secondary)]">
                          توضیح کوتاه
                        </span>
                        <input
                          type="text"
                          value={lbDesc}
                          onChange={(e) => setLbDesc(e.target.value)}
                          placeholder="اختیاری..."
                          className="w-full min-h-[42px] px-3 app-control glass-inset text-sm text-[var(--text-primary)]"
                        />
                      </label>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                      <div className="text-xs font-bold text-[var(--text-secondary)]">
                        جوایز احتمالی و وزن شانس
                      </div>
                      <div className="space-y-1.5">
                        {lbPrizes.map((pr) => (
                          <div
                            key={pr.id}
                            className="p-2 app-control glass-inset flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="font-bold text-[var(--text-primary)] truncate">
                              {pr.title}
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[11px] font-bold text-[var(--accent)] tabular-nums">
                                وزن {formatDigits(pr.weight, num)}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setLbPrizes((prev) => prev.filter((x) => x.id !== pr.id))
                                }
                                className="h-7 w-7 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={newPrizeTitle}
                          onChange={(e) => setNewPrizeTitle(e.target.value)}
                          placeholder="عنوان جایزه جدید..."
                          className="flex-1 min-h-[38px] px-2.5 app-control glass-inset text-xs text-[var(--text-primary)]"
                        />
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={newPrizeWeight}
                          onChange={(e) => setNewPrizeWeight(e.target.value)}
                          placeholder="وزن"
                          title="وزن شانس"
                          className="w-16 min-h-[38px] px-2 app-control glass-inset text-xs font-bold text-center tabular-nums text-[var(--text-primary)]"
                          dir="ltr"
                        />
                        <button
                          type="button"
                          onClick={addDraftPrize}
                          className="h-[38px] px-3 app-control btn-accent-grad text-xs font-bold cursor-pointer"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full min-h-[46px] app-control btn-accent-grad font-extrabold text-sm cursor-pointer"
                    >
                      ذخیره جعبه شانس
                    </button>
                  </motion.form>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Custom Loot Box Opening Animation Modal */}
            <AnimatePresence>
              {openingBox && (
                <motion.div
                  initial={{opacity: 0}}
                  animate={{opacity: 1}}
                  exit={{opacity: 0}}
                  className="fixed inset-0 z-[75] bg-black/75 flex items-center justify-center p-5 keyboard-safe-overlay"
                  onClick={() => openingBox.stage === 'revealed' && setOpeningBox(null)}
                >
                  <motion.div
                    initial={{scale: 0.9, opacity: 0}}
                    animate={{scale: 1, opacity: 1}}
                    exit={{scale: 0.9, opacity: 0}}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-sm app-card-strong rounded-3xl p-6 text-center space-y-5 keyboard-safe-sheet"
                  >
                    {openingBox.stage === 'shaking' ? (
                      <>
                        <motion.div
                          animate={{
                            rotate: [-10, 10, -12, 12, -8, 8, 0],
                            scale: [1, 1.08, 0.96, 1.12, 1],
                          }}
                          transition={{duration: 1.0, repeat: Infinity}}
                          className="mx-auto h-24 w-24 rounded-3xl btn-accent-grad flex items-center justify-center"
                        >
                          <Gift className="h-12 w-12" />
                        </motion.div>
                        <div className="space-y-1">
                          <h3 className="text-lg font-black text-[var(--text-primary)]">
                            در حال باز کردن جعبه شانس...
                          </h3>
                          <p className="text-xs text-[var(--text-muted)]">
                            ببینیم چه جایزه‌ای نصیبت می‌شود!
                          </p>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="mx-auto h-24 w-24 rounded-3xl btn-accent-grad flex items-center justify-center">
                          <Sparkles className="h-12 w-12" />
                        </div>
                        <div className="space-y-1.5">
                          <div className="text-xs font-extrabold text-[var(--accent)]">
                            تبریک! جایزه برنده شدی:
                          </div>
                          <h3 className="text-xl font-black text-[var(--text-primary)] leading-snug">
                            {openingBox.winner.title}
                          </h3>
                          <p className="text-xs text-[var(--text-muted)]">
                            در تاریخچه خریدها و جوایز ثبت شد.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setOpeningBox(null)}
                          className="w-full min-h-[46px] app-control btn-accent-grad font-extrabold text-sm cursor-pointer"
                        >
                          عالیه، دریافت کردم!
                        </button>
                      </>
                    )}
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Custom Achievement Modal */}
            <AnimatePresence>
              {achModalOpen && (
                <motion.div
                  initial={{opacity: 0}}
                  animate={{opacity: 1}}
                  exit={{opacity: 0}}
                  className="fixed inset-0 z-[70] bg-black/65 flex items-end sm:items-center justify-center p-4 keyboard-safe-overlay"
                  onClick={() => setAchModalOpen(false)}
                >
                  <motion.form
                    initial={{opacity: 0, y: 24, scale: 0.96}}
                    animate={{opacity: 1, y: 0, scale: 1}}
                    exit={{opacity: 0, y: 20, scale: 0.96}}
                    onSubmit={saveCustomAchievement}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-md app-card-strong rounded-3xl p-5 space-y-4 keyboard-safe-sheet"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-extrabold text-[var(--text-primary)]">
                        تعریف دستاورد / نقطه عطف شخصی
                      </h3>
                      <button
                        type="button"
                        onClick={() => setAchModalOpen(false)}
                        className="h-9 w-9 flex items-center justify-center app-control text-[var(--text-muted)] cursor-pointer"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">
                        عنوان هدف یا نقطه عطف
                      </span>
                      <input
                        type="text"
                        value={achTitle}
                        onChange={(e) => setAchTitle(e.target.value)}
                        placeholder="مثلاً: تمام کردن کتاب عادت‌های اتمی"
                        className="w-full min-h-[42px] px-3 app-control glass-inset text-sm text-[var(--text-primary)]"
                        required
                        autoFocus
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">
                        توضیحات (اختیاری)
                      </span>
                      <input
                        type="text"
                        value={achDesc}
                        onChange={(e) => setAchDesc(e.target.value)}
                        placeholder="شرط دریافت این دستاورد..."
                        className="w-full min-h-[42px] px-3 app-control glass-inset text-sm text-[var(--text-primary)]"
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="block space-y-1">
                        <span className="text-xs font-bold text-[var(--text-secondary)]">
                          جایزه XP
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={5000}
                          value={achXp}
                          onChange={(e) => setAchXp(e.target.value)}
                          className="w-full min-h-[42px] px-3 app-control glass-inset text-sm font-bold tabular-nums text-[var(--text-primary)]"
                          dir="ltr"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-bold text-[var(--text-secondary)]">
                          جایزه سکه
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={5000}
                          value={achCoins}
                          onChange={(e) => setAchCoins(e.target.value)}
                          className="w-full min-h-[42px] px-3 app-control glass-inset text-sm font-bold tabular-nums text-[var(--text-primary)]"
                          dir="ltr"
                        />
                      </label>
                    </div>

                    <button
                      type="submit"
                      className="w-full min-h-[46px] app-control btn-accent-grad font-extrabold text-sm cursor-pointer"
                    >
                      ثبت دستاورد شخصی
                    </button>
                  </motion.form>
                </motion.div>
              )}
            </AnimatePresence>
            {/* Dedicated Full-Screen Collectible Cards Page */}
            <AnimatePresence>
              {cardsPageOpen && (
                <CardCollectionView
                  key={shopCardSubCat}
                  todayKey={todayKey}
                  gamification={gamification}
                  settings={settings}
                  onUpdateGamification={onUpdateGamification}
                  onNotifyToast={onNotifyToast}
                  onOpenCoinsHistory={onOpenCoinsHistory}
                  initialSetId={shopCardSubCat === 'all' ? null : shopCardSubCat}
                  onClose={() => setCardsPageOpen(false)}
                />
              )}
            </AnimatePresence>

            {/* In-Place Frameless FLIP Cosmetic Zoom Overlay (avatars, frames & banners lift cleanly to center) */}
            <AnimatePresence onExitComplete={() => setHiddenCosmeticKey(null)}>
              {zoomedCosmetic &&
                (() => {
                  const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
                  const vh = typeof window !== 'undefined' ? window.innerHeight : 844;
                  const targetWidth =
                    zoomedCosmetic.kind === 'banner'
                      ? Math.min(vw * 0.9, 480)
                      : zoomedCosmetic.kind === 'frame'
                      ? Math.min(vw * 0.68, vh * 0.54, 276)
                      : Math.min(vw * 0.78, vh * 0.62, 340);
                  const targetHeight =
                    zoomedCosmetic.kind === 'banner'
                      ? Math.round(targetWidth * 0.44)
                      : targetWidth;
                  const targetLeft = (vw - targetWidth) / 2;
                  const targetTop = (vh - targetHeight) / 2;
                  const liveEl = cosmeticTileRefs.current.get(zoomedCosmetic.key);
                  const liveRect = liveEl ? liveEl.getBoundingClientRect() : zoomedCosmetic.rect;
                  const fromRect =
                    liveRect.width > 0 && liveRect.height > 0 ? liveRect : zoomedCosmetic.rect;
                  const deltaX =
                    fromRect.left + fromRect.width / 2 - (targetLeft + targetWidth / 2);
                  const deltaY =
                    fromRect.top + fromRect.height / 2 - (targetTop + targetHeight / 2);
                  const fromScale = Math.max(0.08, fromRect.width / targetWidth);

                  return (
                    <motion.div
                      key={zoomedCosmetic.key}
                      initial={false}
                      animate={{opacity: 1}}
                      exit={{opacity: 1, transition: {duration: 0.24}}}
                      className="fixed inset-0 z-[95]"
                    >
                      <motion.div
                        initial={{opacity: 0}}
                        animate={{opacity: 1}}
                        exit={{opacity: 0}}
                        transition={{duration: 0.2, ease: 'easeOut'}}
                        onClick={closeCosmeticZoom}
                        className="fixed inset-0 z-0 bg-black/50 backdrop-blur-md cursor-zoom-out"
                      />

                      <motion.button
                        type="button"
                        initial={{opacity: 0, scale: 0.85}}
                        animate={{opacity: 1, scale: 1}}
                        exit={{opacity: 0, scale: 0.85}}
                        transition={{duration: 0.16}}
                        onClick={closeCosmeticZoom}
                        aria-label="بستن بزرگ‌نمایی"
                        className="fixed top-safe-inset left-5 z-20 h-11 w-11 rounded-full bg-black/55 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/75 active:scale-95 transition-colors cursor-pointer"
                      >
                        <X className="h-5 w-5" />
                      </motion.button>

                      <motion.div
                        initial={{
                          x: deltaX,
                          y: deltaY,
                          scale: fromScale,
                        }}
                        animate={{
                          x: 0,
                          y: 0,
                          scale: 1,
                        }}
                        exit={{
                          x: deltaX,
                          y: deltaY,
                          scale: fromScale,
                        }}
                        transition={{
                          type: 'spring',
                          stiffness: 380,
                          damping: 32,
                          mass: 0.85,
                        }}
                        onClick={closeCosmeticZoom}
                        style={{
                          position: 'fixed',
                          left: targetLeft,
                          top: targetTop,
                          width: targetWidth,
                          height: targetHeight,
                        }}
                        className={
                          zoomedCosmetic.kind === 'frame'
                            ? 'z-10 overflow-visible cursor-zoom-out will-change-transform flex items-center justify-center'
                            : 'z-10 overflow-hidden rounded-3xl shadow-2xl cursor-zoom-out will-change-transform relative'
                        }
                      >
                        {zoomedCosmetic.kind === 'avatar' && (
                          <AvatarArtwork avatarId={zoomedCosmetic.id} />
                        )}
                        {zoomedCosmetic.kind === 'frame' && (
                          <FramedAvatar
                            avatarId={profile.equippedAvatar}
                            frameId={zoomedCosmetic.id}
                            sizeClass="h-full w-full"
                          />
                        )}
                        {zoomedCosmetic.kind === 'banner' && (
                          <BannerArtwork bannerId={zoomedCosmetic.id} />
                        )}
                      </motion.div>
                    </motion.div>
                  );
                })()}
            </AnimatePresence>
          </>,
          document.body
        )}
      {/* Full Day Details Sheet triggered from Thermal Score Heatmap */}
      <HistoryDetailSheet
        selectedRecord={heatmapInspectDateKey ? days[heatmapInspectDateKey] : undefined}
        routines={routines}
        chelles={gamification.chelles ?? []}
        goals={gamification.goals}
        habits={gamification.habits}
        settings={settings}
        todayKey={todayKey}
        onSettlePendingDay={onSettlePendingDay}
        onSaveHistoryReflection={onSaveHistoryReflection}
        onUpdateHistoryVoiceNotes={onUpdateHistoryVoiceNotes}
        onClose={() => setHeatmapInspectDateKey(null)}
      />
    </div>
  );
});

GrowthPage.displayName = 'GrowthPage';
