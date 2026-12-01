// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 기기 최종 저장의 쓰기 실패를 구분하는 공통 오류

export class DeviceSaveError extends Error {
  constructor(cause: unknown) {
    super('Could not save on this device', { cause });
    this.name = 'DeviceSaveError';
  }
}
