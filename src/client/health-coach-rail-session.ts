import { useCallback, useEffect, useRef, useState } from 'react';
import {
  HEALTH_COACH_RETAIN_SOURCE,
  getHealthCoachSessions,
  healthCoachErrorText,
  readHealthCoachFailure,
  readHealthCoachPendingApproval,
  readHealthCoachTranscript,
  subscribeHealthCoachSessionStatus,
  type HealthCoachApprovalOutcome,
  type HealthCoachBinding,
  type HealthCoachChatMessage,
  type HealthCoachPendingApproval,
  type HealthCoachSessionReference,
  type HealthCoachSessionSnapshot,
  type HealthCoachTranscript,
} from './health-coach.js';

export type HealthCoachRailConnectionPhase = 'idle' | 'connecting' | 'ready' | 'error';

export interface HealthCoachRailSessionController {
  phase: HealthCoachRailConnectionPhase;
  connectionError: string | null;
  messages: readonly HealthCoachChatMessage[];
  liveText: string;
  lastToolName: string | null;
  running: boolean;
  sending: boolean;
  stopping: boolean;
  alert: string | null;
  approval: HealthCoachPendingApproval | null;
  answeringApproval: boolean;
  approvalError: string | null;
  send(text: string): Promise<boolean>;
  stop(): Promise<void>;
  answerApproval(outcome: HealthCoachApprovalOutcome): Promise<void>;
  retryConnection(): void;
}

const EMPTY_TRANSCRIPT: HealthCoachTranscript = {
  messages: [],
  liveText: '',
  lastToolName: null,
};

function errorText(error: unknown): string {
  return healthCoachErrorText(error);
}

function snapshotAlert(snapshot: HealthCoachSessionSnapshot): string | null {
  const promptError = snapshot.promptError?.error;
  if (promptError !== undefined && promptError !== null) return errorText(promptError);
  if (snapshot.lastAgentError) return errorText(snapshot.lastAgentError);
  if (snapshot.openError !== undefined && snapshot.openError !== null) {
    return errorText(snapshot.openError);
  }
  return null;
}

/**
 * Keeps one health-coach session attached while the Angelica rail is open.
 * DSH stays the source of truth: this hook only reads the retained session window
 * and forwards prompts, stops, and approval answers to it.
 */
export function useHealthCoachRailSession(
  sessionId: string | null,
): HealthCoachRailSessionController {
  const [reloadKey, setReloadKey] = useState(0);
  const [binding, setBinding] = useState<HealthCoachBinding | null>(null);
  const [phase, setPhase] = useState<HealthCoachRailConnectionPhase>('idle');
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [sessionSnapshot, setSessionSnapshot] = useState<HealthCoachSessionSnapshot>({});
  const [transcript, setTranscript] = useState<HealthCoachTranscript>(EMPTY_TRANSCRIPT);
  const [localError, setLocalError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [approval, setApproval] = useState<HealthCoachPendingApproval | null>(null);
  const [answeringApproval, setAnsweringApproval] = useState(false);
  const [approvalError, setApprovalError] = useState<string | null>(null);
  const activeBindingRef = useRef<HealthCoachBinding | null>(null);

  useEffect(() => {
    let disposed = false;
    let reference: HealthCoachSessionReference | undefined;
    const controller = new AbortController();

    setBinding(null);
    activeBindingRef.current = null;
    setSessionSnapshot({});
    setTranscript(EMPTY_TRANSCRIPT);
    setLocalError(null);
    setSending(false);
    setStopping(false);
    setApproval(null);
    setAnsweringApproval(false);
    setApprovalError(null);
    setConnectionError(null);

    if (!sessionId) {
      setPhase('idle');
      return () => controller.abort();
    }

    const sessions = getHealthCoachSessions();
    if (!sessions) {
      setPhase('error');
      setConnectionError('DSH 会话服务不可用');
      return () => controller.abort();
    }

    setPhase('connecting');
    try {
      reference = sessions.retain(sessionId, {
        source: HEALTH_COACH_RETAIN_SOURCE,
        signal: controller.signal,
      });
      const ready = reference.binding
        ? Promise.resolve(reference.binding)
        : reference.ready;
      void ready
        .then((nextBinding) => {
          if (disposed) return;
          setBinding(nextBinding);
          activeBindingRef.current = nextBinding;
          setPhase('ready');
        })
        .catch((error: unknown) => {
          if (disposed) return;
          try {
            reference?.release();
          } catch {
            // The session may already have been detached by the abort signal.
          }
          reference = undefined;
          setPhase('error');
          setConnectionError(errorText(error));
        });
    } catch (error) {
      try {
        reference?.release();
      } catch {
        // Ignore a failed cleanup while surfacing the connection error.
      }
      reference = undefined;
      setPhase('error');
      setConnectionError(errorText(error));
    }

    return () => {
      disposed = true;
      controller.abort();
      try {
        reference?.release();
      } catch {
        // Releasing a session is best effort when the rail is unmounted.
      }
    };
  }, [reloadKey, sessionId]);

  useEffect(() => {
    if (!binding) return;
    const session = binding.session;
    const publish = (): void => setSessionSnapshot({ ...session.getSnapshot() });
    publish();
    return session.subscribe(publish);
  }, [binding]);

  useEffect(() => {
    if (!binding) return;
    const source = binding.eventSource;
    const publish = (): void =>
      setTranscript(readHealthCoachTranscript(source.getSnapshot().entries));
    publish();
    return source.subscribe(publish);
  }, [binding]);

  useEffect(() => {
    if (!sessionId) {
      setApproval(null);
      return;
    }
    const publish = (): void =>
      setApproval(readHealthCoachPendingApproval(sessionId) ?? null);
    publish();
    return subscribeHealthCoachSessionStatus(publish);
  }, [sessionId]);

  const approvalKey = approval?.key ?? null;
  useEffect(() => {
    setApprovalError(null);
  }, [approvalKey]);

  const send = useCallback(
    async (text: string): Promise<boolean> => {
      const message = text.trim();
      if (!message || !binding || sending || stopping || approval) return false;
      const activeBinding = binding;
      setLocalError(null);
      setSending(true);
      try {
        const result = await activeBinding.session.prompt(
          [{ type: 'text', text: message }],
          'queue',
        );
        const failure = readHealthCoachFailure(result);
        if (failure) throw failure.error;
        return true;
      } catch (error) {
        if (activeBindingRef.current === activeBinding) {
          setLocalError(errorText(error));
        }
        return false;
      } finally {
        if (activeBindingRef.current === activeBinding) {
          setSending(false);
        }
      }
    },
    [approval, binding, sending, stopping],
  );

  const stop = useCallback(async (): Promise<void> => {
    if (!binding || stopping) return;
    const activeBinding = binding;
    setLocalError(null);
    setStopping(true);
    try {
      const result = await activeBinding.session.cancel();
      const failure = readHealthCoachFailure(result);
      if (failure) throw failure.error;
    } catch (error) {
      if (activeBindingRef.current === activeBinding) {
        setLocalError(errorText(error));
      }
    } finally {
      if (activeBindingRef.current === activeBinding) {
        setStopping(false);
      }
    }
  }, [binding, stopping]);

  const answerApproval = useCallback(
    async (outcome: HealthCoachApprovalOutcome): Promise<void> => {
      if (!approval || answeringApproval || approval.answerable === false) return;
      const currentApproval = approval;
      setAnsweringApproval(true);
      setApprovalError(null);
      try {
        await currentApproval.answer(outcome);
      } catch (error) {
        setApprovalError(errorText(error));
      } finally {
        setAnsweringApproval(false);
        if (sessionId) {
          setApproval(readHealthCoachPendingApproval(sessionId) ?? null);
        }
      }
    },
    [answeringApproval, approval, sessionId],
  );

  const retryConnection = useCallback((): void => {
    setReloadKey((value) => value + 1);
  }, []);

  const running = sessionSnapshot.running === true;
  const alert = localError ?? snapshotAlert(sessionSnapshot);

  return {
    phase,
    connectionError,
    messages: transcript.messages,
    liveText: transcript.liveText,
    lastToolName: transcript.lastToolName,
    running,
    sending,
    stopping,
    alert,
    approval,
    answeringApproval,
    approvalError,
    send,
    stop,
    answerApproval,
    retryConnection,
  };
}
