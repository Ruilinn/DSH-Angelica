import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent, RefObject } from 'react';

const STORAGE_KEY = 'angelica.workspace.overview-width';
const MIN_OVERVIEW_WIDTH = 280;
const MIN_STAGE_WIDTH = 420;
const DIVIDER_WIDTH = 26;
const DEFAULT_RATIO = 0.4;
const MAX_RATIO = 0.6;
const KEYBOARD_STEP = 24;

function readStoredWidth(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const value = Number(raw);
    if (!Number.isFinite(value) || value <= 0) return null;
    return Math.round(value);
  } catch {
    return null;
  }
}

function storeWidth(width: number | null): void {
  try {
    if (width === null) window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, String(Math.round(width)));
  } catch {
    // A blocked storage write must not break resizing in this session.
  }
}

function maxOverviewWidth(workspaceWidth: number): number {
  if (workspaceWidth <= 0) return MIN_OVERVIEW_WIDTH;
  const available = workspaceWidth - DIVIDER_WIDTH - MIN_STAGE_WIDTH;
  return Math.max(
    MIN_OVERVIEW_WIDTH,
    Math.min(Math.round(workspaceWidth * MAX_RATIO), available),
  );
}

function clampOverviewWidth(width: number, workspaceWidth: number): number {
  if (workspaceWidth <= 0) return Math.max(MIN_OVERVIEW_WIDTH, Math.round(width));
  return Math.min(
    Math.max(Math.round(width), MIN_OVERVIEW_WIDTH),
    maxOverviewWidth(workspaceWidth),
  );
}

export interface WorkspaceResizeController {
  workspaceRef: RefObject<HTMLDivElement>;
  style: CSSProperties | undefined;
  dividerProps: {
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => void;
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => void;
    onPointerUp: (event: PointerEvent<HTMLDivElement>) => void;
    onPointerCancel: (event: PointerEvent<HTMLDivElement>) => void;
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
    onDoubleClick: () => void;
  };
  isDragging: boolean;
  minWidth: number;
  maxWidth?: number;
  currentWidth?: number;
}

export function useWorkspaceResize(enabled: boolean): WorkspaceResizeController {
  const workspaceRef = useRef<HTMLDivElement>(null);
  const [workspaceWidth, setWorkspaceWidth] = useState(0);
  const [overviewWidth, setOverviewWidth] = useState<number | null>(() => readStoredWidth());
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{
    startX: number;
    startWidth: number;
    workspaceWidth: number;
  } | null>(null);
  const widthRef = useRef<number | null>(overviewWidth);

  useEffect(() => {
    widthRef.current = overviewWidth;
  }, [overviewWidth]);

  useEffect(() => {
    if (!enabled) return;
    const element = workspaceRef.current;
    if (!element) return;
    const update = (): void => setWorkspaceWidth(element.clientWidth);
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [enabled]);

  const applyWidth = useCallback((width: number): void => {
    widthRef.current = width;
    setOverviewWidth(width);
  }, []);

  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>): void => {
      const element = workspaceRef.current;
      if (!element) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const rail = element.querySelector<HTMLElement>('.angelica-overview-rail');
      const rect = element.getBoundingClientRect();
      const startWidth = rail?.getBoundingClientRect().width ?? widthRef.current ?? rect.width * DEFAULT_RATIO;
      dragRef.current = {
        startX: event.clientX,
        startWidth,
        workspaceWidth: rect.width,
      };
      setIsDragging(true);
      event.preventDefault();
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture can be unavailable in a synthetic event; dragging still works.
      }
    },
    [],
  );

  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>): void => {
      const drag = dragRef.current;
      if (!drag) return;
      const next = clampOverviewWidth(
        drag.startWidth + (event.clientX - drag.startX),
        drag.workspaceWidth,
      );
      applyWidth(next);
    },
    [applyWidth],
  );

  const finishDrag = useCallback((event: PointerEvent<HTMLDivElement>): void => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setIsDragging(false);
    storeWidth(widthRef.current);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Already released.
    }
  }, []);

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>): void => {
      const current =
        widthRef.current ??
        (workspaceWidth > 0 ? workspaceWidth * DEFAULT_RATIO : MIN_OVERVIEW_WIDTH);
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        const delta = event.key === 'ArrowLeft' ? -KEYBOARD_STEP : KEYBOARD_STEP;
        const next = clampOverviewWidth(current + delta, workspaceWidth);
        applyWidth(next);
        storeWidth(next);
      } else if (event.key === 'Home') {
        event.preventDefault();
        applyWidth(clampOverviewWidth(MIN_OVERVIEW_WIDTH, workspaceWidth));
        storeWidth(MIN_OVERVIEW_WIDTH);
      } else if (event.key === 'End') {
        event.preventDefault();
        const max = clampOverviewWidth(maxOverviewWidth(workspaceWidth), workspaceWidth);
        applyWidth(max);
        storeWidth(max);
      }
    },
    [applyWidth, workspaceWidth],
  );

  const resetWidth = useCallback((): void => {
    widthRef.current = null;
    setOverviewWidth(null);
    storeWidth(null);
  }, []);

  const current =
    workspaceWidth > 0
      ? clampOverviewWidth(widthRef.current ?? workspaceWidth * DEFAULT_RATIO, workspaceWidth)
      : overviewWidth ?? undefined;
  const max = workspaceWidth > 0 ? maxOverviewWidth(workspaceWidth) : undefined;

  return {
    workspaceRef,
    style:
      overviewWidth === null
        ? undefined
        : ({ '--ag-workspace-left-width': `${overviewWidth}px` } as CSSProperties),
    dividerProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finishDrag,
      onPointerCancel: finishDrag,
      onKeyDown,
      onDoubleClick: resetWidth,
    },
    isDragging,
    minWidth: MIN_OVERVIEW_WIDTH,
    maxWidth: max,
    currentWidth: current,
  };
}
