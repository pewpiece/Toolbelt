import { useRouter } from 'expo-router';

import type { Book, Quote, Topic } from '@/data/libraryTypes';
import type { Item } from '@/data/types';

/** The one place that knows which screen each kind of thing opens. */
export function useNav() {
  const router = useRouter();
  return {
    item: (item: Pick<Item, 'id'>) => router.push({ pathname: '/item/[id]', params: { id: String(item.id) } }),
    note: (note: { slug: string }) => router.push({ pathname: '/note/[slug]', params: { slug: note.slug } }),
    book: (book: Pick<Book, 'slug'>) => router.push({ pathname: '/book/[slug]', params: { slug: book.slug } }),
    track: (track: { slug: string }) => router.push({ pathname: '/track/[slug]', params: { slug: track.slug } }),
    quotes: (quote?: Pick<Quote, 'id'>) => router.push(quote ? { pathname: '/quotes', params: { id: String(quote.id) } } : '/quotes'),
    topic: (topic: Pick<Topic, 'slug' | 'kind'>) => {
      if (topic.kind === 'shortcuts') router.push('/shortcuts');
      else if (topic.kind === 'books') router.push('/books');
      else if (topic.kind === 'quotes') router.push('/quotes');
      else router.push({ pathname: '/topic/[slug]', params: { slug: topic.slug } });
    },
    shortcuts: (app?: string) => router.push({ pathname: '/shortcuts', params: app ? { app } : {} }),
    glossary: (term?: string) => router.push({ pathname: '/glossary', params: term ? { q: term } : {} }),
    pack: (id: number) => router.push({ pathname: '/pack/[id]', params: { id: String(id) } }),
    collection: (id: number) => router.push({ pathname: '/collection/[id]', params: { id: String(id) } }),
    library: (q?: string) => router.push({ pathname: '/library', params: q ? { q } : {} }),
    searchLibrary: () => router.push({ pathname: '/library', params: { focus: '1' } }),
  };
}
