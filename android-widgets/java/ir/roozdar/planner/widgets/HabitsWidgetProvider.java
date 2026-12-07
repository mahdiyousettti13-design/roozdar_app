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
 * Independent Android home-screen widget: «روزدار · عادت‌های لحظه‌ای».
 * One-tap live + / - quick-log buttons synced back to Roozdar on next resume,
 * rendered with bundled Persian Ray font.
 */
public class HabitsWidgetProvider extends BaseWidgetProvider {

    @Override
    protected String getWidgetKind() {
        return WidgetStore.KIND_HABITS;
    }

    @Override
    protected void renderWidget(
        Context context,
        AppWidgetManager manager,
        int appWidgetId,
        Bundle options
    ) {
        JSONObject snap = WidgetStore.loadSnapshot(context);
        WidgetStore.WidgetConfig cfg = WidgetStore.loadWidgetConfig(context, appWidgetId, WidgetStore.KIND_HABITS);
        WidgetStore.ResolvedTheme theme = WidgetStore.resolveTheme(snap, cfg);
        boolean fa = theme.persianDigits;

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_progress_list);
        int wDp = resolveWidthDp(options, 300);
        int hDp = resolveHeightDp(options, 170);
        applyThemedCardBackground(context, views, R.id.widget_bg, theme, wDp, hDp);

        views.setImageViewBitmap(
            R.id.widget_title,
            WidgetBitmapRenderer.renderTextLine(
                context,
                "عادت‌های لحظه‌ای",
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
            buildConfigureIntent(context, appWidgetId, WidgetStore.KIND_HABITS)
        );
        views.setOnClickPendingIntent(
            R.id.widget_header_click,
            buildOpenAppIntent(context, 600 + appWidgetId)
        );

        views.removeAllViews(R.id.widget_rows_container);
        JSONArray habits = snap != null ? snap.optJSONArray("habits") : null;
        int limit = WidgetStore.clamp(cfg.maxItems, 2, 5);

        if (habits == null || habits.length() == 0) {
            views.setViewVisibility(R.id.widget_empty_text, View.VISIBLE);
            views.setImageViewBitmap(
                R.id.widget_empty_text,
                WidgetBitmapRenderer.renderTextLine(
                    context,
                    snap == null ? "برای همگام‌سازی روزدار را باز کنید" : "عادت لحظه‌ای فعالی تعریف نشده است.",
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
            int count = Math.min(limit, habits.length());
            for (int i = 0; i < count; i++) {
                JSONObject h = habits.optJSONObject(i);
                if (h == null) continue;
                String id = h.optString("id", "");
                String title = h.optString("title", "عادت");
                String polarity = h.optString("polarity", "positive");
                int pos = h.optInt("posCount", 0);
                int neg = h.optInt("negCount", 0);

                boolean showPos = "positive".equals(polarity) || "both".equals(polarity);
                boolean showNeg = "negative".equals(polarity) || "both".equals(polarity);

                RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.widget_habit_row);
                row.setImageViewBitmap(
                    R.id.habit_title,
                    WidgetBitmapRenderer.renderTextLine(
                        context,
                        WidgetStore.digits(title, fa),
                        12f,
                        theme.textPrimary,
                        WidgetBitmapRenderer.WEIGHT_BOLD,
                        Math.max(130, wDp - 120),
                        false,
                        false
                    )
                );

                String cntLabel;
                if (showPos && showNeg) {
                    cntLabel = "امروز: +" + pos + " / -" + neg;
                } else if (showPos) {
                    cntLabel = "امروز: " + pos + " بار";
                } else {
                    cntLabel = "امروز: " + neg + " بار";
                }
                row.setImageViewBitmap(
                    R.id.habit_count,
                    WidgetBitmapRenderer.renderTextLine(
                        context,
                        WidgetStore.digits(cntLabel, fa),
                        9.5f,
                        theme.textMuted,
                        WidgetBitmapRenderer.WEIGHT_MEDIUM,
                        Math.max(120, wDp - 120),
                        false,
                        false
                    )
                );

                if (showPos) {
                    row.setViewVisibility(R.id.habit_btn_pos, View.VISIBLE);
                    row.setImageViewBitmap(
                        R.id.habit_btn_pos,
                        WidgetBitmapRenderer.renderPillButton(
                            context,
                            32,
                            30,
                            10f,
                            0x2610B981,
                            0x6610B981,
                            1f,
                            "+",
                            16f,
                            0xFF10B981,
                            WidgetBitmapRenderer.WEIGHT_EXTRABOLD
                        )
                    );
                    row.setOnClickPendingIntent(
                        R.id.habit_btn_pos,
                        buildHabitBroadcastIntent(context, 40000 + appWidgetId * 20 + i * 2, id, "pos")
                    );
                } else {
                    row.setViewVisibility(R.id.habit_btn_pos, View.GONE);
                }

                if (showNeg) {
                    row.setViewVisibility(R.id.habit_btn_neg, View.VISIBLE);
                    row.setImageViewBitmap(
                        R.id.habit_btn_neg,
                        WidgetBitmapRenderer.renderPillButton(
                            context,
                            32,
                            30,
                            10f,
                            0x26F43F5E,
                            0x66F43F5E,
                            1f,
                            "−",
                            16f,
                            0xFFF43F5E,
                            WidgetBitmapRenderer.WEIGHT_EXTRABOLD
                        )
                    );
                    row.setOnClickPendingIntent(
                        R.id.habit_btn_neg,
                        buildHabitBroadcastIntent(context, 40000 + appWidgetId * 20 + i * 2 + 1, id, "neg")
                    );
                } else {
                    row.setViewVisibility(R.id.habit_btn_neg, View.GONE);
                }

                row.setInt(R.id.habit_divider, "setBackgroundColor", WidgetStore.withAlpha(theme.border, 70));
                row.setViewVisibility(R.id.habit_divider, i == count - 1 ? View.GONE : View.VISIBLE);
                views.addView(R.id.widget_rows_container, row);
            }
        }

        manager.updateAppWidget(appWidgetId, views);
    }
}
