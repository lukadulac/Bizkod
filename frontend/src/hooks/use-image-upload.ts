import { useMutation } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { api } from '@/api/client';

export type UploadPurpose = 'avatar' | 'service_photo' | 'review_photo';
export interface UploadedFile {
  id: string;
  url: string;
  thumbnailUrl: string;
}

async function uploadAsset(
  asset: ImagePicker.ImagePickerAsset,
  purpose: UploadPurpose,
): Promise<UploadedFile> {
  const form = new FormData();
  const name = asset.fileName ?? `photo-${Date.now()}.jpg`;
  const type = asset.mimeType ?? 'image/jpeg';
  if (Platform.OS === 'web') {
    // On web the picker gives a blob/data URL; send the real bytes.
    const blob = await (await fetch(asset.uri)).blob();
    form.append('file', blob, name);
  } else {
    // React Native's FormData takes a { uri, name, type } descriptor for files.
    form.append('file', { uri: asset.uri, name, type } as unknown as Blob);
  }
  form.append('purpose', purpose);
  const { data } = await api.post<{ file: UploadedFile }>('/files', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60_000,
  });
  return data.file;
}

/**
 * Pick one or more photos from the library and upload them (POST /api/files). The server checks
 * the real file type, strips EXIF/GPS and re-encodes (ADR 0006). Returns the uploaded files, or
 * an empty list if the user canceled.
 */
export function useImageUpload(purpose: UploadPurpose, { multiple = false, max = 1 } = {}) {
  return useMutation({
    mutationFn: async () => {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: multiple,
        selectionLimit: max,
        allowsEditing: !multiple,
        aspect: purpose === 'avatar' ? [1, 1] : undefined,
        quality: 0.85,
      });
      if (result.canceled) return [];
      const files: UploadedFile[] = [];
      for (const asset of result.assets.slice(0, max))
        files.push(await uploadAsset(asset, purpose));
      return files;
    },
  });
}
