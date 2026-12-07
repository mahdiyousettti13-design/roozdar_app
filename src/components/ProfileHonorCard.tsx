import React, {useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  Camera,
  Check,
  ChevronDown,
  Coins,
  Crown,
  Download,
  Flame,
  Lock,
  Pencil,
  Sparkles,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import {GamificationState, NumeralSystem} from '../types';
import {formatDigits} from '../lib/jalali';
import {LevelProgressInfo, StreakSummary, resolveEquippedLevelDef} from '../lib/gamification';
import {
  ALL_COSMETICS,
  BannerArtwork,
  FramedAvatar,
  LEVEL_TITLE_CATALOG,
  RARITY_META,
} from '../lib/cosmetics';
import {exportHonorCardJpg} from '../lib/honorCardExport';
import {registerBackHandler} from '../lib/native';

interface ProfileHonorCardProps {
  gamification: GamificationState;
  levelInfo: LevelProgressInfo;
  summary: StreakSummary;
  numeralSystem: NumeralSystem;
  onUpdateDisplayName: (name: string) => void;
  onOpenCoinsHistory?: () => void;
  titlesExpanded?: boolean;
  onToggleTitles?: () => void;
  onNotifyToast?: (
    title: string,
    message?: string,
    type?: 'success' | 'info' | 'warning' | 'error'
  ) => void;
}

export const ProfileHonorCard: React.FC<ProfileHonorCardProps> = ({
  gamification,
  levelInfo,
  summary,
  numeralSystem: num,
  onUpdateDisplayName,
  onOpenCoinsHistory,
  titlesExpanded = false,
  onToggleTitles,
  onNotifyToast,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(gamification.profile.displayName);
  const [showcaseOpen, setShowcaseOpen] = useState(false);
  const [exportingJpg, setExportingJpg] = useState(false);

  useEffect(() => {
    if (!showcaseOpen) return;
    return registerBackHandler(() => {
      setShowcaseOpen(false);
      return true;
    });
  }, [showcaseOpen]);

  const profile = gamification.profile;
  const resolvedLevelDef = resolveEquippedLevelDef(profile.equippedTitle, gamification.totalXp);
  const titleObj =
    LEVEL_TITLE_CATALOG.find((t) => t.id === resolvedLevelDef.titleId) ?? LEVEL_TITLE_CATALOG[0];
  const titleRarity = RARITY_META[titleObj.rarity];

  const collectibleOwned = profile.ownedIds.filter((id) => {
    const item = ALL_COSMETICS.find((c) => c.id === id);
    return item && !item.starter;
  });
  const totalCollectibles = ALL_COSMETICS.filter((c) => !c.starter).length;
  const legendaryCount = collectibleOwned.filter(
    (id) => ALL_COSMETICS.find((c) => c.id === id)?.rarity === 'legendary'
  ).length;

  const commitName = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = nameDraft.trim().slice(0, 26);
    if (cleaned) {
      onUpdateDisplayName(cleaned);
    } else {
      setNameDraft(profile.displayName);
    }
    setEditingName(false);
  };

  const handleExportJpg = async () => {
    if (exportingJpg) return;
    setExportingJpg(true);
    try {
      const res = await exportHonorCardJpg({
        gamification,
        levelInfo,
        summary,
        numeralSystem: num,
      });
      if (res.ok) {
        onNotifyToast?.(
          'خروجی JPG کارت افتخار ذخیره شد',
          res.location ? `مسیر: ${res.location}` : res.filename,
          'success'
        );
      } else {
        onNotifyToast?.(
          'خطا در ساخت تصویر کارت افتخار',
          'لطفاً دوباره تلاش کنید.',
          'error'
        );
      }
    } finally {
      setExportingJpg(false);
    }
  };

  const renderCardBody = (isShowcase: boolean) => (
    <div
      data-tour={!isShowcase ? 'growth-profile-card' : undefined}
      className={`relative overflow-hidden text-white ${
        isShowcase ? 'rounded-3xl border border-white/25 shadow-2xl' : 'app-card border border-white/20'
      }`}
      style={{
        boxShadow: isShowcase
          ? '0 28px 70px -16px rgba(0, 0, 0, 0.75), 0 0 40px -10px var(--accent-glow)'
          : undefined,
      }}
    >
      {/* Equipped Vector Banner Background */}
      <BannerArtwork bannerId={profile.equippedBanner} />

      {/* Subtle Dark Scrim for High Readability on Any Banner */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(6,10,20,0.22) 0%, rgba(6,10,20,0.68) 65%, rgba(6,10,20,0.86) 100%)',
        }}
      />

      <div className={`relative z-10 ${isShowcase ? 'p-6 space-y-5' : 'p-4 sm:p-5 space-y-4'}`}>
        {/* Top Row: Showcase Button or Honor Badge + Coins */}
        <div className="flex items-center justify-between gap-2">
          {isShowcase ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/12 border border-white/20 text-[11px] font-extrabold text-amber-200">
              <Crown className="h-3.5 w-3.5 text-amber-400" />
              <span>کارت افتخار</span>
            </span>
          ) : (
            <button
              type="button"
              data-tour="growth-honor-card-btn"
              onClick={() => setShowcaseOpen(true)}
              className="min-h-[30px] px-2.5 rounded-lg bg-white/12 hover:bg-white/20 border border-white/20 text-[11px] font-bold text-white/95 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>کارت افتخار من</span>
            </button>
          )}

          <button
            type="button"
            disabled={isShowcase || !onOpenCoinsHistory}
            onClick={() => !isShowcase && onOpenCoinsHistory?.()}
            title={!isShowcase && onOpenCoinsHistory ? 'مشاهده تاریخچه سکه‌ها' : undefined}
            className={`flex items-center gap-1.5 flex-wrap justify-end ${
              !isShowcase && onOpenCoinsHistory
                ? 'cursor-pointer hover:brightness-110 active:scale-[0.98] transition-all'
                : 'cursor-default'
            }`}
          >
            {(gamification.pendingCoins ?? 0) > 0 && (
              <div
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-black/35 border border-white/20 text-[11px] font-extrabold text-amber-200/90 tabular-nums"
                title="سکه‌های بلوکه‌شده تا زمان ثبت گزارش شبانه"
              >
                <Lock className="h-3 w-3 text-amber-300/80" />
                <span>{formatDigits(`+${gamification.pendingCoins ?? 0} قفل`, num)}</span>
              </div>
            )}
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/35 border border-amber-400/30 text-xs font-black text-amber-300 tabular-nums">
              <Coins className="h-3.5 w-3.5 text-amber-400" />
              <span>{formatDigits(gamification.coins, num)}</span>
              <span className="text-[10px] font-bold text-amber-200/80">سکه</span>
            </div>
          </button>
        </div>

        {/* Main Identity Block: Framed Avatar + Name + Title + Level */}
        <div className="flex items-center gap-3.5">
          <FramedAvatar
            avatarId={profile.equippedAvatar}
            frameId={profile.equippedFrame}
            sizeClass={isShowcase ? 'h-20 w-20' : 'h-16 w-16'}
          />

          <div className="min-w-0 flex-1 space-y-1">
            {!isShowcase && editingName ? (
              <form onSubmit={commitName} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="نام خود را وارد کنید..."
                  maxLength={26}
                  autoFocus
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-black/45 border border-white/30 text-sm font-extrabold text-white placeholder:text-white/50 focus:outline-none focus:border-amber-300"
                />
                <button
                  type="submit"
                  aria-label="ذخیره نام"
                  className="h-8 w-8 rounded-lg bg-emerald-500 text-white flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-1.5 min-w-0">
                <h2
                  className={`${
                    isShowcase ? 'text-xl' : 'text-lg'
                  } font-black text-white tracking-tight truncate`}
                >
                  {profile.displayName}
                </h2>
                {!isShowcase && (
                  <button
                    type="button"
                    onClick={() => {
                      setNameDraft(profile.displayName);
                      setEditingName(true);
                    }}
                    aria-label="ویرایش نام نمایشی"
                    className="h-6 w-6 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/75 hover:text-white shrink-0 cursor-pointer transition-colors"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}

            {/* Equipped Profile Title Badge (Clickable to toggle 50-level titles section) + Military Rank Badge */}
            <div className="flex flex-wrap items-center gap-1.5">
              {!isShowcase && onToggleTitles ? (
                <button
                  type="button"
                  data-tour="profile-ranks-toggle"
                  onClick={onToggleTitles}
                  aria-expanded={titlesExpanded}
                  title="نمایش یا بستن بخش سطوح و لقب‌ها"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-extrabold border cursor-pointer hover:brightness-110 active:scale-[0.98] transition-all"
                  style={{
                    backgroundColor: titleRarity.bg,
                    borderColor: titleRarity.border,
                    color: titleObj.rarity === 'common' ? '#e2e8f0' : titleRarity.color,
                  }}
                >
                  <Sparkles className="h-3 w-3" />
                  <span>{titleObj.titleText ?? titleObj.name}</span>
                  <ChevronDown
                    className={`h-3 w-3 transition-transform duration-200 ${
                      titlesExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              ) : (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-extrabold border"
                  style={{
                    backgroundColor: titleRarity.bg,
                    borderColor: titleRarity.border,
                    color: titleObj.rarity === 'common' ? '#e2e8f0' : titleRarity.color,
                  }}
                >
                  <Sparkles className="h-3 w-3" />
                  <span>{titleObj.titleText ?? titleObj.name}</span>
                </span>
              )}

              {(gamification.bossState?.defeatedHistory?.length ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-[10.5px] font-extrabold text-amber-200 tabular-nums">
                  <Swords className="h-3 w-3 text-amber-300" />
                  <span>
                    {formatDigits(`${gamification.bossState.defeatedHistory.length} باس`, num)}
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* Level Crest */}
          <div
            className={`${
              isShowcase ? 'h-14 w-14' : 'h-12 w-12'
            } rounded-2xl flex flex-col items-center justify-center shrink-0 border border-white/25`}
            style={{background: 'var(--accent-grad)'}}
          >
            <span className="text-[9px] font-bold opacity-90 leading-none">LVL</span>
            <span className="text-xl font-black tabular-nums leading-none mt-0.5">
              {formatDigits(levelInfo.level, num)}
            </span>
          </div>
        </div>

        {/* XP Progress Bar + Next Military Rank Target */}
        <div className="space-y-1.5">
          <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${levelInfo.percent}%`,
                background: 'var(--accent-grad)',
              }}
            />
          </div>
          <div className="flex items-center justify-between text-[10.5px] font-bold text-white/75 tabular-nums gap-2">
            <span dir="ltr" style={{unicodeBidi: 'isolate'}} className="tabular-nums shrink-0">
              {formatDigits(
                `${levelInfo.currentXpInLevel} / ${levelInfo.xpNeededForNext} XP`,
                num
              )}
            </span>
            <span className="truncate">
              {levelInfo.nextLevel && levelInfo.nextLevelTitle
                ? formatDigits(
                    `${levelInfo.xpToNextLevel} XP تا «${levelInfo.nextLevelTitle}» (سطح ${levelInfo.nextLevel})`,
                    num
                  )
                : formatDigits(`سطح ${levelInfo.level} · ${levelInfo.title}`, num)}
            </span>
          </div>
        </div>

        {/* Competitive Stats Strip: Best Streak, Collection, Legendary */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="rounded-xl bg-white/10 border border-white/15 p-2.5 text-center space-y-0.5">
            <div className="inline-flex items-center justify-center gap-1 text-sm font-black text-orange-300 tabular-nums">
              <Flame className="h-3.5 w-3.5 text-orange-400" />
              <span>{formatDigits(`${summary.bestTaskStreak}`, num)}</span>
            </div>
            <div className="text-[10px] font-bold text-white/70">بیشترین استریک</div>
          </div>

          <div className="rounded-xl bg-white/10 border border-white/15 p-2.5 text-center space-y-0.5">
            <div className="inline-flex items-center justify-center gap-1 text-sm font-black text-sky-300 tabular-nums">
              <Trophy className="h-3.5 w-3.5 text-sky-400" />
              <span>
                {formatDigits(`${collectibleOwned.length}/${totalCollectibles}`, num)}
              </span>
            </div>
            <div className="text-[10px] font-bold text-white/70">کلکسیون</div>
          </div>

          <div className="rounded-xl bg-white/10 border border-white/15 p-2.5 text-center space-y-0.5">
            <div className="inline-flex items-center justify-center gap-1 text-sm font-black text-amber-300 tabular-nums">
              <Crown className="h-3.5 w-3.5 text-amber-400" />
              <span>{formatDigits(`${legendaryCount}`, num)}</span>
            </div>
            <div className="text-[10px] font-bold text-white/70">آیتم افسانه‌ای</div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {renderCardBody(false)}

      {/* Fullscreen Clutter-Free Honor Card Showcase for Screenshot Sharing */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {showcaseOpen && (
              <motion.div
                initial={{opacity: 0}}
                animate={{opacity: 1}}
                exit={{opacity: 0}}
                onClick={() => setShowcaseOpen(false)}
                className="fixed inset-0 z-[85] bg-black/85 flex flex-col items-center justify-center p-5 gap-5"
              >
                <motion.div
                  initial={{scale: 0.94, opacity: 0}}
                  animate={{scale: 1, opacity: 1}}
                  exit={{scale: 0.94, opacity: 0}}
                  transition={{duration: 0.18}}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-sm"
                >
                  {renderCardBody(true)}
                </motion.div>

                <div className="flex flex-col items-center gap-2.5">
                  <p className="text-xs font-semibold text-white/65">
                    آماده خروجی تصویری یا اشتراک‌گذاری با دوستان
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleExportJpg()}
                      disabled={exportingJpg}
                      className="h-10 px-5 rounded-xl btn-accent-grad text-xs font-extrabold text-white inline-flex items-center gap-1.5 cursor-pointer shadow-lg disabled:opacity-60"
                    >
                      <Download className="h-4 w-4" />
                      <span>{exportingJpg ? 'در حال ساخت تصویر...' : 'خروجی تصویری'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowcaseOpen(false)}
                      className="h-10 px-5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                      <span>بستن</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
};
