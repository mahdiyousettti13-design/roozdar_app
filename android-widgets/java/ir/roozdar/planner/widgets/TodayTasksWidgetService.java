package ir.roozdar.planner.widgets;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.os.Binder;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

import ir.roozdar.planner.R;

/**
 * Scrollable RemoteViewsService backing «روزدار · کارهای امروز» home-screen widget.
 * Lazily renders each row's crisp Persian Ray typography on demand with tiny per-row IPC
 * parcels, cached badge bitmaps, stable 64-bit IDs, and full checkable subtask support.
 */
public class TodayTasksWidgetService extends RemoteViewsService {

    private static final float ROW_TEXT_SCALE = 1.75f;

    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        int appWidgetId = intent != null
            ? intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
            : AppWidgetManager.INVALID_APPWIDGET_ID;
        return new TodayTasksFactory(getApplicationContext(), appWidgetId);
    }

    private static final class TodayTasksFactory implements RemoteViewsFactory {
        private final Context context;
        private final int appWidgetId;
        private final Object stateLock = new Object();

        private List<TodayTasksWidgetProvider.RowItem> rows = new ArrayList<>();
        private WidgetStore.ResolvedTheme theme;
        private int widthDp = 310;
        private Bitmap routineBadgeBmp;
        private Bitmap chelleBadgeBmp;

        TodayTasksFactory(Context context, int appWidgetId) {
            this.context = context.getApplicationContext();
            this.appWidgetId = appWidgetId;
        }

        @Override
        public void onCreate() {
            reloadData();
        }

        @Override
        public void onDataSetChanged() {
            reloadData();
        }

        private void reloadData() {
            final long token = Binder.clearCallingIdentity();
            try {
                JSONObject snap = WidgetStore.loadSnapshot(context);
                WidgetStore.WidgetConfig cfg = WidgetStore.loadWidgetConfig(
                    context,
                    appWidgetId,
                    WidgetStore.KIND_TODAY
                );
                WidgetStore.ResolvedTheme nextTheme = WidgetStore.resolveTheme(snap, cfg);
                int nextWidthDp = TodayTasksWidgetProvider.getCachedWidthDp(context, appWidgetId);
                TodayTasksWidgetProvider.TodayData data = TodayTasksWidgetProvider.buildTodayData(
                    snap,
                    cfg,
                    nextTheme
                );

                Bitmap nextRoutineBadge = null;
                Bitmap nextChelleBadge = null;
                for (int i = 0; i < data.rows.size(); i++) {
                    String k = data.rows.get(i).kind;
                    if (nextRoutineBadge == null && "routine".equals(k)) {
                        nextRoutineBadge = WidgetBitmapRenderer.renderBadge(
                            context,
                            "روتین",
                            9.2f,
                            0xFFF43F5E,
                            0x26F43F5E,
                            0x55F43F5E
                        );
                    } else if (nextChelleBadge == null && "chelle".equals(k)) {
                        nextChelleBadge = WidgetBitmapRenderer.renderBadge(
                            context,
                            "چله",
                            9.2f,
                            0xFFF59E0B,
                            0x26F59E0B,
                            0x55F59E0B
                        );
                    }
                    if (nextRoutineBadge != null && nextChelleBadge != null) break;
                }

                synchronized (stateLock) {
                    this.rows = data.rows;
                    this.theme = nextTheme;
                    this.widthDp = Math.max(180, nextWidthDp);
                    this.routineBadgeBmp = nextRoutineBadge;
                    this.chelleBadgeBmp = nextChelleBadge;
                }
            } catch (Throwable ignored) {
                synchronized (stateLock) {
                    if (this.rows == null) {
                        this.rows = new ArrayList<>();
                    }
                }
            } finally {
                Binder.restoreCallingIdentity(token);
            }
        }

        @Override
        public void onDestroy() {
            synchronized (stateLock) {
                rows = new ArrayList<>();
                routineBadgeBmp = null;
                chelleBadgeBmp = null;
            }
        }

        @Override
        public int getCount() {
            synchronized (stateLock) {
                return rows != null ? rows.size() : 0;
            }
        }

        @Override
        public RemoteViews getViewAt(int position) {
            TodayTasksWidgetProvider.RowItem row;
            boolean hasNextSubtask;
            boolean isVeryLast;
            WidgetStore.ResolvedTheme currentTheme;
            int wDp;
            Bitmap routineBmp;
            Bitmap chelleBmp;

            synchronized (stateLock) {
                if (rows == null || position < 0 || position >= rows.size()) {
                    return buildEmptyRow();
                }
                row = rows.get(position);
                int count = rows.size();
                hasNextSubtask = (position + 1 < count) && "subtask".equals(rows.get(position + 1).kind);
                isVeryLast = (position == count - 1);
                currentTheme = this.theme;
                wDp = this.widthDp;
                routineBmp = this.routineBadgeBmp;
                chelleBmp = this.chelleBadgeBmp;
            }

            if (currentTheme == null) {
                currentTheme = WidgetStore.resolveTheme(null, null);
            }

            try {
                boolean fa = currentTheme.persianDigits;
                RemoteViews rv = new RemoteViews(context.getPackageName(), R.layout.widget_today_row);

                if (TodayTasksWidgetProvider.KIND_OPEN_APP.equals(row.kind)) {
                    rv.setViewVisibility(R.id.row_subtask_indent, View.GONE);
                    rv.setViewVisibility(R.id.row_checkbox, View.GONE);
                    rv.setViewVisibility(R.id.row_sep, View.GONE);
                    rv.setViewVisibility(R.id.row_badge, View.GONE);
                    rv.setViewVisibility(R.id.row_meta, View.GONE);
                    rv.setViewVisibility(R.id.row_divider, View.GONE);
                    rv.setViewVisibility(R.id.row_title, View.VISIBLE);
                    rv.setImageViewBitmap(
                        R.id.row_title,
                        WidgetBitmapRenderer.renderTextLine(
                            context,
                            WidgetStore.digits(row.title == null ? "" : row.title, fa),
                            10.5f,
                            currentTheme.accent,
                            WidgetBitmapRenderer.WEIGHT_BOLD,
                            Math.max(150, wDp - 40),
                            false,
                            false,
                            ROW_TEXT_SCALE
                        )
                    );
                    Intent fillIn = new Intent();
                    fillIn.putExtra(BaseWidgetProvider.EXTRA_ITEM_KIND, TodayTasksWidgetProvider.KIND_OPEN_APP);
                    fillIn.putExtra(BaseWidgetProvider.EXTRA_ITEM_ID, "");
                    fillIn.putExtra(BaseWidgetProvider.EXTRA_SUBTASK_ID, "");
                    rv.setOnClickFillInIntent(R.id.row_root, fillIn);
                    return rv;
                }

                boolean isSubtask = "subtask".equals(row.kind);
                int dividerColor = WidgetStore.withAlpha(currentTheme.border, 70);
                int sepColor = WidgetStore.withAlpha(currentTheme.textMuted, 130);

                rv.setViewVisibility(R.id.row_subtask_indent, isSubtask ? View.VISIBLE : View.GONE);
                if (isSubtask) {
                    rv.setInt(
                        R.id.row_subtask_indent,
                        "setBackgroundColor",
                        WidgetStore.withAlpha(row.completed ? 0xFF10B981 : currentTheme.textMuted, 110)
                    );
                }

                rv.setViewVisibility(R.id.row_checkbox, View.VISIBLE);
                rv.setImageViewResource(
                    R.id.row_checkbox,
                    row.completed ? R.drawable.ic_widget_check_on : R.drawable.ic_widget_check_off
                );
                rv.setInt(
                    R.id.row_checkbox,
                    "setColorFilter",
                    row.completed
                        ? 0xFF10B981
                        : (isSubtask ? WidgetStore.withAlpha(currentTheme.textMuted, 210) : currentTheme.textMuted)
                );

                int baseMaxDp = Math.max(120, wDp - (isSubtask ? 94 : 70));
                int titleMaxDp = "chelle".equals(row.kind)
                    ? Math.max(90, baseMaxDp - 95)
                    : ("routine".equals(row.kind)
                        ? Math.max(110, baseMaxDp - 52)
                        : ("task".equals(row.kind) && row.meta != null && !row.meta.isEmpty()
                            ? Math.max(110, baseMaxDp - 40)
                            : baseMaxDp));

                rv.setViewVisibility(R.id.row_title, View.VISIBLE);
                rv.setImageViewBitmap(
                    R.id.row_title,
                    WidgetBitmapRenderer.renderTextLine(
                        context,
                        WidgetStore.digits(row.title == null ? "" : row.title, fa),
                        isSubtask ? 11f : 12f,
                        row.completed
                            ? currentTheme.textMuted
                            : (isSubtask ? currentTheme.textSecondary : currentTheme.textPrimary),
                        isSubtask ? WidgetBitmapRenderer.WEIGHT_MEDIUM : WidgetBitmapRenderer.WEIGHT_BOLD,
                        titleMaxDp,
                        false,
                        row.completed,
                        ROW_TEXT_SCALE
                    )
                );

                if ("routine".equals(row.kind)) {
                    if (routineBmp == null) {
                        routineBmp = WidgetBitmapRenderer.renderBadge(
                            context,
                            "روتین",
                            9.2f,
                            0xFFF43F5E,
                            0x26F43F5E,
                            0x55F43F5E
                        );
                    }
                    rv.setViewVisibility(R.id.row_sep, View.VISIBLE);
                    rv.setInt(R.id.row_sep, "setBackgroundColor", sepColor);
                    rv.setViewVisibility(R.id.row_badge, View.VISIBLE);
                    rv.setImageViewBitmap(R.id.row_badge, routineBmp);
                    rv.setViewVisibility(R.id.row_meta, View.GONE);
                } else if ("chelle".equals(row.kind)) {
                    if (chelleBmp == null) {
                        chelleBmp = WidgetBitmapRenderer.renderBadge(
                            context,
                            "چله",
                            9.2f,
                            0xFFF59E0B,
                            0x26F59E0B,
                            0x55F59E0B
                        );
                    }
                    rv.setViewVisibility(R.id.row_sep, View.VISIBLE);
                    rv.setInt(R.id.row_sep, "setBackgroundColor", sepColor);
                    rv.setViewVisibility(R.id.row_badge, View.VISIBLE);
                    rv.setImageViewBitmap(R.id.row_badge, chelleBmp);
                    if (row.meta != null && !row.meta.isEmpty()) {
                        rv.setViewVisibility(R.id.row_meta, View.VISIBLE);
                        rv.setImageViewBitmap(
                            R.id.row_meta,
                            WidgetBitmapRenderer.renderTextLine(
                                context,
                                WidgetStore.digits(row.meta, fa),
                                9.5f,
                                row.completed ? 0xFF10B981 : row.color,
                                WidgetBitmapRenderer.WEIGHT_BOLD,
                                72,
                                false,
                                false,
                                ROW_TEXT_SCALE
                            )
                        );
                    } else {
                        rv.setViewVisibility(R.id.row_meta, View.GONE);
                    }
                } else if ("task".equals(row.kind) && row.meta != null && !row.meta.isEmpty()) {
                    rv.setViewVisibility(R.id.row_sep, View.GONE);
                    rv.setViewVisibility(R.id.row_badge, View.GONE);
                    rv.setViewVisibility(R.id.row_meta, View.VISIBLE);
                    rv.setImageViewBitmap(
                        R.id.row_meta,
                        WidgetBitmapRenderer.renderTextLine(
                            context,
                            WidgetStore.digits(row.meta, fa),
                            9.5f,
                            row.completed ? 0xFF10B981 : currentTheme.textMuted,
                            WidgetBitmapRenderer.WEIGHT_BOLD,
                            42,
                            false,
                            false,
                            ROW_TEXT_SCALE
                        )
                    );
                } else {
                    rv.setViewVisibility(R.id.row_sep, View.GONE);
                    rv.setViewVisibility(R.id.row_badge, View.GONE);
                    rv.setViewVisibility(R.id.row_meta, View.GONE);
                }

                rv.setInt(R.id.row_divider, "setBackgroundColor", dividerColor);
                rv.setViewVisibility(
                    R.id.row_divider,
                    (isVeryLast || hasNextSubtask) ? View.GONE : View.VISIBLE
                );

                Intent fillIn = new Intent();
                fillIn.putExtra(BaseWidgetProvider.EXTRA_ITEM_KIND, row.kind);
                fillIn.putExtra(BaseWidgetProvider.EXTRA_ITEM_ID, row.id != null ? row.id : "");
                fillIn.putExtra(BaseWidgetProvider.EXTRA_SUBTASK_ID, row.subtaskId != null ? row.subtaskId : "");
                rv.setOnClickFillInIntent(R.id.row_root, fillIn);

                return rv;
            } catch (Throwable ignored) {
                return buildEmptyRow();
            }
        }

        private RemoteViews buildEmptyRow() {
            RemoteViews rv = new RemoteViews(context.getPackageName(), R.layout.widget_today_row);
            rv.setViewVisibility(R.id.row_subtask_indent, View.GONE);
            rv.setViewVisibility(R.id.row_checkbox, View.INVISIBLE);
            rv.setViewVisibility(R.id.row_title, View.GONE);
            rv.setViewVisibility(R.id.row_sep, View.GONE);
            rv.setViewVisibility(R.id.row_badge, View.GONE);
            rv.setViewVisibility(R.id.row_meta, View.GONE);
            rv.setViewVisibility(R.id.row_divider, View.GONE);
            return rv;
        }

        @Override
        public RemoteViews getLoadingView() {
            return buildEmptyRow();
        }

        @Override
        public int getViewTypeCount() {
            return 1;
        }

        @Override
        public long getItemId(int position) {
            synchronized (stateLock) {
                if (rows == null || position < 0 || position >= rows.size()) {
                    return position;
                }
                TodayTasksWidgetProvider.RowItem r = rows.get(position);
                String key = (r.kind != null ? r.kind : "")
                    + "|" + (r.id != null ? r.id : "")
                    + "|" + (r.subtaskId != null ? r.subtaskId : "");
                return fnv1a64(key);
            }
        }

        private static long fnv1a64(String s) {
            long hash = 0xcbf29ce484222325L;
            for (int i = 0; i < s.length(); i++) {
                hash ^= s.charAt(i);
                hash *= 0x100000001b3L;
            }
            return hash;
        }

        @Override
        public boolean hasStableIds() {
            return true;
        }
    }
}
