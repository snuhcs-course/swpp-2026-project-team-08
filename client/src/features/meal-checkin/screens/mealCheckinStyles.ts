// AI-generated with GPT-6, 2026-10-18, reviewed by Haechan Jung
// Changed: 화면 디자인 및 식사 흐름 개선
// AI-generated with GPT-6, 2026-10-19, reviewed by Haechan Jung
// Changed: 클라이언트 모델, DTO, DB Schema 통합 및 일관화
// AI-generated with GPT-6, 2026-10-27, reviewed by Seoyeon Heo
// Changed: 사진 안내·하단 UI 공통화 및 식사 정보 배치 조정
// AI-generated with GPT-6.2 Astra, 2026-11-22, reviewed by Haechan Jung
// Changed: 공통 사진 선택 목록과 교체 버튼으로 스타일 이동
// AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
// Changed: 안내 문구 옆 재시도 버튼이 화면 안에 남도록 문구 폭 조정

import { topBarStyles } from '../../../components/AppHeader';
import { StyleSheet } from 'react-native';
import { colors } from '../../../util/colors';
import { fonts } from '../../../util/fonts';

export const styles = StyleSheet.create({
  mealDetailViewColumn: { flex: 1, flexDirection: 'column', justifyContent: 'space-between'},
  replaceBody: { color: colors.homeText, fontFamily: fonts.poppinsRegular, fontSize: 12, lineHeight: 17.4, textAlign: 'center' },
  replaceHint: { color: colors.mealReviewMuted, fontFamily: fonts.poppinsRegular, fontSize: 11, lineHeight: 15.95, textAlign: 'center' },
  replaceButtonLabel: { fontSize: 13 },
  replaceCancelLabel: { color: colors.homePrimary, fontSize: 13 },
  root: { flex: 1, backgroundColor: colors.homeBackground },
  photoRoot: { backgroundColor: colors.mealReviewBackground },
  reviewRoot: { backgroundColor: colors.mealReviewBackground },
  header: {
    paddingTop: 0,
    paddingBottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  // 문구가 길어도 옆의 재시도 버튼이 화면 안에 남도록 문구만 줄어든다.
  noticeText: { flex: 1 },
  headerNote: { color: colors.homeMuted, fontSize: 10, fontFamily: fonts.poppinsRegular, marginTop: 1 },
  reviewIntro: { paddingTop: 10, flexDirection: 'row', alignItems: 'center', paddingBottom: 8, gap: 8 },
  reviewIntroTitle: { color: colors.homeText, fontSize: 14, fontFamily: fonts.poppinsSemiBold },
  reviewIntroText: { color: colors.homeMuted, fontSize: 9, fontFamily: fonts.poppinsRegular },
  reviewBadge: { borderRadius: 999, backgroundColor: colors.homeSelected, paddingHorizontal: 8, paddingVertical: 5 },
  reviewBadgeText: { color: colors.homePrimary, fontSize: 8, fontFamily: fonts.poppinsSemiBold },
  confirmHint: { color: colors.homeMuted, fontSize: 9, fontFamily: fonts.poppinsRegular },
  draftNote: { color: colors.homeMuted, fontSize: 9, fontFamily: fonts.poppinsRegular, textAlign: 'center' },
  progress: { flexDirection: 'row', gap: 6 },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: 999,
    backgroundColor: colors.homeBorder,
  },
  photoSegment: { backgroundColor: colors.mealReviewBorder },
  activeSegment: { backgroundColor: colors.homePrimary },
  content: { ...topBarStyles.content, paddingBottom: 14, gap: 10, flexGrow: 1 },
  photoContent: { gap: 16 },
  photo: {
    height: 318,
    width: '100%',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.homeBorder,
  },
  manualRoute: { height: 60, borderRadius: 14, borderWidth: 1, borderColor: colors.mealReviewBorder, backgroundColor: colors.surface, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  manualRouteLabel: { color: colors.homeText, fontSize: 13, fontFamily: fonts.poppinsSemiBold },
  methodPhoto: { height: 150 },
  fullPhotoHint: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  fullPhotoHintText: { color: colors.homePrimary, fontSize: 10, fontFamily: fonts.poppinsSemiBold },
  localPhotoInfo: { borderRadius: 10, backgroundColor: colors.calendarEmpty, padding: 10, flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  consentSurface: { backgroundColor: colors.infoSurface, borderRadius: 12, borderWidth: 1, borderColor: colors.homeBorder, padding: 12, gap: 6 },
  methodActions: { marginHorizontal: 14, gap: 10, marginTop: 14 },
  analysisPhotoWrap: { height: 320 },
  analysisScrim: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: 14, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center' },
  analysisCard: { width: 276, borderRadius: 18, borderWidth: 1, borderColor: colors.mealReviewBorder, backgroundColor: colors.surface, padding: 18, alignItems: 'center', gap: 14 },
  analysisSpinner: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.homePrimary, alignItems: 'center', justifyContent: 'center' },
  analysisText: { color: colors.homeText, fontSize: 14, fontFamily: fonts.poppinsSemiBold },
  analysisTrack: { width: 220, height: 8, borderRadius: 999, backgroundColor: colors.homeBorder, overflow: 'hidden' },
  analysisFill: { width: '65%', height: 8, borderRadius: 999, backgroundColor: colors.homePrimary },
});
