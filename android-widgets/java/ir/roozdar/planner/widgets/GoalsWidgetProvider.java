package ir.roozdar.planner.widgets;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import ir.roozdar.planner.R;

/**
 * Independent Android home-screen widget: «روزدار · اهداف».
 * Displays active goals with horizon label, milestone progress, RTL color progress bars,
 * and bundled Persian Ray typography.
 */
public class GoalsWidgetProvider extends BaseWidgetProvider {

    @Override
    protected String getWidgetKind() {
        return WidgetStore.KIND_GOALS;
    }

    @Override
    protected void renderWidget(
        Context context,
        AppWidgetManager manager,
        int appWidgetId,
        Bundle options
    ) {
        JSONObject snap = WidgetStore.loadSnapshot(context);
        WidgetStore.WidgetConfig cfg = WidgetStore.loadWidgetConfig(context, appWidgetId, WidgetStore.KIND_GOALS);
        WidgetStore.ResolvedTheme theme = WidgetStore.resolveTheme(snap, cfg);
        boolean fa = theme.persianDigits;

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_progress_list);
        int wDp = resolveWidthDp(options, 300);
        int hDp = resolveHeightDp(options, 165);
        applyThemedCardBackground(context, views, R.id.widget_bg, theme, wDp, hDp);

        views.setImageViewBitmap(
            R.id.widget_title,
            WidgetBitmapRenderer.renderTextLine(
                context,
                "پیشرفت اهداف فعال",
                12.5f,
                theme.textPrimary,
                WidgetBitmapRenderer.WEIGHT_EXTRABOLD,
                Math.max(160, wDp - 70),
                false,
                false
            )
        );
        views.setInt(R.id.widget_settings_btn, "setColorFilter", theme.textMuted);
        views.setOnClickPendingIntent(
            R.id.widget_settings_btn,
            buildConfigureIntent(context, appWidgetId, WidgetStore.KIND_GOALS)
        );
        views.setOnClickPendingIntent(
            R.id.widget_header_click,
            buildOpenAppIntent(context, 500 + appWidgetId)
        );

        views.removeAllViews(R.id.widget_rows_container);
        JSONArray goals = snap != null ? snap.optJSONArray("goals") : null;
        int limit = WidgetStore.clamp(cfg.maxItems, 2, 6);

        if (goals == null || goals.length() == 0) {
            views.setViewVisibility(R.id.widget_empty_text, View.VISIBLE);
            views.setImageViewBitmap(
                R.id.widget_empty_text,
                WidgetBitmapRenderer.renderTextLine(
                    context,
                    snap == null ? "برای همگام‌سازی روزدار را باز کنید" : "هدف فعالی ثبت نشده است.",
                    11f,
                    theme.textMuted,
                    WidgetBitmapRenderer.WEIGHT_BOLD,
                    Math.max(180, wDp - 40),
                    true,
                    false
                )
            );
        } else {
            views.setViewVisibility(R.id.widget_empty_text, View.GONE);
            int barW = dp(context, Math.max(180, wDp - 32));
            int barH = dp(context, 6);
            int dotSize = dp(context, 8);
            int count = Math.min(limit, goals.length());

            for (int i = 0; i < count; i++) {
                JSONObject g = goals.optJSONObject(i);
                if (g == null) continue;
                String title = g.optString("title", "هدف");
                String horizon = g.optString("horizonLabel", "");
                int color = WidgetStore.parseColorSafe(g.optString("color"), theme.accent);
                int pct = WidgetStore.clamp(g.optInt("percent", 0), 0, 100);
                int mDone = g.optInt("milestonesDone", 0);
                int mTotal = g.optInt("milestonesTotal", 0);

                String fullTitle = horizon.isEmpty() ? title : (title + " · " + horizon);
                String meta = mTotal > 0
                    ? (mDone + "/" + mTotal + " · " + pct + "٪")
                    : (pct + "٪");

                RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.widget_progress_row);
                row.setImageViewBitmap(R.id.prog_dot, WidgetBitmapRenderer.renderCircleDot(dotSize, color));
                row.setImageViewBitmap(
                    R.id.prog_title,
                    WidgetBitmapRenderer.renderTextLine(
                        context,
                        WidgetStore.digits(fullTitle, fa),
                        11.5f,
                        theme.textPrimary,
                        WidgetBitmapRenderer.WEIGHT_BOLD,
                        Math.max(120, wDp - 135),
                        false,
                        false
                    )
                );
                row.setImageViewBitmap(
                    R.id.prog_meta,
                    WidgetBitmapRenderer.renderTextLine(
                        context,
                        WidgetStore.digits(meta, fa),
                        10f,
                        color,
                        WidgetBitmapRenderer.WEIGHT_BOLD,
                        90,
                        false,
                        false
                    )
                );
                row.setImageViewBitmap(
                    R.id.prog_bar,
                    WidgetBitmapRenderer.renderRtlProgressBar(barW, barH, pct > 0 ? Math.max(5, pct) : 0, color, theme.track)
                );
                row.setOnClickPendingIntent(R.id.prog_root, buildOpenAppIntent(context, 520 + appWidgetId));
                views.addView(R.id.widget_rows_container, row);
            }
        }

        manager.updateAppWidget(appWidgetId, views);
    }
}
