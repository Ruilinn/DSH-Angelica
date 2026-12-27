import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import type { AngelicaApi, AngelicaSyncResult } from './api.js';

const SYNC_FEEDBACK_MS = 4_500;

function HeartGlyph({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M12 21s-7-4.35-7-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7 3.5C19 16.65 12 21 12 21Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M8.5 12h7M12 8.5v7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function SyncGlyph({ spinning }: { spinning: boolean }) {
  return (
    <svg
      className={spinning ? 'ag-dsh-sync-glyph is-spinning' : 'ag-dsh-sync-glyph'}
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M19 8.2A7.5 7.5 0 0 0 5.4 6.6M5 15.8A7.5 7.5 0 0 0 18.6 17.4"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M19 3.8v4.6h-4.6M5 20.2v-4.6h4.6"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function describeSyncResult(result: AngelicaSyncResult): string {
  if (result.skipped) return '已同步 · 无需更新';
  const parts: string[] = [];
  if (result.inserted > 0) parts.push(`新增 ${result.inserted}`);
  if (result.updated > 0) parts.push(`更新 ${result.updated}`);
  if (result.conceptsCreated > 0) parts.push(`新概念 ${result.conceptsCreated}`);
  return parts.length > 0 ? `已同步 · ${parts.join(' / ')}` : '已同步 · 无变化';
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

interface SyncFeedback {
  tone: 'success' | 'error';
  message: string;
  detail?: string;
}

/**
 * Create the session-header action component for a particular layout service.
 * DSH forwards no services to header list entries, so the panel opener is
 * captured here when the plugin activates.
 */
export function createAngelicaSessionHeaderActions(
  api: AngelicaApi,
  openAngelica: () => void,
): () => ReactElement {
  return function AngelicaSessionHeaderActions(): ReactElement {
    const [syncing, setSyncing] = useState(false);
    const [feedback, setFeedback] = useState<SyncFeedback | null>(null);
    const inFlight = useRef(false);
    const mounted = useRef(true);
    const clearTimer = useRef<number | null>(null);

    useEffect(() => {
      mounted.current = true;
      return () => {
        mounted.current = false;
        if (clearTimer.current !== null) {
          window.clearTimeout(clearTimer.current);
          clearTimer.current = null;
        }
      };
    }, []);

    const showFeedback = (next: SyncFeedback): void => {
      if (!mounted.current) return;
      setFeedback(next);
      if (clearTimer.current !== null) window.clearTimeout(clearTimer.current);
      clearTimer.current = window.setTimeout(() => {
        clearTimer.current = null;
        if (mounted.current) setFeedback(null);
      }, SYNC_FEEDBACK_MS);
    };

    const syncNow = async (): Promise<void> => {
      if (inFlight.current) return;
      inFlight.current = true;
      if (mounted.current) setSyncing(true);
      try {
        const response = await api.sync();
        showFeedback({ tone: 'success', message: describeSyncResult(response.result) });
      } catch (error) {
        showFeedback({ tone: 'error', message: '同步失败', detail: errorMessage(error) });
      } finally {
        inFlight.current = false;
        if (mounted.current) setSyncing(false);
      }
    };

    return (
      <span className="ag-dsh-session-actions" role="group" aria-label="Angelica 快捷入口">
        <button
          type="button"
          className="ag-dsh-session-action"
          onClick={openAngelica}
          title="打开 Angelica"
          aria-label="打开 Angelica"
          data-testid="angelica-session-open"
        >
          <HeartGlyph />
          <span>Angelica</span>
        </button>
        <button
          type="button"
          className="ag-dsh-session-action"
          onClick={() => void syncNow()}
          disabled={syncing}
          aria-busy={syncing}
          aria-label="立即同步 iWatch 数据"
          title="立即同步一次（不会开启轮询）"
          data-testid="angelica-session-sync"
        >
          <SyncGlyph spinning={syncing} />
          <span>{syncing ? '同步中' : '同步'}</span>
        </button>
        {feedback ? (
          <span
            className={`ag-dsh-session-feedback is-${feedback.tone}`}
            role="status"
            aria-live="polite"
            title={feedback.detail}
            data-testid="angelica-session-sync-status"
          >
            {feedback.message}
          </span>
        ) : null}
      </span>
    );
  };
}
