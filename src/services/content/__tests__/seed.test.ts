import { createRepos } from '@/data';
import { createTestDb } from '@/db/testing';
import { aiPack, readingPack, shortcutPack } from '@/test/contentFixture';

import { seedContent, seedContentAsync } from '../seed';

describe('seedContent', () => {
  it('installs every file, skips unchanged versions and applies changed ones', () => {
    const repos = createRepos(createTestDb());
    const bundled = [aiPack(), shortcutPack, readingPack];
    expect(seedContent(repos, bundled)).toMatchObject({ applied: ['ai', 'shortcuts', 'reading'], invalid: [] });
    expect(repos.library.topics().map((t) => t.slug)).toEqual(['ai', 'shortcuts', 'books']);
    expect(seedContent(repos, bundled).applied).toEqual([]);

    const changed = aiPack('2');
    changed.notes![0] = { ...changed.notes![0], title: 'What is AI, really?' };
    expect(seedContent(repos, [changed, shortcutPack, readingPack]).applied).toEqual(['ai']);
    expect(repos.library.noteBySlug('what-is-ai')!.title).toBe('What is AI, really?');
  });

  it('keeps the reader\'s progress when content updates', () => {
    const repos = createRepos(createTestDb());
    seedContent(repos, [aiPack()]);
    repos.library.setDone(repos.library.noteBySlug('what-is-ai')!.id, true);
    seedContent(repos, [aiPack('2')]);
    expect(repos.library.progress(repos.library.noteBySlug('what-is-ai')!.id).status).toBe('done');
  });

  it('reports invalid files without stopping the rest', () => {
    const repos = createRepos(createTestDb());
    const result = seedContent(repos, [{ id: 'bad' }, aiPack()]);
    expect(result).toMatchObject({ applied: ['ai'], invalid: ['bad'] });
  });

  it('links a track step to a note from a file applied later in the same pass', () => {
    const repos = createRepos(createTestDb());
    const early = aiPack('1', {
      id: 'early',
      topic: { slug: 'early', title: 'Early', tagline: '', glyph: '', position: 1 },
      notes: [],
      terms: [],
      tracks: [{ slug: 'cross', title: 'Cross', description: '', steps: ['what-is-ai'] }],
    });
    const result = seedContent(repos, [early, aiPack()]);
    expect(result.missingSteps).toEqual([]);
    const track = repos.library.track('cross')!;
    expect(repos.library.trackSteps(track.id).map((s) => s.slug)).toEqual(['what-is-ai']);
  });

  it('async version reports progress after each file that did work and yields between them', async () => {
    const repos = createRepos(createTestDb());
    const seen: string[] = [];
    let ticks = 0;
    const timer = setInterval(() => ticks++, 0);
    await seedContentAsync(repos, [aiPack(), shortcutPack, readingPack], (p) => seen.push(`${p.done}/${p.total}`));
    clearInterval(timer);
    expect(seen).toEqual(['1/3', '2/3', '3/3']);
    expect(ticks).toBeGreaterThan(0);
    const quiet = jest.fn();
    await seedContentAsync(repos, [aiPack(), shortcutPack, readingPack], quiet);
    expect(quiet).not.toHaveBeenCalled();
  });
});
