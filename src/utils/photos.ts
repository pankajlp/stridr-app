import { Alert } from 'react-native';

/** Cap the number of photos we keep on a single activity. */
export const MAX_PHOTOS = 8;

type Source = 'camera' | 'library' | 'cancel';

/** Ask the user where the photo(s) should come from. */
function chooseSource(): Promise<Source> {
  return new Promise((resolve) => {
    Alert.alert(
      'Add photos',
      undefined,
      [
        { text: 'Take Photo', onPress: () => resolve('camera') },
        { text: 'Choose from Library', onPress: () => resolve('library') },
        { text: 'Cancel', style: 'cancel', onPress: () => resolve('cancel') },
      ],
      { cancelable: true, onDismiss: () => resolve('cancel') }
    );
  });
}

/**
 * Open the camera or the system photo library and merge the chosen image(s)
 * onto `existing`, de-duplicated and capped at {@link MAX_PHOTOS}. Returns
 * `existing` unchanged if the user cancels.
 *
 * The library picker needs no runtime permission on modern Android/iOS; the
 * camera path requests camera permission on demand.
 *
 * `expo-image-picker` resolves its native module eagerly on import, so we load
 * it lazily here: a build without the native module (e.g. Expo Go, or a stale
 * dev build) then degrades to a friendly notice instead of crashing at startup.
 */
export async function pickPhotos(existing: string[] = []): Promise<string[]> {
  const remaining = MAX_PHOTOS - existing.length;
  if (remaining <= 0) return existing;

  let ImagePicker: typeof import('expo-image-picker');
  try {
    ImagePicker = await import('expo-image-picker');
  } catch {
    Alert.alert(
      'Photos unavailable',
      'Attaching photos needs a native build that includes expo-image-picker.'
    );
    return existing;
  }

  const source = await chooseSource();
  if (source === 'cancel') return existing;

  let result: import('expo-image-picker').ImagePickerResult;
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Camera unavailable',
        'Allow camera access in Settings to take a photo, or choose from your library instead.'
      );
      return existing;
    }
    result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
  } else {
    result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.7,
    });
  }
  if (result.canceled) return existing;

  const picked = result.assets.map((a) => a.uri);
  const merged = [...existing];
  for (const uri of picked) {
    if (!merged.includes(uri) && merged.length < MAX_PHOTOS) merged.push(uri);
  }
  return merged;
}
