// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 추천 카드 세 장을 가로로 넘기는 겹침 스택

import { useCallback, useEffect, useEffectEvent, useMemo, useState, type ReactNode } from 'react';
import { Animated, PanResponder, Pressable, useWindowDimensions, View } from 'react-native';
import { suggestionStyles as s } from '../screens/suggestionStyles';
import { frontCardAt, stackCardPlacement, stackStops, wrapDistance } from '../stackLayout';

type Props = {
  count: number;
  front: number;
  onFrontChange: (index: number) => void;
  renderCard: (index: number, isFront: boolean) => ReactNode;
  /** 스크린리더가 읽는 자리 이름. 예: "Suggestion 2 of 3". */
  cardLabel: (index: number) => string;
};

/**
 * 맨 위 카드 한 장과 양옆에서 가장자리만 보이는 카드로 이루어진 원형 스택.
 * 왼쪽으로 밀면 오른쪽 카드가, 오른쪽으로 밀면 왼쪽 카드가 맨 위로 온다.
 * 가로로 끌 때만 넘기고, 세로로 끄는 동작은 카드 안의 스크롤에 맡긴다.
 */
export function SuggestionCardStack({ count, front, onFrontChange, renderCard, cardLabel }: Props) {
  // 스택은 화면 폭을 다 쓴다. 실제 폭을 재기 전에는 화면 폭으로 그린다.
  const windowWidth = useWindowDimensions().width;
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const width = measuredWidth || windowWidth;
  // 스택의 위치. 정수일 때 그 번호의 카드가 맨 위에 있다. 값은 count 를 주기로 같은 배치를 뜻한다.
  const [position] = useState(() => new Animated.Value(front));
  // 마지막으로 멈춘 자리. 드래그와 이동은 여기서부터 계산한다.
  const [base, setBase] = useState(front);
  const [top, setTop] = useState(front);

  useEffect(() => {
    const id = position.addListener(({ value }) => setTop(frontCardAt(value, count)));
    return () => {
      position.removeListener(id);
      position.stopAnimation();
    };
  }, [position, count]);

  const settle = useCallback((target: number) => {
    Animated.timing(position, { toValue: target, duration: 220, useNativeDriver: true }).start(({ finished }) => {
      if (!finished) return;
      // 같은 배치를 뜻하는 0..count-1 범위의 값으로 되돌려 다음 이동의 기준으로 삼는다.
      const next = frontCardAt(target, count);
      position.setValue(next);
      setBase(next);
      if (next !== front) onFrontChange(next);
    });
  }, [position, count, front, onFrontChange]);
  // 점을 누르거나 바깥에서 맨 위 카드를 바꾸면 가까운 방향으로 돌린다.
  // front 가 바뀔 때만 따라가므로, 넘기기를 끝내고 바깥에 알린 직후의 이전 front 로 되돌아가지 않는다.
  const follow = useEffectEvent((next: number) => {
    if (next !== base) settle(base + wrapDistance(next - base, count));
  });
  useEffect(() => { follow(front); }, [front]);

  const step = Math.max(width * 0.45, 1);
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
    onPanResponderGrant: () => position.stopAnimation(),
    onPanResponderMove: (_, g) => {
      position.setValue(base + Math.max(-1, Math.min(1, -g.dx / step)));
    },
    onPanResponderTerminationRequest: () => false,
    onPanResponderTerminate: () => settle(base),
    onPanResponderRelease: (_, g) => {
      const moved = -g.dx / step;
      const flung = Math.abs(g.dx) > 24 && Math.abs(g.vx) > 0.5;
      settle(base + (Math.abs(moved) >= 0.5 || flung ? Math.sign(moved) : 0));
    },
  }), [position, base, step, settle]);

  const stops = useMemo(() => stackStops(count), [count]);
  return (
    <View style={s.cardStackArea}>
      <View style={s.cardStackCards} onLayout={event => setMeasuredWidth(event.nativeEvent.layout.width)} {...pan.panHandlers}>
        {Array.from({ length: count }, (_, index) => {
          const places = stops.map(stop => stackCardPlacement(index - stop, count, width));
          const isFront = index === front;
          return (
            <Animated.View
              key={index}
              testID={`suggestion-stack-card-${index}`}
              pointerEvents={isFront ? 'auto' : 'none'}
              aria-hidden={!isFront}
              accessibilityElementsHidden={!isFront}
              importantForAccessibility={isFront ? 'auto' : 'no-hide-descendants'}
              style={[s.cardStackSlot, {
                width: places[0].cardWidth,
                left: (width - places[0].cardWidth) / 2,
                zIndex: index === top ? 2 : 1,
                transform: [
                  { translateX: position.interpolate({ inputRange: stops, outputRange: places.map(p => p.x) }) },
                  { scale: position.interpolate({ inputRange: stops, outputRange: places.map(p => p.scale) }) },
                ],
              }]}
            >
              {renderCard(index, isFront)}
              <Animated.View pointerEvents="none" style={[s.cardStackDim, {
                opacity: position.interpolate({ inputRange: stops, outputRange: places.map(p => p.dim) }),
              }]} />
            </Animated.View>
          );
        })}
      </View>
      <View style={s.cardStackDots}>
        {Array.from({ length: count }, (_, index) => (
          <Pressable key={index} accessibilityRole="button" accessibilityLabel={cardLabel(index)}
            accessibilityState={{ selected: index === front }} hitSlop={8}
            onPress={() => onFrontChange(index)}
            style={[s.cardStackDot, index === front && s.cardStackDotOn]} />
        ))}
      </View>
    </View>
  );
}
