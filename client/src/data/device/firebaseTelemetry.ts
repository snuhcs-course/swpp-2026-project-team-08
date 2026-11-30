// AI-generated with Claude Fable 5.2, 2026-11-30, reviewed by Luna Kim
// Changed: Firebase가 없는 환경(웹·테스트)의 Telemetry 대체 구현

import type { TelemetrySink } from './telemetry';

/** Web and tests have no native Firebase SDK, so nothing is collected there. */
export const firebaseTelemetrySink: TelemetrySink | null = null;
