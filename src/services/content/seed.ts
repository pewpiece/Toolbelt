import type { Repos } from '@/data';
import type { ApplyContentResult } from '@/data/contentTypes';

import { validateContentPack } from './validate';

export interface ContentSeedResult {
  applied: string[];
  /** Files that failed validation (surfaced instead of crashing start-up). */
  invalid: string[];
  missingSteps: string[];
}

export interface ContentProgress {
  done: number;
  total: number;
}

const versionKey = (id: string) => `content:${id}`;

function* contentSteps(repos: Repos, bundled: unknown[]): Generator<ContentProgress & { worked: boolean }, ContentSeedResult> {
  const result: ContentSeedResult = { applied: [], invalid: [], missingSteps: [] };
  for (let i = 0; i < bundled.length; i++) {
    const raw = bundled[i];
    let worked = false;
    const v = validateContentPack(raw);
    if (!v.ok) {
      result.invalid.push((raw as { id?: string })?.id ?? '(unnamed)');
    } else if (repos.settings.get(versionKey(v.pack.id)) !== v.pack.version) {
      const res: ApplyContentResult = repos.content.apply(v.pack);
      repos.settings.set(versionKey(v.pack.id), v.pack.version);
      result.applied.push(v.pack.id);
      result.missingSteps.push(...res.missingSteps);
      worked = true;
    }
    yield { done: i + 1, total: bundled.length, worked };
  }
  // A track in one file can list a note from another: link those once every file is in.
  return result;
}

/** Installs or updates the built-in content files whose version changed. Synchronous (used by tests). */
export function seedContent(repos: Repos, bundled: unknown[]): ContentSeedResult {
  const steps = contentSteps(repos, bundled);
  for (;;) {
    const next = steps.next();
    if (next.done) return finish(repos, bundled, next.value);
  }
}

const nextTick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** Same as seedContent, yielding to the event loop after each file that did work, with progress. */
export async function seedContentAsync(repos: Repos, bundled: unknown[], onProgress?: (p: ContentProgress) => void): Promise<ContentSeedResult> {
  const steps = contentSteps(repos, bundled);
  for (;;) {
    const next = steps.next();
    if (next.done) return finish(repos, bundled, next.value);
    if (next.value.worked) {
      onProgress?.({ done: next.value.done, total: next.value.total });
      await nextTick();
    }
  }
}

/**
 * Track steps may point at notes of a file applied later in the same pass. If any file was applied, apply the
 * ones that reported missing steps once more (cheap, idempotent) so every step is linked.
 */
function finish(repos: Repos, bundled: unknown[], result: ContentSeedResult): ContentSeedResult {
  if (result.missingSteps.length === 0) return result;
  const again: string[] = [];
  for (const raw of bundled) {
    const v = validateContentPack(raw);
    if (v.ok && v.pack.tracks?.length) again.push(...repos.content.apply(v.pack).missingSteps);
  }
  return { ...result, missingSteps: again };
}
