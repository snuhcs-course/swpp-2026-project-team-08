// AI-generated with Claude Fable 5.2, 2026-11-30, reviewed by Luna Kim
// Changed: Telemetry 이벤트 이름과 매개변수 타입 정의
// AI-generated with Claude Fable 5.2, 2026-12-01, reviewed by Luna Kim
// Changed: 추천 생성 실패 원인 매개변수 추가
// AI-generated with Claude Fable 5.2, 2026-12-08, reviewed by Luna Kim
// Changed: 서버 요청 응답 시간 이벤트 추가

/** 1 = yes, 0 = no. Analytics accepts only strings and numbers. */
export type TelemetryFlag = 0 | 1;

/** Why a request failed, as far as the app can tell. */
export type TelemetryFailureReason =
  | 'network' | 'timeout' | 'server' | 'bad_response' | 'unknown';

export type TelemetryFlow = 'checkin' | 'review';
/** `back`: previous step; `closed`: left the flow unsaved; `left_app`: app in background. */
export type TelemetryExit = 'back' | 'left_app' | 'closed';

/** The step of a multi-step flow that is on screen. */
export type TelemetryFlowContext = {
  flow: TelemetryFlow;
  step: string;
  stepIndex: number;
  stepCount: number;
  unsaved: boolean;
};

/** Events never carry names, emails, food names, photos, or typed text. */
export type TelemetryEventParams = {
  screen_view: {
    screen_name: string;
    flow?: TelemetryFlow;
    step?: string;
    step_index?: number;
    step_count?: number;
  };
  flow_exit: {
    how: TelemetryExit;
    screen_name: string;
    flow?: TelemetryFlow;
    step?: string;
    unsaved?: TelemetryFlag;
  };
  checkin_start: { resumed: TelemetryFlag };
  food_save: {
    has_ingredients: TelemetryFlag;
    has_cooking_method: TelemetryFlag;
    has_serving_detail: TelemetryFlag;
    has_acceptance: TelemetryFlag;
    ingredient_count: number;
    is_edit: TelemetryFlag;
  };
  checkin_save: {
    duration_sec?: number;
    food_count: number;
    has_photo: TelemetryFlag;
    resumed: TelemetryFlag;
  };
  checkin_save_fail: { step: string };
  /** An unfinished check-in was deleted; `step` is where it had stopped. */
  checkin_discard: { step: string };
  review_start: { resumed: TelemetryFlag; is_edit: TelemetryFlag; hours_since_checkin?: number };
  reason_add: { category: string };
  reason_skip: Record<string, never>;
  review_save: {
    duration_sec?: number;
    eaten_count: number;
    tasted_count: number;
    untouched_count: number;
    unclear_count: number;
    not_eaten_count: number;
    not_eaten_with_reason: number;
    reason_count: number;
    has_photo: TelemetryFlag;
    has_ingredient_results: TelemetryFlag;
    resumed: TelemetryFlag;
    is_edit: TelemetryFlag;
  };
  review_save_fail: Record<string, never>;
  /**
   * One finished server request. `endpoint` is the path with IDs replaced by `:id`;
   * `duration_ms` runs from sending the request to having its response.
   */
  api_response: {
    endpoint: string;
    method: string;
    duration_ms: number;
    ok: TelemetryFlag;
    reason?: TelemetryFailureReason;
    status?: number;
  };
  suggestion_request: { source: 'recommendation' | 'regenerate' };
  suggestion_show: { suggestion_id: string; wait_ms?: number };
  suggestion_fail: {
    error_type: string;
    wait_ms: number;
    reason: TelemetryFailureReason;
    /** HTTP status and the server's fixed error code; only when `reason` is `server`. */
    status?: number;
    error_code?: string;
  };
  /** `use_now`: saved and opened a check-in at once; `save`: saved for later. */
  suggestion_save: { suggestion_id: string; action: 'use_now' | 'save' };
  suggestion_dismiss: { suggestion_id: string; reasons: string; reason_count: number };
  suggestion_undo: { suggestion_id: string };
  saved_suggestion_open: { suggestion_id: string };
  saved_suggestion_remove: { suggestion_id: string };
  /** Record a Try was tapped on a saved suggestion. */
  try_start: { suggestion_id: string };
  /** `try`: opened from Use now or Record a Try; `linked`: attached in the food editor. */
  try_confirm: { suggestion_id: string; entry: 'try' | 'linked' };
};

export type TelemetryEventName = keyof TelemetryEventParams;
