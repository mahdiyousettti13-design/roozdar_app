package ir.roozdar.planner.widgets;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.graphics.Bitmap;
import android.os.Bundle;
import android.widget.RemoteViews;

import org.json.JSONObject;

import ir.roozdar.planner.R;

/**
 * Independent Android home-screen widget: «روزدار · خلاصه روز».
 * Shows circular daily completion ring, done/total ratio, level & coins (or focus minutes),
 * remaining hours, and its own per-widget settings gear button — rendered with bundled Ray typography.
 */
public class DailySummaryWidgetProvider extends BaseWidgetProvider {

    @Override
    protected String getWidgetKind() {
        return WidgetStore.KIND_SUMMARY;
    }

    @Override
    protected void renderWidget(
        Context context,
        AppWidgetManager manager,
        int appWidgetId,
        Bundle options
    ) {
        JSONObject snap = WidgetStore.loadSnapshot(context);
        WidgetStore.WidgetConfig cfg = WidgetStore.loadWidgetConfig(context, appWidgetId, WidgetStore.KIND_SUMMARY);
        WidgetStore.ResolvedTheme theme = WidgetStore.resolveTheme(snap, cfg);
        boolean fa = theme.persianDigits;

        int wDp = resolveWidthDp(options, "expanded".equals(cfg.size) ? 290 : 155);
        int hDp = resolveHeightDp(options, "expanded".equals(cfg.size) ? 105 : 155);
        boolean expanded = "expanded".equals(cfg.size) && wDp >= 210;

        int done = 0;
        int total = 0;
        int percent = 0;
        int level = 1;
        int coins = 0;
        int focusMins = 0;
        int hoursLeft = 0;
        boolean gamEnabled = true;
        String dateLabel = "امروز";

        if (snap != null) {
            dateLabel = snap.optString("dateLabel", "امروز");
            hoursLeft = Math.max(0, snap.optInt("hoursLeftToday", 0));
            gamEnabled = snap.optBoolean("gamificationEnabled", true);
            JSONObject prog = snap.optJSONObject("progress");
            if (prog != null) {
                done = prog.optInt("done", 0);
                total = prog.optInt("total", 0);
                percent = prog.optInt("percent", 0);
                level = prog.optInt("level", 1);
                coins = prog.optInt("coins", 0);
                focusMins = prog.optInt("focusMinutes", 0);
            }
        }

        RemoteViews views = new RemoteViews(
            context.getPackageName(),
            expanded ? R.layout.widget_daily_summary_expanded : R.layout.widget_daily_summary_compact
        );

        applyThemedCardBackground(context, views, R.id.widget_bg, theme, wDp, hDp);

        views.setImageViewBitmap(
            R.id.widget_title,
            WidgetBitmapRenderer.renderTextLine(
                context,
                "خلاصه روز",
                expanded ? 12f : 11f,
                theme.textPrimary,
                WidgetBitmapRenderer.WEIGHT_EXTRABOLD,
                expanded ? 130 : 80,
                false,
                false
            )
        );
        views.setImageViewBitmap(
            R.id.widget_hours,
            WidgetBitmapRenderer.renderTextLine(
                context,
                WidgetStore.digits(hoursLeft + " س مانده", fa),
                expanded ? 10f : 9.2f,
                theme.textMuted,
                WidgetBitmapRenderer.WEIGHT_BOLD,
                expanded ? 80 : 62,
                false,
                false
            )
        );

        views.setInt(R.id.widget_settings_btn, "setColorFilter", theme.textMuted);
        views.setOnClickPendingIntent(
            R.id.widget_settings_btn,
            buildConfigureIntent(context, appWidgetId, WidgetStore.KIND_SUMMARY)
        );
        views.setOnClickPendingIntent(
            R.id.widget_root_click,
            buildOpenAppIntent(context, 300 + appWidgetId)
        );

        if (expanded) {
            Bitmap ring = WidgetBitmapRenderer.renderDailyRing(
                context,
                dp(context, 58),
                percent,
                dp(context, 5.5f),
                theme.accent,
                theme.track,
                theme.textPrimary,
                theme.textMuted,
                WidgetStore.digits(percent, fa) + "٪",
                null
            );
            views.setImageViewBitmap(R.id.widget_ring, ring);
            views.setImageViewBitmap(
                R.id.widget_date,
                WidgetBitmapRenderer.renderTextLine(
                    context,
                    WidgetStore.digits(dateLabel, fa),
                    13f,
                    theme.textPrimary,
                    WidgetBitmapRenderer.WEIGHT_EXTRABOLD,
                    140,
                    false,
                    false
                )
            );
            views.setImageViewBitmap(
                R.id.widget_counts,
                WidgetBitmapRenderer.renderTextLine(
                    context,
                    WidgetStore.digits(done + " از " + total + " انجام‌شده", fa),
                    10.5f,
                    theme.textMuted,
                    WidgetBitmapRenderer.WEIGHT_MEDIUM,
                    140,
                    false,
                    false
                )
            );

            if (gamEnabled) {
                views.setImageViewBitmap(
                    R.id.widget_stat_top,
                    WidgetBitmapRenderer.renderTextLine(
                        context,
                        WidgetStore.digits("سطح " + level, fa),
                        12f,
                        theme.textPrimary,
                        WidgetBitmapRenderer.WEIGHT_EXTRABOLD,
                        85,
                        false,
                        false
                    )
                );
                views.setImageViewBitmap(
                    R.id.widget_stat_sub,
                    WidgetBitmapRenderer.renderTextLine(
                        context,
                        WidgetStore.digits(coins + " سکه", fa),
                        10.5f,
                        0xFFF59E0B,
                        WidgetBitmapRenderer.WEIGHT_BOLD,
                        85,
                        false,
                        false
                    )
                );
            } else {
                views.setImageViewBitmap(
                    R.id.widget_stat_top,
                    WidgetBitmapRenderer.renderTextLine(
                        context,
                        WidgetStore.digits(focusMins + " دقیقه", fa),
                        12f,
                        theme.textPrimary,
                        WidgetBitmapRenderer.WEIGHT_EXTRABOLD,
                        85,
                        false,
                        false
                    )
                );
                views.setImageViewBitmap(
                    R.id.widget_stat_sub,
                    WidgetBitmapRenderer.renderTextLine(
                        context,
                        "تمرکز امروز",
                        10.5f,
                        theme.textMuted,
                        WidgetBitmapRenderer.WEIGHT_BOLD,
                        85,
                        false,
                        false
                    )
                );
            }
        } else {
            Bitmap ring = WidgetBitmapRenderer.renderDailyRing(
                context,
                dp(context, 94),
                percent,
                dp(context, 7.5f),
                theme.accent,
                theme.track,
                theme.textPrimary,
                theme.textMuted,
                WidgetStore.digits(percent, fa) + "٪",
                WidgetStore.digits(done + "/" + total, fa)
            );
            views.setImageViewBitmap(R.id.widget_ring, ring);
            views.setInt(R.id.widget_foot_divider, "setBackgroundColor", WidgetStore.withAlpha(theme.border, 90));

            if (gamEnabled) {
                views.setImageViewBitmap(
                    R.id.widget_foot_right,
                    WidgetBitmapRenderer.renderTextLine(
                        context,
                        WidgetStore.digits("سطح " + level, fa),
                        10f,
                        theme.textSecondary,
                        WidgetBitmapRenderer.WEIGHT_BOLD,
                        72,
                        false,
                        false
                    )
                );
                views.setImageViewBitmap(
                    R.id.widget_foot_left,
                    WidgetBitmapRenderer.renderTextLine(
                        context,
                        WidgetStore.digits(coins + " سکه", fa),
                        10f,
                        0xFFF59E0B,
                        WidgetBitmapRenderer.WEIGHT_BOLD,
                        72,
                        false,
                        false
                    )
                );
            } else {
                views.setImageViewBitmap(
                    R.id.widget_foot_right,
                    WidgetBitmapRenderer.renderTextLine(
                        context,
                        "تمرکز",
                        10f,
                        theme.textMuted,
                        WidgetBitmapRenderer.WEIGHT_BOLD,
                        65,
                        false,
                        false
                    )
                );
                views.setImageViewBitmap(
                    R.id.widget_foot_left,
                    WidgetBitmapRenderer.renderTextLine(
                        context,
                        WidgetStore.digits(focusMins + " دقیقه", fa),
                        10f,
                        theme.textSecondary,
                        WidgetBitmapRenderer.WEIGHT_BOLD,
                        75,
                        false,
                        false
                    )
                );
            }
        }

        manager.updateAppWidget(appWidgetId, views);
    }
}
