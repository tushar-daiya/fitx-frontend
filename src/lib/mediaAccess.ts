import { Platform } from "react-native";
import * as ImagePicker from "expo-image-picker";

/**
 * Permission to open the photo/video gallery.
 *
 * On Android the gallery opens through the system photo picker, which needs no
 * permission at all — and Google Play's policy forbids holding
 * READ_MEDIA_IMAGES / READ_MEDIA_VIDEO when the system picker is enough, so the
 * app doesn't declare them. iOS is asked as before.
 */
export async function ensureLibraryAccess(): Promise<{ granted: boolean; canAskAgain: boolean }> {
  if (Platform.OS === "android") return { granted: true, canAskAgain: true };
  const current = await ImagePicker.getMediaLibraryPermissionsAsync();
  if (current.granted) return { granted: true, canAskAgain: true };
  if (!current.canAskAgain) return { granted: false, canAskAgain: false };
  const asked = await ImagePicker.requestMediaLibraryPermissionsAsync();
  return { granted: asked.granted, canAskAgain: asked.canAskAgain };
}
