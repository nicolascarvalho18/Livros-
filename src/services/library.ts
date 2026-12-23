import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Book } from '../data/books';

// Biblioteca pessoal da AURA, persistida no aparelho (AsyncStorage) até o
// backend próprio entrar. Só entra aqui o que o usuário fez de verdade:
// adicionou/favoritou, começou a ler no leitor ou importou um arquivo.
// Progresso vem do leitor (aura:progress); nada é simulado.
const LIBRARY_KEY = 'aura:library';
const PROGRESS_KEY = 'aura:progress';
const WISHLIST_KEY = 'aura:wishlist';

export type LibraryEntry = {
  addedAt: number;
  lastReadAt?: number;
  favorite: boolean;
  finished: boolean;
  downloaded: boolean; // true só para arquivo importado pelo usuário
  collectionIds: string[];
};

export type Collection = { id: string; name: string; createdAt: number };

export type LibraryState = {
  entries: Record<string, LibraryEntry>;
  collections: Collection[];
  importedBooks: Book[];
  lastReadId?: string;
};

const emptyState: LibraryState = { entries: {}, collections: [], importedBooks: [] };

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function loadProgress(): Promise<Record<string, number>> {
  return readJson<Record<string, number>>(PROGRESS_KEY, {});
}

/** Carrega a biblioteca e incorpora o que já existia: progresso do leitor e lista de desejos. */
export async function loadLibrary(): Promise<LibraryState> {
  const state = await readJson<LibraryState>(LIBRARY_KEY, emptyState);
  const progress = await loadProgress();
  const wishlist = await readJson<string[]>(WISHLIST_KEY, []);
  let changed = false;
  const now = Date.now();
  for (const id of [...Object.keys(progress), ...wishlist]) {
    if (!state.entries[id]) {
      state.entries[id] = {
        addedAt: now,
        favorite: false,
        finished: (progress[id] ?? 0) >= 100,
        downloaded: false,
        collectionIds: [],
      };
      changed = true;
    }
  }
  if (changed) await saveLibrary(state);
  return state;
}

export async function saveLibrary(state: LibraryState) {
  await AsyncStorage.setItem(LIBRARY_KEY, JSON.stringify(state));
}

/** Registra leitura real vinda do leitor: entra na biblioteca e vira "continue lendo". */
export async function recordReading(bookId: string) {
  const state = await loadLibrary();
  const now = Date.now();
  const entry = state.entries[bookId] ?? {
    addedAt: now,
    favorite: false,
    finished: false,
    downloaded: false,
    collectionIds: [],
  };
  entry.lastReadAt = now;
  state.entries[bookId] = entry;
  state.lastReadId = bookId;
  await saveLibrary(state);
}
