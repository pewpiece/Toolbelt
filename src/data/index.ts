import type { AppDb } from '@/db/types';

import { createBackupRepo } from './backupRepo';
import { createContentRepo } from './contentRepo';
import { createCollectionsRepo } from './collectionsRepo';
import { createItemsRepo } from './itemsRepo';
import { createLibraryRepo } from './libraryRepo';
import { createPacksRepo } from './packsRepo';
import { createReferenceRepo } from './referenceRepo';
import { createSavedRepo } from './savedRepo';
import { createSearchRepo } from './searchRepo';
import { createSettingsRepo } from './settingsRepo';

export function createRepos(db: AppDb, now: () => number = Date.now) {
  const items = createItemsRepo(db, now);
  const saved = createSavedRepo(db, now);
  return {
    items,
    packs: createPacksRepo(db, now),
    collections: createCollectionsRepo(db, now),
    settings: createSettingsRepo(db),
    backup: createBackupRepo(db, now),
    library: createLibraryRepo(db, now),
    reference: createReferenceRepo(db),
    saved,
    search: createSearchRepo(db, items),
    content: createContentRepo(db, saved, now),
  };
}

export type Repos = ReturnType<typeof createRepos>;
