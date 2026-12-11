import type { Action } from 'svelte/action';

const HOLD_MS = 450;
const MOVE_TOLERANCE_PX = 10;

/**
 * Press-and-hold gesture (450 ms) that cancels on scroll/move. The click that
 * normally follows a long-press is suppressed in the capture phase so the card
 * body action (toggle, step, relapse) never fires by accident.
 *
 * Pointer starts inside a nested button are ignored, so stepping buttons and
 * action badges keep their own gestures.
 */
export const longPress: Action<HTMLElement, () => void> = (node, handler) => {
  let current = handler;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let suppressTimer: ReturnType<typeof setTimeout> | null = null;
  let suppressClick = false;
  let startX = 0;
  let startY = 0;

  function clearTimer(): void {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function clearSuppress(): void {
    if (suppressTimer) {
      clearTimeout(suppressTimer);
      suppressTimer = null;
    }
    suppressClick = false;
  }

  function onPointerDown(event: PointerEvent): void {
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    const target = event.target as HTMLElement | null;
    const innerButton = target?.closest('button');
    if (innerButton && (innerButton as unknown) !== (node as unknown)) return;

    startX = event.clientX;
    startY = event.clientY;
    clearTimer();
    clearSuppress();
    timer = setTimeout(() => {
      timer = null;
      suppressClick = true;
      current();
      suppressTimer = setTimeout(() => {
        suppressClick = false;
      }, 700);
    }, HOLD_MS);
  }

  function onPointerMove(event: PointerEvent): void {
    if (!timer) return;
    if (Math.hypot(event.clientX - startX, event.clientY - startY) > MOVE_TOLERANCE_PX) {
      clearTimer();
    }
  }

  function onPointerEnd(): void {
    clearTimer();
  }

  function onClickCapture(event: MouseEvent): void {
    if (!suppressClick) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick = false;
  }

  node.addEventListener('pointerdown', onPointerDown);
  node.addEventListener('pointermove', onPointerMove);
  node.addEventListener('pointerup', onPointerEnd);
  node.addEventListener('pointercancel', onPointerEnd);
  node.addEventListener('pointerleave', onPointerEnd);
  node.addEventListener('click', onClickCapture, true);
  window.addEventListener('scroll', onPointerEnd, true);

  return {
    update(next: () => void) {
      current = next;
    },
    destroy() {
      clearTimer();
      clearSuppress();
      node.removeEventListener('pointerdown', onPointerDown);
      node.removeEventListener('pointermove', onPointerMove);
      node.removeEventListener('pointerup', onPointerEnd);
      node.removeEventListener('pointercancel', onPointerEnd);
      node.removeEventListener('pointerleave', onPointerEnd);
      node.removeEventListener('click', onClickCapture, true);
      window.removeEventListener('scroll', onPointerEnd, true);
    }
  };
};
