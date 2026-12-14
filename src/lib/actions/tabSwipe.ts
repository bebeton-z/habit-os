/**
 * Horizontal tab-swipe gesture.
 *
 * Attaches touch listeners outside the markup so the app shell stays a plain
 * container, and ignores gestures that belong to vertical scrolling, form
 * fields, sliders, horizontally scrollable children, or open sheets/overlays.
 */
export interface TabSwipeOptions {
  /** Called with `1` for a left swipe (next tab) and `-1` for a right swipe. */
  onSwipe: (delta: 1 | -1) => void;
  /** Extra guard, e.g. an open full-screen session or a non-tab screen. */
  blocked?: () => boolean;
}

const MIN_DISTANCE = 64;
const AXIS_LOCK_RATIO = 1.4;
const AXIS_DEAD_ZONE = 10;

function isBlockedTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest('input, textarea, select, [contenteditable="true"]')) return true;
  if (target.closest('[role="dialog"], [aria-modal="true"]')) return true;

  let node: Element | null = target;
  while (node && node !== document.body) {
    const style = getComputedStyle(node);
    const overflowX = style.overflowX;
    if (
      (overflowX === 'auto' || overflowX === 'scroll') &&
      node.scrollWidth > node.clientWidth + 4
    ) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

/** Svelte action: swipe left/right on the node to step through tabs. */
export function tabSwipe(node: HTMLElement, options: TabSwipeOptions) {
  let current = options;
  let tracking = false;
  let axis: 'none' | 'x' | 'y' = 'none';
  let startX = 0;
  let startY = 0;

  function reset(): void {
    tracking = false;
    axis = 'none';
  }

  function onStart(event: TouchEvent): void {
    reset();
    if (event.touches.length !== 1) return;
    if (current.blocked?.()) return;
    if (isBlockedTarget(event.target)) return;

    const touch = event.touches[0];
    if (!touch) return;
    tracking = true;
    startX = touch.clientX;
    startY = touch.clientY;
  }

  function onMove(event: TouchEvent): void {
    if (!tracking || axis !== 'none') return;
    const touch = event.touches[0];
    if (!touch) return;

    const dx = touch.clientX - startX;
    const dy = touch.clientY - startY;
    if (Math.abs(dx) < AXIS_DEAD_ZONE && Math.abs(dy) < AXIS_DEAD_ZONE) return;

    // Lock to one axis so a diagonal scroll can never switch tabs.
    axis = Math.abs(dx) > Math.abs(dy) * AXIS_LOCK_RATIO ? 'x' : 'y';
  }

  function onEnd(event: TouchEvent): void {
    if (!tracking) return;
    const wasHorizontal = axis === 'x';
    reset();
    if (!wasHorizontal) return;

    const touch = event.changedTouches[0];
    if (!touch) return;

    const dx = touch.clientX - startX;
    const dy = touch.clientY - startY;
    if (Math.abs(dx) < MIN_DISTANCE) return;
    if (Math.abs(dx) < Math.abs(dy) * AXIS_LOCK_RATIO) return;

    current.onSwipe(dx < 0 ? 1 : -1);
  }

  node.addEventListener('touchstart', onStart, { passive: true });
  node.addEventListener('touchmove', onMove, { passive: true });
  node.addEventListener('touchend', onEnd, { passive: true });
  node.addEventListener('touchcancel', reset, { passive: true });

  return {
    update(next: TabSwipeOptions): void {
      current = next;
    },
    destroy(): void {
      node.removeEventListener('touchstart', onStart);
      node.removeEventListener('touchmove', onMove);
      node.removeEventListener('touchend', onEnd);
      node.removeEventListener('touchcancel', reset);
    }
  };
}
