import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';

export interface CardDragHandleProps {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  'aria-label': string;
  title: string;
}

export interface CardOrderController {
  order: string[];
  draggingId: string | null;
  overId: string | null;
  handleProps: (id: string, label: string) => CardDragHandleProps;
  move: (id: string, direction: -1 | 1) => void;
}

function uniqueIds(ids: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result;
}

export function normalizeCardOrder(current: readonly string[], defaults: readonly string[]): string[] {
  const allowed = new Set(defaults);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const id of current) {
    if (!allowed.has(id) || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  for (const id of defaults) {
    if (seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  return result;
}

function readOrder(defaults: readonly string[], storageKey: string): string[] {
  if (typeof window === 'undefined') return uniqueIds(defaults);
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return uniqueIds(defaults);
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return uniqueIds(defaults);
    const stored = parsed.filter((value): value is string => typeof value === 'string');
    return normalizeCardOrder(stored, defaults);
  } catch {
    return uniqueIds(defaults);
  }
}

export function reorderCardIds(
  order: readonly string[],
  draggedId: string,
  targetId: string,
): string[] {
  if (draggedId === targetId) return [...order];
  const from = order.indexOf(draggedId);
  const targetIndexBefore = order.indexOf(targetId);
  if (from < 0 || targetIndexBefore < 0) return [...order];
  const next = [...order];
  const [moved] = next.splice(from, 1);
  const targetIndex = next.indexOf(targetId);
  const insertIndex = from < targetIndexBefore ? targetIndex + 1 : targetIndex;
  next.splice(insertIndex, 0, moved);
  return next;
}

/**
 * Reusable card-order hook: drag from a handle with pointer events, or focus
 * the handle and use Alt+ArrowUp/Down. The chosen order is persisted in
 * localStorage. Pointer events cover mouse, pen and touch, and make the drag
 * behavior deterministic across browsers.
 */
export function useCardOrder(defaults: readonly string[], storageKey: string): CardOrderController {
  const [order, setOrder] = useState<string[]>(() => readOrder(defaults, storageKey));
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const draggingRef = useRef<string | null>(null);
  const overRef = useRef<string | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const orderRef = useRef(order);

  useEffect(() => {
    orderRef.current = order;
  }, [order]);

  useEffect(() => {
    setOrder((current) => {
      const next = normalizeCardOrder(current, defaults);
      return next.join('|') === current.join('|') ? current : next;
    });
  }, [defaults]);

  const persist = useCallback(
    (next: string[]) => {
      setOrder(next);
      orderRef.current = next;
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // A blocked storage write must not break local ordering in this session.
      }
    },
    [storageKey],
  );

  const move = useCallback(
    (id: string, direction: -1 | 1) => {
      const from = order.indexOf(id);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= order.length) return;
      const next = [...order];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      persist(next);
    },
    [order, persist],
  );

  const handleProps = useCallback(
    (id: string, label: string): CardDragHandleProps => ({
      onPointerDown: (event) => {
        if (event.button !== 0 || !event.isPrimary) return;
        event.currentTarget.focus({ preventScroll: true });
        event.preventDefault();
        draggingRef.current = id;
        pointerIdRef.current = event.pointerId;
        overRef.current = null;
        setDraggingId(id);
        setOverId(null);
        event.currentTarget.setPointerCapture(event.pointerId);
      },
      onPointerMove: (event) => {
        if (draggingRef.current !== id || pointerIdRef.current !== event.pointerId) return;
        event.preventDefault();
        const element = document.elementFromPoint(event.clientX, event.clientY);
        const slot = element instanceof Element ? element.closest('[data-card-id]') : null;
        const target = slot?.getAttribute('data-card-id') ?? null;
        const nextTarget =
          target && target !== id && orderRef.current.includes(target) ? target : null;
        if (overRef.current !== nextTarget) {
          overRef.current = nextTarget;
          setOverId(nextTarget);
        }
      },
      onPointerUp: (event) => {
        if (draggingRef.current !== id || pointerIdRef.current !== event.pointerId) return;
        const target = overRef.current;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
        draggingRef.current = null;
        pointerIdRef.current = null;
        overRef.current = null;
        setDraggingId(null);
        setOverId(null);
        if (target) persist(reorderCardIds(orderRef.current, id, target));
      },
      onPointerCancel: (event) => {
        if (draggingRef.current !== id || pointerIdRef.current !== event.pointerId) return;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
        draggingRef.current = null;
        pointerIdRef.current = null;
        overRef.current = null;
        setDraggingId(null);
        setOverId(null);
      },
      onKeyDown: (event) => {
        if (!event.altKey) return;
        if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
          event.preventDefault();
          move(id, -1);
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
          event.preventDefault();
          move(id, 1);
        }
      },
      'aria-label': `拖动调整${label}卡片顺序；Alt 加上下方向键移动`,
      title: `拖动调整${label}卡片顺序（Alt+↑/↓）`,
    }),
    [move, persist],
  );

  return { order, draggingId, overId, handleProps, move };
}

export function DragHandle({
  label,
  handlers,
  testId,
}: {
  label: string;
  handlers: CardDragHandleProps;
  testId?: string;
}) {
  return (
    <button
      type="button"
      className="ag-drag-handle"
      {...handlers}
      aria-label={`${handlers['aria-label']}：${label}`}
      data-testid={testId}
    >
      <span className="ag-drag-handle-grip" aria-hidden="true">
        ⋮⋮
      </span>
    </button>
  );
}
