// AI-generated with Claude Fable 5.2, 2026-11-30, reviewed by Luna Kim
// Changed: 동의한 사용자만 기록하는 Telemetry 전송 창구
// AI-generated with Claude Fable 5.2, 2026-12-01, reviewed by Luna Kim
// Changed: 앱이 직접 연 카메라·사진 선택 화면은 앱 이탈로 기록하지 않음

import type {
  TelemetryEventName,
  TelemetryEventParams,
  TelemetryExit,
  TelemetryFlow,
  TelemetryFlowContext,
} from '../../types/telemetry';

/** The analytics backend. The app installs one at startup; tests can install a fake. */
export type TelemetrySink = {
  setEnabled: (enabled: boolean) => void | Promise<void>;
  setUser: (userId: string | null) => void | Promise<void>;
  log: (name: string, params: Record<string, string | number>) => void | Promise<void>;
};

let sink: TelemetrySink | null = null;
let access: string | null | undefined;
let screen = '';
let flow: TelemetryFlowContext | null = null;
let queue: Promise<void> = Promise.resolve();

// Telemetry must never break the app: every backend failure is swallowed.
function enqueue(task: () => void | Promise<void>) {
  queue = queue.then(task).catch(() => undefined);
}

export function installTelemetrySink(next: TelemetrySink | null) {
  sink = next;
}

/**
 * Turns collection on for a consenting user (anonymous account id) or off (`null`).
 * Nothing is sent to the backend while access is off.
 */
export function setTelemetryAccess(userId: string | null) {
  if (access === userId) return;
  access = userId;
  const target = sink;
  if (!target) return;
  enqueue(() => target.setEnabled(userId !== null));
  enqueue(() => target.setUser(userId));
}

export function logTelemetryEvent<Name extends TelemetryEventName>(
  name: Name,
  params: TelemetryEventParams[Name],
) {
  const target = sink;
  if (!target || !access) return;
  const clean: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'string' || typeof value === 'number') clean[key] = value;
  }
  // Queued behind setEnabled so the first events are not dropped.
  enqueue(() => target.log(name, clean));
}

function flowScreenName(context: TelemetryFlowContext) {
  return `${context.flow}/${context.step}`;
}

/** Records a route-level screen. */
export function trackTelemetryScreen(name: string) {
  screen = name;
  logTelemetryEvent('screen_view', { screen_name: name });
}

/** Records the current flow step; a repeated call for the same step only refreshes `unsaved`. */
export function setTelemetryFlow(context: TelemetryFlowContext) {
  const changed = flow?.flow !== context.flow || flow.step !== context.step;
  flow = context;
  if (!changed) return;
  logTelemetryEvent('screen_view', {
    screen_name: flowScreenName(context),
    flow: context.flow,
    step: context.step,
    step_index: context.stepIndex,
    step_count: context.stepCount,
  });
}

/** Forgets the flow step, unless another flow has already replaced it. */
export function clearTelemetryFlow(name: TelemetryFlow) {
  if (flow?.flow === name) flow = null;
}

let exitHolds = 0;

/**
 * Marks time spent in a system screen the app opened itself, such as the camera
 * or a photo picker. While held, `left_app` is not recorded. Call the result to release.
 */
export function holdTelemetryExit(): () => void {
  exitHolds += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    exitHolds -= 1;
  };
}

/** Records Back, leaving a flow unsaved, or the app going to the background. */
export function trackTelemetryExit(how: TelemetryExit) {
  if (how === 'left_app' && exitHolds > 0) return;
  if (flow) {
    logTelemetryEvent('flow_exit', {
      how,
      screen_name: flowScreenName(flow),
      flow: flow.flow,
      step: flow.step,
      unsaved: flow.unsaved ? 1 : 0,
    });
  } else if (screen) {
    logTelemetryEvent('flow_exit', { how, screen_name: screen });
  }
}

/** Resolves once everything queued so far has reached the backend. */
export function flushTelemetry(): Promise<void> {
  return queue;
}

/** Test helper: back to the state before any sink, user, or screen was set. */
export function resetTelemetry() {
  sink = null;
  access = undefined;
  screen = '';
  flow = null;
  exitHolds = 0;
  queue = Promise.resolve();
}
