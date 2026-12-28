import { BUILTIN_CONTENT } from '../../assets/content';
import { BUILTIN_PACKS } from '../../assets/packs';

import { getRepos } from '@/store/repos';
import { useSettings } from '@/store/settings';

import { seedContentAsync } from './content/seed';
import { seedBuiltinPacksAsync, type SeedProgress } from './packs/builtin';

export interface StartupResult {
  /** Bundled files that failed validation (should be empty; surfaced instead of crashing start-up). */
  invalid: string[];
}

/**
 * Step 1 (synchronous, fast): opens and migrates the database and loads saved settings.
 * Throws if the database cannot be opened; the root layout shows that as an error screen.
 */
export function bootstrapDatabase() {
  useSettings.getState().hydrate();
}

/**
 * Step 2 (async): installs the command packs and the notes, shortcuts, books and quotes on first launch, or
 * upgrades them after an app update. Does nothing (and returns quickly) on every later launch.
 */
export async function seedStarterContent(onProgress?: (p: SeedProgress) => void): Promise<StartupResult> {
  const repos = getRepos();
  const total = BUILTIN_PACKS.length + BUILTIN_CONTENT.length;
  const packs = await seedBuiltinPacksAsync(repos, BUILTIN_PACKS, (p) => onProgress?.({ done: p.done, total }));
  const content = await seedContentAsync(repos, BUILTIN_CONTENT, (p) => onProgress?.({ done: BUILTIN_PACKS.length + p.done, total }));
  return { invalid: [...packs.invalid, ...content.invalid] };
}
