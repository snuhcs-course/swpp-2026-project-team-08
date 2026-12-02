// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 추천 카드 스택의 배치 계산

/**
 * 맨 위 카드 양옆으로 스택 가장자리까지 남기는 폭. 옆 카드는 이 안에서 가장자리만 보인다.
 * 화면의 좌우 여백과 같아서 맨 위 카드는 스택을 쓰기 전의 카드 한 장과 같은 폭이다.
 */
const SIDE_GUTTER = 24;
const SIDE_SCALE = 0.9;

export type StackPlacement = { cardWidth: number; x: number; scale: number; dim: number };

/** 스택 위치(position)에서 맨 위에 있는 카드 번호. */
export function frontCardAt(position: number, count: number): number {
  return ((Math.round(position) % count) + count) % count;
}

/** 맨 위 카드로부터의 거리를 -count/2 이상 count/2 미만으로 접는다. 음수는 왼쪽, 양수는 오른쪽이다. */
export function wrapDistance(distance: number, count: number): number {
  return (((distance + count / 2) % count) + count) % count - count / 2;
}

/**
 * 맨 위 카드에서 `distance`만큼 떨어진 카드의 배치.
 * 거리 0 은 가운데, ±1 은 양옆이다. 그보다 멀어지면 맨 위 카드 뒤로 숨어 반대쪽으로 넘어간다.
 */
export function stackCardPlacement(distance: number, count: number, stackWidth: number): StackPlacement {
  const wrapped = wrapDistance(distance, count);
  const magnitude = Math.abs(wrapped);
  const side = Math.min(magnitude, 1);
  const behind = Math.min(Math.max(0, magnitude - 1) * 2, 1);
  const cardWidth = Math.max(stackWidth - SIDE_GUTTER * 2, 0);
  // 옆 카드의 바깥 가장자리를 스택 가장자리에 맞춘다.
  const sideShift = stackWidth / 2 - (cardWidth * SIDE_SCALE) / 2;
  return {
    cardWidth,
    x: Math.sign(wrapped) * sideShift * side * (1 - behind),
    scale: 1 - (1 - SIDE_SCALE) * side - 0.04 * behind,
    dim: Math.min(0.55 * side + 0.3 * behind, 0.85),
  };
}

/** 드래그 한 번(±1)과 0..count-1 범위를 덮는, 배치가 꺾이는 위치들. */
export function stackStops(count: number): number[] {
  const stops: number[] = [];
  for (let stop = -1; stop <= count; stop += 0.5) stops.push(stop);
  return stops;
}
