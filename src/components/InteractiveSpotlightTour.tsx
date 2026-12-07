import React, {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {ChevronLeft, ChevronRight, Compass, Sparkles, X} from 'lucide-react';
import {ActiveTab, NumeralSystem, SPOTLIGHT_TOUR_STORAGE_KEY} from '../types';
import {formatDigits} from '../lib/jalali';
import {registerBackHandler} from '../lib/native';
import welcomeMascotUrl from '../../public/assets/aistudio/image_c6d2d0ce.png';

export {SPOTLIGHT_TOUR_STORAGE_KEY};

export interface TourStep {
  id: string;
  target: string; // matches [data-tour="<target>"]
  tab: ActiveTab;
  subTab?: string;
  sectionLabel: string;
  title: string;
  description: string;
  requiresGamification?: boolean;
  padding?: number;
  radius?: number;
}

export const SPOTLIGHT_TOUR_STEPS: TourStep[] = [
  // ==================== 1. MAIN NAVIGATION (1) ====================
  {
    id: 'bottom-nav',
    target: 'bottom-nav',
    tab: 'today',
    sectionLabel: 'ناوبری اصلی',
    title: 'نوار جابه‌جایی ۶ بخش اصلی روزدار',
    description:
      'از این نوار پایین همیشه با یک لمس بین «برنامه‌ریزی»، «امروز»، «مدیریت»، «رشد و پاداش»، «پیشرفت» و «تنظیمات» جابه‌جا شو. کل برنامه ۱۰۰٪ آفلاین روی دستگاه خودت کار می‌کند.',
    padding: 6,
    radius: 18,
  },

  // ==================== 2. TODAY PAGE & NIGHT REFLECTION (2–16) ====================
  {
    id: 'today-header-date',
    target: 'today-header-date',
    tab: 'today',
    sectionLabel: 'امروز · هدر و تاریخ',
    title: 'تقویم زنده شمسی امروز',
    description:
      'تاریخ کامل روز جاری به تقویم شمسی همیشه در بالای صفحه «امروز» نمایش داده می‌شود تا مسیر روزت شفاف باشد.',
    padding: 6,
    radius: 12,
  },
  {
    id: 'today-focus-btn',
    target: 'today-focus-btn',
    tab: 'today',
    sectionLabel: 'امروز · اتاق تمرکز',
    title: 'تایمر تمرکز عمیق (پومودورو و کرنومتر)',
    description:
      'از اینجا یا آیکون تایمر کنار هر کار وارد جلسه تمرکز با صدای محیطی آفلاین شو؛ دقایق تمرکز روی آمار، هدف و باس ثبت شده و XP و سکه اضافه می‌دهد.',
    padding: 6,
    radius: 12,
  },
  {
    id: 'today-edit-btn',
    target: 'today-edit-btn',
    tab: 'today',
    sectionLabel: 'امروز · ویرایش سریع',
    title: 'ویرایش یا افزودن کار به برنامه امروز',
    description:
      'هر زمان در طول روز برنامه جدیدی پیش آمد، با این دکمه به صفحه برنامه‌ریزی برو، لیست امروز را اصلاح کن و دوباره برگرد.',
    padding: 6,
    radius: 12,
  },
  {
    id: 'today-gamification-bar',
    target: 'today-gamification-bar',
    tab: 'today',
    sectionLabel: 'امروز · سطح و XP',
    title: 'نوار زنده سطح و لقب فعلی شما',
    description:
      'سطح فعلی، لقب افتخاری و میزان پیشرفت XP تا سطح بعدی را همین‌جا ببین و با لمس آن مستقیم وارد پروفایل شو.',
    requiresGamification: true,
    padding: 6,
    radius: 16,
  },
  {
    id: 'today-coins-badge',
    target: 'today-coins-badge',
    tab: 'today',
    sectionLabel: 'امروز · سکه و فروشگاه',
    title: 'کیف سکه و میان‌بر فروشگاه',
    description:
      'با تیک زدن کارها، روتین‌ها و عادت‌ها سکه واقعی می‌گیری. لمس این نشان تو را سریع به بخش رشد و فروشگاه پاداش‌ها می‌برد.',
    requiresGamification: true,
    padding: 6,
    radius: 16,
  },
  {
    id: 'today-progress-hero',
    target: 'today-progress-hero',
    tab: 'today',
    sectionLabel: 'امروز · نوار پیشرفت',
    title: 'نوار پیشرفت تمام‌عرض (قرمز تا سبز) و شمارنده کارها',
    description:
      'کل نیمه بالایی این کارت یک نوار پیشرفت پیوسته است که از سمت چپ پر می‌شود، رنگش از قرمز به سبز تغییر می‌کند و تعداد کارها و درصد انجام‌شده را مستقیماً نمایش می‌دهد.',
    padding: 6,
    radius: 18,
  },
  {
    id: 'today-score-bar',
    target: 'today-score-bar',
    tab: 'today',
    sectionLabel: 'امروز · امتیاز روزانه',
    title: 'نوار زنده امتیاز فعلی روز (حد نصاب ۶۵ از ۱۰۰)',
    description:
      'بر اساس کارهای تکمیل‌شده، روتین‌ها و عملکرد امروز امتیاز تو از ۱۰۰ محاسبه و از چپ پر می‌شود؛ رسیدن به خط ۶۵ به معنای حفظ زنجیره روز موفق است.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'today-tasks-list',
    target: 'today-tasks-list',
    tab: 'today',
    sectionLabel: 'امروز · کارها و سه نما',
    title: 'فهرست کارها، روتین‌ها و سه نمای نمایشی',
    description:
      'تمام کارها، چک‌لیست‌ها، روتین‌ها، چله‌ها و تمرین‌های ورزشی امروز اینجا هستند. با ثبت برنامه می‌توانی بین «نمای لیست»، «خط زمان ۲۴ ساعته» و «ماتریس اولویت آیزنهاور» هم جابه‌جا شوی.',
    padding: 6,
    radius: 18,
  },
  {
    id: 'today-night-reflection',
    target: 'today-night-reflection',
    tab: 'today',
    sectionLabel: 'امروز · جمع‌بندی شبانه',
    title: 'کارت بخش شب و بستن آگاهانه روز',
    description:
      'در پایان روز اینجا حال‌وهوا، دستاوردها، درس‌ها و شکرگزاری‌ات را ثبت کن تا گزارش شبانه در تاریخچه بماند و استریک شبانه تقویت شود.',
    padding: 6,
    radius: 20,
  },
  {
    id: 'night-mood-picker',
    target: 'night-mood-picker',
    tab: 'today',
    sectionLabel: 'بخش شب · وضعیت حال',
    title: 'ثبت امتیاز و ایموجی حال امروز',
    description:
      'از بین ۵ سطح احساسی یکی را انتخاب کن تا روند حال روحی تو در نمودارهای بخش پیشرفت به‌صورت خودکار رسم شود.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'night-bullets-section',
    target: 'night-bullets-section',
    tab: 'today',
    sectionLabel: 'بخش شب · تحلیل روز',
    title: 'نکات مثبت، کاستی‌ها و درس‌های کاربردی',
    description:
      'حداقل ۲ نکته مثبت، ۲ نکته منفی و ۲ درس عملی امروز را بنویس تا ذهنیت رشد و خودشناسی هر شب دقیق‌تر شود.',
    padding: 6,
    radius: 16,
  },
  {
    id: 'night-gratitude-section',
    target: 'night-gratitude-section',
    tab: 'today',
    sectionLabel: 'بخش شب · شکرگزاری',
    title: 'فهرست شکرگزاری روزانه',
    description:
      'حداقل ۳ اتفاق یا نعمت خوب امروزت را ثبت کن تا تمرکز ذهن روی نکات سازنده تثبیت شود و کل تاریخچه‌ات قابل جستجو بماند.',
    padding: 6,
    radius: 16,
  },
  {
    id: 'night-notes-field',
    target: 'night-notes-field',
    tab: 'today',
    sectionLabel: 'بخش شب · یادداشت آزاد',
    title: 'یادداشت آزاد و ثبت خاطره روز',
    description:
      'هر فکر، ایده یا حس مهمی که می‌خواهی در آرشیو این روز بماند بدون محدودیت اینجا بنویس.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'night-voice-note',
    target: 'night-voice-note',
    tab: 'today',
    sectionLabel: 'بخش شب · ویس روزانه',
    title: 'ضبط یادداشت صوتی آفلاین',
    description:
      'اگر حال تایپ کردن نداری، صدای خودت را به‌صورت کاملاً آفلاین ضبط و ذخیره کن تا همراه همین روز در آرشیو بماند.',
    padding: 6,
    radius: 16,
  },
  {
    id: 'night-save-btn',
    target: 'night-save-btn',
    tab: 'today',
    sectionLabel: 'بخش شب · ذخیره و آسیب‌شناسی',
    title: 'ذخیره گزارش شبانه و بررسی موانع',
    description:
      'با زدن این دکمه گزارش ثبت می‌شود و اگر کار تیک‌نخورده‌ای مانده باشد، پنجره آسیب‌شناسی باز می‌شود تا دلیلش را ثبت کنی یا به فردا بفرستی.',
    padding: 6,
    radius: 14,
  },

  // ==================== 3. PLAN PAGE (17–25) ====================
  {
    id: 'plan-date-header',
    target: 'plan-date-header',
    tab: 'plan',
    subTab: 'daily',
    sectionLabel: 'برنامه‌ریزی · هدر صفحه',
    title: 'تقویم شمسی و آمار لحظه‌ای چیدمان روز',
    description:
      'تاریخ روز انتخاب‌شده و تعداد کل کارهایی که تا این لحظه برای آن چیده‌ای همین‌جا نمایش داده می‌شود.',
    padding: 6,
    radius: 18,
  },
  {
    id: 'plan-today-tomorrow-switch',
    target: 'plan-today-tomorrow-switch',
    tab: 'plan',
    subTab: 'daily_tomorrow',
    sectionLabel: 'برنامه‌ریزی · امروز یا فردا',
    title: 'سوییچ برنامه‌ریزی بین «امروز» و «فردا»',
    description:
      'می‌توانی از همین امشب برنامه فردا را بچینی تا صبح فردا هنگام ورود، با یک لمس تمام کارهای پیشنهادی‌ات به لیست امروز منتقل شوند.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'plan-add-task',
    target: 'plan-add-task',
    tab: 'plan',
    subTab: 'daily',
    sectionLabel: 'برنامه‌ریزی · ثبت کار جدید',
    title: 'کادر افزودن کار جدید',
    description:
      'عنوان کار را بنویس، دکمه‌های زیرمجموعه، زمان و جزئیات را در صورت نیاز باز کن و به برنامه روز اضافه کن.',
    padding: 6,
    radius: 18,
  },
  {
    id: 'plan-presets',
    target: 'plan-presets',
    tab: 'plan',
    subTab: 'daily',
    sectionLabel: 'برنامه‌ریزی · قالب آماده',
    title: 'درج سریع از بانک قالب‌های آماده',
    description:
      'کارهای پرتکرار را با یک لمس از قالب‌های ذخیره‌شده انتخاب کن تا عنوان، سختی، مهارت و زیرمجموعه‌هایش فوری درج شوند.',
    padding: 6,
    radius: 12,
  },
  {
    id: 'plan-subtasks-panel',
    target: 'plan-subtasks-panel',
    tab: 'plan',
    subTab: 'daily_subtasks',
    sectionLabel: 'برنامه‌ریزی · زیرمجموعه‌ها',
    title: 'چک‌لیست و تقسیم کار به قدم‌های کوچک',
    description:
      'کارهای بزرگ را به چند مرحله کوچک بشکن تا در صفحه امروز هر مرحله را جداگانه تیک بزنی و درصد پیشرفت دقیق‌تر شود.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'plan-schedule-panel',
    target: 'plan-schedule-panel',
    tab: 'plan',
    subTab: 'daily_schedule',
    sectionLabel: 'برنامه‌ریزی · زمان و اعلان',
    title: 'زمان‌بندی ۲۴ ساعته و یادآور اختصاصی',
    description:
      'ساعت شروع/بازه زمانی کار را بدون پیچیدگی AM/PM تنظیم کن تا در خط زمان نمایش داده شود و قبل از موعد نوتیفیکیشن بگیری.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'plan-details-panel',
    target: 'plan-details-panel',
    tab: 'plan',
    subTab: 'daily_details',
    sectionLabel: 'برنامه‌ریزی · جزئیات حرفه‌ای',
    title: 'اولویت آیزنهاور، سختی، مقاومت ذهنی، مهارت و هدف',
    description:
      'اینجا اولویت کار، درجه سختی، ترس یا مقاومت ذهنی (با ضریب شجاعت XP)، مهارت مرتبط و هدف متصل‌شده را مشخص کن.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'plan-tasks-area',
    target: 'plan-tasks-area',
    tab: 'plan',
    subTab: 'daily',
    sectionLabel: 'برنامه‌ریزی · لیست کارها',
    title: 'مدیریت، مرتب‌سازی و ویرایش کارهای چیده‌شده',
    description:
      'کارهای ثبت‌شده برای امروز (همراه با پیش‌نمایش روتین‌ها و تمرین‌های ورزشی فعال) این پایین لیست می‌شوند و قابل جابه‌جایی یا ویرایش‌اند.',
    padding: 6,
    radius: 18,
  },
  {
    id: 'plan-save-btn',
    target: 'plan-save-btn',
    tab: 'plan',
    subTab: 'daily',
    sectionLabel: 'برنامه‌ریزی · شروع روز',
    title: 'ذخیره نهایی برنامه و ورود به «امروز»',
    description:
      'با زدن این دکمه کارهای امروز ذخیره می‌شوند، یادآورهای بومی زمان‌بندی شده و مستقیم وارد صفحه اجرای روز («امروز») می‌شوی.',
    padding: 6,
    radius: 18,
  },

  // ==================== 4. MANAGEMENT HUB — ALL 14 TABS (26–41) ====================
  {
    id: 'hub-tabs-strip',
    target: 'hub-tabs-strip',
    tab: 'hub',
    subTab: 'goals',
    sectionLabel: 'مدیریت · ۱۴ ابزار در یک جا',
    title: 'نوار جامع تب مدیریت',
    description:
      'تمام ابزارهای پایه‌ای زندگی مثل اهداف، مهارت‌ها، روتین‌ها، عادت‌ها، چله‌ها، ورزش، برنامه ماهانه، لیست‌های فیلم/کتاب/دوره و یادداشت آزاد همین‌جا یکپارچه‌اند.',
    padding: 6,
    radius: 16,
  },
  {
    id: 'goals-add-btn',
    target: 'goals-add-btn',
    tab: 'hub',
    subTab: 'goals',
    sectionLabel: 'مدیریت · اهداف',
    title: 'ساخت هدف بلندمدت با شاخص پیشرفت واقعی',
    description:
      'هدف جدید بساز، نوع پیشرفت (مراحل کلیدی، تعداد کار یا دقیقه تمرکز) را مشخص کن و هر کار امروزت را به آن وصل کن تا پیشرفت هدف خودکار پر شود.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'hub-skills-body',
    target: 'hub-skills-body',
    tab: 'hub',
    subTab: 'skills',
    sectionLabel: 'مدیریت · مهارت‌ها',
    title: 'تعریف مهارت‌های شخصی و رشد سطح هر مهارت',
    description:
      'مهارت‌هایی مثل زبان، برنامه‌نویسی، مطالعه یا ورزش را با رنگ و آیکون دلخواه بساز تا هر بار کاری متصل به آن را تیک می‌زنی، سطح آن مهارت بالا برود.',
    padding: 6,
    radius: 16,
  },
  {
    id: 'hub-routines-body',
    target: 'hub-routines-body',
    tab: 'hub',
    subTab: 'routines',
    sectionLabel: 'مدیریت · روتین‌ها',
    title: 'روتین‌های خودکار روزانه و هفتگی',
    description:
      'کارهایی که هر روز یا در روزهای خاصی از هفته تکرار می‌شوند را یک‌بار اینجا تعریف کن تا خودکار در صفحه امروز ظاهر شوند.',
    padding: 6,
    radius: 16,
  },
  {
    id: 'hub-routines-include-toggle',
    target: 'hub-routines-include-toggle',
    tab: 'hub',
    subTab: 'routines',
    sectionLabel: 'مدیریت · تنظیم روتین',
    title: 'محاسبه روتین‌ها در درصد پیشرفت روزانه',
    description:
      'مشخص کن تیک خوردن روتین‌ها روی درصد و نوار پیشرفت صفحه «امروز» اثر بگذارد یا درصد فقط برای کارهای اصلی محاسبه شود.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'hub-habits-body',
    target: 'hub-habits-body',
    tab: 'hub',
    subTab: 'habits',
    sectionLabel: 'مدیریت · عادت‌های لحظه‌ای',
    title: 'عادت‌های دوقطبی (+/-) روی صفحه امروز',
    description:
      'عادت‌های مثبت یا ترک عادت‌های منفی را اینجا بساز. تا وقتی هیچ عادتی نساخته باشی باکس آن در صفحه امروز مخفی است و پس از ساخت، با یک لمس ثبت می‌شوند.',
    padding: 6,
    radius: 16,
  },
  {
    id: 'hub-chelle-body',
    target: 'hub-chelle-body',
    tab: 'hub',
    subTab: 'chelle',
    sectionLabel: 'مدیریت · چله و چالش',
    title: 'چله‌ها و چالش‌های انضباطی چندروزه',
    description:
      'چالش‌های ۱۴، ۲۱ یا ۴۰ روزه با هدف مشخص بساز و شمارش روزهای پیاپی آن‌ها را مستقیماً در صفحه امروز دنبال کن.',
    padding: 6,
    radius: 16,
  },
  {
    id: 'hub-presets-body',
    target: 'hub-presets-body',
    tab: 'hub',
    subTab: 'presets',
    sectionLabel: 'مدیریت · قالب‌های آماده',
    title: 'بانک قالب کارهای پرتکرار',
    description:
      'الگوهای کار همراه با اولویت، مهارت، سختی و زیرمجموعه‌ها را اینجا ذخیره کن تا در صفحه برنامه‌ریزی فقط با یک لمس وارد روز شوند.',
    padding: 6,
    radius: 16,
  },
  {
    id: 'hub-events-body',
    target: 'hub-events-body',
    tab: 'hub',
    subTab: 'events',
    sectionLabel: 'مدیریت · رویدادها',
    title: 'روزشمار رویدادها، تاریخ‌ها و نوتیفیکیشن دائمی',
    description:
      'تاریخ آزمون‌ها، تولدها و مهلت‌های مهم را ثبت کن تا روزهای باقیمانده روی صفحه امروز و در نوار اعلان نمایش داده شود.',
    padding: 6,
    radius: 16,
  },
  {
    id: 'hub-workouts-body',
    target: 'hub-workouts-body',
    tab: 'hub',
    subTab: 'workouts',
    sectionLabel: 'مدیریت · برنامه ورزشی',
    title: 'برنامه‌های تمرینی و ست‌های ورزشی',
    description:
      'برنامه‌های بدنسازی یا تمرین خانگی را با جزئیات حرکات، ست‌ها و روزهای هفته تعریف کن تا روز تمرین در صفحه امروز تیک‌خور شوند.',
    padding: 6,
    radius: 16,
  },
  {
    id: 'hub-monthly-plan-body',
    target: 'hub-monthly-plan-body',
    tab: 'hub',
    subTab: 'monthly_plan',
    sectionLabel: 'مدیریت · برنامه ماهانه',
    title: 'چشم‌انداز و کارهای کلیدی هر ماه شمسی',
    description:
      'اهداف و اولویت‌های کلی هر ماه سال را جداگانه بنویس و بدون شلوغ کردن لیست روزانه پیگیری کن.',
    padding: 6,
    radius: 16,
  },
  {
    id: 'hub-media-watchlist',
    target: 'hub-media-watchlist',
    tab: 'hub',
    subTab: 'watchlist',
    sectionLabel: 'مدیریت · فیلم و سریال',
    title: 'لیست تماشا (فیلم، سریال و مستند)',
    description:
      'آثاری که می‌خواهی ببینی، در حال تماشایی یا تمام کرده‌ای را با یادداشت و امتیاز شخصی دسته‌بندی کن.',
    padding: 6,
    radius: 16,
  },
  {
    id: 'hub-media-listenlist',
    target: 'hub-media-listenlist',
    tab: 'hub',
    subTab: 'listenlist',
    sectionLabel: 'مدیریت · پادکست و صوتی',
    title: 'لیست شنیدن (پادکست و کتاب صوتی)',
    description:
      'پادکست‌ها و کتاب‌های صوتی محبوبت را فهرست کن و وضعیت شنیدن هر قسمت را ثبت نگه دار.',
    padding: 6,
    radius: 16,
  },
  {
    id: 'hub-media-readlist',
    target: 'hub-media-readlist',
    tab: 'hub',
    subTab: 'readlist',
    sectionLabel: 'مدیریت · کتاب و مطالعه',
    title: 'لیست مطالعه (کتاب و مقاله)',
    description:
      'کتاب‌هایی که قصد خواندن داری یا در حال مطالعه‌ای را با پیشرفت صفحات و نکات کلیدی ثبت کن.',
    padding: 6,
    radius: 16,
  },
  {
    id: 'hub-media-courses',
    target: 'hub-media-courses',
    tab: 'hub',
    subTab: 'courses',
    sectionLabel: 'مدیریت · دوره‌های آموزشی',
    title: 'پیگیری دوره‌های آموزشی و جلسات',
    description:
      'دوره‌های یادگیری، تعداد جلسات دیده‌شده و درصد پیشرفت هر دوره را دقیق مدیریت کن.',
    padding: 6,
    radius: 16,
  },
  {
    id: 'hub-freenotes-body',
    target: 'hub-freenotes-body',
    tab: 'hub',
    subTab: 'freenotes',
    sectionLabel: 'مدیریت · یادداشت آزاد',
    title: 'دفترچه یادداشت‌های سریع و ایده‌ها',
    description:
      'فضایی آرام و همیشه در دسترس برای ایده‌ها، فهرست خرید یا نوشته‌هایی که به تاریخ خاصی وابسته نیستند.',
    padding: 6,
    radius: 16,
  },

  // ==================== 5. GROWTH & REWARDS TAB (42–57) ====================
  {
    id: 'growth-subtabs-strip',
    target: 'growth-subtabs-strip',
    tab: 'growth',
    subTab: 'profile',
    sectionLabel: 'رشد و پاداش · زیربخش‌ها',
    title: 'سه بخش پروفایل، فروشگاه و تالار دستاوردها',
    description:
      'در تب «رشد و پاداش» هویت و کلکسیونت، فروشگاه آیتم‌ها و پاداش‌های شخصی، و فهرست ۱۰۰ دستاورد برنامه قرار دارند.',
    requiresGamification: true,
    padding: 6,
    radius: 16,
  },
  {
    id: 'growth-profile-card',
    target: 'growth-profile-card',
    tab: 'growth',
    subTab: 'profile',
    sectionLabel: 'رشد و پاداش · پروفایل',
    title: 'کارت هویت، آواتار، قاب و سطح کل',
    description:
      'نمایش سطح فعلی (بدون محدودیت سقف)، لقب خودکار، آواتار، قاب، بنر، موجودی سکه و خلاصه آمار افتخاراتت.',
    requiresGamification: true,
    padding: 6,
    radius: 20,
  },
  {
    id: 'growth-honor-card-btn',
    target: 'growth-honor-card-btn',
    tab: 'growth',
    subTab: 'profile',
    sectionLabel: 'رشد و پاداش · کارت افتخار',
    title: 'نمایش تمام‌صفحه کارت افتخار من',
    description:
      'با این دکمه کارت افتخار شیک خودت را تمام‌صفحه باز کن تا به‌صورت آفلاین اسکرین‌شات بگیری و پیشرفتت را به اشتراک بگذاری.',
    requiresGamification: true,
    padding: 6,
    radius: 12,
  },
  {
    id: 'profile-ranks-roadmap',
    target: 'profile-ranks-roadmap',
    tab: 'growth',
    subTab: 'profile_ranks',
    sectionLabel: 'رشد و پاداش · سطوح و لقب‌ها',
    title: 'نقشه لقب‌های XP و ارتقای نامحدود سطح',
    description:
      '۵۰ لقب اختصاصی با بالا رفتن سطح خودکار باز و قابل تجهیز می‌شوند و پس از سطح ۵۰ هم ارتقای سطح کاربر بدون محدودیت ادامه پیدا می‌کند.',
    requiresGamification: true,
    padding: 6,
    radius: 16,
  },
  {
    id: 'profile-owned-assets',
    target: 'profile-owned-assets',
    tab: 'growth',
    subTab: 'profile',
    sectionLabel: 'رشد و پاداش · دارایی‌ها',
    title: 'انبار و تجهیز دارایی‌های بازشده',
    description:
      'هر آواتار، قاب، کارت، لقب، تم، بنر یا افکتی که آزاد کرده یا خریده‌ای اینجا دسته‌بندی شده و با یک لمس تجهیز می‌شود.',
    requiresGamification: true,
    padding: 6,
    radius: 18,
  },
  {
    id: 'shop-category-grid',
    target: 'shop-category-grid',
    tab: 'growth',
    subTab: 'shop',
    sectionLabel: 'فروشگاه · دسته‌بندی‌ها',
    title: '۸ بخش فروشگاه کلکسیونی و صندوق‌ها',
    description:
      'از اینجا بین صندوق‌های شانس، آواتار، قاب، کلکسیون کارت‌ها، تم ویژه، بنر، افکت و پاداش‌های شخصی دنیای واقعی جابه‌جا شو.',
    requiresGamification: true,
    padding: 6,
    radius: 16,
  },
  {
    id: 'shop-crates-panel',
    target: 'shop-crates-panel',
    tab: 'growth',
    subTab: 'shop_crates',
    sectionLabel: 'فروشگاه · صندوق تجهیزات',
    title: 'صندوق‌های تجهیزات با درصد شانس شفاف',
    description:
      'با باز کردن صندوق‌ها آیتم‌های کمیاب، حماسی یا افسانه‌ای بگیر؛ اگر آیتم تکراری بیفتد ۴۵٪ سکه آن به حسابت برمی‌گردد.',
    requiresGamification: true,
    padding: 6,
    radius: 18,
  },
  {
    id: 'shop-card-btn',
    target: 'shop-card-btn',
    tab: 'growth',
    subTab: 'shop',
    sectionLabel: 'فروشگاه · کلکسیون کارت‌ها',
    title: 'آلبوم ۱۴۸ کارت کلکسیونی در ۱۵ مجموعه',
    description:
      'لمس این دکمه صفحه کامل کارت‌های کمیاب و افسانه‌ای را باز می‌کند؛ با باز کردن صندوقچه‌های کارت و تکمیل هر مجموعه جایزه ویژه بگیر.',
    requiresGamification: true,
    padding: 6,
    radius: 12,
  },
  {
    id: 'shop-avatars-panel',
    target: 'shop-avatars-panel',
    tab: 'growth',
    subTab: 'shop_avatar',
    sectionLabel: 'فروشگاه · آواتارها',
    title: 'خرید مستقیم آواتارهای اختصاصی',
    description:
      'می‌توانی بدون تکیه به شانس صندوق، آواتار دلخواهت را با زوم کردن و بررسی جزئیات مستقیم بخری و روی پروفایل بگذاری.',
    requiresGamification: true,
    padding: 6,
    radius: 16,
  },
  {
    id: 'shop-frames-panel',
    target: 'shop-frames-panel',
    tab: 'growth',
    subTab: 'shop_frame',
    sectionLabel: 'فروشگاه · قاب‌ها',
    title: 'قاب‌های زینتی دور آواتار پروفایل',
    description:
      'قاب‌های متنوع از معمولی تا افسانه‌ای دور تصویر پروفایل و کارت افتخارت جلوه‌ای متمایز می‌سازند.',
    requiresGamification: true,
    padding: 6,
    radius: 16,
  },
  {
    id: 'shop-themes-panel',
    target: 'shop-themes-panel',
    tab: 'growth',
    subTab: 'shop_theme',
    sectionLabel: 'فروشگاه · تم‌های پرستیژ',
    title: 'تم‌های رنگی ویژه کل رابط کاربری',
    description:
      'پس از باز کردن هر تم پرستیژ، رنگ‌بندی کل برنامه و بخش شب با آن هماهنگ شده و در تنظیمات ظاهر هم همیشه در دسترس است.',
    requiresGamification: true,
    padding: 6,
    radius: 16,
  },
  {
    id: 'shop-banners-panel',
    target: 'shop-banners-panel',
    tab: 'growth',
    subTab: 'shop_banner',
    sectionLabel: 'فروشگاه · بنرها',
    title: 'بنرهای پس‌زمینه کارت پروفایل',
    description:
      'پس‌زمینه کارت افتخارت را با بنرهای هنری مختلف شخصی‌سازی کن تا کارت تو ظاهری منحصربه‌فرد داشته باشد.',
    requiresGamification: true,
    padding: 6,
    radius: 16,
  },
  {
    id: 'shop-effects-panel',
    target: 'shop-effects-panel',
    tab: 'growth',
    subTab: 'shop_effect',
    sectionLabel: 'فروشگاه · افکت‌ها',
    title: 'افکت‌های جشن تیک زدن و تکمیل ۱۰۰٪ روز',
    description:
      'جلوه ذرات و انیمیشن شادی هنگام تکمیل کل کارهای روز را اینجا انتخاب کن و هر وقت خواستی تغییرش بده.',
    requiresGamification: true,
    padding: 6,
    radius: 16,
  },
  {
    id: 'shop-custom-panel',
    target: 'shop-custom-panel',
    tab: 'growth',
    subTab: 'shop_custom',
    sectionLabel: 'فروشگاه · پاداش واقعی',
    title: 'فروشگاه پاداش‌های شخصی دنیای واقعی',
    description:
      'تفریح‌ها یا هدیه‌های دلخواهت مثل فیلم، کافه یا خرید کتاب را با قیمت سکه تعریف کن و پس از تلاش واقعی، خودت را تشویق کن.',
    requiresGamification: true,
    padding: 6,
    radius: 16,
  },
  {
    id: 'growth-achievements-summary',
    target: 'growth-achievements-summary',
    tab: 'growth',
    subTab: 'achievements',
    sectionLabel: 'رشد و پاداش · دستاوردها',
    title: 'تالار ۱۰۰ دستاورد خودکار + دستاورد شخصی',
    description:
      '۱۰۰ نشان در ۹ دسته مختلف با رسیدن به هر هدف خودکار آزاد شده و XP/سکه می‌دهند؛ با دکمه کنار عنوان می‌توانی نقطه عطف شخصی هم بسازی.',
    requiresGamification: true,
    padding: 6,
    radius: 16,
  },

  // ==================== 6. PROGRESS, BOSSES, ANALYTICS & OBSTACLES (58–72) ====================
  {
    id: 'progress-subtabs-strip',
    target: 'progress-subtabs-strip',
    tab: 'progress',
    subTab: 'boss',
    sectionLabel: 'پیشرفت · زیربخش‌ها',
    title: 'نبرد باس، آمار و تاریخچه، و آسیب‌شناسی موانع',
    description:
      'تب «پیشرفت» گزارش عملکرد واقعی تو را در قالب نبرد با باس‌ها، نمودارها، تقویم حرارتی، آرشیو روزها و تحلیل موانع نشان می‌دهد.',
    padding: 6,
    radius: 16,
  },
  {
    id: 'growth-boss-quest',
    target: 'growth-boss-quest',
    tab: 'progress',
    subTab: 'boss',
    sectionLabel: 'پیشرفت · میدان باس‌ها',
    title: 'سیستم نبرد هم‌زمان و تمام‌آفلاین با ۶ باس',
    description:
      'همه فعالیت‌های واقعی تو تبدیل به دمیج مستقیم می‌شوند؛ خلاصه کل ضربه‌ها و تعداد پیروزی‌هایت در بالای میدان دیده می‌شود.',
    requiresGamification: true,
    padding: 6,
    radius: 18,
  },
  {
    id: 'boss-cards-grid',
    target: 'boss-cards-grid',
    tab: 'progress',
    subTab: 'boss',
    sectionLabel: 'پیشرفت · ۶ باس هم‌زمان',
    title: '۶ باس تخصصی (کار، روتین، عادت، تمرکز، شبانه و ۱۰۰٪)',
    description:
      'هر حوزه یک باس مجزا دارد! با شکست دادن هر باس، سطح آن بالاتر می‌رود و جایزه بزرگ سکه و XP دریافت می‌کنی.',
    requiresGamification: true,
    padding: 6,
    radius: 18,
  },
  {
    id: 'stats-accordion-index',
    target: 'stats-accordion-index',
    tab: 'progress',
    subTab: 'stats',
    sectionLabel: 'پیشرفت · منوی آمار',
    title: 'بخش‌بندی منظم نمودارها و تحلیل‌ها',
    description:
      'تمام بخش‌های آماری مثل منوی تنظیمات اینجا دسته‌بندی شده‌اند؛ با لمس هر بخش فقط همان تحلیل باز می‌شود و تاریخچه روزها در تب مجزاست.',
    padding: 6,
    radius: 16,
  },
  {
    id: 'growth-stats-charts',
    target: 'growth-stats-charts',
    tab: 'progress',
    subTab: 'stats_heatmap',
    sectionLabel: 'پیشرفت · استریک و تمرکز',
    title: 'شاخص‌های استریک کارها، شبانه و مجموع تمرکز',
    description:
      'تعداد روزهای پیوسته موفقیت، زنجیره گزارش‌های شبانه و مجموع زمان تمرکز عمیقت را در یک نگاه ببین.',
    padding: 6,
    radius: 16,
  },
  {
    id: 'stats-heatmap',
    target: 'stats-heatmap',
    tab: 'progress',
    subTab: 'stats_heatmap',
    sectionLabel: 'پیشرفت · تقویم حرارتی',
    title: 'نقشه حرارتی ماهانه امتیازها در تقویم شمسی',
    description:
      'رنگ هر روز میزان امتیاز تو در آن روز شمسی را نشان می‌دهد و با لمس هر خانه می‌توانی جزئیات همان روز را بررسی کنی.',
    padding: 6,
    radius: 18,
  },
  {
    id: 'stats-wheel-review',
    target: 'stats-wheel-review',
    tab: 'progress',
    subTab: 'stats_wheel_review',
    sectionLabel: 'پیشرفت · چرخ زندگی',
    title: 'ارزیابی ماهانه چرخ زندگی (۸ بُعد زندگی)',
    description:
      'در پایان هر ماه شمسی تعادل سلامت، کار، یادگیری، روابط و آرامشت را امتیازدهی کن و روند ماه به ماهش را مقایسه کن.',
    padding: 6,
    radius: 18,
  },
  {
    id: 'stats-domain-comparison',
    target: 'stats-domain-comparison',
    tab: 'progress',
    subTab: 'stats_domain_comparison',
    sectionLabel: 'پیشرفت · مقایسه ماهانه',
    title: 'نمودار مقایسه عملکرد ماه جاری با ماه قبل',
    description:
      'پیشرفت خودت در کارها، روتین‌ها، عادت‌ها، چله‌ها و دقایق تمرکز را نسبت به ماه گذشته به‌صورت ستونی مقایسه کن.',
    padding: 6,
    radius: 18,
  },
  {
    id: 'stats-completion-chart',
    target: 'stats-completion-chart',
    tab: 'progress',
    subTab: 'stats_completion_chart',
    sectionLabel: 'پیشرفت · روند تکمیل',
    title: 'نمودار درصد انجام کارها (۷ یا ۳۰ روزه)',
    description:
      'ثبات و نوسان عملکردت را در بازه هفتگی یا ماهانه دنبال کن تا روزهای اوج و افت برایت روشن شود.',
    padding: 6,
    radius: 18,
  },
  {
    id: 'stats-mood-chart',
    target: 'stats-mood-chart',
    tab: 'progress',
    subTab: 'stats_mood_chart',
    sectionLabel: 'پیشرفت · روند روحیه',
    title: 'نمودار حال و امتیاز روزانه',
    description:
      'امتیازهایی که هر شب در بخش جمع‌بندی شبانه ثبت می‌کنی اینجا به شکل نمودار پیوسته نمایش داده می‌شوند.',
    padding: 6,
    radius: 18,
  },
  {
    id: 'stats-focus-chart',
    target: 'stats-focus-chart',
    tab: 'progress',
    subTab: 'stats_focus_chart',
    sectionLabel: 'پیشرفت · دقایق تمرکز',
    title: 'نمودار میله‌ای دقایق تمرکز هفته اخیر',
    description:
      'ببین در کدام روزهای هفته بیشترین عمق تمرکز را از طریق تایمر پومودورو و کرنومتر داشته‌ای.',
    padding: 6,
    radius: 18,
  },
  {
    id: 'history-search-bar',
    target: 'history-search-bar',
    tab: 'progress',
    subTab: 'history',
    sectionLabel: 'پیشرفت · جستجوی تاریخچه',
    title: 'جستجوی هوشمند در تمام روزهای گذشته',
    description:
      'کافیه کلمه‌ای از یک کار، روتین، عادت، یادداشت یا شکرگزاری را بنویسی تا بلافاصله در بین کل روزهای آرشیوشده پیدایش کند.',
    padding: 6,
    radius: 16,
  },
  {
    id: 'history-days-list',
    target: 'history-days-list',
    tab: 'progress',
    subTab: 'history',
    sectionLabel: 'پیشرفت · آرشیو روزها',
    title: 'مرور جزئیات کامل روزهای ثبت‌شده',
    description:
      'هر روز با تاریخ شمسی، درصد انجام، امتیاز، حال‌وهوا، گزارش شبانه و فایل صوتی‌اش برای همیشه اینجا نگهداری می‌شود.',
    padding: 6,
    radius: 18,
  },
  {
    id: 'growth-obstacles-view',
    target: 'growth-obstacles-view',
    tab: 'progress',
    subTab: 'obstacles',
    sectionLabel: 'پیشرفت · فیلتر موانع',
    title: 'آسیب‌شناسی و فیلتر دلایل انجام نشدن کارها',
    description:
      'دلایل تاخیر یا لغو کارها را بر اساس بازه زمانی، نوع (کار یا روتین)، مهارت یا هدف مشخص فیلتر کن تا ریشه مشکل دقیق پیدا شود.',
    padding: 6,
    radius: 18,
  },
  {
    id: 'obstacles-analysis-body',
    target: 'obstacles-analysis-body',
    tab: 'progress',
    subTab: 'obstacles',
    sectionLabel: 'پیشرفت · تحلیل هوشمند',
    title: 'رتبه‌بندی پرتکرارترین موانع و راهکار آفلاین',
    description:
      'پس از ثبت دلایل در گزارش شبانه، اینجا نمودار موانع تکراری همراه با تحلیل و پیشنهاد عملی اختصاصی به تو نمایش داده می‌شود.',
    padding: 6,
    radius: 18,
  },

  // ==================== 7. SETTINGS INDEX & ALL 6 SUB-PAGES (73–90 -> exact 89 steps) ====================
  {
    id: 'settings-index',
    target: 'settings-index',
    tab: 'settings',
    subTab: 'index',
    sectionLabel: 'تنظیمات · منوی اصلی',
    title: '۶ زیربخش منظم و مستقل در تنظیمات',
    description:
      'تنظیمات در ۶ صفحه تمیز شامل برنامه و روز منطقی، یادآوری‌ها، گیمیفیکیشن، مربی هوشمند، ظاهر و عملکرد، و پشتیبان‌گیری و قفل امنیتی دسته‌بندی شده است.',
    padding: 6,
    radius: 18,
  },
  {
    id: 'settings-logical-day',
    target: 'settings-logical-day',
    tab: 'settings',
    subTab: 'schedule',
    sectionLabel: 'تنظیمات · روز منطقی',
    title: 'تنظیم ساعت شروع روز جدید (۰۰:۰۰ تا ۰۶:۰۰)',
    description:
      'اگر شب‌ها تا دیر وقت کار می‌کنی، با تنظیم مثلاً ساعت ۰۳:۰۰ کارهای بعد از نیمه‌شب به حساب همان روز محسوب شده و استریک نمی‌شکند.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'settings-manual-date',
    target: 'settings-manual-date',
    tab: 'settings',
    subTab: 'schedule',
    sectionLabel: 'تنظیمات · تاریخ فعال',
    title: 'هماهنگی خودکار یا تنظیم دستی تاریخ شمسی',
    description:
      'به‌طور پیش‌فرض با ساعت سیستم هماهنگ است، اما در صورت نیاز می‌توانی تاریخ فعال برنامه را چند روز جلو یا عقب ببری.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'settings-weekly-offdays',
    target: 'settings-weekly-offdays',
    tab: 'settings',
    subTab: 'schedule',
    sectionLabel: 'تنظیمات · روزهای تعطیل',
    title: 'روزهای تعطیل هفتگی (محافظ استریک و باس)',
    description:
      'روزهای استراحت هفته‌ات را انتخاب کن تا بدون مصرف سهمیه فریز، استریک‌ها و سپر باس در آن روزها در امان بمانند.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'settings-streak-freeze',
    target: 'settings-streak-freeze',
    tab: 'settings',
    subTab: 'schedule',
    sectionLabel: 'تنظیمات · حالت استراحت',
    title: 'فریز استریک امروز با سهمیه ماهانه',
    description:
      'در روزهای سفر، بیماری یا استراحت اضطراری با یک لمس حالت فریز را روشن کن تا زنجیره روزهای پیوسته‌ات حفظ شود.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'settings-carry-focus',
    target: 'settings-carry-focus',
    tab: 'settings',
    subTab: 'schedule',
    sectionLabel: 'تنظیمات · انتقال و پومودورو',
    title: 'انتقال خودکار کارهای دیروز و تنظیمات تایمر تمرکز',
    description:
      'انتقال خودکار کارهای ناتمام دیروز به امروز و مدت‌زمان پیش‌فرض جلسات تمرکز و استراحت پومودورو را اینجا تنظیم کن.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'reminders-custom-section',
    target: 'reminders-custom-section',
    tab: 'settings',
    subTab: 'notifications',
    sectionLabel: 'تنظیمات · یادآور سفارشی',
    title: 'ساخت یادآورهای دائمی، زمان‌دار و پیش‌هشدار',
    description:
      'یادآورهایی با متن دلخواه، تکرار روزانه/هفتگی یا فعال‌سازی خودکار از چند روز قبل از یک تاریخ مشخص بساز.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'reminders-perm-tray-mode',
    target: 'reminders-perm-tray-mode',
    tab: 'settings',
    subTab: 'notifications',
    sectionLabel: 'تنظیمات · نوتیف دائمی',
    title: 'انتخاب شیوه نمایش اعلان‌های دائمی',
    description:
      'انتخاب کن یادآورهای مهم فقط در کارت بالای صفحه «امروز»، در نوار اعلان گوشی یا در هر دو جا ثابت بمانند.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'reminders-lead-time',
    target: 'reminders-lead-time',
    tab: 'settings',
    subTab: 'notifications',
    sectionLabel: 'تنظیمات · زمان پیش‌فرض اعلان',
    title: 'چند دقیقه پیش از کار نوتیفیکیشن ارسال شود؟',
    description:
      'بازه پیش‌فرض یادآوری قبل از ساعت شروع کارها (مثلاً ۱۰ یا ۱۵ دقیقه قبل) را یک‌بار تنظیم کن.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'reminders-test-btn',
    target: 'reminders-test-btn',
    tab: 'settings',
    subTab: 'notifications',
    sectionLabel: 'تنظیمات · تست اعلان',
    title: 'بررسی مجوزها و تست فوری یادآور',
    description:
      'وضعیت مجوز اعلان و هشدار دقیق را ببین و با دکمه تست مطمئن شو یادآورهای گوشی به‌درستی کار می‌کنند.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'settings-gamification-card',
    target: 'settings-gamification-card',
    tab: 'settings',
    subTab: 'gamification',
    sectionLabel: 'تنظیمات · گیمیفیکیشن',
    title: 'کنترل کامل روشن یا خاموش بودن سیستم بازی‌وار',
    description:
      'هر زمان بخواهی می‌توانی بخش‌های XP، سکه، فروشگاه و باس را خاموش کنی تا برنامه کاملاً ساده و مینیمال شود.',
    padding: 6,
    radius: 18,
  },
  {
    id: 'settings-ai-coach',
    target: 'settings-ai-coach',
    tab: 'settings',
    subTab: 'ai',
    sectionLabel: 'تنظیمات · مربی هوشمند',
    title: 'تنظیم مربی هوش مصنوعی و کلید API شخصی',
    description:
      'این بخش کاملاً اختیاری است؛ در صورت تمایل می‌توانی پروفایل و کلید API دلخواه خودت را وصل کنی تا راهنمایی برنامه‌ریزی بگیری.',
    padding: 6,
    radius: 18,
  },
  {
    id: 'settings-appearance',
    target: 'settings-appearance',
    tab: 'settings',
    subTab: 'appearance',
    sectionLabel: 'تنظیمات · ظاهر برنامه',
    title: 'حالت روشن، تاریک، مشکی مطلق (AMOLED) و خودکار',
    description:
      'ظاهر روشنایی برنامه را متناسب با نور محیط و سلیقه‌ات تنظیم کن تا کار کردن در شب و روز راحت باشد.',
    padding: 6,
    radius: 18,
  },
  {
    id: 'appearance-accent-themes',
    target: 'appearance-accent-themes',
    tab: 'settings',
    subTab: 'appearance',
    sectionLabel: 'تنظیمات · تم‌های رنگی',
    title: 'انتخاب تم رنگی پایه و تم‌های پرستیژ فروشگاه',
    description:
      'علاوه بر تم آبی رایگان، تمام تم‌های کلکسیونی که در فروشگاه باز کرده‌ای را می‌توانی اینجا فعال کنی.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'appearance-typography-nums',
    target: 'appearance-typography-nums',
    tab: 'settings',
    subTab: 'appearance',
    sectionLabel: 'تنظیمات · قلم، سرعت و صدا',
    title: 'اندازه متن، نوع اعداد، حالت عملکرد سریع، صدا و لرزش',
    description:
      'اندازه فونت، اعداد فارسی یا انگلیسی، حالت کاهش انیمیشن برای بیشترین سرعت موبایل، صدای تیک و لرزش لمسی از اینجا تنظیم می‌شوند.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'backup-export-import',
    target: 'backup-export-import',
    tab: 'settings',
    subTab: 'backup',
    sectionLabel: 'تنظیمات · بکاپ کامل',
    title: 'پشتیبان‌گیری خودکار روزانه، خروجی و بازیابی JSON',
    description:
      'هر روز یک بکاپ خودکار ذخیره می‌شود و هر زمان هم می‌توانی فایل یا متن JSON خروجی بگیری یا به گوشی دیگری منتقل کنی.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'backup-app-lock',
    target: 'backup-app-lock',
    tab: 'settings',
    subTab: 'backup',
    sectionLabel: 'تنظیمات · حریم خصوصی',
    title: 'قفل امنیتی و رمز عبور ۱۰۰٪ آفلاین',
    description:
      'برای محافظت از گزارش‌های شبانه و برنامه‌هایت پین یا رمز عبور محلی با بازیابی آفلاین فعال کن.',
    padding: 6,
    radius: 14,
  },
  {
    id: 'settings-replay-tour',
    target: 'settings-replay-tour',
    tab: 'settings',
    subTab: 'appearance',
    sectionLabel: 'تنظیمات · پایان راهنما',
    title: 'شروع مجدد راهنمای قدم‌به‌قدم در هر زمان',
    description:
      'هر وقت خواستی دوباره این آموزش کامل را مرور کنی فقط همین دکمه را بزن. حالا همه‌چیز را می‌شناسی؛ بزن بریم به صفحه «امروز»!',
    padding: 6,
    radius: 16,
  },
];

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
  radius: number;
}

interface InteractiveSpotlightTourProps {
  open: boolean;
  gamificationEnabled: boolean;
  numeralSystem: NumeralSystem;
  performanceMode?: boolean;
  onNavigate: (tab: ActiveTab, subTab?: string) => void;
  onFinish: (completed: boolean) => void;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function parseBorderRadiusPx(el: HTMLElement): number {
  const raw = window.getComputedStyle(el).borderRadius;
  if (!raw) return 0;
  const val = parseFloat(raw);
  return Number.isFinite(val) && val > 0 ? val : 0;
}

function computeTargetBorderRadius(
  el: HTMLElement,
  pad: number,
  fallback: number
): number {
  let base = parseBorderRadiusPx(el);
  if (base <= 0 && el.firstElementChild instanceof HTMLElement) {
    base = parseBorderRadiusPx(el.firstElementChild);
  }
  if (base <= 0) return fallback;
  if (base >= 999) return 9999;
  return Math.round(base + pad);
}

export const InteractiveSpotlightTour: React.FC<InteractiveSpotlightTourProps> = ({
  open,
  gamificationEnabled,
  numeralSystem,
  performanceMode = false,
  onNavigate,
  onFinish,
}) => {
  const steps = useMemo(
    () =>
      SPOTLIGHT_TOUR_STEPS.filter(
        (s) => !s.requiresGamification || gamificationEnabled
      ),
    [gamificationEnabled]
  );

  const [showIntro, setShowIntro] = useState(true);
  const [stepIndex, setStepIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [spotRect, setSpotRect] = useState<SpotlightRect | null>(null);
  const [isInstantSync, setIsInstantSync] = useState(false);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 390,
    h: typeof window !== 'undefined' ? window.innerHeight : 844,
  }));
  const [tooltipSize, setTooltipSize] = useState({width: 328, height: 220});

  const overlayRef = useRef<HTMLDivElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const activeElRef = useRef<HTMLElement | null>(null);
  const scrollIdleTimerRef = useRef<number | null>(null);

  // Reset to welcome intro & first step whenever tour opens
  useEffect(() => {
    if (open) {
      setShowIntro(true);
      setStepIndex(0);
      setDirection(1);
    } else {
      setSpotRect(null);
      activeElRef.current = null;
    }
  }, [open]);

  // Register Android hardware Back button to close tour cleanly
  useEffect(() => {
    if (!open) return;
    return registerBackHandler(() => {
      onFinish(false);
    });
  }, [open, onFinish]);

  // Keyboard navigation (Escape / Arrows)
  const step = steps[clamp(stepIndex, 0, Math.max(0, steps.length - 1))];
  const isFirst = stepIndex <= 0;
  const isLast = stepIndex >= steps.length - 1;

  const goNext = useCallback(() => {
    if (stepIndex >= steps.length - 1) {
      onFinish(true);
      return;
    }
    setDirection(1);
    setStepIndex((i) => Math.min(steps.length - 1, i + 1));
  }, [stepIndex, steps.length, onFinish]);

  const goPrev = useCallback(() => {
    if (stepIndex <= 0) return;
    setDirection(-1);
    setStepIndex((i) => Math.max(0, i - 1));
  }, [stepIndex]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onFinish(false);
      } else if (showIntro && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        setShowIntro(false);
      } else if (!showIntro) {
        if (e.key === 'ArrowLeft') goNext(); // RTL: Left arrow = forward
        else if (e.key === 'ArrowRight') goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, showIntro, goNext, goPrev, onFinish]);

  // Read actual rendered overlay dimensions (excludes any RTL left-side scrollbar)
  const syncOverlayViewport = useCallback(() => {
    const overlayEl = overlayRef.current;
    if (overlayEl) {
      const r = overlayEl.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setViewport((prev) =>
          Math.abs(prev.w - r.width) < 0.5 && Math.abs(prev.h - r.height) < 0.5
            ? prev
            : {w: r.width, h: r.height}
        );
        return;
      }
    }
    const w = window.innerWidth;
    const h = window.innerHeight;
    setViewport((prev) =>
      Math.abs(prev.w - w) < 0.5 && Math.abs(prev.h - h) < 0.5 ? prev : {w, h}
    );
  }, []);

  // Measure target element strictly relative to overlayRef's bounding box (guarantees equal padding on all 4 sides in RTL & LTR)
  const measureElement = useCallback(
    (el: HTMLElement, curStep: TourStep): SpotlightRect | null => {
      if (!el.isConnected) return null;
      const targetRect = el.getBoundingClientRect();
      if (targetRect.width <= 0 || targetRect.height <= 0) return null;

      const overlayEl = overlayRef.current;
      const overlayRect = overlayEl
        ? overlayEl.getBoundingClientRect()
        : {
            left: 0,
            top: 0,
            width: window.innerWidth,
            height: window.innerHeight,
          };

      const pad = curStep.padding ?? 6;
      const left = targetRect.left - overlayRect.left - pad;
      const top = targetRect.top - overlayRect.top - pad;
      const width = targetRect.width + pad * 2;
      const height = targetRect.height + pad * 2;
      const radius = computeTargetBorderRadius(el, pad, curStep.radius ?? 16);

      return {
        left,
        top,
        width,
        height,
        radius,
      };
    },
    []
  );

  // Commit measured rect only when coordinates meaningfully change (>= 0.25px)
  const commitSpotRect = useCallback((next: SpotlightRect | null) => {
    if (!next) return;
    setSpotRect((prev) => {
      if (
        prev &&
        Math.abs(prev.top - next.top) < 0.25 &&
        Math.abs(prev.left - next.left) < 0.25 &&
        Math.abs(prev.width - next.width) < 0.25 &&
        Math.abs(prev.height - next.height) < 0.25 &&
        prev.radius === next.radius
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  // Navigate to step's tab/subTab, wait up to 500ms for target mount, smooth-scroll,
  // track continuously via RAF for >=750ms until scroll & layout fully settle, and watch via ResizeObserver.
  useEffect(() => {
    if (!open || showIntro || !step) return;

    let cancelled = false;
    let rafPollId = 0;
    let settleRafId = 0;
    let skipTimerId: number | null = null;
    let resizeObserver: ResizeObserver | null = null;
    activeElRef.current = null;

    // 1. Trigger tab + sub-tab switch
    onNavigate(step.tab, step.subTab);

    const startedAt = performance.now();
    const MAX_WAIT_MS = 900;
    const MIN_TRACK_MS = 750;
    const MAX_TRACK_MS = 1250;

    const queryTarget = (): HTMLElement | null => {
      const candidate = document.querySelector(
        `[data-tour="${step.target}"]`
      ) as HTMLElement | null;
      if (!candidate) return null;
      const r = candidate.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return null;
      return candidate;
    };

    const startTrackingTarget = (initialEl: HTMLElement) => {
      activeElRef.current = initialEl;

      // Scroll element smoothly into center of viewport (skip for fixed bars/CTAs)
      const posStyle = window.getComputedStyle(initialEl).position;
      const isFixedAncestor =
        posStyle === 'fixed' || Boolean(initialEl.closest('.fixed'));

      if (!isFixedAncestor) {
        try {
          initialEl.scrollIntoView({
            behavior: performanceMode ? 'auto' : 'smooth',
            block: 'center',
            inline: 'nearest',
          });
        } catch {
          initialEl.scrollIntoView();
        }
      }

      // Remove transition lag during active smooth scroll & settling
      setIsInstantSync(true);
      syncOverlayViewport();

      const firstRect = measureElement(initialEl, step);
      commitSpotRect(firstRect);

      // Attach ResizeObserver to target element, main content container, and overlayRef
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
          if (cancelled) return;
          syncOverlayViewport();
          const liveEl =
            activeElRef.current && activeElRef.current.isConnected
              ? activeElRef.current
              : queryTarget();
          if (liveEl) {
            activeElRef.current = liveEl;
            commitSpotRect(measureElement(liveEl, step));
          }
        });
        resizeObserver.observe(initialEl);
        const mainContainer = document.querySelector('main');
        if (mainContainer && mainContainer !== initialEl) {
          resizeObserver.observe(mainContainer);
        }
        if (overlayRef.current) {
          resizeObserver.observe(overlayRef.current);
        }
      }

      // Continuous per-frame RAF lock-on for at least 750ms (extends up to 1250ms if still moving)
      const trackStart = performance.now();
      let lastMovedAt = trackStart;
      let prevRawTop = initialEl.getBoundingClientRect().top;
      let prevRawLeft = initialEl.getBoundingClientRect().left;

      const trackLoop = () => {
        if (cancelled) return;
        const now = performance.now();
        const liveEl =
          activeElRef.current && activeElRef.current.isConnected
            ? activeElRef.current
            : queryTarget();

        if (liveEl) {
          if (liveEl !== activeElRef.current) {
            activeElRef.current = liveEl;
            resizeObserver?.observe(liveEl);
          }
          const raw = liveEl.getBoundingClientRect();
          if (
            Math.abs(raw.top - prevRawTop) >= 0.5 ||
            Math.abs(raw.left - prevRawLeft) >= 0.5
          ) {
            prevRawTop = raw.top;
            prevRawLeft = raw.left;
            lastMovedAt = now;
          }
          commitSpotRect(measureElement(liveEl, step));
        }

        const elapsed = now - trackStart;
        const recentlyMoved = now - lastMovedAt < 180;
        if (elapsed < MIN_TRACK_MS || (recentlyMoved && elapsed < MAX_TRACK_MS)) {
          settleRafId = window.requestAnimationFrame(trackLoop);
        } else {
          setIsInstantSync(false);
        }
      };

      settleRafId = window.requestAnimationFrame(trackLoop);
    };

    const findAndFocusTarget = () => {
      if (cancelled) return;
      const el = queryTarget();
      if (el) {
        startTrackingTarget(el);
        return;
      }

      // Poll up to 500ms while new tab/sub-tab mounts & lays out
      if (performance.now() - startedAt < MAX_WAIT_MS) {
        rafPollId = window.requestAnimationFrame(findAndFocusTarget);
      } else {
        // Target absent in current state (e.g. empty-state hides view switcher) -> auto-skip cleanly
        skipTimerId = window.setTimeout(() => {
          if (cancelled) return;
          if (direction === 1) {
            if (stepIndex < steps.length - 1) {
              setStepIndex((i) => i + 1);
            } else {
              onFinish(true);
            }
          } else {
            if (stepIndex > 0) {
              setStepIndex((i) => i - 1);
            } else {
              setDirection(1);
              setStepIndex(1);
            }
          }
        }, 40);
      }
    };

    // Wait two frames for React tab/sub-tab commit before querying
    rafPollId = window.requestAnimationFrame(() => {
      rafPollId = window.requestAnimationFrame(findAndFocusTarget);
    });

    return () => {
      cancelled = true;
      if (rafPollId) window.cancelAnimationFrame(rafPollId);
      if (settleRafId) window.cancelAnimationFrame(settleRafId);
      if (skipTimerId !== null) window.clearTimeout(skipTimerId);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, [open, showIntro, step, stepIndex, steps.length, direction, onNavigate, measureElement, commitSpotRect, onFinish]);

  // Keep spotlight & viewport synced on window resize, visualViewport resize, and ANY inner scroll (capture: true)
  useEffect(() => {
    if (!open || showIntro || !step) return;
    let rafId = 0;

    const updateRectNow = () => {
      syncOverlayViewport();
      const liveEl =
        activeElRef.current && activeElRef.current.isConnected
          ? activeElRef.current
          : (document.querySelector(`[data-tour="${step.target}"]`) as HTMLElement | null);
      if (liveEl) {
        activeElRef.current = liveEl;
        commitSpotRect(measureElement(liveEl, step));
      }
    };

    const handleScrollCapture = () => {
      setIsInstantSync(true);
      if (scrollIdleTimerRef.current !== null) {
        window.clearTimeout(scrollIdleTimerRef.current);
      }
      scrollIdleTimerRef.current = window.setTimeout(() => {
        setIsInstantSync(false);
        scrollIdleTimerRef.current = null;
      }, 140);

      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        updateRectNow();
      });
    };

    const handleResize = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        updateRectNow();
      });
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScrollCapture, true);
    window.visualViewport?.addEventListener('resize', handleResize);
    window.visualViewport?.addEventListener('scroll', handleScrollCapture);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (scrollIdleTimerRef.current !== null) {
        window.clearTimeout(scrollIdleTimerRef.current);
        scrollIdleTimerRef.current = null;
      }
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScrollCapture, true);
      window.visualViewport?.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('scroll', handleScrollCapture);
    };
  }, [open, step, measureElement, commitSpotRect, syncOverlayViewport]);

  // Measure overlay viewport and tooltip card dimensions whenever step content changes
  useLayoutEffect(() => {
    if (!open) return;
    syncOverlayViewport();
    if (!tooltipRef.current) return;
    const rect = tooltipRef.current.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setTooltipSize((prev) =>
        Math.abs(prev.width - rect.width) < 0.5 &&
        Math.abs(prev.height - rect.height) < 0.5
          ? prev
          : {width: rect.width, height: rect.height}
      );
    }
  }, [open, stepIndex, viewport.w, syncOverlayViewport]);

  // Compute smart floating tooltip position (above or below target, strictly inside mobile viewport)
  const tooltipLayout = useMemo(() => {
    const margin = 12;
    const gap = 14;
    const cardW = Math.min(340, viewport.w - margin * 2);
    const cardH = tooltipSize.height;

    if (!spotRect) {
      return {
        top: Math.max(margin, (viewport.h - cardH) / 2),
        left: (viewport.w - cardW) / 2,
        width: cardW,
        placement: 'center' as const,
        arrowLeft: cardW / 2,
      };
    }

    const spaceAbove = spotRect.top - margin;
    const spaceBelow = viewport.h - (spotRect.top + spotRect.height) - margin;

    let placement: 'below' | 'above' | 'overlay' = 'below';
    let top: number;

    if (spaceBelow >= cardH + gap) {
      placement = 'below';
      top = spotRect.top + spotRect.height + gap;
    } else if (spaceAbove >= cardH + gap) {
      placement = 'above';
      top = spotRect.top - cardH - gap;
    } else if (spaceBelow >= spaceAbove) {
      placement = 'below';
      top = clamp(spotRect.top + spotRect.height + gap, margin, viewport.h - cardH - margin);
    } else {
      placement = 'above';
      top = clamp(spotRect.top - cardH - gap, margin, viewport.h - cardH - margin);
    }

    const targetCenterX = spotRect.left + spotRect.width / 2;
    const left = clamp(targetCenterX - cardW / 2, margin, viewport.w - cardW - margin);
    const arrowLeft = clamp(targetCenterX - left, 24, cardW - 24);

    return {top, left, width: cardW, placement, arrowLeft};
  }, [spotRect, viewport.w, viewport.h, tooltipSize.height]);

  if (!open || !step || typeof document === 'undefined') return null;

  if (showIntro) {
    return createPortal(
      <div
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-label="خوش‌آمدگویی به روزدار"
        className="fixed inset-0 z-[110] bg-slate-950/84 backdrop-blur-sm flex items-center justify-center p-4"
      >
        <div className="w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto app-card-strong rounded-3xl border border-[var(--border-strong)] shadow-2xl">
          <div
            className="h-1.5 w-full"
            style={{background: 'var(--accent-grad)'}}
          />

          <div className="relative px-5 pt-5 pb-4 text-center overflow-hidden bg-[radial-gradient(circle_at_50%_38%,color-mix(in_srgb,var(--accent)_26%,transparent)_0%,color-mix(in_srgb,var(--accent)_8%,transparent)_46%,transparent_74%)]">
            <button
              type="button"
              onClick={() => onFinish(false)}
              aria-label="رد کردن راهنما"
              className="absolute top-3.5 left-3.5 h-8 w-8 rounded-xl glass-inset flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer z-10"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative mx-auto w-fit pt-1 pb-2">
              {!performanceMode && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-4 rounded-full blur-2xl opacity-55 bg-[radial-gradient(circle,rgba(56,189,248,0.55)_0%,rgba(37,99,235,0.25)_55%,transparent_78%)]"
                />
              )}
              <img
                src={welcomeMascotUrl}
                alt="شخصیت روزدار"
                className={`relative h-40 sm:h-48 w-auto mx-auto object-contain select-none pointer-events-none ${
                  performanceMode ? '' : 'drop-shadow-[0_14px_26px_rgba(37,99,235,0.42)]'
                }`}
              />
            </div>

            <div className="space-y-1">
              <span className="inline-block text-[11px] font-extrabold text-[var(--accent)]">
                راهنمای تعاملی روزدار
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-[var(--text-primary)] leading-tight">
                به روزدار خوش آمدی!
              </h2>
            </div>
          </div>

          <div className="px-5 pb-5 sm:px-6 sm:pb-6 space-y-4">
            <div className="space-y-2.5 text-xs sm:text-[13px] text-[var(--text-secondary)] leading-relaxed">
              <p className="text-center">
                روزدار برای این ساخته شده که برنامه‌ریزی روزانه، پیگیری روتین‌ها، اهداف و تمرکز عمیق تو به یک روال شفاف، بدون حواس‌پرتی و انگیزه‌بخش تبدیل شود.
              </p>
              <div className="p-3.5 rounded-2xl glass-inset border border-[var(--border-subtle)] space-y-1.5 text-[11.5px]">
                <div className="font-extrabold text-[var(--text-primary)]">
                  در این تور کوتاه و کاربردی می‌بینی:
                </div>
                <ul className="space-y-1 text-[var(--text-muted)]">
                  <li>• چطور کارهای امروز را در چند ثانیه بچینی و زمان‌بندی کنی</li>
                  <li>• اتاق تمرکز عمیق، موسیقی آرامش‌بخش و کارکرد نوار پیگیری روز</li>
                  <li>• نحوه کار گزارش شبانه، آزادسازی سکه‌ها و مسیر پیشرفت شخصی</li>
                </ul>
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onFinish(false)}
                className="min-h-[46px] px-4 app-control glass-inset text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
              >
                رد کردن
              </button>
              <button
                type="button"
                onClick={() => setShowIntro(false)}
                className="flex-1 min-h-[46px] px-4 app-control btn-accent-grad text-xs sm:text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Compass className="h-4 w-4 shrink-0" />
                <span>شروع راهنمای قدم‌به‌قدم</span>
              </button>
            </div>
          </div>
        </div>
      </div>,
      document.body
    );
  }

  const progressPct = Math.round(((stepIndex + 1) / steps.length) * 100);

  return createPortal(
    <div
      ref={overlayRef}
      dir="ltr"
      role="dialog"
      aria-modal="true"
      aria-label="راهنمای زنده برنامه"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        margin: 0,
        padding: 0,
        border: 0,
        zIndex: 110,
        overflow: 'hidden',
        pointerEvents: 'none',
        userSelect: 'none',
        boxSizing: 'border-box',
      }}
    >
      {/* 1. Transparent Fullscreen Click Blocker (blocks stray taps outside tooltip; smoothly dims while locating target) */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 1,
          pointerEvents: 'auto',
          backgroundColor: spotRect ? 'transparent' : 'rgba(5, 8, 18, 0.82)',
          transition: 'background-color 150ms ease',
        }}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
      />

      {/* 2. Unified Spotlight Cutout + Dark Backdrop + Glowing Blue Ring positioned strictly relative to overlayRef */}
      {spotRect && (
        <div
          aria-hidden="true"
          dir="ltr"
          style={{
            position: 'absolute',
            top: `${spotRect.top}px`,
            left: `${spotRect.left}px`,
            right: 'auto',
            bottom: 'auto',
            width: `${spotRect.width}px`,
            height: `${spotRect.height}px`,
            borderRadius: `${spotRect.radius}px`,
            boxSizing: 'border-box',
            padding: 0,
            margin: 0,
            transform: 'none',
            backgroundColor: 'transparent',
            border: '2px solid rgba(59, 130, 246, 0.95)',
            boxShadow:
              '0 0 24px 4px rgba(59, 130, 246, 0.65), 0 0 0 9999px rgba(5, 8, 18, 0.82)',
            zIndex: 2,
            pointerEvents: 'none',
            transition: isInstantSync
              ? 'none'
              : 'top 75ms ease-out, left 75ms ease-out, width 75ms ease-out, height 75ms ease-out, border-radius 75ms ease-out',
          }}
        />
      )}

      {/* 3. Smart Floating Tooltip Card positioned strictly relative to overlayRef */}
      <div
        ref={tooltipRef}
        dir="rtl"
        style={{
          position: 'absolute',
          top: `${tooltipLayout.top}px`,
          left: `${tooltipLayout.left}px`,
          right: 'auto',
          bottom: 'auto',
          width: `${tooltipLayout.width}px`,
          zIndex: 5,
          pointerEvents: 'auto',
          transition: isInstantSync ? 'none' : 'top 75ms ease-out, left 75ms ease-out',
        }}
      >
        {/* Pointer Arrow */}
        {spotRect && tooltipLayout.placement === 'below' && (
          <div
            aria-hidden="true"
            className="absolute -top-1.5 h-3 w-3 rotate-45 border-t border-l border-[var(--border-strong)]"
            style={{
              left: tooltipLayout.arrowLeft - 6,
              backgroundColor: 'var(--bg-surface-strong)',
            }}
          />
        )}
        {spotRect && tooltipLayout.placement === 'above' && (
          <div
            aria-hidden="true"
            className="absolute -bottom-1.5 h-3 w-3 rotate-45 border-b border-r border-[var(--border-strong)]"
            style={{
              left: tooltipLayout.arrowLeft - 6,
              backgroundColor: 'var(--bg-surface-strong)',
            }}
          />
        )}

        <div className="app-card-strong rounded-2xl border border-[var(--border-strong)] shadow-2xl overflow-hidden">
          {/* Thin Progress Strip */}
          <div className="h-1 w-full bg-[var(--border-subtle)] overflow-hidden">
            <div
              className="h-full transition-all duration-200"
              style={{width: `${progressPct}%`, background: 'var(--accent-grad)'}}
            />
          </div>

          <div className="p-4 space-y-3">
            {/* Top Row: Step Counter + Section Tag + Close/Skip */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] text-[10.5px] font-black tabular-nums shrink-0">
                  <Compass className="h-3 w-3" />
                  <span>
                    {formatDigits(`قدم ${stepIndex + 1} از ${steps.length}`, numeralSystem)}
                  </span>
                </span>
                <span className="text-[10.5px] font-bold text-[var(--text-muted)] truncate">
                  {step.sectionLabel}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onFinish(false)}
                className="h-7 px-2 rounded-lg text-[11px] font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-glass-control)] inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                aria-label="خروج از راهنمای زنده"
              >
                <span>خروج</span>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Title & Practical 2-3 Line Description */}
            <div className="space-y-1">
              <h3 className="text-sm sm:text-[15px] font-black text-[var(--text-primary)] leading-snug">
                {step.title}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {step.description}
              </p>
            </div>

            {/* Action Controls: Prev / Next or Finish */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={goPrev}
                disabled={isFirst}
                className="min-h-[38px] px-3 app-control glass-inset text-xs font-bold text-[var(--text-primary)] inline-flex items-center gap-1 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-opacity"
              >
                <ChevronRight className="h-4 w-4" />
                <span>قبلی</span>
              </button>

              <button
                type="button"
                onClick={() => onFinish(false)}
                className="min-h-[38px] px-2 text-[11px] font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
              >
                رد کردن
              </button>

              <button
                type="button"
                onClick={goNext}
                className="min-h-[38px] px-4 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isLast ? (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>پایان و شروع</span>
                  </>
                ) : (
                  <>
                    <span>بعدی</span>
                    <ChevronLeft className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
