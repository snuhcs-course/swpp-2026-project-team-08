// This Code is generated with AI
// AI-generated with GPT-6, 2026-10-18, reviewed by Haechan Jung
// Changed: 화면 디자인 및 식사 흐름 개선
// AI-generated with GPT-6, 2026-10-27, reviewed by Seoyeon Heo
// Changed: 식후 검토 글자 크기 및 가독성 개선
// AI-generated with GPT-6.2 Astra, 2026-11-22, reviewed by Haechan Jung
// Changed: 식전·식후 사진 나란히 확인·개별 확대와 식전 사진 없음 표시
// AI-generated with Claude Fable 5.2, 2026-12-03, reviewed by Haechan Jung
// Changed: 있는 사진만 표시하고 빈자리 안내 제거, 결과 입력에서도 쓰도록 일반화

import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { HeightFitPhoto } from '../../../components/HeightFitPhoto';
import { UiAssetIcon } from '../../../components/UiAssetIcon';
import type { MealPhoto } from '../../../types/meal';
import { colors } from '../../../util/colors';
import { fonts } from '../../../util/fonts';

type Side = 'before' | 'after';

type Props = {
  before: MealPhoto | null;
  after: MealPhoto | null;
  beforeLabel: string;
  afterLabel: string;
  enlargeLabel: string;
  /** 사진 타일의 높이. 결과 입력처럼 참고용으로 볼 때는 낮게 준다. */
  height?: number;
  onEnlarge: (side: Side) => void;
  /** 식후 사진을 열 수 없을 때. 주지 않으면 열 수 없는 사진은 타일을 숨긴다. */
  onAfterImageError?: () => void;
};

/**
 * 식전·식후 사진 중 있는 것만 이름과 함께 나란히 보여 준다.
 * 사진이 하나면 그 사진이 폭을 다 쓰고, 하나도 없으면 아무것도 그리지 않는다.
 */
export function ReviewPhotos({
  before, after, beforeLabel, afterLabel, enlargeLabel, height = 228, onEnlarge, onAfterImageError,
}: Props) {
  const [failedUris, setFailedUris] = useState<readonly string[]>([]);
  const hide = (uri: string) => setFailedUris(current => current.includes(uri) ? current : [...current, uri]);
  const tiles = ([
    { side: 'before', photo: before, label: beforeLabel },
    { side: 'after', photo: after, label: afterLabel },
  ] as const).filter((tile): tile is typeof tile & { photo: MealPhoto } =>
    !!tile.photo && !failedUris.includes(tile.photo.uri));
  if (!tiles.length) return null;

  return (
    <View style={styles.row}>
      {tiles.map(({ side, photo, label }) => (
        <View key={side} style={styles.column}>
          <Text style={styles.label}>{label}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${enlargeLabel}`}
            onPress={() => onEnlarge(side)} style={[styles.frame, { height: height + 2 }]}>
            <HeightFitPhoto key={photo.id} uri={photo.uri} height={height}
              onError={side === 'after' && onAfterImageError ? onAfterImageError : () => hide(photo.uri)} />
            <View style={styles.enlarge}><UiAssetIcon name="meal-maximize" /></View>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  column: { flex: 1, minWidth: 0, gap: 6 },
  label: { color: colors.homeText, fontSize: 14, fontFamily: fonts.poppinsSemiBold },
  frame: { justifyContent: 'center', borderRadius: 14, borderWidth: 1, borderColor: colors.mealReviewBorder, overflow: 'hidden', backgroundColor: colors.homeBackground },
  enlarge: { position: 'absolute', right: 6, bottom: 6, padding: 4, borderRadius: 6, backgroundColor: colors.surface },
});
