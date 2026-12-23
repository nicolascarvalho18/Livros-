import AsyncStorage from '@react-native-async-storage/async-storage';
import { books as publicDomainBooks, type Book, type BookChapter } from '../data/books';
import { loadPosts, savePosts, type CommunityPost } from './community';

// Obras de autores independentes, avaliações e leituras da AURA, persistidas
// no aparelho até o backend próprio entrar. Métrica só nasce de uso real
// neste aparelho: nada de leitor, venda ou avaliação inventados. A
// validação no servidor (perfil, direitos, moderação) chega com o backend.
const WORKS_KEY = 'aura:author-works';
const REVIEWS_KEY = 'aura:book-reviews';
const READS_KEY = 'aura:read-events';
const AUTHOR_PROFILE_KEY = 'aura:author-profiles';

export type WorkStatus = 'rascunho' | 'em-analise' | 'publicado' | 'arquivado' | 'alteracoes';

export const WORK_STATUS_LABELS: Record<WorkStatus, string> = {
  rascunho: 'Rascunho',
  'em-analise': 'Em análise',
  publicado: 'Publicado',
  arquivado: 'Arquivado',
  alteracoes: 'Alterações solicitadas',
};

export type AuthorWork = {
  id: string;
  ownerEmail: string;
  title: string;
  subtitle: string;
  penName: string;
  synopsis: string;
  genre: string;
  language: string;
  classification: string;
  keywords: string[];
  coverUri?: string;
  coverName?: string;
  fileName?: string;
  fileKind?: 'pdf' | 'epub';
  chapters: BookChapter[];
  rightsDeclared: boolean;
  publicDomain: boolean;
  visibility: 'publica' | 'privada';
  freePreview: boolean;
  status: WorkStatus;
  createdAt: number;
  updatedAt: number;
  publishedAt?: number;
};

export type BookReview = {
  id: string;
  bookId: string;
  authorEmail: string;
  authorName: string;
  rating: number; // 1 a 5, do próprio usuário
  text: string;
  createdAt: number;
};

export type ReadEvent = { bookId: string; readerEmail: string; at: number };

export type AuthorProfileExtra = {
  penName: string;
  bio: string;
  genres: string[];
  coverUri?: string;
};

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function loadWorks(): Promise<AuthorWork[]> {
  return readJson<AuthorWork[]>(WORKS_KEY, []);
}

export async function saveWorks(works: AuthorWork[]) {
  await AsyncStorage.setItem(WORKS_KEY, JSON.stringify(works));
}

export function workToBook(work: AuthorWork): Book {
  const words = work.chapters.reduce((sum, chapter) => sum + chapter.text.split(/\s+/).filter(Boolean).length, 0);
  return {
    id: work.id,
    title: work.title || 'Obra sem título',
    subtitle: work.subtitle || undefined,
    author: work.penName,
    authorEmail: work.ownerEmail,
    price: 0,
    free: true,
    shelf: work.genre || 'Autores independentes',
    synopsis: work.synopsis,
    pages: Math.max(1, Math.ceil(words / 280) || work.chapters.length || 1),
    language: work.language || 'Português',
    color: '#2A2118',
    edition: 'Edição do autor na AURA',
    independent: true,
    coverUri: work.coverUri,
    publishedAt: work.publishedAt,
    chapters: work.chapters,
  };
}

/** Catálogo da Loja: domínio público + obras publicadas por autores neste aparelho. */
export async function loadCatalog(): Promise<Book[]> {
  const works = await loadWorks();
  const published = works
    .filter((work) => work.status === 'publicado' && work.visibility === 'publica')
    .sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0))
    .map(workToBook);
  return [...published, ...publicDomainBooks];
}

export async function loadReviews(): Promise<BookReview[]> {
  return readJson<BookReview[]>(REVIEWS_KEY, []);
}

export async function saveReview(review: BookReview): Promise<BookReview[]> {
  const reviews = await loadReviews();
  const next = [review, ...reviews.filter((item) => !(item.bookId === review.bookId && item.authorEmail === review.authorEmail))];
  await AsyncStorage.setItem(REVIEWS_KEY, JSON.stringify(next));
  return next;
}

export async function saveReviews(reviews: BookReview[]) {
  await AsyncStorage.setItem(REVIEWS_KEY, JSON.stringify(reviews));
}

export async function loadReadEvents(): Promise<ReadEvent[]> {
  return readJson<ReadEvent[]>(READS_KEY, []);
}

/** Registra uma leitura real aberta no leitor (base das métricas do autor). */
export async function recordReadEvent(bookId: string, readerEmail: string) {
  const events = await loadReadEvents();
  const today = new Date().toDateString();
  const alreadyToday = events.some(
    (event) => event.bookId === bookId && event.readerEmail === readerEmail && new Date(event.at).toDateString() === today,
  );
  if (alreadyToday) return;
  await AsyncStorage.setItem(READS_KEY, JSON.stringify([...events, { bookId, readerEmail, at: Date.now() }]));
}

export async function loadAuthorProfiles(): Promise<Record<string, AuthorProfileExtra>> {
  return readJson<Record<string, AuthorProfileExtra>>(AUTHOR_PROFILE_KEY, {});
}

export async function saveAuthorProfile(email: string, profile: AuthorProfileExtra) {
  const profiles = await loadAuthorProfiles();
  await AsyncStorage.setItem(AUTHOR_PROFILE_KEY, JSON.stringify({ ...profiles, [email]: profile }));
}

/** Ao publicar, a obra entra de verdade na Comunidade como divulgação do autor. */
export async function announceWorkInCommunity(work: AuthorWork, authorName: string) {
  const posts = await loadPosts();
  if (posts.some((post) => post.bookId === work.id && post.type === 'obra-propria')) return;
  const post: CommunityPost = {
    id: `obra-${work.id}`,
    authorEmail: work.ownerEmail,
    authorName,
    role: 'author',
    type: 'obra-propria',
    title: work.title,
    text: work.synopsis || 'Nova obra publicada na AURA.',
    bookId: work.id,
    bookTitle: work.title,
    bookAuthor: work.penName,
    spoiler: false,
    createdAt: Date.now(),
    likes: [],
    comments: [],
    commentsEnabled: true,
    savedBy: [],
  };
  await savePosts([post, ...posts]);
}
