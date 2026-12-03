// AI-generated with GPT-6, 2026-10-17, reviewed by Haechan Jung
// Changed: 추천 카드·저장된 추천 기능 추가
// AI-generated with GPT-6, 2026-11-03, reviewed by Seoyeon Heo
// Changed: Native flip/swipe animations, stable text and shared progress bar
// AI-generated with GPT-6, 2026-11-03, reviewed by Haechan Jung
// Changed: 진행 중인 카드 스와이프의 제스처 소유권 유지

// AI-generated with GPT-6, 2026-11-18, reviewed by Haechan Jung
// Changed: 앞쪽 텍스트 카드는 수평으로 두고 배경 카드 기울기 유지
// AI-generated with GPT-6, Claude Opus 5.5, 2026-11-28, reviewed by Haechan Jung, Jaemin Kim
// Changed: 홈 추천 카드 앞면(Suggestion: 시도할 것·이유)과 뒷면(준비 팁: 재료·준비 방법) 표시
// AI-generated with Claude Opus 5.5, 2026-11-28, reviewed by Jaemin Kim
// Changed: 카드 뒷면 준비 방법을 서버의 preparation_method 필드로 표시
// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 좌우 스와이프 저장·제외 제거, 스택 안의 카드 면으로 자리 표시

import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, Text, View, type GestureResponderEvent } from 'react-native';
import type { Suggestion } from '../../../types/suggestionRecord';
import type { Language } from '../../../types/profile';
import { suggestionCopyFor } from '../../../util/strings';
import { suggestionStyles as s } from '../screens/suggestionStyles';

type Props = {
  item: Suggestion;
  language: Language;
  /** 스택에서의 자리 표시. 예: "2 of 3". */
  position: string;
  disabled: boolean;
};
/** 누른 뒤 이만큼(pt) 넘게 움직이면 탭으로 보지 않는다. */
const TAP_SLOP = 10;

export function RecommendationCard(p: Props) {
  const [details, setDetails] = useState(false);
  const [rotation] = useState(() => new Animated.Value(0));
  const [flipping, setFlipping] = useState(false);
  const flipInProgress = useRef(false);
  const c = suggestionCopyFor(p.language);
  const sections = details
    ? [[c.ingredient, p.item.ingredients.join(', ')], [c.preparationMethod, p.item.preparationMethod]]
    : [[c.what, p.item.whatToTry], [c.why, p.item.whyThisMayHelp]];
  useEffect(() => {
    if (!flipping) return;
    let active = true;
    const finish = () => {
      if (!active) return;
      rotation.setValue(0);
      flipInProgress.current = false;
      setFlipping(false);
    };
    let animation = Animated.timing(rotation, {
      toValue: 90, duration: 120, useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (!active) return;
      if (!finished) {
        finish();
        return;
      }
      setDetails((old) => !old);
      rotation.setValue(-90);
      animation = Animated.timing(rotation, {
        toValue: 0, duration: 120, useNativeDriver: true,
      });
      animation.start(finish);
    });
    return () => {
      active = false;
      animation.stop();
    };
  }, [flipping, rotation]);
  // 카드를 끌어 넘기거나 스크롤하다 손을 뗀 것은 탭이 아니다. 누른 자리에서 거의 움직이지 않았을 때만 뒤집는다.
  const pressStart = useRef<{ x: number; y: number } | null>(null);
  const rememberPress = (event?: GestureResponderEvent) => {
    pressStart.current = event ? { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY } : null;
  };
  const flip = (event?: GestureResponderEvent) => {
    const start = pressStart.current;
    pressStart.current = null;
    if (start && event && Math.hypot(event.nativeEvent.pageX - start.x, event.nativeEvent.pageY - start.y) > TAP_SLOP) return;
    if (p.disabled || flipInProgress.current) return;
    flipInProgress.current = true;
    setFlipping(true);
  };
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        {/* Only the empty surface rotates; text never enters a 3D-transformed layer. */}
        <Animated.View
          pointerEvents="none"
          accessible={false}
          style={[
            s.stackFace,
            {
              position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
              transform: flipping ? [
                { perspective: 1000 },
                {
                  rotateY: rotation.interpolate({
                    inputRange: [-90, 0, 90],
                    outputRange: ['-90deg', '0deg', '90deg'],
                  }),
                },
              ] : [],
            },
          ]}
        />
        <Animated.View style={{
          flex: 1,
          paddingHorizontal: 18,
          paddingVertical: 16,
          gap: 10,
          opacity: rotation.interpolate({
            inputRange: [-90, 0, 90],
            outputRange: [0, 1, 0],
            extrapolate: 'clamp',
          }),
        }}>
          <Text style={s.cardPosition}>{p.position}</Text>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={details ? c.tapFront : c.tapDetails}
              disabled={p.disabled || flipping}
              onPressIn={rememberPress}
              onPress={flip}
              style={{ flexGrow: 1 }}
            >
              <Text style={s.cardTitle}>{details ? c.preparationTip : c.title}</Text>
              {sections.map(([label, value], index) => <View key={label} style={s.cardSection}>
                <Text style={s.cardSectionLabel}>{label}</Text>
                <Text style={!details && index === 0 ? s.cardActionText : s.cardBodyText}>{value}</Text>
              </View>)}
            </Pressable>
          </ScrollView>
          <Pressable accessibilityRole="button" disabled={p.disabled || flipping} onPressIn={rememberPress} onPress={flip}>
            <Text style={[s.link, { textAlign: 'right' }]}>
              {details ? c.tapFront : c.tapDetails}
            </Text>
          </Pressable>
        </Animated.View>
      </View>
    </View>
  );
}
