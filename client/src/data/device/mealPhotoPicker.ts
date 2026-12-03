// This Code is generated with AI
// AI-generated with GPT-6, 2026-11-24, reviewed by Seoyeon Heo
// Changed: 식사 초안의 로컬 사진 삭제
// AI-generated with Claude Fable 5.2, 2026-12-01, reviewed by Luna Kim
// Changed: 사진 촬영·선택 중에는 앱 이탈 Telemetry를 기록하지 않음

import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { File, Directory, Paths } from 'expo-file-system';
import { Image, Platform } from 'react-native';
import type { MealPhoto, PhotoSource } from '../../types/meal';
import { holdTelemetryExit } from './telemetry';

async function canOpenImage(uri: string): Promise<boolean> {
  try {
    await new Promise<void>((resolve, reject) => {
      Image.getSize(uri, () => resolve(), reject);
    });
    return true;
  } catch {
    return false;
  }
}
export function isMealPhotoReadable(photo: MealPhoto): Promise<boolean> {
  return canOpenImage(photo.uri);
}
export function deleteMealPhoto(photo: MealPhoto): void {
  if (Platform.OS === 'web') return;
  const directory = new Directory(Paths.document, 'meal-photos');
  const extension = photo.mimeType.split('/')[1];
  if (!/^[a-zA-Z0-9-]+$/.test(photo.id) || !/^[a-zA-Z0-9]+$/.test(extension)) return;
  const file = new File(directory, `${photo.id}.${extension}`);
  if (file.uri === photo.uri && file.exists) file.delete();
}
export class PhotoError extends Error {
  constructor(public code: 'permission' | 'image') {
    super(code);
  }
}
const supported = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'image/avif',
];
/** The camera and pickers put the app in the background; that is not leaving the app. */
export async function pickMealPhoto(source: PhotoSource): Promise<MealPhoto | null> {
  const release = holdTelemetryExit();
  try {
    return await openMealPhotoPicker(source);
  } finally {
    release();
  }
}
async function openMealPhotoPicker(
  source: PhotoSource,
): Promise<MealPhoto | null> {
  let uri: string;
  let mimeType: string;
  if (source === 'files') {
    const result = await DocumentPicker.getDocumentAsync({
      type: supported,
      multiple: false,
      copyToCacheDirectory: true,
    });
    if (result.canceled) return null;
    const asset = result.assets[0];
    uri = asset.uri;
    mimeType = asset.mimeType ?? '';
  } else {
    if (Platform.OS !== 'web') {
      const permission =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) throw new PhotoError('permission');
    }
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            quality: 0.8,
            base64: Platform.OS === 'web',
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.8,
            base64: Platform.OS === 'web',
            allowsMultipleSelection: false,
          });
    if (result.canceled) return null;
    const asset = result.assets[0];
    mimeType = asset.mimeType ?? 'image/jpeg';
    uri =
      Platform.OS === 'web' && asset.base64
        ? `data:${mimeType};base64,${asset.base64}`
        : asset.uri;
  }
  if (!supported.includes(mimeType)) throw new PhotoError('image');
  if (!(await canOpenImage(uri))) throw new PhotoError('image');
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  if (Platform.OS !== 'web') {
    const directory = new Directory(Paths.document, 'meal-photos');
    directory.create({ idempotent: true, intermediates: true });
    const target = new File(directory, `${id}.${mimeType.split('/')[1]}`);
    new File(uri).copy(target);
    uri = target.uri;
  }
  return { id, uri, mimeType };
}
