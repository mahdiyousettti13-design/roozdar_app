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
 * Independent Android home-screen widget: «روزدار · مهارت‌ها».
 * Displays top skills sorted by XP with level, percentage, RTL color progress bars,
 * and bundled Persian Ray typography.
 */
public class SkillsWidgetProvider extends BaseWidgetProvider {

    @Override
    protected String getWidgetKind() {
        return WidgetStore.KIND_SKILLS;
    }

    @Override
    protected void renderWidget(
        Context context,
        AppWidgetManager manager,
        int appWidgetId,
        Bundle options
    ) {
        JSONObject snap = WidgetStore.loadSnapshot(context);
        WidgetStore.WidgetConfig cfg = WidgetStore.loadWidgetConfig(context, appWidgetId, WidgetStore.KIND_SKILLS);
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
                "پیشرفت مهارت‌ها",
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
            buildConfigureIntent(context, appWidgetId, WidgetStore.KIND_SKILLS)
        );
        views.setOnClickPendingIntent(
            R.id.widget_header_click,
            buildOpenAppIntent(context, 400 + appWidgetId)
        );

        views.removeAllViews(R.id.widget_rows_container);
        JSONArray skills = snap != null ? snap.optJSONArray("skills") : null;
        int limit = WidgetStore.clamp(cfg.maxItems, 2, 6);

        if (skills == null || skills.length() == 0) {
            views.setViewVisibility(R.id.widget_empty_text, View.VISIBLE);
            views.setImageViewBitmap(
                R.id.widget_empty_text,
                WidgetBitmapRenderer.renderTextLine(
                    context,
                    snap == null ? "برای همگام‌سازی روزدار را باز کنید" : "هنوز مهارتی ثبت نشده است.",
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
            int count = Math.min(limit, skills.length());

            for (int i = 0; i < count; i++) {
                JSONObject sk = skills.optJSONObject(i);
                if (sk == null) continue;
                String name = sk.optString("name", "مهارت");
                int color = WidgetStore.parseColorSafe(sk.optString("color"), theme.accent);
                int level = sk.optInt("level", 1);
                int pct = WidgetStore.clamp(sk.optInt("percent", 0), 0, 100);

                RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.widget_progress_row);
                row.setImageViewBitmap(R.id.prog_dot, WidgetBitmapRenderer.renderCircleDot(dotSize, color));
                row.setImageViewBitmap(
                    R.id.prog_title,
                    WidgetBitmapRenderer.renderTextLine(
                        context,
                        WidgetStore.digits(name, fa),
                        11.5f,
                        theme.textPrimary,
                        WidgetBitmapRenderer.WEIGHT_BOLD,
                        Math.max(120, wDp - 140),
                        false,
                        false
                    )
                );
                row.setImageViewBitmap(
                    R.id.prog_meta,
                    WidgetBitmapRenderer.renderTextLine(
                        context,
                        WidgetStore.digits("سطح " + level + " · " + pct + "٪", fa),
                        10f,
                        theme.textSecondary,
                        WidgetBitmapRenderer.WEIGHT_BOLD,
                        95,
                        false,
                        false
                    )
                );
                row.setImageViewBitmap(
                    R.id.prog_bar,
                    WidgetBitmapRenderer.renderRtlProgressBar(barW, barH, Math.max(pct > 0 ? 5 : 0, pct), color, theme.track)
                );
                row.setOnClickPendingIntent(R.id.prog_root, buildOpenAppIntent(context, 420 + appWidgetId));
                views.addView(R.id.widget_rows_container, row);
            }
        }

        manager.updateAppWidget(appWidgetId, views);
    }
}
