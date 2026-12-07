package ir.roozdar.planner.widgets;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.appwidget.AppWidgetProviderInfo;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.TypedValue;
import android.widget.RemoteViews;

import ir.roozdar.planner.R;

/**
 * Shared base AppWidgetProvider for Roozdar's 7 completely independent home-screen widgets.
 * Handles:
 * - Per-widget configuration icon (gear button) launching WidgetConfigActivity for that exact appWidgetId
 * - Live interactive toggles (task / routine / chelle) and instant habit (+ / -) broadcasts
 * - Clean deletion of per-instance config when removed from home screen
 * - Unified refresh across all active independent widgets whenever data changes
 */
public abstract class BaseWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_TOGGLE_ITEM = "ir.roozdar.planner.widgets.ACTION_TOGGLE_ITEM";
    public static final String ACTION_TRIGGER_HABIT = "ir.roozdar.planner.widgets.ACTION_TRIGGER_HABIT";
    public static final String EXTRA_ITEM_KIND = "extra_item_kind";
    public static final String EXTRA_ITEM_ID = "extra_item_id";
    public static final String EXTRA_SUBTASK_ID = "extra_subtask_id";
    public static final String EXTRA_HABIT_DIR = "extra_habit_dir";
    public static final String EXTRA_WIDGET_KIND = "extra_widget_kind";

    protected abstract String getWidgetKind();

    protected abstract void renderWidget(
        Context context,
        AppWidgetManager manager,
        int appWidgetId,
        Bundle options
    );

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        if (appWidgetIds == null) return;
        for (int id : appWidgetIds) {
            try {
                Bundle opts = appWidgetManager.getAppWidgetOptions(id);
                renderWidget(context, appWidgetManager, id, opts);
            } catch (Throwable ignored) {
            }
        }
    }

    @Override
    public void onAppWidgetOptionsChanged(
        Context context,
        AppWidgetManager appWidgetManager,
        int appWidgetId,
        Bundle newOptions
    ) {
        try {
            renderWidget(context, appWidgetManager, appWidgetId, newOptions);
        } catch (Throwable ignored) {
        }
    }

    @Override
    public void onDeleted(Context context, int[] appWidgetIds) {
        if (appWidgetIds == null) return;
        for (int id : appWidgetIds) {
            WidgetStore.deleteWidgetConfig(context, id);
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        if (ACTION_TOGGLE_ITEM.equals(action)) {
            String kind = intent.getStringExtra(EXTRA_ITEM_KIND);
            String id = intent.getStringExtra(EXTRA_ITEM_ID);
            String subtaskId = intent.getStringExtra(EXTRA_SUBTASK_ID);
            WidgetStore.queueAndApplyToggle(context, kind, id, subtaskId);
            updateAllWidgets(context);
        } else if (ACTION_TRIGGER_HABIT.equals(action)) {
            String id = intent.getStringExtra(EXTRA_ITEM_ID);
            String dir = intent.getStringExtra(EXTRA_HABIT_DIR);
            WidgetStore.queueAndApplyHabit(context, id, dir);
            updateAllWidgets(context);
        }
    }

    public static void applyThemedCardBackground(
        Context context,
        RemoteViews views,
        int bgImageViewId,
        WidgetStore.ResolvedTheme theme,
        int widthDp,
        int heightDp
    ) {
        int origWPx = dp(context, Math.max(110, widthDp));
        int origHPx = dp(context, Math.max(70, heightDp));
        int wPx = origWPx;
        int hPx = origHPx;
        float scale = 1f;
        // Scale down bitmap slightly for low RemoteViews memory footprint while staying sharp
        int maxDim = 420;
        if (wPx > maxDim || hPx > maxDim) {
            scale = Math.min((float) maxDim / wPx, (float) maxDim / hPx);
            wPx = Math.max(64, Math.round(wPx * scale));
            hPx = Math.max(48, Math.round(hPx * scale));
        }
        float radius = Math.max(8f, dp(context, 22) * scale);
        float borderW = Math.max(1f, dp(context, 1) * scale);
        Bitmap bg = WidgetBitmapRenderer.renderCardBackground(
            wPx, hPx, radius,
            theme.bgTop, theme.bgBottom,
            theme.border, borderW
        );
        views.setImageViewBitmap(bgImageViewId, bg);
    }

    public static PendingIntent buildOpenAppIntent(Context context, int requestCode) {
        Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (launch == null) {
            launch = new Intent(Intent.ACTION_MAIN);
            launch.addCategory(Intent.CATEGORY_LAUNCHER);
            launch.setPackage(context.getPackageName());
        }
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(
            context,
            requestCode,
            launch,
            PendingIntent.FLAG_UPDATE_CURRENT | immutableFlag()
        );
    }

    /**
     * Opens WidgetConfigActivity exclusively for this placed appWidgetId directly from the home screen.
     */
    public static PendingIntent buildConfigureIntent(Context context, int appWidgetId, String widgetKind) {
        Intent cfgIntent = new Intent(context, WidgetConfigActivity.class);
        cfgIntent.setAction(AppWidgetManager.ACTION_APPWIDGET_CONFIGURE);
        cfgIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
        cfgIntent.putExtra(EXTRA_WIDGET_KIND, widgetKind);
        cfgIntent.setData(Uri.parse("roozdar://widget-config/" + appWidgetId));
        cfgIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(
            context,
            10000 + appWidgetId,
            cfgIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | immutableFlag()
        );
    }

    public static PendingIntent buildToggleBroadcastIntent(
        Context context,
        Class<? extends BaseWidgetProvider> providerClass,
        int requestCode,
        String itemKind,
        String itemId
    ) {
        return buildToggleBroadcastIntent(context, providerClass, requestCode, itemKind, itemId, null);
    }

    public static PendingIntent buildToggleBroadcastIntent(
        Context context,
        Class<? extends BaseWidgetProvider> providerClass,
        int requestCode,
        String itemKind,
        String itemId,
        String subtaskId
    ) {
        Intent intent = new Intent(context, providerClass);
        intent.setAction(ACTION_TOGGLE_ITEM);
        intent.putExtra(EXTRA_ITEM_KIND, itemKind);
        intent.putExtra(EXTRA_ITEM_ID, itemId);
        String uriSuffix = "";
        if (subtaskId != null && !subtaskId.isEmpty()) {
            intent.putExtra(EXTRA_SUBTASK_ID, subtaskId);
            uriSuffix = "/" + Uri.encode(subtaskId);
        }
        intent.setData(Uri.parse("roozdar://toggle/" + itemKind + "/" + Uri.encode(itemId) + uriSuffix + "/" + requestCode));
        return PendingIntent.getBroadcast(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | immutableFlag()
        );
    }

    public static PendingIntent buildHabitBroadcastIntent(
        Context context,
        int requestCode,
        String habitId,
        String direction
    ) {
        Intent intent = new Intent(context, HabitsWidgetProvider.class);
        intent.setAction(ACTION_TRIGGER_HABIT);
        intent.putExtra(EXTRA_ITEM_ID, habitId);
        intent.putExtra(EXTRA_HABIT_DIR, direction);
        intent.setData(Uri.parse("roozdar://habit/" + Uri.encode(habitId) + "/" + direction + "/" + requestCode));
        return PendingIntent.getBroadcast(
            context,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | immutableFlag()
        );
    }

    public static int immutableFlag() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0;
    }

    public static int mutableFlag() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0;
    }

    public static int dp(Context context, float value) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value,
            context.getResources().getDisplayMetrics()
        ));
    }

    public static int resolveWidthDp(Bundle options, int fallbackDp) {
        if (options == null) return fallbackDp;
        int w = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
        return w > 0 ? w : fallbackDp;
    }

    public static int resolveHeightDp(Bundle options, int fallbackDp) {
        if (options == null) return fallbackDp;
        int h = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0);
        return h > 0 ? h : fallbackDp;
    }

    public static String resolveKindFromClassName(String className) {
        if (className == null) return WidgetStore.KIND_TODAY;
        if (className.endsWith("ChelleWidgetProvider")) return WidgetStore.KIND_CHELLE;
        if (className.endsWith("DailySummaryWidgetProvider")) return WidgetStore.KIND_SUMMARY;
        if (className.endsWith("SkillsWidgetProvider")) return WidgetStore.KIND_SKILLS;
        if (className.endsWith("GoalsWidgetProvider")) return WidgetStore.KIND_GOALS;
        if (className.endsWith("HabitsWidgetProvider")) return WidgetStore.KIND_HABITS;
        if (className.endsWith("CountdownsWidgetProvider")) return WidgetStore.KIND_COUNTDOWNS;
        return WidgetStore.KIND_TODAY;
    }

    public static void updateSingleWidget(Context context, int appWidgetId) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        AppWidgetProviderInfo info = manager.getAppWidgetInfo(appWidgetId);
        if (info == null || info.provider == null) {
            updateAllWidgets(context);
            return;
        }
        String kind = resolveKindFromClassName(info.provider.getClassName());
        Bundle opts = manager.getAppWidgetOptions(appWidgetId);
        if (WidgetStore.KIND_TODAY.equals(kind)) {
            new TodayTasksWidgetProvider().renderWidget(context, manager, appWidgetId, opts);
        } else if (WidgetStore.KIND_CHELLE.equals(kind)) {
            new ChelleWidgetProvider().renderWidget(context, manager, appWidgetId, opts);
        } else if (WidgetStore.KIND_SUMMARY.equals(kind)) {
            new DailySummaryWidgetProvider().renderWidget(context, manager, appWidgetId, opts);
        } else if (WidgetStore.KIND_SKILLS.equals(kind)) {
            new SkillsWidgetProvider().renderWidget(context, manager, appWidgetId, opts);
        } else if (WidgetStore.KIND_GOALS.equals(kind)) {
            new GoalsWidgetProvider().renderWidget(context, manager, appWidgetId, opts);
        } else if (WidgetStore.KIND_HABITS.equals(kind)) {
            new HabitsWidgetProvider().renderWidget(context, manager, appWidgetId, opts);
        } else if (WidgetStore.KIND_COUNTDOWNS.equals(kind)) {
            new CountdownsWidgetProvider().renderWidget(context, manager, appWidgetId, opts);
        }
    }

    public static void updateAllWidgets(Context context) {
        Context appCtx = context.getApplicationContext();
        AppWidgetManager manager = AppWidgetManager.getInstance(appCtx);
        BaseWidgetProvider[] providers = new BaseWidgetProvider[] {
            new TodayTasksWidgetProvider(),
            new ChelleWidgetProvider(),
            new DailySummaryWidgetProvider(),
            new SkillsWidgetProvider(),
            new GoalsWidgetProvider(),
            new HabitsWidgetProvider(),
            new CountdownsWidgetProvider()
        };
        for (BaseWidgetProvider provider : providers) {
            ComponentName cn = new ComponentName(appCtx, provider.getClass());
            int[] ids = manager.getAppWidgetIds(cn);
            if (ids != null && ids.length > 0) {
                provider.onUpdate(appCtx, manager, ids);
            }
        }
    }
}
