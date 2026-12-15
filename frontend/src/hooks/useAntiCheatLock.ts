import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/services/api';

export type ViolationType =
  | 'tab_switch'
  | 'window_blur'
  | 'fullscreen_exit'
  | 'devtools_attempt'
  | 'clipboard_shortcut'
  | 'right_click';

export interface AntiCheatState {
  isArmed: boolean;
  strikeCount: number;
  maxStrikes: number;
  isLocked: boolean;
  lockReason: string | null;
  activeStrikeModal: 1 | 2 | 3 | null;
  lastNotice: string | null;
  lastViolationMessage: string | null;
  isFullscreen: boolean;
}

interface UseAntiCheatOptions {
  skill?: string;
  sessionId?: string;
  maxStrikes?: number;
  onDeductTime?: (seconds: number) => void;
}

/**
 * Full React port of production anti-cheat-lock.js:
 * - Blocks copy/paste/cut, contextmenu, F12, Ctrl+Shift+I/J/C, Ctrl+U, Ctrl+P
 * - Debounces visibilitychange + blur (800ms)
 * - Progressive 3-strike policy (-10s Strike 1 Amber, -10s Strike 2 Red Urgent, Strike 3 Lockout)
 * - Syncs authoritative state with POST /api/quiz/violation and POST /api/quiz/disqualify
 */
export function useAntiCheatLock(options: UseAntiCheatOptions = {}) {
  const maxStrikes = options.maxStrikes ?? 3;
  const [state, setState] = useState<AntiCheatState>({
    isArmed: false,
    strikeCount: 0,
    maxStrikes,
    isLocked: false,
    lockReason: null,
    activeStrikeModal: null,
    lastNotice: null,
    lastViolationMessage: null,
    isFullscreen: false,
  });

  const armedRef = useRef(false);
  const lockedRef = useRef(false);
  const strikeRef = useRef(0);
  const lastViolationAtRef = useRef(0);

  const showToastNotice = useCallback((msg: string) => {
    setState((prev) => ({ ...prev, lastNotice: msg }));
    setTimeout(() => {
      setState((prev) => (prev.lastNotice === msg ? { ...prev, lastNotice: null } : prev));
    }, 3500);
  }, []);

  const recordViolation = useCallback(
    async (type: ViolationType, message: string) => {
      if (!armedRef.current || lockedRef.current) return;
      const now = Date.now();
      if (now - lastViolationAtRef.current < 800) return;
      lastViolationAtRef.current = now;

      strikeRef.current += 1;
      const nextStrikes = strikeRef.current;
      const penalty = 10;

      if (options.onDeductTime) options.onDeductTime(penalty);

      api
        .post('/quiz/violation', {
          sessionId: options.sessionId || `sess-${Date.now()}`,
          skill: options.skill || 'Verification',
          violationType: type,
          penaltySeconds: penalty,
          details: { message, timestamp: now },
        })
        .catch(() => {});

      if (nextStrikes >= maxStrikes) {
        lockedRef.current = true;
        api
          .post('/quiz/disqualify', {
            sessionId: options.sessionId,
            skill: options.skill,
            reason: 'REPEATED_PROCTORING_VIOLATIONS',
          })
          .catch(() => {});
        setState((prev) => ({
          ...prev,
          strikeCount: nextStrikes,
          isLocked: true,
          lockReason: 'Repeated proctoring violations (3/3 strikes). Session locked for integrity audit.',
          activeStrikeModal: 3,
          lastViolationMessage: message,
        }));
      } else {
        setState((prev) => ({
          ...prev,
          strikeCount: nextStrikes,
          activeStrikeModal: nextStrikes === 1 ? 1 : 2,
          lastViolationMessage: `${message} (-${penalty}s time penalty applied)`,
        }));
      }
    },
    [maxStrikes, options],
  );

  const arm = useCallback(() => {
    armedRef.current = true;
    setState((prev) => ({ ...prev, isArmed: true }));
  }, []);

  const disarm = useCallback(() => {
    armedRef.current = false;
    setState((prev) => ({ ...prev, isArmed: false, activeStrikeModal: null }));
  }, []);

  const dismissStrikeModal = useCallback(() => {
    setState((prev) => (prev.isLocked ? prev : { ...prev, activeStrikeModal: null }));
  }, []);

  const requestFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
        setState((prev) => ({ ...prev, isFullscreen: true }));
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }, []);

  const resetStrikes = useCallback(() => {
    strikeRef.current = 0;
    lockedRef.current = false;
    setState({
      isArmed: true,
      strikeCount: 0,
      maxStrikes,
      isLocked: false,
      lockReason: null,
      activeStrikeModal: null,
      lastNotice: null,
      lastViolationMessage: null,
      isFullscreen: Boolean(document.fullscreenElement),
    });
  }, [maxStrikes]);

  useEffect(() => {
    const onVis = () => {
      if (document.hidden && armedRef.current && !lockedRef.current) {
        recordViolation('tab_switch', 'Browser tab switched during active proctored session.');
      }
    };
    const onBlur = () => {
      if (armedRef.current && !lockedRef.current) {
        recordViolation('window_blur', 'Assessment window lost OS focus.');
      }
    };
    const onFs = () => {
      const fs = Boolean(document.fullscreenElement);
      setState((prev) => ({ ...prev, isFullscreen: fs }));
      if (!fs && armedRef.current && !lockedRef.current) {
        recordViolation('fullscreen_exit', 'Exited enforced fullscreen assessment view.');
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!armedRef.current) return;
      const k = e.key;
      const ctrl = e.ctrlKey || e.metaKey;
      const shift = e.shiftKey;
      if (
        k === 'F12' ||
        (ctrl && shift && ['I', 'i', 'J', 'j', 'C', 'c'].includes(k)) ||
        (ctrl && ['u', 'U'].includes(k))
      ) {
        e.preventDefault();
        e.stopPropagation();
        showToastNotice('Developer tools and source inspection are disabled during skill verification.');
        recordViolation('devtools_attempt', `Blocked DevTools key combo (${k}).`);
        return;
      }
      if (ctrl && ['c', 'C', 'v', 'V', 'x', 'X'].includes(k)) {
        e.preventDefault();
        e.stopPropagation();
        showToastNotice('Clipboard copy/paste is disabled during active verification.');
        recordViolation('clipboard_shortcut', `Blocked clipboard shortcut Ctrl+${k.toUpperCase()}.`);
        return;
      }
      if (ctrl && ['p', 'P'].includes(k)) {
        e.preventDefault();
        e.stopPropagation();
        showToastNotice('Printing is disabled during active verification.');
      }
    };
    const onContextMenu = (e: MouseEvent) => {
      if (!armedRef.current) return;
      e.preventDefault();
      showToastNotice('Right-click inspect menu is disabled during assessment.');
    };
    const onClipboard = (e: ClipboardEvent) => {
      if (!armedRef.current) return;
      e.preventDefault();
      showToastNotice('Clipboard access is disabled during active verification.');
    };

    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', onBlur);
    document.addEventListener('fullscreenchange', onFs);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('contextmenu', onContextMenu, true);
    window.addEventListener('copy', onClipboard, true);
    window.addEventListener('paste', onClipboard, true);
    window.addEventListener('cut', onClipboard, true);

    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('fullscreenchange', onFs);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('contextmenu', onContextMenu, true);
      window.removeEventListener('copy', onClipboard, true);
      window.removeEventListener('paste', onClipboard, true);
      window.removeEventListener('cut', onClipboard, true);
    };
  }, [recordViolation, showToastNotice]);

  return {
    antiCheat: state,
    arm,
    disarm,
    recordViolation,
    dismissStrikeModal,
    requestFullscreen,
    resetStrikes,
  };
}
