import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  Feather,
  Heart,
  Search,
  SlidersHorizontal,
  Star,
  Trophy,
} from 'lucide-react-native';
import type { Book } from '../data/books';
import { BookCover } from '../components/BookCard';
import {
  categoryClassicsUri,
  categoryFantasyUri,
  categoryRomanceUri,
  categorySuspenseUri,
  storeBannerUri,
} from '../components/storeImages';
import { currentUser, type User } from '../services/auth';
import { loadCatalog, loadReviews, saveReview, type BookReview } from '../services/catalog';
import { loadProfiles, profileOf } from '../services/community';
import { loadLibrary, saveLibrary } from '../services/library';
import { colors, fonts } from '../theme';

const WISHLIST_KEY = 'aura:wishlist';
const PAGE_PADDING = 16;
const CARD_GAP = 12;

// Na web, garante quebra de linha natural (nunca no meio da palavra) e box-sizing.
const webText =
  Platform.OS === 'web'
    ? ({ overflowWrap: 'break-word', wordBreak: 'normal', boxSizing: 'border-box' } as object)
    : {};

const BRAZILIAN = new Set([
  'Machado de Assis', 'Aluísio Azevedo', 'José de Alencar', 'Joaquim Manuel de Macedo',
  'Manuel Antônio de Almeida', 'Lima Barreto', 'Euclides da Cunha', 'José Américo de Almeida',
  'Mário de Andrade', 'Graciliano Ramos', 'Bernardo Guimarães', 'Visconde de Taunay',
  'Raul Pompeia', 'Cruz e Sousa', 'Castro Alves', 'Álvares de Azevedo',
  'Júlia Lopes de Almeida', 'Maria Firmina dos Reis',
]);
const PERIOD_ROMANCE = new Set([
  'Jane Austen', 'Charlotte Brontë', 'Emily Brontë', 'José de Alencar',
  'Joaquim Manuel de Macedo', 'Bernardo Guimarães', 'Visconde de Taunay',
]);
// Curadoria temática sobre obras reais de domínio público do catálogo.
const DARK_ROMANCE = new Set(['livro-59', 'livro-58', 'livro-49', 'livro-47', 'livro-48']);
const FANTASY = new Set([
  'livro-12', 'livro-50', 'livro-51', 'livro-65', 'livro-70', 'livro-75',
  'livro-86', 'livro-88', 'livro-89', 'livro-95', 'livro-96',
]);
const MEDIEVAL_FANTASY = new Set([
  'livro-65', 'livro-70', 'livro-89', 'livro-86', 'livro-88', 'livro-66', 'livro-12',
]);
const CLASSICS_SHELVES = new Set(['Contos', 'Teatro', 'Poesia', 'História', 'Crônica']);

type Category = { label: string; test: (book: Book) => boolean };

const CATEGORIES: Category[] = [
  { label: 'Todos', test: () => true },
  { label: 'Romance brasileiro', test: (b) => b.shelf === 'Romance' && BRAZILIAN.has(b.author) },
  { label: 'Romance internacional', test: (b) => b.shelf === 'Romance' && !BRAZILIAN.has(b.author) && !b.independent },
  { label: 'Dark romance', test: (b) => DARK_ROMANCE.has(b.id) },
  { label: 'Romance de época', test: (b) => b.shelf === 'Romance' && PERIOD_ROMANCE.has(b.author) },
  { label: 'Fantasia', test: (b) => FANTASY.has(b.id) },
  { label: 'Suspense', test: (b) => b.shelf === 'Suspense' },
  { label: 'Investigação criminal', test: (b) => b.shelf === 'Suspense' },
  { label: 'Terror', test: (b) => b.shelf === 'Terror' },
  { label: 'Clássicos', test: (b) => !b.independent && (CLASSICS_SHELVES.has(b.shelf) || BRAZILIAN.has(b.author)) },
  { label: 'Ficção científica', test: (b) => b.shelf === 'Ficção científica' },
  { label: 'Poesia', test: (b) => b.shelf === 'Poesia' },
];

type Shelf = { title: string; subtitle?: string; data: Book[] };

function buildShelves(
  catalog: Book[],
  favoriteGenres: string[],
  ratingOf: Map<string, number>,
): Shelf[] {
  const byShelf = (name: string) => catalog.filter((book) => book.shelf === name);
  const romance = byShelf('Romance');
  const independent = catalog.filter((book) => book.independent);
  const recent = [...independent].sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0));
  // "Mais lidos" só com dado real: livros avaliados pelos leitores neste aparelho.
  const mostRead = catalog
    .filter((book) => ratingOf.has(book.id))
    .sort((a, b) => (ratingOf.get(b.id) ?? 0) - (ratingOf.get(a.id) ?? 0));
  const opening = ['livro-1', 'livro-2', 'livro-3', 'livro-4']
    .map((id) => catalog.find((book) => book.id === id))
    .filter((book): book is Book => Boolean(book));
  const recommended = favoriteGenres.length
    ? catalog.filter((book) =>
        favoriteGenres.some((genre) => book.shelf.toLowerCase().includes(genre.toLowerCase())),
      )
    : [...opening, ...romance.filter((book) => !opening.includes(book)).slice(0, 6), ...byShelf('Aventura').slice(0, 4)];
  const shelves: Shelf[] = [
    {
      title: 'Recomendados para você',
      subtitle: favoriteGenres.length ? 'Pelos seus gêneros favoritos' : undefined,
      data: recommended,
    },
    { title: 'Romance brasileiro', data: romance.filter((book) => BRAZILIAN.has(book.author)) },
    {
      title: 'Autores independentes brasileiros',
      subtitle: 'Publicando direto na AURA',
      data: independent,
    },
    {
      title: 'Mais lidos da semana',
      subtitle: 'Avaliados pelos leitores da AURA',
      data: mostRead,
    },
    { title: 'Novos lançamentos', subtitle: 'Obras recentes de autores da AURA', data: recent },
    { title: 'Fantasia medieval', data: catalog.filter((book) => MEDIEVAL_FANTASY.has(book.id)) },
    {
      title: 'Suspense e investigação',
      data: [...byShelf('Suspense'), ...byShelf('Terror')],
    },
    { title: 'Romance de época', data: romance.filter((book) => PERIOD_ROMANCE.has(book.author)) },
    {
      title: 'Clássicos da literatura',
      data: catalog.filter((book) => !book.independent && CLASSICS_SHELVES.has(book.shelf)),
    },
    {
      title: 'Livros gratuitos',
      subtitle: 'Domínio público e autores independentes',
      data: catalog.filter((book) => book.free),
    },
  ];
  return shelves.filter((shelf) => shelf.data.length > 0);
}

// Largura da capa calculada a partir do espaço real: ~3 capas + uma espiada no
// celular, sem nunca ultrapassar a viewport (320px a 1440px).
function coverWidthFor(contentWidth: number): number {
  if (contentWidth >= 900) return 148;
  if (contentWidth >= 640) return Math.floor((contentWidth - 4 * CARD_GAP - 32) / 5);
  return Math.max(76, Math.floor((contentWidth - 2 * CARD_GAP - 28) / 3));
}

function StoreCard({
  book,
  width,
  favorite,
  rating,
  onPress,
  onToggleFavorite,
}: {
  book: Book;
  width: number;
  favorite: boolean;
  rating?: number;
  onPress: () => void;
  onToggleFavorite: () => void;
}) {
  return (
    <View style={[styles.card, { width }]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${book.title}, de ${book.author}`}
      >
        <BookCover book={book} width={width} />
      </Pressable>
      <Pressable
        style={styles.heart}
        onPress={onToggleFavorite}
        accessibilityLabel={favorite ? `Desfavoritar ${book.title}` : `Favoritar ${book.title}`}
      >
        <Heart
          size={15}
          color={favorite ? colors.accent : colors.text}
          fill={favorite ? colors.accent : 'transparent'}
        />
      </Pressable>
      <Pressable onPress={onPress} style={styles.cardMeta}>
        <Text style={[styles.cardTitle, webText]} numberOfLines={2}>
          {book.title}
        </Text>
        <Text style={styles.cardAuthor} numberOfLines={1}>
          {book.author}
        </Text>
        {!!rating && (
          <Text style={styles.cardRating}>
            <Star size={11} color={colors.accent} fill={colors.accent} />{' '}
            {rating.toFixed(1).replace('.', ',')}
          </Text>
        )}
        <Text style={styles.cardFree}>Grátis</Text>
      </Pressable>
    </View>
  );
}

const BANNER_SLIDES = [
  {
    title: 'Encontre sua próxima história',
    subtitle: 'Descubra novos mundos, grandes clássicos e autores independentes.',
    action: 'Explorar livros',
    target: 'Livros gratuitos',
  },
  {
    title: 'Clássicos brasileiros',
    subtitle: 'Machado de Assis, José de Alencar e as vozes que fundaram nossa literatura.',
    action: 'Ver romance brasileiro',
    target: 'Romance brasileiro',
  },
  {
    title: 'Autores independentes',
    subtitle: 'Histórias novas publicadas direto na AURA, sem intermediários.',
    action: 'Conhecer autores',
    target: 'Autores independentes brasileiros',
  },
];

export function StoreScreen({
  onOpenBook,
  onGoAccount,
  onOpenAuthorCenter,
}: {
  onOpenBook: (book: Book) => void;
  onGoAccount: () => void;
  onOpenAuthorCenter: () => void;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const wide = windowWidth >= 1024;
  const sidebarWidth = wide ? 232 : 0;
  const contentWidth = Math.min(windowWidth - sidebarWidth, 1120) - PAGE_PADDING * 2;
  const coverWidth = coverWidthFor(contentWidth);
  const bannerHeight = wide ? 300 : windowWidth >= 768 ? 280 : 240;
  const tileWidth = wide ? 196 : windowWidth >= 768 ? 172 : Math.min(156, Math.max(128, contentWidth * 0.42));

  const [user, setUser] = useState<User | null>(null);
  const [catalog, setCatalog] = useState<Book[]>([]);
  const [reviews, setReviews] = useState<BookReview[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [favoriteGenres, setFavoriteGenres] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [category, setCategory] = useState('Todos');
  const [genre, setGenre] = useState('Todos');
  const [author, setAuthor] = useState('');
  const [language, setLanguage] = useState('Todos');
  const [onlyFree, setOnlyFree] = useState(false);
  const [onlyPublicDomain, setOnlyPublicDomain] = useState(false);
  const [onlyIndependent, setOnlyIndependent] = useState(false);
  const [onlyRecent, setOnlyRecent] = useState(false);
  const [minRating, setMinRating] = useState(0);
  const [seeAll, setSeeAll] = useState<string | null>(null);
  const [shortcut, setShortcut] = useState<string | null>(null);
  const [bannerIndex, setBannerIndex] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [foundUser, loadedCatalog, loadedReviews, rawWishlist] = await Promise.all([
        currentUser(),
        loadCatalog(),
        loadReviews(),
        AsyncStorage.getItem(WISHLIST_KEY),
      ]);
      if (!alive) return;
      setUser(foundUser);
      setCatalog(loadedCatalog);
      setReviews(loadedReviews);
      setWishlist(rawWishlist ? (JSON.parse(rawWishlist) as string[]) : []);
      if (foundUser) {
        const profiles = await loadProfiles();
        if (alive) setFavoriteGenres(profileOf(profiles, foundUser.email).genres);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const ratingOf = useMemo(() => {
    const map = new Map<string, number>();
    const grouped = new Map<string, number[]>();
    reviews.forEach((review) =>
      grouped.set(review.bookId, [...(grouped.get(review.bookId) ?? []), review.rating]),
    );
    grouped.forEach((values, id) =>
      map.set(id, values.reduce((a, b) => a + b, 0) / values.length),
    );
    return map;
  }, [reviews]);

  const genres = useMemo(
    () => ['Todos', ...Array.from(new Set(catalog.map((book) => book.shelf))).sort()],
    [catalog],
  );
  const languages = useMemo(
    () => ['Todos', ...Array.from(new Set(catalog.map((book) => book.language)))],
    [catalog],
  );
  const shelves = useMemo(
    () => buildShelves(catalog, favoriteGenres, ratingOf),
    [catalog, favoriteGenres, ratingOf],
  );

  const filtering =
    query.trim() !== '' ||
    category !== 'Todos' ||
    genre !== 'Todos' ||
    author.trim() !== '' ||
    language !== 'Todos' ||
    onlyFree ||
    onlyPublicDomain ||
    onlyIndependent ||
    onlyRecent ||
    minRating > 0 ||
    seeAll !== null ||
    shortcut !== null;

  const activeCategory = CATEGORIES.find((item) => item.label === category) ?? CATEGORIES[0];

  const visible = catalog.filter((book) => {
    const term = query.trim().toLowerCase();
    if (
      term &&
      !`${book.title} ${book.author} ${book.shelf} ${book.isbn ?? ''}`.toLowerCase().includes(term)
    )
      return false;
    if (!activeCategory.test(book)) return false;
    if (genre !== 'Todos' && book.shelf !== genre) return false;
    if (author.trim() && !book.author.toLowerCase().includes(author.trim().toLowerCase()))
      return false;
    if (language !== 'Todos' && book.language !== language) return false;
    if (onlyFree && !book.free) return false;
    if (onlyPublicDomain && book.independent) return false;
    if (onlyIndependent && !book.independent) return false;
    if (onlyRecent && !book.publishedAt) return false;
    if (minRating > 0 && (ratingOf.get(book.id) ?? 0) < minRating) return false;
    if (shortcut === 'Mais lidos' && !ratingOf.has(book.id)) return false;
    if (seeAll) {
      const shelf = shelves.find((item) => item.title === seeAll);
      if (!shelf) return false;
      if (!shelf.data.some((item) => item.id === book.id)) return false;
    }
    return true;
  });

  // Grade de resultados: colunas inteiras que cabem no espaço, sem sobra cortada.
  const gridColumns = Math.max(2, Math.floor((contentWidth + CARD_GAP) / (coverWidth + CARD_GAP)));
  const gridCardWidth = Math.floor((contentWidth - (gridColumns - 1) * CARD_GAP) / gridColumns);

  async function toggleFavorite(book: Book) {
    const next = wishlist.includes(book.id)
      ? wishlist.filter((id) => id !== book.id)
      : [...wishlist, book.id];
    setWishlist(next);
    await AsyncStorage.setItem(WISHLIST_KEY, JSON.stringify(next));
  }

  function clearFilters() {
    setQuery('');
    setCategory('Todos');
    setGenre('Todos');
    setAuthor('');
    setLanguage('Todos');
    setOnlyFree(false);
    setOnlyPublicDomain(false);
    setOnlyIndependent(false);
    setOnlyRecent(false);
    setMinRating(0);
    setSeeAll(null);
    setShortcut(null);
  }

  function openShelf(title: string) {
    clearFilters();
    setSeeAll(title);
  }

  function openCategory(label: string) {
    clearFilters();
    setCategory(label);
  }

  function openShortcut(name: string) {
    clearFilters();
    setShortcut(name);
    if (name === 'Gratuitos') setOnlyFree(true);
    if (name === 'Autores') setOnlyIndependent(true);
    if (name === 'Lançamentos') setOnlyRecent(true);
  }

  const toggleRow = (label: string, value: boolean, set: (next: boolean) => void) => (
    <Pressable
      style={styles.toggleRow}
      onPress={() => set(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
    >
      <View style={[styles.checkbox, value && styles.checkboxOn]}>
        {value && <Check size={14} color="#111111" />}
      </View>
      <Text style={styles.body}>{label}</Text>
    </Pressable>
  );

  const filterPanel = (
    <View style={styles.filterPanel}>
      <Text style={styles.filterTitle}>Filtros</Text>
      <Text style={styles.filterLabel}>GÊNERO</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsScrollContent}
        style={styles.chipsScroll}
      >
        {genres.map((item) => (
          <Pressable
            key={item}
            style={[styles.chip, genre === item && styles.chipActive]}
            onPress={() => setGenre(item)}
          >
            <Text style={[styles.chipText, genre === item && styles.chipTextActive]}>{item}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <Text style={styles.filterLabel}>AUTOR</Text>
      <TextInput
        style={styles.input}
        value={author}
        onChangeText={setAuthor}
        placeholder="Nome do autor"
        placeholderTextColor={colors.muted}
      />
      <Text style={styles.filterLabel}>IDIOMA</Text>
      <View style={styles.chipsWrap}>
        {languages.map((item) => (
          <Pressable
            key={item}
            style={[styles.chip, language === item && styles.chipActive]}
            onPress={() => setLanguage(item)}
          >
            <Text style={[styles.chipText, language === item && styles.chipTextActive]}>
              {item}
            </Text>
          </Pressable>
        ))}
      </View>
      {toggleRow('Somente gratuitos', onlyFree, setOnlyFree)}
      {toggleRow('Domínio público', onlyPublicDomain, setOnlyPublicDomain)}
      {toggleRow('Autores independentes', onlyIndependent, setOnlyIndependent)}
      {toggleRow('Lançamentos de autores', onlyRecent, setOnlyRecent)}
      <Text style={styles.filterLabel}>AVALIAÇÃO MÍNIMA DOS LEITORES</Text>
      <View style={styles.chipsWrap}>
        {[0, 3, 4, 5].map((value) => (
          <Pressable
            key={value}
            style={[styles.chip, minRating === value && styles.chipActive]}
            onPress={() => setMinRating(value)}
          >
            <Text style={[styles.chipText, minRating === value && styles.chipTextActive]}>
              {value === 0 ? 'Qualquer' : `${value}+`}
            </Text>
          </Pressable>
        ))}
      </View>
      <Pressable style={styles.clearButton} onPress={clearFilters}>
        <Text style={styles.clearText}>Limpar filtros</Text>
      </Pressable>
    </View>
  );

  const slide = BANNER_SLIDES[bannerIndex];
  const terrorBook = catalog.find((book) => book.id === 'livro-47');
  const sciFiBook = catalog.find((book) => book.id === 'livro-44');
  const featuredCategories: {
    label: string;
    category: string;
    uri?: string;
    book?: Book;
  }[] = [
    { label: 'Romance brasileiro', category: 'Romance brasileiro', uri: categoryRomanceUri },
    { label: 'Fantasia', category: 'Fantasia', uri: categoryFantasyUri },
    { label: 'Suspense', category: 'Suspense', uri: categorySuspenseUri },
    { label: 'Clássicos', category: 'Clássicos', uri: categoryClassicsUri },
    { label: 'Terror', category: 'Terror', book: terrorBook },
    { label: 'Ficção científica', category: 'Ficção científica', book: sciFiBook },
  ];

  const shortcuts = [
    { name: 'Gratuitos', sub: 'Domínio público', icon: BookOpen },
    { name: 'Autores', sub: 'Independentes', icon: Feather },
    { name: 'Lançamentos', sub: 'Novas obras', icon: Star },
    { name: 'Mais lidos', sub: 'Da comunidade', icon: Trophy },
  ];

  const renderShelf = (shelf: Shelf) => (
    <View key={shelf.title} style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleWrap}>
          <Text style={[styles.sectionTitle, webText]} numberOfLines={1}>
            {shelf.title}
          </Text>
          {!!shelf.subtitle && (
            <Text style={styles.sectionSub} numberOfLines={1}>
              {shelf.subtitle}
            </Text>
          )}
        </View>
        <Pressable
          style={styles.seeAllRow}
          onPress={() => openShelf(shelf.title)}
          accessibilityLabel={`Ver tudo de ${shelf.title}`}
        >
          <Text style={styles.seeAll}>Ver tudo</Text>
          <ArrowRight size={15} color={colors.accent} />
        </Pressable>
      </View>
      <FlatList
        horizontal
        data={shelf.data.slice(0, 14)}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <StoreCard
            book={item}
            width={coverWidth}
            favorite={wishlist.includes(item.id)}
            rating={ratingOf.get(item.id)}
            onPress={() => onOpenBook(item)}
            onToggleFavorite={() => toggleFavorite(item)}
          />
        )}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.carousel}
        style={styles.carouselScroll}
      />
    </View>
  );

  const firstShelf = shelves[0];
  const restShelves = shelves.slice(1);

  return (
    <View style={styles.root}>
      {wide && (
        <View style={styles.sidebar}>
          <View style={styles.brandRow}>
            <BookOpen size={24} color={colors.accent} />
            <Text style={styles.brand}>AURA</Text>
          </View>
          <Text style={styles.sideItemActive}>Loja</Text>
          {shelves.slice(0, 10).map((shelf) => (
            <Pressable key={shelf.title} onPress={() => openShelf(shelf.title)}>
              <Text style={styles.sideItem}>{shelf.title}</Text>
            </Pressable>
          ))}
          <Pressable onPress={onOpenAuthorCenter}>
            <Text style={styles.sideAuthor}>Central do Autor</Text>
          </Pressable>
        </View>
      )}
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.pageContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Cabeçalho compacto */}
        {!wide && (
          <View style={styles.topRow}>
            <View style={styles.brandRow}>
              <BookOpen size={26} color={colors.accent} />
              <Text style={styles.brand}>AURA</Text>
            </View>
            <View style={styles.headerActions}>
              <Pressable accessibilityLabel="Notificações" style={styles.iconButton}>
                <Bell size={21} color={colors.text} />
                <View style={styles.badge} />
              </Pressable>
              <Pressable
                accessibilityLabel="Minha conta"
                onPress={onGoAccount}
                style={styles.avatar}
              >
                <Text style={styles.avatarText}>
                  {user ? user.name.charAt(0).toUpperCase() : 'A'}
                </Text>
              </Pressable>
            </View>
          </View>
        )}
        <View style={styles.titleRow}>
          <View style={styles.sectionTitleWrap}>
            <Text style={styles.pageTitle}>Loja</Text>
            <Text style={[styles.pageSubtitle, webText]}>
              Encontre, leia e apoie novos autores.
            </Text>
          </View>
          {wide && (
            <View style={styles.headerActions}>
              <Pressable accessibilityLabel="Notificações" style={styles.iconButton}>
                <Bell size={21} color={colors.text} />
                <View style={styles.badge} />
              </Pressable>
              <Pressable
                accessibilityLabel="Minha conta"
                onPress={onGoAccount}
                style={styles.avatar}
              >
                <Text style={styles.avatarText}>
                  {user ? user.name.charAt(0).toUpperCase() : 'A'}
                </Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Busca + filtros */}
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Search size={18} color={colors.muted} />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder="Título, autor, gênero ou ISBN"
              placeholderTextColor={colors.muted}
            />
          </View>
          <Pressable
            style={[styles.filterButton, filtersOpen && styles.filterButtonOn]}
            onPress={() => setFiltersOpen(!filtersOpen)}
            accessibilityLabel="Filtros avançados"
          >
            <SlidersHorizontal size={18} color={filtersOpen ? '#111111' : colors.text} />
          </Pressable>
        </View>
        {filtersOpen && filterPanel}

        {/* Categorias deslizáveis */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipsScroll}
          contentContainerStyle={styles.chipsScrollContent}
        >
          {CATEGORIES.map((item) => (
            <Pressable
              key={item.label}
              style={[styles.chip, category === item.label && styles.chipActive]}
              onPress={() => openCategory(item.label)}
              accessibilityState={{ selected: category === item.label }}
            >
              <Text
                style={[styles.chipText, category === item.label && styles.chipTextActive]}
                numberOfLines={1}
              >
                {item.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {!filtering && (
          <>
            {/* Banner editorial fotográfico, texto sobre a imagem */}
            <View style={[styles.banner, { height: bannerHeight }]}>
              <Image
                source={{ uri: storeBannerUri }}
                style={styles.bannerImage}
                resizeMode="cover"
                accessibilityLabel="Livros antigos e uma xícara de café sob luz quente"
              />
              <View style={styles.bannerOverlay} />
              <View
                style={[
                  styles.bannerContent,
                  { paddingRight: wide ? 320 : contentWidth < 340 ? 52 : 96 },
                ]}
              >
                <Text
                  style={[
                    styles.bannerTitle,
                    webText,
                    { fontSize: wide ? 38 : 28, lineHeight: wide ? 44 : 34 },
                  ]}
                >
                  {slide.title}
                </Text>
                <View style={styles.bannerRule} />
                <Text style={[styles.bannerSub, webText]}>{slide.subtitle}</Text>
                <Pressable
                  style={styles.bannerButton}
                  onPress={() => openShelf(slide.target)}
                  accessibilityRole="button"
                >
                  <Text style={styles.bannerButtonText}>{slide.action}</Text>
                  <ArrowRight size={16} color="#111111" />
                </Pressable>
              </View>
              <View style={styles.bannerDots}>
                {BANNER_SLIDES.map((item, index) => (
                  <Pressable
                    key={item.title}
                    onPress={() => setBannerIndex(index)}
                    accessibilityLabel={`Destaque ${index + 1}: ${item.title}`}
                    style={[styles.dot, index === bannerIndex && styles.dotActive]}
                  />
                ))}
              </View>
            </View>

            {/* Atalhos */}
            <View style={styles.shortcutsRow}>
              {shortcuts.map((item) => {
                const Icon = item.icon;
                return (
                  <Pressable
                    key={item.name}
                    style={styles.shortcut}
                    onPress={() => openShortcut(item.name)}
                    accessibilityLabel={`${item.name}, ${item.sub}`}
                  >
                    <Icon size={22} color={colors.accent} />
                    <Text style={styles.shortcutName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.shortcutSub} numberOfLines={2}>
                      {item.sub}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        {filtering ? (
          <>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, styles.sectionTitleWrap, webText]} numberOfLines={2}>
                {seeAll ?? shortcut ?? (category !== 'Todos' ? category : 'Resultados')}
              </Text>
              <Pressable style={styles.seeAllRow} onPress={clearFilters}>
                <Text style={styles.seeAll}>Limpar</Text>
              </Pressable>
            </View>
            <Text style={styles.body}>
              {visible.length} {visible.length === 1 ? 'livro encontrado' : 'livros encontrados'}
            </Text>
            {visible.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={[styles.emptyTitle, webText]}>Nenhum livro por aqui ainda</Text>
                <Text style={styles.body}>
                  {shortcut === 'Autores' || shortcut === 'Lançamentos'
                    ? 'Ainda não há obras de autores independentes neste aparelho. Publique a primeira na Central do Autor.'
                    : shortcut === 'Mais lidos'
                      ? 'Ainda não há avaliações de leitores neste aparelho para montar essa lista.'
                      : 'Ajuste a busca ou limpe os filtros para ver o catálogo inteiro.'}
                </Text>
                {(shortcut === 'Autores' || shortcut === 'Lançamentos') && (
                  <Pressable style={styles.bannerButton} onPress={onOpenAuthorCenter}>
                    <Text style={styles.bannerButtonText}>Abrir Central do Autor</Text>
                    <ArrowRight size={16} color="#111111" />
                  </Pressable>
                )}
              </View>
            ) : (
              <View style={styles.grid}>
                {visible.map((book) => (
                  <StoreCard
                    key={book.id}
                    book={book}
                    width={gridCardWidth}
                    favorite={wishlist.includes(book.id)}
                    rating={ratingOf.get(book.id)}
                    onPress={() => onOpenBook(book)}
                    onToggleFavorite={() => toggleFavorite(book)}
                  />
                ))}
              </View>
            )}
          </>
        ) : (
          <>
            {firstShelf && renderShelf(firstShelf)}

            {/* Categorias em destaque */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, styles.sectionTitleWrap, webText]} numberOfLines={1}>
                  Categorias em destaque
                </Text>
                <Pressable
                  style={styles.seeAllRow}
                  onPress={() => openCategory('Todos')}
                  accessibilityLabel="Ver todas as categorias"
                >
                  <Text style={styles.seeAll}>Ver tudo</Text>
                  <ArrowRight size={15} color={colors.accent} />
                </Pressable>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.carouselScroll}
                contentContainerStyle={styles.carousel}
              >
                {featuredCategories.map((item) => (
                  <Pressable
                    key={item.label}
                    style={[styles.categoryTile, { width: tileWidth }]}
                    onPress={() => openCategory(item.category)}
                    accessibilityLabel={`Categoria ${item.label}`}
                  >
                    {item.uri ? (
                      <Image
                        source={{ uri: item.uri }}
                        style={styles.categoryImage}
                        resizeMode="cover"
                      />
                    ) : item.book ? (
                      <View style={styles.categoryCoverWrap}>
                        <BookCover book={item.book} width={tileWidth} />
                      </View>
                    ) : null}
                    <View style={styles.categoryOverlay} />
                    <Text style={[styles.categoryLabel, webText]} numberOfLines={2}>
                      {item.label}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            {restShelves.map(renderShelf)}
          </>
        )}

        <View style={styles.authorInvite}>
          <Text style={[styles.authorInviteTitle, webText]}>Você escreve?</Text>
          <Text style={styles.body}>
            Publique sua obra grátis na Central do Autor e ela entra nesta loja e na comunidade.
          </Text>
          <Pressable style={styles.bannerButton} onPress={onOpenAuthorCenter}>
            <Text style={styles.bannerButtonText}>Abrir Central do Autor</Text>
            <ArrowRight size={16} color="#111111" />
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

export function BookDetailScreen({
  book,
  onBack,
  onRead,
  onOpenBook,
}: {
  book: Book;
  onBack: () => void;
  onRead: (book: Book) => void;
  onOpenBook: (book: Book) => void;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const detailCoverWidth = windowWidth < 380 ? 116 : 148;
  const [user, setUser] = useState<User | null>(null);
  const [catalog, setCatalog] = useState<Book[]>([]);
  const [reviews, setReviews] = useState<BookReview[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [inLibrary, setInLibrary] = useState(false);
  const [myRating, setMyRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      const [foundUser, loadedCatalog, loadedReviews, rawWishlist, library] = await Promise.all([
        currentUser(),
        loadCatalog(),
        loadReviews(),
        AsyncStorage.getItem(WISHLIST_KEY),
        loadLibrary(),
      ]);
      if (!alive) return;
      setUser(foundUser);
      setCatalog(loadedCatalog);
      setReviews(loadedReviews);
      setWishlist(rawWishlist ? (JSON.parse(rawWishlist) as string[]) : []);
      setInLibrary(Boolean(library.entries[book.id]));
      const mine = loadedReviews.find(
        (review) => review.bookId === book.id && review.authorEmail === foundUser?.email,
      );
      if (mine) {
        setMyRating(mine.rating);
        setReviewText(mine.text);
      }
    })();
    return () => {
      alive = false;
    };
  }, [book.id]);

  const bookReviews = reviews.filter((review) => review.bookId === book.id);
  const average = bookReviews.length
    ? bookReviews.reduce((sum, review) => sum + review.rating, 0) / bookReviews.length
    : undefined;
  const sameAuthor = catalog
    .filter((item) => item.author === book.author && item.id !== book.id)
    .slice(0, 8);
  const similar = catalog
    .filter((item) => item.shelf === book.shelf && item.id !== book.id && item.author !== book.author)
    .slice(0, 8);
  const favorite = wishlist.includes(book.id);

  async function toggleFavorite() {
    const next = favorite ? wishlist.filter((id) => id !== book.id) : [...wishlist, book.id];
    setWishlist(next);
    await AsyncStorage.setItem(WISHLIST_KEY, JSON.stringify(next));
  }

  async function addToLibrary() {
    const library = await loadLibrary();
    if (!library.entries[book.id]) {
      library.entries[book.id] = {
        addedAt: Date.now(),
        favorite,
        finished: false,
        downloaded: false,
        collectionIds: [],
      };
      await saveLibrary(library);
    }
    setInLibrary(true);
    setMessage('Adicionado à sua biblioteca.');
  }

  async function publishReview() {
    if (!user) {
      setMessage('Entre na sua conta para avaliar este livro.');
      return;
    }
    if (myRating === 0) {
      setMessage('Escolha de 1 a 5 estrelas para avaliar.');
      return;
    }
    const next = await saveReview({
      id: `${book.id}-${user.email}`,
      bookId: book.id,
      authorEmail: user.email,
      authorName: user.name,
      rating: myRating,
      text: reviewText.trim(),
      createdAt: Date.now(),
    });
    setReviews(next);
    setMessage('Avaliação publicada. Obrigado por ajudar outros leitores.');
  }

  const miniRow = (title: string, data: Book[]) =>
    data.length > 0 && (
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, webText]}>{title}</Text>
        <FlatList
          horizontal
          data={data}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <Pressable style={styles.miniCard} onPress={() => onOpenBook(item)}>
              <BookCover book={item} width={96} />
              <Text style={[styles.cardTitle, webText]} numberOfLines={2}>
                {item.title}
              </Text>
              <Text style={styles.cardAuthor} numberOfLines={1}>
                {item.author}
              </Text>
            </Pressable>
          )}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.carousel}
          style={styles.carouselScroll}
        />
      </View>
    );

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.pageContent}
      showsVerticalScrollIndicator={false}
    >
      <Pressable style={styles.backRow} onPress={onBack}>
        <ArrowLeft size={18} color={colors.accent} />
        <Text style={styles.seeAll}>Voltar</Text>
      </Pressable>
      <View style={styles.detailHeader}>
        <BookCover book={book} width={detailCoverWidth} />
        <View style={styles.detailInfo}>
          <Text style={[styles.detailTitle, webText]}>{book.title}</Text>
          {!!book.subtitle && <Text style={styles.detailSubtitle}>{book.subtitle}</Text>}
          <Text style={styles.detailAuthor}>{book.author}</Text>
          <Text style={styles.cardFree}>
            Grátis{book.independent ? ' · autor independente' : ' · domínio público'}
          </Text>
          {!!average && (
            <Text style={styles.cardRating}>
              <Star size={13} color={colors.accent} fill={colors.accent} />{' '}
              {average.toFixed(1).replace('.', ',')} · {bookReviews.length}{' '}
              {bookReviews.length === 1 ? 'avaliação' : 'avaliações'}
            </Text>
          )}
          <Text style={styles.body}>
            {book.pages} páginas · {book.language} · {book.shelf}
          </Text>
        </View>
      </View>

      <Pressable style={styles.primaryButton} onPress={() => onRead(book)}>
        <Text style={styles.primaryButtonText}>Ler agora</Text>
      </Pressable>
      <View style={styles.actionRow}>
        <Pressable style={[styles.secondaryButton, styles.actionGrow]} onPress={addToLibrary}>
          <Text style={styles.secondaryButtonText} numberOfLines={1}>
            {inLibrary ? 'Na sua biblioteca' : 'Adicionar à biblioteca'}
          </Text>
        </Pressable>
        <Pressable
          style={styles.favoriteButton}
          onPress={toggleFavorite}
          accessibilityLabel="Favoritar"
        >
          <Heart
            size={20}
            color={favorite ? colors.accent : colors.text}
            fill={favorite ? colors.accent : 'transparent'}
          />
        </Pressable>
      </View>
      {!!message && <Text style={styles.message}>{message}</Text>}

      <Text style={styles.detailSectionTitle}>Sinopse</Text>
      <Text style={styles.body}>{book.synopsis || 'Sinopse ainda não informada pelo autor.'}</Text>

      <Text style={styles.detailSectionTitle}>Detalhes</Text>
      <View style={styles.detailsGrid}>
        {[
          ['Gênero', book.shelf],
          ['Páginas', String(book.pages)],
          ['Idioma', book.language],
          ['Edição', book.edition ?? (book.independent ? 'Edição do autor na AURA' : 'Domínio público')],
          ['ISBN', book.isbn ?? 'Não informado'],
          ['Preço', 'Grátis'],
        ].map(([label, value]) => (
          <View key={label} style={styles.detailCell}>
            <Text style={styles.detailLabel}>{label.toUpperCase()}</Text>
            <Text style={[styles.detailValue, webText]}>{value}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.detailSectionTitle}>Avaliações dos leitores</Text>
      {bookReviews.length === 0 ? (
        <Text style={styles.body}>
          Ainda sem avaliações neste aparelho. Seja a primeira pessoa a avaliar.
        </Text>
      ) : (
        bookReviews.map((review) => (
          <View key={review.id} style={styles.reviewCard}>
            <Text style={styles.reviewHead}>
              {review.authorName} · {'★'.repeat(review.rating)}
            </Text>
            {!!review.text && <Text style={styles.body}>{review.text}</Text>}
          </View>
        ))
      )}
      <View style={styles.starsRow}>
        {[1, 2, 3, 4, 5].map((value) => (
          <Pressable
            key={value}
            onPress={() => setMyRating(value)}
            accessibilityLabel={`${value} estrelas`}
          >
            <Star
              size={26}
              color={colors.accent}
              fill={value <= myRating ? colors.accent : 'transparent'}
            />
          </Pressable>
        ))}
      </View>
      <TextInput
        style={[styles.input, styles.reviewInput]}
        value={reviewText}
        onChangeText={setReviewText}
        placeholder="O que você achou deste livro?"
        placeholderTextColor={colors.muted}
        multiline
      />
      <Pressable style={styles.secondaryButton} onPress={publishReview}>
        <Text style={styles.secondaryButtonText}>Publicar avaliação</Text>
      </Pressable>

      {miniRow(`Outros livros de ${book.author}`, sameAuthor)}
      {miniRow('Livros semelhantes', similar)}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row', backgroundColor: colors.bg, minWidth: 0 },
  page: { flex: 1, minWidth: 0, backgroundColor: colors.bg },
  pageContent: {
    paddingHorizontal: PAGE_PADDING,
    paddingBottom: 168,
    maxWidth: 1120,
    width: '100%',
    alignSelf: 'center',
  },
  sidebar: {
    width: 232,
    flexShrink: 0,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    padding: 24,
    gap: 16,
    backgroundColor: colors.surface,
  },
  sideItem: { color: colors.muted, fontFamily: fonts.uiMedium, fontSize: 14 },
  sideItemActive: { color: colors.accent, fontFamily: fonts.uiBold, fontSize: 16 },
  sideAuthor: { color: colors.accent, fontFamily: fonts.uiSemiBold, fontSize: 14, marginTop: 16 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0 },
  brand: { color: colors.text, fontFamily: fonts.brand, fontSize: 25, letterSpacing: 1 },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 14,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginTop: 10,
    minWidth: 0,
  },
  pageTitle: { color: colors.text, fontFamily: fonts.brand, fontSize: 34, lineHeight: 40 },
  pageSubtitle: { color: colors.muted, fontFamily: fonts.ui, fontSize: 14, marginTop: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 14, flexShrink: 0 },
  iconButton: { padding: 4 },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.text, fontFamily: fonts.uiSemiBold },
  searchRow: { flexDirection: 'row', gap: 8, marginTop: 16, alignItems: 'center', minWidth: 0 },
  searchBox: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 16,
    height: 48,
  },
  searchInput: { flex: 1, minWidth: 0, color: colors.text, fontFamily: fonts.ui, fontSize: 15 },
  filterButton: {
    width: 48,
    height: 48,
    flexShrink: 0,
    borderRadius: 24,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterButtonOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipsScroll: { marginTop: 14, marginHorizontal: -PAGE_PADDING },
  chipsScrollContent: { paddingHorizontal: PAGE_PADDING, gap: 8, flexDirection: 'row' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexShrink: 0,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 16,
    height: 38,
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.text, fontFamily: fonts.uiMedium, fontSize: 13 },
  chipTextActive: { color: '#111111', fontFamily: fonts.uiBold },
  filterPanel: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 16,
    marginTop: 12,
    gap: 8,
    minWidth: 0,
  },
  filterTitle: { color: colors.text, fontFamily: fonts.brand, fontSize: 20 },
  filterLabel: {
    color: colors.muted,
    fontFamily: fonts.uiSemiBold,
    fontSize: 11,
    letterSpacing: 1,
    marginTop: 8,
  },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    color: colors.text,
    fontFamily: fonts.ui,
    fontSize: 15,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minWidth: 0,
  },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  checkbox: {
    width: 22,
    height: 22,
    flexShrink: 0,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
  checkboxOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  clearButton: { alignSelf: 'flex-start', marginTop: 8 },
  clearText: { color: colors.accent, fontFamily: fonts.uiSemiBold },
  banner: {
    width: '100%',
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bannerImage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: '72%',
    height: '100%',
  },
  bannerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(10,10,12,0.45)',
  },
  bannerContent: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    padding: 20,
    paddingRight: 96,
    gap: 8,
  },
  bannerTitle: { color: colors.text, fontFamily: fonts.brand, maxWidth: 420 },
  bannerRule: { width: 34, height: 3, borderRadius: 2, backgroundColor: colors.accent },
  bannerSub: {
    color: '#E8E2D8',
    fontFamily: fonts.ui,
    fontSize: 14,
    lineHeight: 20,
    maxWidth: 380,
  },
  bannerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.accent,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 11,
    alignSelf: 'flex-start',
    marginTop: 6,
    flexShrink: 1,
  },
  bannerButtonText: { color: '#111111', fontFamily: fonts.uiBold, fontSize: 14 },
  bannerDots: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(245,243,239,0.45)',
  },
  dotActive: { backgroundColor: colors.accent },
  shortcutsRow: { flexDirection: 'row', gap: 8, marginTop: 14, minWidth: 0 },
  shortcut: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 4,
  },
  shortcutName: {
    color: colors.text,
    fontFamily: fonts.uiSemiBold,
    fontSize: 12,
    textAlign: 'center',
  },
  shortcutSub: {
    color: colors.muted,
    fontFamily: fonts.ui,
    fontSize: 10,
    lineHeight: 13,
    textAlign: 'center',
  },
  section: { marginTop: 28, minWidth: 0 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
    marginTop: 24,
    minWidth: 0,
  },
  sectionTitleWrap: { flex: 1, minWidth: 0 },
  sectionTitle: { color: colors.text, fontFamily: fonts.brand, fontSize: 21, lineHeight: 26 },
  sectionSub: { color: colors.muted, fontFamily: fonts.ui, fontSize: 12, marginTop: 2 },
  seeAllRow: { flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 0, paddingBottom: 2 },
  seeAll: { color: colors.accent, fontFamily: fonts.uiSemiBold, fontSize: 13 },
  carouselScroll: { marginHorizontal: -PAGE_PADDING },
  carousel: { paddingHorizontal: PAGE_PADDING, gap: CARD_GAP },
  card: { flexShrink: 0, minWidth: 0 },
  heart: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(18,19,21,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardMeta: { minWidth: 0 },
  cardTitle: {
    color: colors.text,
    fontFamily: fonts.uiSemiBold,
    fontSize: 13,
    lineHeight: 17,
    marginTop: 8,
  },
  cardAuthor: { color: colors.muted, fontFamily: fonts.ui, fontSize: 12, marginTop: 2 },
  cardRating: { color: colors.muted, fontFamily: fonts.uiMedium, fontSize: 12, marginTop: 4 },
  cardFree: { color: colors.accent, fontFamily: fonts.uiBold, fontSize: 13, marginTop: 3 },
  categoryTile: {
    flexShrink: 0,
    height: 92,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'flex-end',
  },
  categoryImage: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
  categoryCoverWrap: { position: 'absolute', top: 0, left: 0, right: 0 },
  categoryOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(10,10,12,0.32)',
  },
  categoryLabel: {
    color: '#FFFFFF',
    fontFamily: fonts.uiBold,
    fontSize: 15,
    lineHeight: 19,
    paddingHorizontal: 12,
    paddingBottom: 10,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: CARD_GAP, marginTop: 16, minWidth: 0 },
  body: { color: colors.muted, fontFamily: fonts.ui, fontSize: 15, lineHeight: 22 },
  emptyCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 24,
    marginTop: 20,
    gap: 10,
    minWidth: 0,
  },
  emptyTitle: { color: colors.text, fontFamily: fonts.brand, fontSize: 22 },
  authorInvite: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 24,
    marginTop: 40,
    gap: 8,
    minWidth: 0,
  },
  authorInviteTitle: { color: colors.text, fontFamily: fonts.brand, fontSize: 26 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 16 },
  detailHeader: {
    flexDirection: 'row',
    gap: 18,
    marginTop: 20,
    alignItems: 'flex-start',
    minWidth: 0,
  },
  detailInfo: { flex: 1, minWidth: 0, gap: 4 },
  detailTitle: { color: colors.text, fontFamily: fonts.brand, fontSize: 30, lineHeight: 36 },
  detailSubtitle: { color: colors.muted, fontFamily: fonts.ui, fontSize: 16 },
  detailAuthor: { color: colors.text, fontFamily: fonts.uiSemiBold, fontSize: 16, marginTop: 4 },
  detailSectionTitle: {
    color: colors.text,
    fontFamily: fonts.brand,
    fontSize: 22,
    marginTop: 28,
    marginBottom: 8,
  },
  primaryButton: {
    backgroundColor: colors.accent,
    borderRadius: 999,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 24,
  },
  primaryButtonText: { color: '#111111', fontFamily: fonts.uiBold, fontSize: 16 },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 8, alignItems: 'stretch', minWidth: 0 },
  actionGrow: { flex: 1, minWidth: 0 },
  secondaryButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    marginTop: 8,
    minWidth: 0,
  },
  secondaryButtonText: { color: colors.text, fontFamily: fonts.uiSemiBold, fontSize: 15 },
  favoriteButton: {
    width: 52,
    flexShrink: 0,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  message: { color: colors.accent, fontFamily: fonts.uiMedium, fontSize: 14, marginTop: 12 },
  detailsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, minWidth: 0 },
  detailCell: {
    flexBasis: '30%',
    flexGrow: 1,
    minWidth: 96,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 14,
    gap: 4,
  },
  detailLabel: { color: colors.muted, fontFamily: fonts.uiSemiBold, fontSize: 11, letterSpacing: 1 },
  detailValue: { color: colors.text, fontFamily: fonts.uiSemiBold, fontSize: 15 },
  reviewCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 16,
    marginBottom: 8,
    gap: 6,
  },
  reviewHead: { color: colors.text, fontFamily: fonts.uiSemiBold, fontSize: 14 },
  starsRow: { flexDirection: 'row', gap: 8, marginTop: 16 },
  reviewInput: { minHeight: 88, textAlignVertical: 'top', marginTop: 12 },
  miniCard: { width: 96, flexShrink: 0, minWidth: 0 },
});
