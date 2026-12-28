import { useFonts } from 'expo-font';

import { IBMPlexMono_400Regular } from '@expo-google-fonts/ibm-plex-mono/400Regular';
import { IBMPlexSans_400Regular } from '@expo-google-fonts/ibm-plex-sans/400Regular';
import { IBMPlexSans_600SemiBold } from '@expo-google-fonts/ibm-plex-sans/600SemiBold';
import { IBMPlexSerif_400Regular } from '@expo-google-fonts/ibm-plex-serif/400Regular';
import { IBMPlexSerif_400Regular_Italic } from '@expo-google-fonts/ibm-plex-serif/400Regular_Italic';
import { IBMPlexSerif_600SemiBold } from '@expo-google-fonts/ibm-plex-serif/600SemiBold';

// Import weights one by one (never the package index) so only these six files are bundled.
const assets = {
  IBMPlexSerif_400Regular,
  IBMPlexSerif_400Regular_Italic,
  IBMPlexSerif_600SemiBold,
  IBMPlexSans_400Regular,
  IBMPlexSans_600SemiBold,
  IBMPlexMono_400Regular,
};

/** Loads the bundled fonts. Returns true when ready, or when loading failed (the system fonts then apply). */
export function useAppFonts(): boolean {
  const [loaded, error] = useFonts(assets);
  return loaded || error !== null;
}
