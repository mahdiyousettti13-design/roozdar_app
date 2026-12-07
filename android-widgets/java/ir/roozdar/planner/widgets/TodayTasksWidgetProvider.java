package ir.roozdar.planner.widgets;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;

import ir.roozdar.planner.R;

/**
 * Independent Android home-screen widget: «روزدار · کارهای امروز».
 * Uses a RemoteViewsService-backed scrollable ListView so users can scroll through all of
 * today's tasks, indented checkable subtasks, routines, and chelles directly on the home screen
 * without hitting Binder IPC bitmap limits or losing scroll position on checkbox toggle.
 */
public class TodayTasksWidgetProvider extends BaseWidgetProvider {

    static final int MAX_SCROLLABLE_ROWS = 120;
    static final String KIND_OPEN_APP = "open_app";

    private static final ConcurrentHashMap<Integer, Integer> LAST_WIDTH_DP = new ConcurrentHashMap<>();

    static final class RowItem {
        String id;
        String subtaskId;
        String kind; // task | subtask | routine | chelle | open_app
        String title;
        boolean completed;
        String meta;
        int color;
        JSONArray subtasks;
    }

    static final class TodayData {
        boolean hasSnapshot;
        int done;
        int total;
        int percent;
        String dateLabel = "روزدار";
        int totalItemsCount;
        int pendingCount;
        final List<RowItem> rows = new ArrayList<>();
    }

    static int getCachedWidthDp(Context context, int appWidgetId) {
        Integer cached = LAST_WIDTH_DP.get(appWidgetId);
        if (cached != null && cached > 0) {
            return cached;
        }
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(context);
            if (mgr != null) {
                Bundle opts = mgr.getAppWidgetOptions(appWidgetId);
                return resolveWidthDp(opts, 310);
            }
        } catch (Throwable ignored) {
        }
        return 310;
    }

    static TodayData buildTodayData(
        JSONObject snap,
        WidgetStore.WidgetConfig cfg,
        WidgetStore.ResolvedTheme theme
    ) {
        TodayData data = new TodayData();
        if (snap == null) {
            return data;
        }
        data.hasSnapshot = true;
        data.dateLabel = snap.optString("dateLabel", "امروز");
        JSONObject prog = snap.optJSONObject("progress");
        if (prog != null) {
            data.done = prog.optInt("done", 0);
            data.total = prog.optInt("total", 0);
            data.percent = prog.optInt("percent", 0);
        }

        List<RowItem> pending = new ArrayList<>();
        List<RowItem> doneItems = new ArrayList<>();
        boolean onlyPending = cfg != null && cfg.onlyPending;
        int defaultAccent = theme != null ? theme.accent : 0xFF2563EB;

        JSONArray items = snap.optJSONArray("todayItems");
        if (items != null) {
            data.totalItemsCount = items.length();
            for (int i = 0; i < items.length(); i++) {
                JSONObject obj = items.optJSONObject(i);
                if (obj == null) continue;
                RowItem r = new RowItem();
                r.id = obj.optString("id", "");
                r.kind = obj.optString("kind", "task");
                r.title = obj.optString("title", "");
                r.completed = obj.optBoolean("completed", false);
                r.meta = obj.optString("meta", "");
                r.color = WidgetStore.parseColorSafe(obj.optString("color"), defaultAccent);

                if ("task".equals(r.kind)) {
                    r.subtasks = obj.optJSONArray("subtasks");
                    if (r.subtasks != null && r.subtasks.length() > 0 && (r.meta == null || r.meta.isEmpty())) {
                        int subDone = 0;
                        int subTotal = 0;
                        for (int j = 0; j < r.subtasks.length(); j++) {
                            JSONObject sObj = r.subtasks.optJSONObject(j);
                            if (sObj == null) continue;
                            subTotal++;
                            if (sObj.optBoolean("completed", false)) subDone++;
                        }
                        if (subTotal > 0) {
                            r.meta = subDone + "/" + subTotal;
                        }
                    }
                }
                if (r.id.isEmpty()) continue;

                if (r.completed) {
                    if (!onlyPending) doneItems.add(r);
                } else {
                    data.pendingCount++;
                    pending.add(r);
                }
            }
        }

        List<RowItem> combined = new ArrayList<>(pending.size() + doneItems.size());
        combined.addAll(pending);
        combined.addAll(doneItems);

        List<RowItem> expanded = new ArrayList<>();
        for (int i = 0; i < combined.size(); i++) {
            RowItem parent = combined.get(i);
            expanded.add(parent);
            if ("task".equals(parent.kind) && parent.subtasks != null) {
                for (int j = 0; j < parent.subtasks.length(); j++) {
                    JSONObject subObj = parent.subtasks.optJSONObject(j);
                    if (subObj == null) continue;
                    String subId = subObj.optString("id", "");
                    if (subId.isEmpty()) continue;
                    boolean subCompleted = subObj.optBoolean("completed", false);
                    if (onlyPending && subCompleted) continue;

                    RowItem sr = new RowItem();
                    sr.id = parent.id;
                    sr.subtaskId = subId;
                    sr.kind = "subtask";
                    sr.title = subObj.optString("title", "");
                    sr.completed = subCompleted;
                    sr.meta = "";
                    sr.color = parent.color;
                    expanded.add(sr);
                }
            }
        }

        if (expanded.size() > MAX_SCROLLABLE_ROWS) {
            int keep = MAX_SCROLLABLE_ROWS - 1;
            int hidden = expanded.size() - keep;
            for (int i = 0; i < keep; i++) {
                data.rows.add(expanded.get(i));
            }
            RowItem more = new RowItem();
            more.kind = KIND_OPEN_APP;
            more.id = "_overflow_";
            more.title = "+" + hidden + " مورد دیگر · مشاهده همه در روزدار";
            more.color = defaultAccent;
            data.rows.add(more);
        } else {
            data.rows.addAll(expanded);
        }

        return data;
    }

    @Override
    protected String getWidgetKind() {
        return WidgetStore.KIND_TODAY;
    }

    @Override
    public void onDeleted(Context context, int[] appWidgetIds) {
        super.onDeleted(context, appWidgetIds);
        if (appWidgetIds != null) {
            for (int id : appWidgetIds) {
                LAST_WIDTH_DP.remove(id);
            }
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent != null && ACTION_TOGGLE_ITEM.equals(intent.getAction())) {
            String kind = intent.getStringExtra(EXTRA_ITEM_KIND);
            if (KIND_OPEN_APP.equals(kind)) {
                try {
                    Intent launch = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
                    if (launch != null) {
                        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                        context.startActivity(launch);
                    }
                } catch (Throwable ignored) {
                }
                return;
            }
        }
        super.onReceive(context, intent);
    }

    @Override
    protected void renderWidget(
        Context context,
        AppWidgetManager manager,
        int appWidgetId,
        Bundle options
    ) {
        try {
            JSONObject snap = WidgetStore.loadSnapshot(context);
            WidgetStore.WidgetConfig cfg = WidgetStore.loadWidgetConfig(context, appWidgetId, WidgetStore.KIND_TODAY);
            WidgetStore.ResolvedTheme theme = WidgetStore.resolveTheme(snap, cfg);

            int wDp = resolveWidthDp(options, 310);
            int hDp = resolveHeightDp(options, 190);
            LAST_WIDTH_DP.put(appWidgetId, wDp);

            TodayData data = buildTodayData(snap, cfg, theme);
            boolean fa = theme.persianDigits;

            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_today_tasks);
            applyThemedCardBackground(context, views, R.id.widget_bg, theme, wDp, hDp);

            int ringPx = Math.min(dp(context, 42), 128);
            float ringStroke = Math.max(4f, ringPx * 0.095f);
            Bitmap miniRing = WidgetBitmapRenderer.renderDailyRing(
                context,
                ringPx,
                data.percent,
                ringStroke,
                theme.accent,
                theme.track,
                theme.textPrimary,
                theme.textMuted,
                WidgetStore.digits(data.percent, fa) + "٪",
                null
            );
            views.setImageViewBitmap(R.id.widget_ring, miniRing);

            views.setImageViewBitmap(
                R.id.widget_title,
                WidgetBitmapRenderer.renderTextLine(
                    context,
                    cfg.onlyPending ? "کارهای باقی‌مانده" : "کارهای امروز",
                    13f,
                    theme.textPrimary,
                    WidgetBitmapRenderer.WEIGHT_EXTRABOLD,
                    Math.max(150, wDp - 115),
                    false,
                    false,
                    2.0f
                )
            );

            String sub = !data.hasSnapshot
                ? "برای همگام‌سازی برنامه را باز کنید"
                : WidgetStore.digits(data.dateLabel + " · " + data.done + "/" + data.total + " انجام‌شده", fa);
            views.setImageViewBitmap(
                R.id.widget_subtitle,
                WidgetBitmapRenderer.renderTextLine(
                    context,
                    sub,
                    10.5f,
                    theme.textMuted,
                    WidgetBitmapRenderer.WEIGHT_MEDIUM,
                    Math.max(150, wDp - 115),
                    false,
                    false,
                    1.9f
                )
            );

            views.setInt(R.id.widget_settings_btn, "setColorFilter", theme.textMuted);
            views.setOnClickPendingIntent(
                R.id.widget_settings_btn,
                buildConfigureIntent(context, appWidgetId, WidgetStore.KIND_TODAY)
            );
            views.setOnClickPendingIntent(
                R.id.widget_header_click,
                buildOpenAppIntent(context, 100 + appWidgetId)
            );

            // Bind scrollable RemoteViewsService with a stable URI per appWidgetId so toggling
            // a checkbox preserves the user's current scroll position.
            Intent svcIntent = new Intent(context, TodayTasksWidgetService.class);
            svcIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
            svcIntent.setData(Uri.parse("roozdar://today-list/" + appWidgetId));
            views.setRemoteAdapter(R.id.widget_today_list, svcIntent);

            // Explicit + FLAG_MUTABLE template PendingIntent (required for Android 12+ fillInIntent
            // extras AND compliant with Android 14+/15+ mutable explicit PendingIntent rules).
            Intent templateIntent = new Intent(context, TodayTasksWidgetProvider.class);
            templateIntent.setAction(ACTION_TOGGLE_ITEM);
            templateIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
            templateIntent.setData(Uri.parse("roozdar://today-template/" + appWidgetId));
            PendingIntent templatePi = PendingIntent.getBroadcast(
                context,
                20000 + (Math.abs(appWidgetId) % 10000),
                templateIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | mutableFlag()
            );
            views.setPendingIntentTemplate(R.id.widget_today_list, templatePi);

            String emptyMsg;
            int emptyColor;
            if (!data.hasSnapshot) {
                emptyMsg = "برای نمایش کارها یک‌بار روزدار را باز کنید";
                emptyColor = theme.textMuted;
            } else if (!data.rows.isEmpty()) {
                emptyMsg = "در حال بارگذاری کارها...";
                emptyColor = theme.textMuted;
            } else if (data.totalItemsCount == 0) {
                emptyMsg = "برنامه‌ای برای امروز ثبت نشده";
                emptyColor = theme.textMuted;
            } else if (cfg.onlyPending && data.pendingCount == 0) {
                emptyMsg = "همه کارهای امروز با موفقیت تیک خوردند!";
                emptyColor = 0xFF10B981;
            } else {
                emptyMsg = "برنامه‌ای برای نمایش نیست";
                emptyColor = theme.textMuted;
            }

            views.setImageViewBitmap(
                R.id.widget_empty_text,
                WidgetBitmapRenderer.renderTextLine(
                    context,
                    emptyMsg,
                    11.5f,
                    emptyColor,
                    WidgetBitmapRenderer.WEIGHT_BOLD,
                    Math.max(180, wDp - 44),
                    true,
                    false,
                    1.85f
                )
            );
            views.setOnClickPendingIntent(
                R.id.widget_empty_text,
                buildOpenAppIntent(context, 150 + appWidgetId)
            );

            if (data.rows.isEmpty()) {
                views.setViewVisibility(R.id.widget_today_list, View.GONE);
                views.setViewVisibility(R.id.widget_empty_text, View.VISIBLE);
            } else {
                views.setViewVisibility(R.id.widget_today_list, View.VISIBLE);
                views.setViewVisibility(R.id.widget_empty_text, View.GONE);
                views.setEmptyView(R.id.widget_today_list, R.id.widget_empty_text);
            }

            manager.updateAppWidget(appWidgetId, views);
            manager.notifyAppWidgetViewDataChanged(appWidgetId, R.id.widget_today_list);
        } catch (Throwable ignored) {
        }
    }
}
