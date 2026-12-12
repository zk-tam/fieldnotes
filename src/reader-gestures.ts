import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";

type Point = { x: number; y: number };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const clampZoom = (v: number) => Math.max(1, Math.min(3, v));
const doubleTapMs = 290;

// Keep the page point under the fingers fixed as the sheet changes size.
// Vertical scrolling and zoomed one-finger panning stay with the browser.
export function useReaderGestures(
  viewport: RefObject<HTMLDivElement | null>,
  page: number,
  turn: (direction: number) => void,
) {
  const [zoom, commit] = useState(1);
  const liveZoom = useRef(1);

  const resize = useCallback(
    (value: number, from?: Point, to?: Point) => {
      const box = viewport.current;
      if (!box) return;
      const before = liveZoom.current;
      const after = clampZoom(value);
      const width = box.clientWidth;
      const origin = from ?? { x: width / 2, y: box.clientHeight / 2 };
      const target = to ?? origin;
      const margin = (z: number) =>
        Math.max(0, (width - Math.min(width, 880) * z) / 2);
      const left =
        ((box.scrollLeft + origin.x - margin(before)) * after) / before;
      const top = ((box.scrollTop + origin.y) * after) / before;
      liveZoom.current = after;
      box.style.setProperty("--page-zoom", String(after));
      box.scrollLeft = left + margin(after) - target.x;
      box.scrollTop = top - target.y;
    },
    [viewport],
  );

  function stepZoom(by: number) {
    // A pinch may have ended between the half-step button stops.
    const steps = liveZoom.current * 2;
    const value = by > 0 ? Math.floor(steps) + 1 : Math.ceil(steps) - 1;
    resize(value / 2);
    commit(liveZoom.current);
  }

  useLayoutEffect(() => {
    const box = viewport.current!;
    let finger:
      | (Point & {
          time: number;
          top: number;
          moved: boolean;
          vertical: boolean;
        })
      | undefined;
    let tap: (Point & { time: number; timer: number }) | undefined;
    let pinch: { center: Point; gap: number; scale: number } | undefined;
    let frame = 0;
    let pending: { center: Point; scale: number } | undefined;

    function clearTap() {
      if (tap) window.clearTimeout(tap.timer);
      tap = undefined;
    }
    function outside(e: PointerEvent) {
      if (!box.contains(e.target as Node)) clearTap();
    }
    function point(t: Touch) {
      const rect = box.getBoundingClientRect();
      return { x: t.clientX - rect.left, y: t.clientY - rect.top };
    }
    function pair(touches: TouchList) {
      const a = point(touches[0]),
        b = point(touches[1]);
      return {
        center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        gap: Math.max(1, distance(a, b)),
      };
    }
    function paint() {
      frame = 0;
      if (!pinch || !pending) return;
      resize(pending.scale, pinch.center, pending.center);
      pinch.center = pending.center;
      pending = undefined;
    }
    function finishPinch() {
      if (!pinch) return;
      cancelAnimationFrame(frame);
      paint();
      if (liveZoom.current < 1.04) resize(1, pinch.center);
      pinch = undefined;
      commit(liveZoom.current);
    }
    function start(e: TouchEvent) {
      if (e.touches.length > 1) {
        clearTap();
        finger = undefined;
        finishPinch();
        if (e.touches.length === 2)
          pinch = { ...pair(e.touches), scale: liveZoom.current };
        return;
      }
      const p = point(e.touches[0]);
      // An edge tap waits briefly so a double tap never advances a page.
      if (tap) {
        window.clearTimeout(tap.timer);
        if (distance(tap, p) > 36 || e.timeStamp - tap.time > doubleTapMs)
          clearTap();
      }
      finger = {
        ...p,
        time: e.timeStamp,
        top: box.scrollTop,
        moved: false,
        vertical: false,
      };
    }
    function move(e: TouchEvent) {
      if (e.touches.length > 1) {
        if (e.cancelable) e.preventDefault();
        if (pinch && e.touches.length === 2) {
          const { center, gap } = pair(e.touches);
          pending = { center, scale: (pinch.scale * gap) / pinch.gap };
          if (!frame) frame = requestAnimationFrame(paint);
        }
        return;
      }
      if (!finger) return;
      const p = point(e.touches[0]);
      if (!finger.moved && distance(finger, p) > 10) {
        clearTap();
        finger.moved = true;
        finger.vertical = Math.abs(p.y - finger.y) >= Math.abs(p.x - finger.x);
      }
    }
    function end(e: TouchEvent) {
      if (pinch) finishPinch();
      const first = finger;
      finger = undefined;
      if (!first || e.touches.length || !e.changedTouches.length) return;
      const p = point(e.changedTouches[0]);
      const dx = p.x - first.x,
        dy = p.y - first.y;
      const elapsed = e.timeStamp - first.time;
      if (first.vertical || Math.abs(box.scrollTop - first.top) > 5) {
        clearTap();
        return;
      }
      if (first.moved || distance(first, p) > 10) {
        clearTap();
        const threshold = Math.min(84, Math.max(40, box.clientWidth * 0.14));
        if (
          liveZoom.current === 1 &&
          Math.abs(dx) >= threshold &&
          Math.abs(dx) > Math.abs(dy) * 1.6 &&
          elapsed < 800
        ) {
          turn(dx < 0 ? 1 : -1);
        }
        return;
      }
      if (elapsed > 300) {
        clearTap();
        return;
      }
      if (tap && distance(tap, p) <= 36) {
        clearTap();
        resize(liveZoom.current > 1 ? 1 : 2, p);
        commit(liveZoom.current);
        return;
      }
      const edge = Math.min(112, box.clientWidth * 0.23);
      const direction = p.x < edge ? -1 : p.x > box.clientWidth - edge ? 1 : 0;
      tap = {
        ...p,
        time: e.timeStamp,
        timer: window.setTimeout(() => {
          tap = undefined;
          if (direction && liveZoom.current === 1) turn(direction);
        }, doubleTapMs),
      };
    }
    function cancel() {
      finger = undefined;
      clearTap();
      finishPinch();
    }
    document.addEventListener("pointerdown", outside, true);
    box.addEventListener("touchstart", start, { passive: true });
    box.addEventListener("touchmove", move, { passive: false });
    box.addEventListener("touchend", end);
    box.addEventListener("touchcancel", cancel);
    window.addEventListener("blur", cancel);
    return () => {
      clearTap();
      cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", outside, true);
      box.removeEventListener("touchstart", start);
      box.removeEventListener("touchmove", move);
      box.removeEventListener("touchend", end);
      box.removeEventListener("touchcancel", cancel);
      window.removeEventListener("blur", cancel);
    };
  }, [page, resize, turn, viewport]);
  return { zoom, stepZoom };
}
