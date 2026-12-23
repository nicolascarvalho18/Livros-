import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  ArrowUpDown,
  Bell,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  CircleUserRound,
  FolderPlus,
  Heart,
  LayoutGrid,
  Library,
  List,
  MoreVertical,
  Play,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react-native';
import * as DocumentPicker from 'expo-document-picker';
import { books, type Book } from '../data/books';
import { BookCover } from '../components/BookCard';
import { currentUser, type User } from '../services/auth';
import {
  loadLibrary,
  loadProgress,
  saveLibrary,
  type Collection,
  type LibraryState,
} from '../services/library';
import { fonts } from '../theme';

// Paleta da Biblioteca (referência do usuário)
const c = {
  bg: '#121315',
  surface: '#1B1C1F',
  surfaceAlt: '#222327',
  accent: '#FF8500',
  text: '#FFFFFF',
  muted: '#A5A5AD',
  border: '#303137',
};

type Filter = 'todos' | 'lendo' | 'nao-iniciados' | 'concluidos' | 'favoritos' | 'baixados';
type Sort = 'recentes' | 'titulo' | 'autor' | 'progresso';

const filters: { id: Filter; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'lendo', label: 'Lendo' },
  { id: 'nao-iniciados', label: 'Não iniciados' },
  { id: 'concluidos', label: 'Concluídos' },
  { id: 'favoritos', label: 'Favoritos' },
  { id: 'baixados', label: 'Baixados' },
];

const sorts: { id: Sort; label: string }[] = [
  { id: 'recentes', label: 'Mais recentes' },
  { id: 'titulo', label: 'Título' },
  { id: 'autor', label: 'Autor' },
  { id: 'progresso', label: 'Progresso' },
];

export function LibraryScreen({
  onOpenBook,
  onRead,
  onGoStore,
  onGoAccount,
}: {
  onOpenBook: (book: Book) => void;
  onRead: (book: Book) => void;
  onGoStore: () => void;
  onGoAccount: () => void;
}) {
  const { width } = useWindowDimensions();
  const wide = width >= 1024;
  const [user, setUser] = useState<User | null>(null);
  const [state, setState] = useState<LibraryState>({ entries: {}, collections: [], importedBooks: [] });
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('todos');
  const [sort, setSort] = useState<Sort>('recentes');
  const [sortOpen, setSortOpen] = useState(false);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [optionsBook, setOptionsBook] = useState<Book | null>(null);
  const [movingBook, setMovingBook] = useState<Book | null>(null);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [creatingCollection, setCreatingCollection] = useState(false);
  const [openCollection, setOpenCollection] = useState<Collection | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    currentUser().then(setUser);
    loadLibrary().then((library) => {
      setState(library);
      setLoaded(true);
    });
    loadProgress().then(setProgress);
  }, []);

  async function update(next: LibraryState) {
    setState(next);
    await saveLibrary(next);
  }

  const allBooks = useMemo(() => [...state.importedBooks, ...books], [state.importedBooks]);
  const mine = useMemo(
    () => allBooks.filter((book) => state.entries[book.id] !== undefined),
    [allBooks, state.entries],
  );

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    const filtered = mine.filter((book) => {
      const entry = state.entries[book.id];
      const pct = progress[book.id] ?? 0;
      if (openCollection && !entry.collectionIds.includes(openCollection.id)) return false;
      if (term && !`${book.title} ${book.author}`.toLowerCase().includes(term)) return false;
      switch (filter) {
        case 'lendo':
          return pct > 0 && pct < 100 && !entry.finished;
        case 'nao-iniciados':
          return pct === 0 && !entry.finished;
        case 'concluidos':
          return entry.finished || pct >= 100;
        case 'favoritos':
          return entry.favorite;
        case 'baixados':
          return entry.downloaded;
        default:
          return true;
      }
    });
    const by = {
      recentes: (a: Book, b: Book) =>
        (state.entries[b.id].lastReadAt ?? state.entries[b.id].addedAt) -
        (state.entries[a.id].lastReadAt ?? state.entries[a.id].addedAt),
      titulo: (a: Book, b: Book) => a.title.localeCompare(b.title, 'pt-BR'),
      autor: (a: Book, b: Book) => a.author.localeCompare(b.author, 'pt-BR'),
      progresso: (a: Book, b: Book) => (progress[b.id] ?? 0) - (progress[a.id] ?? 0),
    }[sort];
    return [...filtered].sort(by);
  }, [mine, query, filter, sort, state.entries, progress, openCollection]);

  const lastRead = state.lastReadId ? mine.find((book) => book.id === state.lastReadId) : undefined;
  const columns = width < 420 ? 2 : width < 768 ? 3 : width < 1024 ? 4 : width < 1280 ? 5 : 6;
  const contentWidth = Math.min(width, 1280) - (wide ? 248 : 32);
  const coverWidth = Math.floor((contentWidth - (columns - 1) * 16) / columns);

  async function importFile() {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'application/epub+zip'],
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    const title = asset.name.replace(/\.(pdf|epub)$/i, '').replace(/[-_]+/g, ' ').trim() || 'Livro importado';
    const id = `importado-${Date.now()}`;
    const book: Book = {
      id,
      title,
      author: 'Arquivo importado',
      price: 0,
      free: true,
      shelf: 'Importados',
      synopsis: 'Arquivo PDF/EPUB importado por você para ler na AURA e na sala de leitura em dupla.',
      pages: 1,
      language: 'Português',
      color: '#1B1C1F',
    };
    await update({
      ...state,
      importedBooks: [book, ...state.importedBooks],
      entries: {
        ...state.entries,
        [id]: { addedAt: Date.now(), favorite: false, finished: false, downloaded: true, collectionIds: [] },
      },
    });
    setNotice(`“${title}” entrou na sua biblioteca como baixado.`);
  }

  async function toggleFavorite(book: Book) {
    const entry = state.entries[book.id];
    await update({
      ...state,
      entries: { ...state.entries, [book.id]: { ...entry, favorite: !entry.favorite } },
    });
    setOptionsBook(null);
  }

  async function markFinished(book: Book) {
    const entry = state.entries[book.id];
    await update({
      ...state,
      entries: { ...state.entries, [book.id]: { ...entry, finished: !entry.finished } },
    });
    setOptionsBook(null);
  }

  async function removeFromLibrary(book: Book) {
    const entries = { ...state.entries };
    delete entries[book.id];
    await update({
      ...state,
      entries,
      importedBooks: state.importedBooks.filter((item) => item.id !== book.id),
      lastReadId: state.lastReadId === book.id ? undefined : state.lastReadId,
    });
    setOptionsBook(null);
    setNotice(`“${book.title}” saiu da sua biblioteca.`);
  }

  async function createCollection(name: string): Promise<Collection | null> {
    const clean = name.trim();
    if (!clean) return null;
    const collection: Collection = { id: `colecao-${Date.now()}`, name: clean, createdAt: Date.now() };
    await update({ ...state, collections: [...state.collections, collection] });
    return collection;
  }

  async function toggleInCollection(book: Book, collection: Collection) {
    const entry = state.entries[book.id];
    const inside = entry.collectionIds.includes(collection.id);
    await update({
      ...state,
      entries: {
        ...state.entries,
        [book.id]: {
          ...entry,
          collectionIds: inside
            ? entry.collectionIds.filter((id) => id !== collection.id)
            : [...entry.collectionIds, collection.id],
        },
      },
    });
  }

  const collectionCount = (collection: Collection) =>
    mine.filter((book) => state.entries[book.id].collectionIds.includes(collection.id)).length;

  function renderBook({ item }: { item: Book }) {
    const pct = progress[item.id] ?? 0;
    const entry = state.entries[item.id];
    if (view === 'list') {
      return (
        <Pressable style={styles.listRow} onPress={() => onOpenBook(item)}>
          <BookCover book={item} width={52} />
          <View style={styles.listInfo}>
            <Text style={styles.bookTitle} numberOfLines={2}>{item.title}</Text>
            <Text style={styles.bookAuthor} numberOfLines={1}>{item.author}</Text>
            {pct > 0 && (
              <View style={styles.progressRow}>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${pct}%` }]} />
                </View>
                <Text style={styles.progressText}>{pct}%</Text>
              </View>
            )}
          </View>
          {entry.favorite && <Heart size={16} color={c.accent} fill={c.accent} />}
          <Pressable
            accessibilityLabel={`Opções de ${item.title}`}
            style={styles.menuButton}
            onPress={() => setOptionsBook(item)}
          >
            <MoreVertical size={18} color={c.muted} />
          </Pressable>
        </Pressable>
      );
    }
    return (
      <View style={[styles.gridCell, { width: coverWidth }]}>
        <Pressable onPress={() => onOpenBook(item)} accessibilityRole="button">
          <View>
            <BookCover book={item} width={coverWidth} />
            {pct > 0 && (
              <View style={styles.pctBadge}>
                <Text style={styles.pctBadgeText}>{pct}%</Text>
              </View>
            )}
          </View>
          <Text style={styles.bookTitle} numberOfLines={2}>{item.title}</Text>
          <Text style={styles.bookAuthor} numberOfLines={1}>{item.author}</Text>
        </Pressable>
        <View style={styles.cellFooter}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${pct}%` }]} />
          </View>
          <Pressable
            accessibilityLabel={`Opções de ${item.title}`}
            style={styles.menuButton}
            onPress={() => setOptionsBook(item)}
          >
            <MoreVertical size={16} color={c.muted} />
          </Pressable>
        </View>
      </View>
    );
  }

  const main = (
    <>
      <View style={styles.topRow}>
        <View style={styles.logoRow}>
          <BookOpen size={26} color={c.accent} />
          <Text style={styles.logo}>AURA</Text>
        </View>
        <View style={styles.topActions}>
          <Pressable accessibilityLabel="Notificações" style={styles.iconButton}>
            <Bell size={21} color={c.text} />
            <View style={styles.badge} />
          </Pressable>
          <Pressable accessibilityLabel="Minha conta" onPress={onGoAccount} style={styles.iconButton}>
            {user ? (
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{user.name.charAt(0).toUpperCase()}</Text>
              </View>
            ) : (
              <CircleUserRound size={24} color={c.text} />
            )}
          </Pressable>
        </View>
      </View>

      <Text style={styles.title}>Minha Biblioteca</Text>
      <Text style={styles.subtitle}>Seu universo de histórias, sempre com você.</Text>

      <View style={styles.searchBox}>
        <Search size={18} color={c.muted} />
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Pesquisar na biblioteca"
          placeholderTextColor={c.muted}
        />
        {!!query && (
          <Pressable accessibilityLabel="Limpar pesquisa" onPress={() => setQuery('')}>
            <X size={17} color={c.muted} />
          </Pressable>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        {filters.map((item) => (
          <Pressable
            key={item.id}
            style={[styles.chip, filter === item.id && styles.chipActive]}
            onPress={() => setFilter(item.id)}
          >
            <Text style={[styles.chipText, filter === item.id && styles.chipTextActive]}>{item.label}</Text>
          </Pressable>
        ))}
        <Pressable style={styles.chip} onPress={importFile} accessibilityLabel="Importar PDF ou EPUB">
          <Upload size={15} color={c.text} />
          <Text style={styles.chipText}>Importar</Text>
        </Pressable>
      </ScrollView>

      {!!notice && <Text style={styles.notice}>{notice}</Text>}

      {openCollection && (
        <Pressable style={styles.collectionBanner} onPress={() => setOpenCollection(null)}>
          <Text style={styles.collectionBannerText}>
            Coleção: {openCollection.name} · toque para voltar a todos
          </Text>
          <X size={16} color={c.accent} />
        </Pressable>
      )}

      <View style={styles.metaRow}>
        <Pressable style={styles.sortButton} onPress={() => setSortOpen(!sortOpen)}>
          <Text style={styles.metaText}>
            {visible.length} {visible.length === 1 ? 'livro' : 'livros'} · Ordenar: {sorts.find((s) => s.id === sort)?.label}
          </Text>
          <ChevronDown size={16} color={c.muted} />
        </Pressable>
        <View style={styles.viewToggle}>
          <Pressable
            accessibilityLabel="Visualização em grade"
            style={[styles.viewButton, view === 'grid' && styles.viewButtonActive]}
            onPress={() => setView('grid')}
          >
            <LayoutGrid size={17} color={view === 'grid' ? c.accent : c.muted} />
          </Pressable>
          <Pressable
            accessibilityLabel="Visualização em lista"
            style={[styles.viewButton, view === 'list' && styles.viewButtonActive]}
            onPress={() => setView('list')}
          >
            <List size={17} color={view === 'list' ? c.accent : c.muted} />
          </Pressable>
        </View>
      </View>
      {sortOpen && (
        <View style={styles.sortMenu}>
          {sorts.map((item) => (
            <Pressable
              key={item.id}
              style={styles.sortOption}
              onPress={() => {
                setSort(item.id);
                setSortOpen(false);
              }}
            >
              <ArrowUpDown size={15} color={sort === item.id ? c.accent : c.muted} />
              <Text style={[styles.sortOptionText, sort === item.id && styles.sortOptionActive]}>{item.label}</Text>
              {sort === item.id && <Check size={15} color={c.accent} />}
            </Pressable>
          ))}
        </View>
      )}

      {!loaded ? (
        <Text style={styles.body}>Carregando sua biblioteca…</Text>
      ) : mine.length === 0 ? (
        <View style={styles.emptyCard}>
          <Library size={30} color={c.muted} />
          <Text style={styles.emptyTitle}>Sua biblioteca está vazia</Text>
          <Text style={styles.body}>
            Escolha um livro grátis na loja, favorite ou importe um PDF/EPUB seu — ele aparece aqui com seu
            progresso real de leitura.
          </Text>
          <Pressable style={styles.primaryButton} onPress={onGoStore}>
            <Text style={styles.primaryButtonText}>Ver livros grátis</Text>
          </Pressable>
          <Pressable style={styles.secondaryButton} onPress={importFile}>
            <Upload size={16} color={c.text} />
            <Text style={styles.secondaryButtonText}>Importar PDF ou EPUB</Text>
          </Pressable>
        </View>
      ) : visible.length === 0 ? (
        <View style={styles.emptyCard}>
          <Search size={26} color={c.muted} />
          <Text style={styles.emptyTitle}>Nada por aqui</Text>
          <Text style={styles.body}>Nenhum livro da sua biblioteca bate com essa busca ou filtro.</Text>
          <Pressable
            style={styles.secondaryButton}
            onPress={() => {
              setQuery('');
              setFilter('todos');
              setOpenCollection(null);
            }}
          >
            <Text style={styles.secondaryButtonText}>Limpar busca e filtros</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          key={`${view}-${columns}`}
          data={visible}
          keyExtractor={(item) => item.id}
          renderItem={renderBook}
          numColumns={view === 'grid' ? columns : 1}
          scrollEnabled={false}
          columnWrapperStyle={view === 'grid' ? styles.gridRow : undefined}
          contentContainerStyle={view === 'list' ? styles.listContent : undefined}
        />
      )}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Minhas Coleções</Text>
        <Text style={styles.seeAll}>
          Ver todas <ChevronRight size={15} color={c.accent} />
        </Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.collectionsRow}>
        {state.collections.map((collection) => {
          const first = mine.find((book) => state.entries[book.id].collectionIds.includes(collection.id));
          const count = collectionCount(collection);
          return (
            <Pressable key={collection.id} style={styles.collectionCard} onPress={() => setOpenCollection(collection)}>
              {first ? (
                <View style={styles.collectionCover}>
                  <BookCover book={first} width={148} />
                </View>
              ) : (
                <View style={[styles.collectionCover, styles.collectionEmpty]}>
                  <Library size={26} color={c.muted} />
                </View>
              )}
              <View style={styles.collectionShade}>
                <Text style={styles.collectionName} numberOfLines={1}>{collection.name}</Text>
                <Text style={styles.collectionCount}>{count} {count === 1 ? 'livro' : 'livros'}</Text>
              </View>
            </Pressable>
          );
        })}
        <Pressable style={styles.newCollectionCard} onPress={() => setCreatingCollection(true)}>
          <Plus size={26} color={c.text} />
          <Text style={styles.newCollectionText}>Nova{'\n'}coleção</Text>
        </Pressable>
      </ScrollView>
      {state.collections.length === 0 && (
        <Text style={styles.hint}>
          Crie coleções como Romance brasileiro, Fantasia medieval ou Minha lista de leitura e organize seus livros.
        </Text>
      )}
    </>
  );

  return (
    <View style={styles.root}>
      <View style={[styles.layout, wide && styles.layoutWide]}>
        {wide && (
          <View style={styles.sideRail}>
            <Text style={styles.sideTitle}>Biblioteca</Text>
            {filters.map((item) => (
              <Pressable
                key={item.id}
                style={[styles.sideItem, filter === item.id && styles.sideItemActive]}
                onPress={() => setFilter(item.id)}
              >
                <Text style={[styles.sideItemText, filter === item.id && styles.sideItemTextActive]}>{item.label}</Text>
              </Pressable>
            ))}
            <Text style={styles.sideTitle}>Coleções</Text>
            {state.collections.map((collection) => (
              <Pressable key={collection.id} style={styles.sideItem} onPress={() => setOpenCollection(collection)}>
                <Text style={styles.sideItemText}>
                  {collection.name} · {collectionCount(collection)}
                </Text>
              </Pressable>
            ))}
            <Pressable style={styles.sideItem} onPress={() => setCreatingCollection(true)}>
              <Text style={styles.sideItemText}>+ Nova coleção</Text>
            </Pressable>
          </View>
        )}
        <ScrollView style={styles.page} contentContainerStyle={styles.pageContent}>
          {main}
        </ScrollView>
      </View>

      {lastRead && (
        <Pressable style={styles.continueBar} onPress={() => onRead(lastRead)}>
          <BookCover book={lastRead} width={38} />
          <View style={styles.continueInfo}>
            <Text style={styles.continueLabel}>Continue lendo</Text>
            <Text style={styles.continueTitle} numberOfLines={1}>{lastRead.title}</Text>
            <Text style={styles.continueMeta} numberOfLines={1}>
              {lastRead.author} · {progress[lastRead.id] ?? 0}% lido
            </Text>
          </View>
          <View style={styles.playButton}>
            <Play size={18} color="#111111" fill="#111111" />
          </View>
        </Pressable>
      )}

      <Modal visible={!!optionsBook} transparent animationType="slide" onRequestClose={() => setOptionsBook(null)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setOptionsBook(null)}>
          <Pressable style={styles.sheet} onPress={() => undefined}>
            {optionsBook && (
              <>
                <Text style={styles.sheetTitle} numberOfLines={2}>{optionsBook.title}</Text>
                <Text style={styles.sheetAuthor}>{optionsBook.author}</Text>
                <Pressable
                  style={styles.sheetOption}
                  onPress={() => {
                    const book = optionsBook;
                    setOptionsBook(null);
                    onRead(book);
                  }}
                >
                  <Play size={18} color={c.accent} />
                  <Text style={styles.sheetOptionText}>
                    {(progress[optionsBook.id] ?? 0) > 0 ? 'Continuar lendo' : 'Começar a ler'}
                  </Text>
                </Pressable>
                <Pressable style={styles.sheetOption} onPress={() => toggleFavorite(optionsBook)}>
                  <Heart
                    size={18}
                    color={c.accent}
                    fill={state.entries[optionsBook.id]?.favorite ? c.accent : 'transparent'}
                  />
                  <Text style={styles.sheetOptionText}>
                    {state.entries[optionsBook.id]?.favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.sheetOption}
                  onPress={() => {
                    setMovingBook(optionsBook);
                    setOptionsBook(null);
                  }}
                >
                  <FolderPlus size={18} color={c.accent} />
                  <Text style={styles.sheetOptionText}>Mover para uma coleção</Text>
                </Pressable>
                <Pressable style={styles.sheetOption} onPress={() => markFinished(optionsBook)}>
                  <Check size={18} color={c.accent} />
                  <Text style={styles.sheetOptionText}>
                    {state.entries[optionsBook.id]?.finished ? 'Desmarcar concluído' : 'Marcar como concluído'}
                  </Text>
                </Pressable>
                <Pressable style={styles.sheetOption} onPress={() => removeFromLibrary(optionsBook)}>
                  <Trash2 size={18} color="#F87171" />
                  <Text style={[styles.sheetOptionText, styles.dangerText]}>Remover da biblioteca</Text>
                </Pressable>
                <Pressable style={styles.sheetCancel} onPress={() => setOptionsBook(null)}>
                  <Text style={styles.sheetCancelText}>Cancelar</Text>
                </Pressable>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={!!movingBook} transparent animationType="slide" onRequestClose={() => setMovingBook(null)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setMovingBook(null)}>
          <Pressable style={styles.sheet} onPress={() => undefined}>
            {movingBook && (
              <>
                <Text style={styles.sheetTitle}>Mover para coleção</Text>
                <Text style={styles.sheetAuthor} numberOfLines={1}>{movingBook.title}</Text>
                {state.collections.length === 0 && (
                  <Text style={styles.body}>Você ainda não tem coleções. Crie a primeira aqui embaixo.</Text>
                )}
                {state.collections.map((collection) => {
                  const inside = state.entries[movingBook.id]?.collectionIds.includes(collection.id);
                  return (
                    <Pressable
                      key={collection.id}
                      style={styles.sheetOption}
                      onPress={() => toggleInCollection(movingBook, collection)}
                    >
                      <Library size={18} color={inside ? c.accent : c.muted} />
                      <Text style={styles.sheetOptionText}>{collection.name}</Text>
                      {inside && <Check size={17} color={c.accent} />}
                    </Pressable>
                  );
                })}
                <View style={styles.inlineRow}>
                  <TextInput
                    style={[styles.input, styles.flexInput]}
                    value={newCollectionName}
                    onChangeText={setNewCollectionName}
                    placeholder="Nome da nova coleção"
                    placeholderTextColor={c.muted}
                  />
                  <Pressable
                    style={styles.smallPrimary}
                    onPress={async () => {
                      const created = await createCollection(newCollectionName);
                      if (created) {
                        setNewCollectionName('');
                        const entry = state.entries[movingBook.id];
                        await update({
                          ...state,
                          collections: [...state.collections, created],
                          entries: {
                            ...state.entries,
                            [movingBook.id]: { ...entry, collectionIds: [...entry.collectionIds, created.id] },
                          },
                        });
                      }
                    }}
                  >
                    <Text style={styles.smallPrimaryText}>Criar</Text>
                  </Pressable>
                </View>
                <Pressable style={styles.sheetCancel} onPress={() => setMovingBook(null)}>
                  <Text style={styles.sheetCancelText}>Pronto</Text>
                </Pressable>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={creatingCollection} transparent animationType="slide" onRequestClose={() => setCreatingCollection(false)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setCreatingCollection(false)}>
          <Pressable style={styles.sheet} onPress={() => undefined}>
            <Text style={styles.sheetTitle}>Nova coleção</Text>
            <Text style={styles.sheetAuthor}>Ex.: Romance brasileiro, Fantasia medieval, Investigação criminal</Text>
            <TextInput
              style={styles.input}
              value={newCollectionName}
              onChangeText={setNewCollectionName}
              placeholder="Nome da coleção"
              placeholderTextColor={c.muted}
              autoFocus
            />
            <Pressable
              style={styles.primaryButton}
              onPress={async () => {
                const created = await createCollection(newCollectionName);
                if (created) {
                  setNewCollectionName('');
                  setCreatingCollection(false);
                  setNotice(`Coleção “${created.name}” criada. Use o menu ⋮ de um livro para mover pra ela.`);
                }
              }}
            >
              <Text style={styles.primaryButtonText}>Criar coleção</Text>
            </Pressable>
            <Pressable style={styles.sheetCancel} onPress={() => setCreatingCollection(false)}>
              <Text style={styles.sheetCancelText}>Cancelar</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.bg },
  layout: { flex: 1 },
  layoutWide: { flexDirection: 'row', maxWidth: 1280, width: '100%', alignSelf: 'center' },
  sideRail: {
    width: 216,
    borderRightWidth: 1,
    borderRightColor: c.border,
    paddingHorizontal: 16,
    paddingTop: 28,
    gap: 4,
  },
  sideTitle: { color: c.text, fontFamily: fonts.brand, fontSize: 19, marginTop: 14, marginBottom: 8 },
  sideItem: { paddingVertical: 9, paddingHorizontal: 10, borderRadius: 8 },
  sideItemActive: { backgroundColor: c.surface },
  sideItemText: { color: c.muted, fontFamily: fonts.uiMedium, fontSize: 14 },
  sideItemTextActive: { color: c.accent },
  page: { flex: 1, backgroundColor: c.bg },
  pageContent: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 148, maxWidth: 1280, width: '100%', alignSelf: 'center' },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  logo: { color: c.text, fontFamily: fonts.brand, fontSize: 27, letterSpacing: 1 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: c.accent,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: c.surfaceAlt,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: c.text, fontFamily: fonts.uiBold, fontSize: 14 },
  title: { color: c.text, fontFamily: fonts.brand, fontSize: 32, lineHeight: 38, marginTop: 18 },
  subtitle: { color: c.muted, fontFamily: fonts.ui, fontSize: 15, marginTop: 5 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 999,
    paddingHorizontal: 16,
    height: 50,
    marginTop: 20,
  },
  searchInput: { flex: 1, color: c.text, fontFamily: fonts.ui, fontSize: 15 },
  chipsRow: { gap: 9, paddingVertical: 16, paddingRight: 4 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 999,
    paddingHorizontal: 17,
    paddingVertical: 10,
    backgroundColor: c.bg,
  },
  chipActive: { backgroundColor: c.accent, borderColor: c.accent },
  chipText: { color: c.text, fontFamily: fonts.uiSemiBold, fontSize: 14 },
  chipTextActive: { color: '#111111' },
  notice: { color: c.accent, fontFamily: fonts.uiMedium, fontSize: 13, marginBottom: 10 },
  collectionBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 8,
    padding: 13,
    marginBottom: 12,
  },
  collectionBannerText: { color: c.text, fontFamily: fonts.uiMedium, fontSize: 13 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  sortButton: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { color: c.muted, fontFamily: fonts.uiMedium, fontSize: 13 },
  viewToggle: {
    flexDirection: 'row',
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 10,
    padding: 3,
    gap: 2,
  },
  viewButton: { width: 38, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  viewButtonActive: { backgroundColor: c.surfaceAlt },
  sortMenu: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 10,
    padding: 6,
    marginBottom: 14,
    alignSelf: 'flex-start',
    minWidth: 220,
  },
  sortOption: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 10 },
  sortOptionText: { flex: 1, color: c.text, fontFamily: fonts.uiMedium, fontSize: 14 },
  sortOptionActive: { color: c.accent },
  gridRow: { gap: 16, marginBottom: 22 },
  gridCell: {},
  pctBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(10,10,12,0.82)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  pctBadgeText: { color: c.text, fontFamily: fonts.uiBold, fontSize: 11 },
  bookTitle: { color: c.text, fontFamily: fonts.uiSemiBold, fontSize: 14, lineHeight: 18, marginTop: 9 },
  bookAuthor: { color: c.muted, fontFamily: fonts.ui, fontSize: 12.5, marginTop: 2 },
  cellFooter: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 7 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  progressTrack: { flex: 1, height: 3, borderRadius: 2, backgroundColor: c.border },
  progressFill: { height: 3, borderRadius: 2, backgroundColor: c.accent },
  progressText: { color: c.muted, fontFamily: fonts.ui, fontSize: 11 },
  menuButton: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  listContent: { gap: 6 },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 10,
    padding: 12,
  },
  listInfo: { flex: 1 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 30,
    marginBottom: 14,
  },
  sectionTitle: { color: c.text, fontFamily: fonts.brand, fontSize: 25 },
  seeAll: { color: c.accent, fontFamily: fonts.uiSemiBold, fontSize: 13 },
  collectionsRow: { gap: 13, paddingRight: 4 },
  collectionCard: {
    width: 148,
    height: 148,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
  },
  collectionCover: { position: 'absolute', top: -36, left: 0, right: 0, alignItems: 'center' },
  collectionEmpty: { top: 0, bottom: 0, justifyContent: 'center' },
  collectionShade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(10,10,12,0.78)',
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  collectionName: { color: c.text, fontFamily: fonts.uiBold, fontSize: 15 },
  collectionCount: { color: c.muted, fontFamily: fonts.ui, fontSize: 12, marginTop: 2 },
  newCollectionCard: {
    width: 148,
    height: 148,
    borderRadius: 12,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  newCollectionText: { color: c.text, fontFamily: fonts.uiMedium, fontSize: 14, textAlign: 'center', lineHeight: 19 },
  hint: { color: c.muted, fontFamily: fonts.ui, fontSize: 13, lineHeight: 19, marginTop: 12 },
  body: { color: c.muted, fontFamily: fonts.ui, fontSize: 14, lineHeight: 21 },
  emptyCard: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    padding: 24,
    alignItems: 'flex-start',
    gap: 11,
  },
  emptyTitle: { color: c.text, fontFamily: fonts.brand, fontSize: 22 },
  primaryButton: {
    backgroundColor: c.accent,
    borderRadius: 999,
    paddingVertical: 14,
    paddingHorizontal: 22,
    alignItems: 'center',
    alignSelf: 'stretch',
    marginTop: 6,
  },
  primaryButtonText: { color: '#111111', fontFamily: fonts.uiBold, fontSize: 15 },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 999,
    paddingVertical: 13,
    paddingHorizontal: 20,
    alignSelf: 'stretch',
  },
  secondaryButtonText: { color: c.text, fontFamily: fonts.uiSemiBold, fontSize: 14 },
  continueBar: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 14,
    padding: 11,
  },
  continueInfo: { flex: 1 },
  continueLabel: { color: c.muted, fontFamily: fonts.ui, fontSize: 12 },
  continueTitle: { color: c.text, fontFamily: fonts.uiBold, fontSize: 15, marginTop: 2 },
  continueMeta: { color: c.muted, fontFamily: fonts.ui, fontSize: 12, marginTop: 2 },
  playButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: c.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.62)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: c.surface,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderWidth: 1,
    borderColor: c.border,
    padding: 22,
    gap: 4,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  sheetTitle: { color: c.text, fontFamily: fonts.brand, fontSize: 22 },
  sheetAuthor: { color: c.muted, fontFamily: fonts.ui, fontSize: 13, marginBottom: 12 },
  sheetOption: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 14 },
  sheetOptionText: { flex: 1, color: c.text, fontFamily: fonts.uiMedium, fontSize: 15 },
  dangerText: { color: '#F87171' },
  sheetCancel: { alignItems: 'center', paddingVertical: 14, marginTop: 6 },
  sheetCancelText: { color: c.muted, fontFamily: fonts.uiSemiBold, fontSize: 14 },
  inlineRow: { flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 12 },
  flexInput: { flex: 1 },
  input: {
    backgroundColor: c.bg,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 10,
    color: c.text,
    fontFamily: fonts.ui,
    fontSize: 15,
    paddingHorizontal: 15,
    height: 52,
  },
  smallPrimary: { backgroundColor: c.accent, borderRadius: 999, paddingHorizontal: 20, height: 52, justifyContent: 'center' },
  smallPrimaryText: { color: '#111111', fontFamily: fonts.uiBold, fontSize: 14 },
});
