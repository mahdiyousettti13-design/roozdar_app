import {useEffect} from 'react';

function isEditableElement(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
  if (el.tagName === 'INPUT') {
    const type = (el as HTMLInputElement).type?.toLowerCase() ?? 'text';
    return !['checkbox', 'radio', 'range', 'button', 'submit', 'reset', 'file', 'color'].includes(type);
  }
  return false;
}

/**
 * Synchronizes CSS viewport variables (--vvh, --vvt, --keyboard-offset) and
 * html[data-keyboard-open] using window.visualViewport so Android WebView / mobile
 * soft keyboards never cover focused inputs, action buttons, or leave grey gaps.
 */
export function useVisualViewportSync(): void {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const root = document.documentElement;
    let maxWindowHeight = window.innerHeight;
    let rafId: number | null = null;
    let scrollTimer1: number | null = null;
    let scrollTimer2: number | null = null;

    const applyViewportMetrics = () => {
      rafId = null;
      const vv = window.visualViewport;
      const winH = window.innerHeight;
      if (winH > maxWindowHeight && (!vv || vv.height >= winH - 12)) {
        maxWindowHeight = winH;
      }

      const vvh = vv ? Math.max(240, Math.round(vv.height)) : winH;
      const vvt = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;

      // Measure height shrunk relative to baseline layout viewport
      const keyboardOffsetFromWin = vv ? Math.max(0, Math.round(winH - vv.height - vv.offsetTop)) : 0;
      const keyboardOffsetFromMax = Math.max(0, Math.round(maxWindowHeight - vvh));
      const effectiveOffset = Math.max(keyboardOffsetFromWin, keyboardOffsetFromMax > 130 ? keyboardOffsetFromMax : 0);

      const focusedEditable = isEditableElement(document.activeElement);
      const keyboardOpen =
        keyboardOffsetFromWin > 90 || (focusedEditable && keyboardOffsetFromMax > 120);

      root.style.setProperty('--vvh', `${vvh}px`);
      root.style.setProperty('--vvt', `${vvt}px`);
      root.style.setProperty('--keyboard-offset', `${effectiveOffset}px`);
      root.setAttribute('data-keyboard-open', keyboardOpen ? 'true' : 'false');
    };

    const scheduleApply = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(applyViewportMetrics);
    };

    const scrollActiveFieldIntoView = (target: Element | null) => {
      if (!isEditableElement(target)) return;
      if (scrollTimer1 !== null) window.clearTimeout(scrollTimer1);
      if (scrollTimer2 !== null) window.clearTimeout(scrollTimer2);

      const runScroll = () => {
        if (!document.body.contains(target)) return;
        const isPerf = root.getAttribute('data-performance') === 'true';
        try {
          target.scrollIntoView({
            behavior: isPerf ? 'auto' : 'smooth',
            block: 'center',
            inline: 'nearest',
          });
        } catch {
          target.scrollIntoView();
        }
      };

      scrollTimer1 = window.setTimeout(() => {
        scheduleApply();
        runScroll();
      }, 110);

      // Second pass catches delayed Android IME resize animation
      scrollTimer2 = window.setTimeout(() => {
        scheduleApply();
        runScroll();
      }, 330);
    };

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target instanceof Element ? e.target : document.activeElement;
      scheduleApply();
      scrollActiveFieldIntoView(target);
    };

    const handleFocusOut = () => {
      window.setTimeout(() => {
        if (!isEditableElement(document.activeElement)) {
          scheduleApply();
        }
      }, 90);
    };

    const handleWindowResize = () => {
      if (!isEditableElement(document.activeElement) && window.innerHeight > maxWindowHeight) {
        maxWindowHeight = window.innerHeight;
      }
      scheduleApply();
    };

    applyViewportMetrics();

    const vv = window.visualViewport;
    vv?.addEventListener('resize', scheduleApply);
    vv?.addEventListener('scroll', scheduleApply);
    window.addEventListener('resize', handleWindowResize);
    window.addEventListener('orientationchange', handleWindowResize);
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (scrollTimer1 !== null) window.clearTimeout(scrollTimer1);
      if (scrollTimer2 !== null) window.clearTimeout(scrollTimer2);
      vv?.removeEventListener('resize', scheduleApply);
      vv?.removeEventListener('scroll', scheduleApply);
      window.removeEventListener('resize', handleWindowResize);
      window.removeEventListener('orientationchange', handleWindowResize);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
    };
  }, []);
}
