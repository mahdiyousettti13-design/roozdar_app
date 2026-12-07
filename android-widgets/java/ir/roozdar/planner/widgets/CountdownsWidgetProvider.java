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
 * Independent Android home-screen widget: «روزدار · شمارش معکوس».
 * Shows upcoming important events with remaining day counters and bundled Persian Ray font.
 */
public class CountdownsWidgetProvider extends BaseWidgetProvider {

    @Override
    protected String getWidgetKind() {
        return WidgetStore.KIND_COUNTDOWNS;
    }

    @Override
    protected void renderWidget(
        Context context,
        AppWidgetManager manager,
        int appWidgetId,
        Bundle options
    ) {
        JSONObject snap = WidgetStore.loadSnapshot(context);
        WidgetStore.WidgetConfig cfg = WidgetStore.loadWidgetConfig(context, appWidgetId, WidgetStore.KIND_COUNTDOWNS);
        WidgetStore.ResolvedTheme theme = WidgetStore.resolveTheme(snap, cfg);
        boolean fa = theme.persianDigits;

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_progress_list);
        int wDp = resolveWidthDp(options, 300);
        int hDp = resolveHeightDp(options, 120);
        applyThemedCardBackground(context, views, R.id.widget_bg, theme, wDp, hDp);

        views.setImageViewBitmap(
            R.id.widget_title,
            WidgetBitmapRenderer.renderTextLine(
                context,
                "رویدادهای پیش‌رو",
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
            buildConfigureIntent(context, appWidgetId, WidgetStore.KIND_COUNTDOWNS)
        );
        views.setOnClickPendingIntent(
            R.id.widget_header_click,
            buildOpenAppIntent(context, 700 + appWidgetId)
        );

        views.removeAllViews(R.id.widget_rows_container);
        JSONArray countdowns = snap != null ? snap.optJSONArray("countdowns") : null;
        int limit = WidgetStore.clamp(cfg.maxItems, 2, 5);

        if (countdowns == null || countdowns.length() == 0) {
            views.setViewVisibility(R.id.widget_empty_text, View.VISIBLE);
            views.setImageViewBitmap(
                R.id.widget_empty_text,
                WidgetBitmapRenderer.renderTextLine(
                    context,
                    snap == null ? "برای همگام‌سازی روزدار را باز کنید" : "رویداد آینده‌ای ثبت نشده است.",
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
            int dotSize = dp(context, 8);
            int count = Math.min(limit, countdowns.length());

            for (int i = 0; i < count; i++) {
                JSONObject cd = countdowns.optJSONObject(i);
                if (cd == null) continue;
                String title = cd.optString("title", "رویداد");
                int color = WidgetStore.parseColorSafe(cd.optString("color"), theme.accent);
                int daysLeft = Math.max(0, cd.optInt("daysLeft", 0));

                String daysText;
                if (daysLeft == 0) daysText = "امروز!";
                else if (daysLeft == 1) daysText = "فردا";
                else daysText = WidgetStore.digits(daysLeft + " روز", fa);

                RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.widget_countdown_row);
                row.setImageViewBitmap(R.id.cd_dot, WidgetBitmapRenderer.renderCircleDot(dotSize, color));
                row.setImageViewBitmap(
                    R.id.cd_title,
                    WidgetBitmapRenderer.renderTextLine(
                        context,
                        WidgetStore.digits(title, fa),
                        12f,
                        theme.textPrimary,
                        WidgetBitmapRenderer.WEIGHT_BOLD,
                        Math.max(130, wDp - 125),
                        false,
                        false
                    )
                );
                row.setImageViewBitmap(
                    R.id.cd_days,
                    WidgetBitmapRenderer.renderTextLine(
                        context,
                        daysText,
                        11f,
                        color,
                        WidgetBitmapRenderer.WEIGHT_EXTRABOLD,
                        80,
                        false,
                        false
                    )
                );
                row.setInt(R.id.cd_divider, "setBackgroundColor", WidgetStore.withAlpha(theme.border, 70));
                row.setViewVisibility(R.id.cd_divider, i == count - 1 ? View.GONE : View.VISIBLE);
                row.setOnClickPendingIntent(R.id.cd_root, buildOpenAppIntent(context, 720 + appWidgetId));
                views.addView(R.id.widget_rows_container, row);
            }
        }

        manager.updateAppWidget(appWidgetId, views);
    }
}
