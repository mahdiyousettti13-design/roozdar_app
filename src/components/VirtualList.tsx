import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

interface VirtualWindowListProps<T> {
  items: T[];
  itemKey: (item: T, index: number) => string;
  renderItem: (item: T, index: number) => React.ReactNode;
  estimateSize?: number;
  gap?: number;
  overscanPx?: number;
  virtualizeThreshold?: number;
  className?: string;
  scrollContainerRef?: React.RefObject<HTMLElement | null>;
}

/**
 * Lightweight, zero-dependency variable-height virtualized list supporting both
 * document (window) scrolling and custom overflow-y scroll containers in RTL layouts.
 */
export function VirtualWindowList<T>({
  items,
  itemKey,
  renderItem,
  estimateSize = 112,
  gap = 10,
  overscanPx = 420,
  virtualizeThreshold = 14,
  className = '',
  scrollContainerRef,
}: VirtualWindowListProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const heightsRef = useRef<Map<string, number>>(new Map());
  const elementKeyMapRef = useRef<WeakMap<Element, string>>(new WeakMap());
  const observerRef = useRef<ResizeObserver | null>(null);
  const [measureTick, setMeasureTick] = useState(0);
  const [scrollWindow, setScrollWindow] = useState<{
    relTop: number;
    viewportHeight: number;
  }>({
    relTop: 0,
    viewportHeight: typeof window !== 'undefined' ? window.innerHeight || 800 : 800,
  });

  const shouldVirtualize = items.length > virtualizeThreshold;

  // Prune stale cached heights occasionally when items shrink drastically
  useEffect(() => {
    if (!shouldVirtualize || heightsRef.current.size <= items.length * 2 + 40) return;
    const valid = new Set<string>();
    for (let i = 0; i < items.length; i += 1) {
      valid.add(itemKey(items[i], i));
    }
    for (const k of heightsRef.current.keys()) {
      if (!valid.has(k)) heightsRef.current.delete(k);
    }
  }, [items, itemKey, shouldVirtualize]);

  // Shared ResizeObserver to track variable-height rows (e.g. expanded subtasks)
  useEffect(() => {
    if (!shouldVirtualize || typeof ResizeObserver === 'undefined') return;
    let rafId = 0;
    const ro = new ResizeObserver((entries) => {
      let changed = false;
      for (const entry of entries) {
        const key = elementKeyMapRef.current.get(entry.target);
        if (!key) continue;
        const nextH = Math.ceil(
          entry.borderBoxSize?.[0]?.blockSize ??
            entry.contentRect?.height ??
            (entry.target as HTMLElement).offsetHeight
        );
        if (nextH > 0 && heightsRef.current.get(key) !== nextH) {
          heightsRef.current.set(key, nextH);
          changed = true;
        }
      }
      if (changed && !rafId) {
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          setMeasureTick((t) => t + 1);
        });
      }
    });
    observerRef.current = ro;
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      observerRef.current = null;
    };
  }, [shouldVirtualize]);

  // Scroll + resize window sync (rAF-throttled)
  useEffect(() => {
    if (!shouldVirtualize) return;
    let rafId = 0;
    const scrollEl = scrollContainerRef?.current ?? null;

    const updateViewport = () => {
      rafId = 0;
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (scrollEl) {
        const scRect = scrollEl.getBoundingClientRect();
        setScrollWindow({
          relTop: scRect.top - rect.top,
          viewportHeight: scrollEl.clientHeight || 720,
        });
      } else {
        setScrollWindow({
          relTop: -rect.top,
          viewportHeight: window.innerHeight || 800,
        });
      }
    };

    const schedule = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(updateViewport);
      }
    };

    updateViewport();

    if (scrollEl) {
      scrollEl.addEventListener('scroll', schedule, {passive: true});
    } else {
      window.addEventListener('scroll', schedule, {passive: true});
    }
    window.addEventListener('resize', schedule, {passive: true});

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (scrollEl) {
        scrollEl.removeEventListener('scroll', schedule);
      } else {
        window.removeEventListener('scroll', schedule);
      }
      window.removeEventListener('resize', schedule);
    };
  }, [shouldVirtualize, scrollContainerRef, items.length]);

  const registerRowRef = useCallback(
    (key: string) => (el: HTMLDivElement | null) => {
      const ro = observerRef.current;
      if (!el) return;
      elementKeyMapRef.current.set(el, key);
      const h = el.offsetHeight;
      if (h > 0 && heightsRef.current.get(key) !== h) {
        heightsRef.current.set(key, h);
        setMeasureTick((t) => t + 1);
      }
      ro?.observe(el);
    },
    []
  );

  // Prefix offsets array for O(log N) range binary search
  const {offsets, totalHeight, keys} = useMemo(() => {
    const count = items.length;
    const off = new Float64Array(count);
    const kList = new Array<string>(count);
    let y = 0;
    for (let i = 0; i < count; i += 1) {
      const k = itemKey(items[i], i);
      kList[i] = k;
      off[i] = y;
      const h = heightsRef.current.get(k) ?? estimateSize;
      y += h + (i < count - 1 ? gap : 0);
    }
    return {offsets: off, totalHeight: y, keys: kList};
    // measureTick intentionally triggers recalculation when measured heights update
  }, [items, itemKey, estimateSize, gap, measureTick]);

  if (!shouldVirtualize) {
    return (
      <div className={className} style={{display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: `${gap}px`}}>
        {items.map((item, idx) => (
          <React.Fragment key={itemKey(item, idx)}>{renderItem(item, idx)}</React.Fragment>
        ))}
      </div>
    );
  }

  const minY = Math.max(0, scrollWindow.relTop - overscanPx);
  const maxY = scrollWindow.relTop + scrollWindow.viewportHeight + overscanPx;

  // Binary search start index
  let lo = 0;
  let hi = items.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const k = keys[mid];
    const endY = offsets[mid] + (heightsRef.current.get(k) ?? estimateSize);
    if (endY < minY) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  const startIdx = Math.max(0, lo);

  let endIdx = startIdx;
  while (endIdx < items.length - 1 && offsets[endIdx] <= maxY) {
    endIdx += 1;
  }

  const slice: React.ReactNode[] = [];
  for (let i = startIdx; i <= endIdx; i += 1) {
    const k = keys[i];
    const top = offsets[i];
    slice.push(
      <div
        key={k}
        ref={registerRowRef(k)}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          transform: `translateY(${top}px)`,
        }}
      >
        {renderItem(items[i], i)}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        position: 'relative',
        height: `${Math.max(0, totalHeight)}px`,
        width: '100%',
      }}
    >
      {slice}
    </div>
  );
}

interface VirtualWindowGridProps<T> {
  items: T[];
  itemKey: (item: T, index: number) => string;
  renderItem: (item: T, index: number) => React.ReactNode;
  getColumnCount: (containerWidthPx: number) => number;
  estimateRowHeight: number | ((colWidthPx: number, cols: number) => number);
  gap?: number;
  overscanPx?: number;
  virtualizeThreshold?: number;
  className?: string;
  scrollContainerRef?: React.RefObject<HTMLElement | null>;
}

/**
 * Responsive RTL-safe virtualized CSS Grid grouped by rows so browser handles
 * RTL column placement cleanly while DOM only mounts visible rows.
 */
export function VirtualWindowGrid<T>({
  items,
  itemKey,
  renderItem,
  getColumnCount,
  estimateRowHeight,
  gap = 10,
  overscanPx = 420,
  virtualizeThreshold = 15,
  className = '',
  scrollContainerRef,
}: VirtualWindowGridProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rowHeightsRef = useRef<Map<number, number>>(new Map());
  const rowObserverRef = useRef<ResizeObserver | null>(null);
  const rowElIndexMapRef = useRef<WeakMap<Element, number>>(new WeakMap());
  const [measureTick, setMeasureTick] = useState(0);
  const [containerWidth, setContainerWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.min(window.innerWidth - 32, 480) : 360
  );
  const [scrollWindow, setScrollWindow] = useState<{
    relTop: number;
    viewportHeight: number;
  }>({
    relTop: 0,
    viewportHeight: typeof window !== 'undefined' ? window.innerHeight || 800 : 800,
  });

  const shouldVirtualize = items.length > virtualizeThreshold;

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const w = el.clientWidth;
    if (w > 0 && w !== containerWidth) {
      setContainerWidth(w);
    }
  }, [items.length]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.floor(entries[0]?.contentRect.width ?? el.clientWidth);
      if (w > 0) {
        setContainerWidth((prev) => {
          if (prev !== w) {
            rowHeightsRef.current.clear();
            return w;
          }
          return prev;
        });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [shouldVirtualize]);

  useEffect(() => {
    if (!shouldVirtualize || typeof ResizeObserver === 'undefined') return;
    let rafId = 0;
    const ro = new ResizeObserver((entries) => {
      let changed = false;
      for (const entry of entries) {
        const rowIdx = rowElIndexMapRef.current.get(entry.target);
        if (rowIdx === undefined) continue;
        const h = Math.ceil(
          entry.borderBoxSize?.[0]?.blockSize ??
            entry.contentRect?.height ??
            (entry.target as HTMLElement).offsetHeight
        );
        if (h > 0 && rowHeightsRef.current.get(rowIdx) !== h) {
          rowHeightsRef.current.set(rowIdx, h);
          changed = true;
        }
      }
      if (changed && !rafId) {
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          setMeasureTick((t) => t + 1);
        });
      }
    });
    rowObserverRef.current = ro;
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      rowObserverRef.current = null;
    };
  }, [shouldVirtualize]);

  useEffect(() => {
    if (!shouldVirtualize) return;
    let rafId = 0;
    const scrollEl = scrollContainerRef?.current ?? null;

    const updateViewport = () => {
      rafId = 0;
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (scrollEl) {
        const scRect = scrollEl.getBoundingClientRect();
        setScrollWindow({
          relTop: scRect.top - rect.top,
          viewportHeight: scrollEl.clientHeight || 720,
        });
      } else {
        setScrollWindow({
          relTop: -rect.top,
          viewportHeight: window.innerHeight || 800,
        });
      }
    };

    const schedule = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(updateViewport);
      }
    };

    updateViewport();

    if (scrollEl) {
      scrollEl.addEventListener('scroll', schedule, {passive: true});
    } else {
      window.addEventListener('scroll', schedule, {passive: true});
    }
    window.addEventListener('resize', schedule, {passive: true});

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (scrollEl) {
        scrollEl.removeEventListener('scroll', schedule);
      } else {
        window.removeEventListener('scroll', schedule);
      }
      window.removeEventListener('resize', schedule);
    };
  }, [shouldVirtualize, scrollContainerRef, items.length]);

  const registerRowEl = useCallback(
    (rowIdx: number) => (el: HTMLDivElement | null) => {
      if (!el) return;
      rowElIndexMapRef.current.set(el, rowIdx);
      const h = el.offsetHeight;
      if (h > 0 && rowHeightsRef.current.get(rowIdx) !== h) {
        rowHeightsRef.current.set(rowIdx, h);
        setMeasureTick((t) => t + 1);
      }
      rowObserverRef.current?.observe(el);
    },
    []
  );

  const cols = Math.max(1, getColumnCount(containerWidth));
  const colWidth = Math.max(60, (containerWidth - gap * (cols - 1)) / cols);
  const estRowH =
    typeof estimateRowHeight === 'function'
      ? Math.max(60, Math.round(estimateRowHeight(colWidth, cols)))
      : estimateRowHeight;
  const rowCount = Math.ceil(items.length / cols);

  const {rowOffsets, totalHeight} = useMemo(() => {
    const off = new Float64Array(rowCount);
    let y = 0;
    for (let r = 0; r < rowCount; r += 1) {
      off[r] = y;
      const h = rowHeightsRef.current.get(r) ?? estRowH;
      y += h + (r < rowCount - 1 ? gap : 0);
    }
    return {rowOffsets: off, totalHeight: y};
  }, [rowCount, estRowH, gap, measureTick]);

  if (!shouldVirtualize) {
    return (
      <div
        ref={containerRef}
        className={className}
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gap: `${gap}px`,
        }}
      >
        {items.map((item, idx) => (
          <React.Fragment key={itemKey(item, idx)}>{renderItem(item, idx)}</React.Fragment>
        ))}
      </div>
    );
  }

  if (rowCount === 0) {
    return <div ref={containerRef} className={className} />;
  }

  const minY = Math.max(0, scrollWindow.relTop - overscanPx);
  const maxY = scrollWindow.relTop + scrollWindow.viewportHeight + overscanPx;

  let lo = 0;
  let hi = rowCount - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const endY = rowOffsets[mid] + (rowHeightsRef.current.get(mid) ?? estRowH);
    if (endY < minY) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  const startRow = Math.max(0, lo);

  let endRow = startRow;
  while (endRow < rowCount - 1 && rowOffsets[endRow] <= maxY) {
    endRow += 1;
  }

  const rows: React.ReactNode[] = [];
  for (let r = startRow; r <= endRow; r += 1) {
    const startItemIdx = r * cols;
    const endItemIdx = Math.min(items.length, startItemIdx + cols);
    const cells: React.ReactNode[] = [];
    for (let idx = startItemIdx; idx < endItemIdx; idx += 1) {
      cells.push(
        <React.Fragment key={itemKey(items[idx], idx)}>
          {renderItem(items[idx], idx)}
        </React.Fragment>
      );
    }
    rows.push(
      <div
        key={`row_${r}`}
        ref={registerRowEl(r)}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          transform: `translateY(${rowOffsets[r]}px)`,
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gap: `${gap}px`,
        }}
      >
        {cells}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        position: 'relative',
        height: `${Math.max(0, totalHeight)}px`,
        width: '100%',
      }}
    >
      {rows}
    </div>
  );
}

interface VirtualContainerListProps<T> {
  items: T[];
  itemKey: (item: T, index: number) => string;
  renderItem: (item: T, index: number) => React.ReactNode;
  estimateSize?: number;
  gap?: number;
  overscanCount?: number;
  containerClassName?: string;
}

/**
 * Fixed-height scrollable list virtualizer for compact nested boxes
 * (e.g. Level 50 catalog roadmap & draw history logs).
 */
export function VirtualContainerList<T>({
  items,
  itemKey,
  renderItem,
  estimateSize = 54,
  gap = 6,
  overscanCount = 6,
  containerClassName = 'max-h-[28rem] overflow-y-auto pr-0.5',
}: VirtualContainerListProps<T>) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewHeight, setViewHeight] = useState(420);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    setViewHeight(el.clientHeight || 420);
    let rafId = 0;
    const onScroll = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          setScrollTop(el.scrollTop);
        });
      }
    };
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => setViewHeight(el.clientHeight || 420))
        : null;
    ro?.observe(el);
    el.addEventListener('scroll', onScroll, {passive: true});
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      el.removeEventListener('scroll', onScroll);
      ro?.disconnect();
    };
  }, []);

  if (items.length <= 20) {
    return (
      <div ref={scrollRef} className={containerClassName}>
        <div style={{display: 'grid', gap: `${gap}px`}}>
          {items.map((item, idx) => (
            <React.Fragment key={itemKey(item, idx)}>{renderItem(item, idx)}</React.Fragment>
          ))}
        </div>
      </div>
    );
  }

  const stride = estimateSize + gap;
  const totalHeight = Math.max(0, items.length * stride - gap);
  const startIdx = Math.max(0, Math.floor(scrollTop / stride) - overscanCount);
  const endIdx = Math.min(
    items.length - 1,
    Math.ceil((scrollTop + viewHeight) / stride) + overscanCount
  );

  const slice: React.ReactNode[] = [];
  for (let i = startIdx; i <= endIdx; i += 1) {
    slice.push(
      <div
        key={itemKey(items[i], i)}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          transform: `translateY(${i * stride}px)`,
        }}
      >
        {renderItem(items[i], i)}
      </div>
    );
  }

  return (
    <div ref={scrollRef} className={containerClassName}>
      <div style={{position: 'relative', height: `${totalHeight}px`, width: '100%'}}>
        {slice}
      </div>
    </div>
  );
}
