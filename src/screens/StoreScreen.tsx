import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ArrowLeft, Bell, BookOpen, Check, ChevronRight, Heart, Search, SlidersHorizontal, Star } from 'lucide-react-native';
import type { Book } from '../data/books';
import { BookCover, useCoverWidth } from '../components/BookCard';
import { currentUser, type User } from '../services/auth';
import { loadCatalog, loadReviews, saveReview, type BookReview } from '../services/catalog';
import { loadProfiles, profileOf } from '../services/community';
import { loadLibrary, saveLibrary } from '../services/library';
import { colors, fonts } from '../theme';

const WISHLIST_KEY = 'aura:wishlist';

const BRAZILIAN = new Set([
  'Machado de Assis', 'Aluísio Azevedo', 'José de Alencar', 'Joaquim Manuel de Macedo',
  'Manuel Antônio de Almeida', 'Lima Barreto', 'Euclides da Cunha', 'José Américo de Almeida',
  'Mário de Andrade', 'Graciliano Ramos', 'Bernardo Guimarães', 'Visconde de Taunay',
  'Raul Pompeia', 'Cruz e Sousa', 'Castro Alves', 'Álvares de Azevedo',
  'Júlia Lopes de Almeida', 'Maria Firmina dos Reis',
]);
const PERIOD_ROMANCE = new Set(['Jane Austen', 'Charlotte Brontë', 'Emily Brontë', 'José de Alencar', 'Joaquim Manuel de Macedo']);

type Shelf = { title: string; subtitle?: string; data: Book[] };

function buildShelves(catalog: Book[], favoriteGenres: string[]): Shelf[] {
  const byShelf = (name: string) => catalog.filter((book) => book.shelf === name);
  const romance = byShelf('Romance');
  const independent = catalog.filter((book) => book.independent);
  const recent = [...independent].sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0));
  const recommended = favoriteGenres.length
    ? catalog.filter((book) => favoriteGenres.some((genre) => book.shelf.toLowerCase().includes(genre.toLowerCase())))
    : [...romance.slice(0, 6), ...byShelf('Aventura').slice(0, 4)];
  const shelves: Shelf[] = [
    { title: 'Recomendados para você', subtitle: favoriteGenres.length ? 'Pelos seus gêneros favoritos' : 'Para começar sua próxima leitura', data: recommended },
    { title: 'Clássicos mais lidos', subtitle: 'Os que atravessaram séculos', data: catalog.filter((book) => !book.independent).slice(0, 12) },
    { title: 'Novos lançamentos', subtitle: 'Obras recentes de autores da AURA', data: recent },
    { title: 'Romance brasileiro', data: romance.filter((book) => BRAZILIAN.has(book.author)) },
    { title: 'Romance internacional', data: romance.filter((book) => !BRAZILIAN.has(book.author) && !book.independent) },
    { title: 'Romance de época', data: romance.filter((book) => PERIOD_ROMANCE.has(book.author)) },
    { title: 'Fantasia e aventura', data: byShelf('Aventura') },
    { title: 'Investigação criminal', data: byShelf('Suspense') },
    { title: 'Suspense psicológico', data: [...byShelf('Suspense'), ...byShelf('Terror')] },
    { title: 'Terror e mistério', data: byShelf('Terror') },
    { title: 'Ficção científica', data: byShelf('Ficção científica') },
    { title: 'Literatura brasileira', data: catalog.filter((book) => BRAZILIAN.has(book.author)) },
    { title: 'Clássicos da literatura', data: [...byShelf('Contos'), ...byShelf('Teatro'), ...byShelf('Poesia')] },
    { title: 'Desenvolvimento pessoal', data: [...byShelf('Estratégia'), ...byShelf('Filosofia'), ...byShelf('Ciência')] },
    { title: 'Autores independentes', subtitle: 'Publicando direto na AURA', data: independent },
    { title: 'Livros gratuitos', subtitle: 'Domínio público e autores independentes', data: catalog.filter((book) => book.free) },
  ];
  const favFirst = [...shelves].sort((a, b) => {
    const score = (shelf: Shelf) =>
      favoriteGenres.some((genre) => shelf.title.toLowerCase().includes(genre.toLowerCase())) ? 0 : 1;
    return score(a) - score(b);
  });
  return favFirst.filter((shelf) => shelf.data.length > 0);
}

function StoreCard({
  book,
  favorite,
  rating,
  onPress,
  onToggleFavorite,
}: {
  book: Book;
  favorite: boolean;
  rating?: number;
  onPress: () => void;
  onToggleFavorite: () => void;
}) {
  const width = useCoverWidth();
  return (
    <View style={[styles.card, { width }]}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${book.title}, de ${book.author}`}>
        <BookCover book={book} width={width} />
      </Pressable>
      <Pressable
        style={styles.heart}
        onPress={onToggleFavorite}
        accessibilityLabel={favorite ? `Desfavoritar ${book.title}` : `Favoritar ${book.title}`}
      >
        <Heart size={16} color={favorite ? colors.accent : colors.text} fill={favorite ? colors.accent : 'transparent'} />
      </Pressable>
      <Pressable onPress={onPress}>
        <Text style={styles.cardTitle} numberOfLines={2}>{book.title}</Text>
        <Text style={styles.cardAuthor} numberOfLines={1}>{book.author}</Text>
        {!!rating && (
          <Text style={styles.cardRating}>
            <Star size={11} color={colors.accent} fill={colors.accent} /> {rating.toFixed(1).replace('.', ',')}
          </Text>
        )}
        <Text style={styles.cardFree}>Grátis</Text>
      </Pressable>
    </View>
  );
}

export function StoreScreen({
  onOpenBook,
  onGoAccount,
  onOpenAuthorCenter,
}: {
  onOpenBook: (book: Book) => void;
  onGoAccount: () => void;
  onOpenAuthorCenter: () => void;
}) {
  const { width } = useWindowDimensions();
  const wide = width >= 1024;
  const [user, setUser] = useState<User | null>(null);
  const [catalog, setCatalog] = useState<Book[]>([]);
  const [reviews, setReviews] = useState<BookReview[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [favoriteGenres, setFavoriteGenres] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [genre, setGenre] = useState('Todos');
  const [author, setAuthor] = useState('');
  const [language, setLanguage] = useState('Todos');
  const [onlyFree, setOnlyFree] = useState(false);
  const [onlyPublicDomain, setOnlyPublicDomain] = useState(false);
  const [onlyIndependent, setOnlyIndependent] = useState(false);
  const [onlyRecent, setOnlyRecent] = useState(false);
  const [minRating, setMinRating] = useState(0);
  const [seeAll, setSeeAll] = useState<string | null>(null);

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
    reviews.forEach((review) => grouped.set(review.bookId, [...(grouped.get(review.bookId) ?? []), review.rating]));
    grouped.forEach((values, id) => map.set(id, values.reduce((a, b) => a + b, 0) / values.length));
    return map;
  }, [reviews]);

  const genres = useMemo(() => ['Todos', ...Array.from(new Set(catalog.map((book) => book.shelf))).sort()], [catalog]);
  const languages = useMemo(() => ['Todos', ...Array.from(new Set(catalog.map((book) => book.language)))], [catalog]);
  const shelves = useMemo(() => buildShelves(catalog, favoriteGenres), [catalog, favoriteGenres]);

  const filtering =
    query.trim() !== '' || genre !== 'Todos' || author.trim() !== '' || language !== 'Todos' ||
    onlyFree || onlyPublicDomain || onlyIndependent || onlyRecent || minRating > 0 || seeAll !== null;

  const visible = catalog.filter((book) => {
    const term = query.trim().toLowerCase();
    if (term && !`${book.title} ${book.author} ${book.shelf} ${book.isbn ?? ''}`.toLowerCase().includes(term)) return false;
    if (genre !== 'Todos' && book.shelf !== genre) return false;
    if (author.trim() && !book.author.toLowerCase().includes(author.trim().toLowerCase())) return false;
    if (language !== 'Todos' && book.language !== language) return false;
    if (onlyFree && !book.free) return false;
    if (onlyPublicDomain && book.independent) return false;
    if (onlyIndependent && !book.independent) return false;
    if (onlyRecent && !book.publishedAt) return false;
    if (minRating > 0 && (ratingOf.get(book.id) ?? 0) < minRating) return false;
    if (seeAll) {
      const shelf = shelves.find((item) => item.title === seeAll);
      if (shelf && !shelf.data.some((item) => item.id === book.id)) return false;
    }
    return true;
  });

  async function toggleFavorite(book: Book) {
    const next = wishlist.includes(book.id) ? wishlist.filter((id) => id !== book.id) : [...wishlist, book.id];
    setWishlist(next);
    await AsyncStorage.setItem(WISHLIST_KEY, JSON.stringify(next));
  }

  function clearFilters() {
    setQuery('');
    setGenre('Todos');
    setAuthor('');
    setLanguage('Todos');
    setOnlyFree(false);
    setOnlyPublicDomain(false);
    setOnlyIndependent(false);
    setOnlyRecent(false);
    setMinRating(0);
    setSeeAll(null);
  }

  const toggleRow = (label: string, value: boolean, set: (next: boolean) => void) => (
    <Pressable style={styles.toggleRow} onPress={() => set(!value)} accessibilityRole="switch" accessibilityState={{ checked: value }}>
      <View style={[styles.checkbox, value && styles.checkboxOn]}>{value && <Check size={14} color="#111111" />}</View>
      <Text style={styles.body}>{label}</Text>
    </Pressable>
  );

  const filterPanel = (
    <View style={styles.filterPanel}>
      <Text style={styles.filterTitle}>Filtros</Text>
      <Text style={styles.filterLabel}>Gênero</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        {genres.map((item) => (
          <Pressable key={item} style={[styles.chip, genre === item && styles.chipActive]} onPress={() => setGenre(item)}>
            <Text style={[styles.chipText, genre === item && styles.chipTextActive]}>{item}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <Text style={styles.filterLabel}>Autor</Text>
      <TextInput style={styles.input} value={author} onChangeText={setAuthor} placeholder="Nome do autor" placeholderTextColor={colors.muted} />
      <Text style={styles.filterLabel}>Idioma</Text>
      <View style={styles.chipsRow}>
        {languages.map((item) => (
          <Pressable key={item} style={[styles.chip, language === item && styles.chipActive]} onPress={() => setLanguage(item)}>
            <Text style={[styles.chipText, language === item && styles.chipTextActive]}>{item}</Text>
          </Pressable>
        ))}
      </View>
      {toggleRow('Somente gratuitos', onlyFree, setOnlyFree)}
      {toggleRow('Domínio público', onlyPublicDomain, setOnlyPublicDomain)}
      {toggleRow('Autores independentes', onlyIndependent, setOnlyIndependent)}
      {toggleRow('Lançamentos de autores', onlyRecent, setOnlyRecent)}
      <Text style={styles.filterLabel}>Avaliação mínima dos leitores</Text>
      <View style={styles.chipsRow}>
        {[0, 3, 4, 5].map((value) => (
          <Pressable key={value} style={[styles.chip, minRating === value && styles.chipActive]} onPress={() => setMinRating(value)}>
            <Text style={[styles.chipText, minRating === value && styles.chipTextActive]}>{value === 0 ? 'Qualquer' : `${value}+`}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable style={styles.clearButton} onPress={clearFilters}>
        <Text style={styles.clearText}>Limpar filtros</Text>
      </Pressable>
    </View>
  );

  const bannerBooks = catalog.filter((book) => !book.independent).slice(0, 4);

  return (
    <View style={styles.root}>
      {wide && (
        <View style={styles.sidebar}>
          <Text style={styles.brand}>AURA</Text>
          <Text style={styles.sideItemActive}>Loja</Text>
          {shelves.slice(0, 10).map((shelf) => (
            <Pressable key={shelf.title} onPress={() => setSeeAll(shelf.title)}>
              <Text style={styles.sideItem}>{shelf.title}</Text>
            </Pressable>
          ))}
          <Pressable onPress={onOpenAuthorCenter}>
            <Text style={styles.sideAuthor}>Central do Autor</Text>
          </Pressable>
        </View>
      )}
      <ScrollView style={styles.page} contentContainerStyle={styles.pageContent}>
        <View style={styles.headerRow}>
          <View>
            {!wide && (
              <Text style={styles.brand}>
                <BookOpen size={22} color={colors.accent} /> AURA
              </Text>
            )}
            <Text style={styles.pageTitle}>Loja</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable accessibilityLabel="Notificações" style={styles.iconButton}>
              <Bell size={20} color={colors.text} />
              <View style={styles.badge} />
            </Pressable>
            <Pressable accessibilityLabel="Minha conta" onPress={onGoAccount} style={styles.avatar}>
              <Text style={styles.avatarText}>{user ? user.name.charAt(0).toUpperCase() : 'A'}</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.searchRow}>
          <View style={[styles.searchBox, styles.flex]}>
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

        {!filtering && (
          <View style={styles.banner}>
            <View style={styles.bannerText}>
              <Text style={styles.bannerTitle}>Encontre sua próxima história</Text>
              <Text style={styles.bannerSub}>Descubra novos mundos, grandes clássicos e autores independentes.</Text>
              <Pressable style={styles.bannerButton} onPress={() => setSeeAll('Livros gratuitos')}>
                <Text style={styles.bannerButtonText}>Explorar livros</Text>
              </Pressable>
            </View>
            <View style={styles.bannerCovers}>
              {bannerBooks.map((book) => (
                <Pressable key={book.id} onPress={() => onOpenBook(book)}>
                  <BookCover book={book} width={wide ? 76 : 56} />
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {filtering ? (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{seeAll ?? 'Resultados'}</Text>
              <Pressable onPress={clearFilters}>
                <Text style={styles.seeAll}>Limpar</Text>
              </Pressable>
            </View>
            <Text style={styles.body}>{visible.length} {visible.length === 1 ? 'livro encontrado' : 'livros encontrados'}</Text>
            {visible.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>Nenhum livro com esses filtros</Text>
                <Text style={styles.body}>Ajuste a busca ou limpe os filtros para ver o catálogo inteiro.</Text>
              </View>
            ) : (
              <View style={styles.grid}>
                {visible.map((book) => (
                  <StoreCard
                    key={book.id}
                    book={book}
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
          shelves.map((shelf) => (
            <View key={shelf.title} style={styles.section}>
              <View style={styles.sectionHeader}>
                <View style={styles.flex}>
                  <Text style={styles.sectionTitle}>{shelf.title}</Text>
                  {!!shelf.subtitle && <Text style={styles.sectionSub}>{shelf.subtitle}</Text>}
                </View>
                <Pressable style={styles.seeAllRow} onPress={() => setSeeAll(shelf.title)}>
                  <Text style={styles.seeAll}>Ver tudo</Text>
                  <ChevronRight size={16} color={colors.accent} />
                </Pressable>
              </View>
              <FlatList
                horizontal
                data={shelf.data.slice(0, 14)}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <StoreCard
                    book={item}
                    favorite={wishlist.includes(item.id)}
                    rating={ratingOf.get(item.id)}
                    onPress={() => onOpenBook(item)}
                    onToggleFavorite={() => toggleFavorite(item)}
                  />
                )}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.carousel}
              />
            </View>
          ))
        )}

        <View style={styles.authorInvite}>
          <Text style={styles.authorInviteTitle}>Você escreve?</Text>
          <Text style={styles.body}>
            Publique sua obra grátis na Central do Autor e ela entra nesta loja e na comunidade.
          </Text>
          <Pressable style={styles.bannerButton} onPress={onOpenAuthorCenter}>
            <Text style={styles.bannerButtonText}>Abrir Central do Autor</Text>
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
      const mine = loadedReviews.find((review) => review.bookId === book.id && review.authorEmail === foundUser?.email);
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
  const sameAuthor = catalog.filter((item) => item.author === book.author && item.id !== book.id).slice(0, 8);
  const similar = catalog.filter((item) => item.shelf === book.shelf && item.id !== book.id && item.author !== book.author).slice(0, 8);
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
        <Text style={styles.sectionTitle}>{title}</Text>
        <FlatList
          horizontal
          data={data}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <Pressable style={styles.miniCard} onPress={() => onOpenBook(item)}>
              <BookCover book={item} width={96} />
              <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
              <Text style={styles.cardAuthor} numberOfLines={1}>{item.author}</Text>
            </Pressable>
          )}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.carousel}
        />
      </View>
    );

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.pageContent}>
      <Pressable style={styles.backRow} onPress={onBack}>
        <ArrowLeft size={18} color={colors.accent} />
        <Text style={styles.seeAll}>Voltar</Text>
      </Pressable>
      <View style={styles.detailHeader}>
        <BookCover book={book} width={148} />
        <View style={styles.flex}>
          <Text style={styles.detailTitle}>{book.title}</Text>
          {!!book.subtitle && <Text style={styles.detailSubtitle}>{book.subtitle}</Text>}
          <Text style={styles.detailAuthor}>{book.author}</Text>
          <Text style={styles.cardFree}>
            Grátis{book.independent ? ' · autor independente' : ' · domínio público'}
          </Text>
          {!!average && (
            <Text style={styles.cardRating}>
              <Star size={13} color={colors.accent} fill={colors.accent} /> {average.toFixed(1).replace('.', ',')} ·{' '}
              {bookReviews.length} {bookReviews.length === 1 ? 'avaliação' : 'avaliações'}
            </Text>
          )}
          <Text style={styles.body}>{book.pages} páginas · {book.language} · {book.shelf}</Text>
        </View>
      </View>

      <Pressable style={styles.primaryButton} onPress={() => onRead(book)}>
        <Text style={styles.primaryButtonText}>Ler agora</Text>
      </Pressable>
      <View style={styles.actionRow}>
        <Pressable style={[styles.secondaryButton, styles.flex]} onPress={addToLibrary}>
          <Text style={styles.secondaryButtonText}>{inLibrary ? 'Na sua biblioteca' : 'Adicionar à biblioteca'}</Text>
        </Pressable>
        <Pressable style={styles.favoriteButton} onPress={toggleFavorite} accessibilityLabel="Favoritar">
          <Heart size={20} color={favorite ? colors.accent : colors.text} fill={favorite ? colors.accent : 'transparent'} />
        </Pressable>
      </View>
      {!!message && <Text style={styles.message}>{message}</Text>}

      <Text style={styles.sectionTitle}>Sinopse</Text>
      <Text style={styles.body}>{book.synopsis || 'Sinopse ainda não informada pelo autor.'}</Text>

      <Text style={styles.sectionTitle}>Detalhes</Text>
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
            <Text style={styles.detailLabel}>{label}</Text>
            <Text style={styles.detailValue}>{value}</Text>
          </View>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Avaliações dos leitores</Text>
      {bookReviews.length === 0 ? (
        <Text style={styles.body}>Ainda sem avaliações neste aparelho. Seja a primeira pessoa a avaliar.</Text>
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
          <Pressable key={value} onPress={() => setMyRating(value)} accessibilityLabel={`${value} estrelas`}>
            <Star size={26} color={colors.accent} fill={value <= myRating ? colors.accent : 'transparent'} />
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
  root: { flex: 1, flexDirection: 'row', backgroundColor: colors.bg },
  page: { flex: 1, backgroundColor: colors.bg },
  pageContent: { paddingHorizontal: 16, paddingBottom: 120, maxWidth: 1200, width: '100%', alignSelf: 'center' },
  flex: { flex: 1 },
  sidebar: {
    width: 232,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    padding: 24,
    gap: 16,
    backgroundColor: colors.surface,
  },
  sideItem: { color: colors.muted, fontFamily: fonts.uiMedium, fontSize: 14 },
  sideItemActive: { color: colors.accent, fontFamily: fonts.uiBold, fontSize: 16 },
  sideAuthor: { color: colors.accent, fontFamily: fonts.uiSemiBold, fontSize: 14, marginTop: 16 },
  brand: { color: colors.text, fontFamily: fonts.brand, fontSize: 24, letterSpacing: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingTop: 16 },
  pageTitle: { color: colors.text, fontFamily: fonts.brand, fontSize: 34, marginTop: 4 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingTop: 8 },
  iconButton: { padding: 4 },
  badge: { position: 'absolute', top: 2, right: 2, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
  avatar: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: colors.text, fontFamily: fonts.uiSemiBold },
  searchRow: { flexDirection: 'row', gap: 8, marginTop: 16, alignItems: 'center' },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 11,
  },
  searchInput: { flex: 1, color: colors.text, fontFamily: fonts.ui, fontSize: 15 },
  filterButton: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center',
  },
  filterButtonOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  filterPanel: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: 8, padding: 16, marginTop: 12, gap: 8,
  },
  filterTitle: { color: colors.text, fontFamily: fonts.brand, fontSize: 20 },
  filterLabel: { color: colors.muted, fontFamily: fonts.uiSemiBold, fontSize: 12, letterSpacing: 1, marginTop: 8 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1, borderColor: colors.border, borderRadius: 999,
    paddingHorizontal: 14, paddingVertical: 8, backgroundColor: colors.bg,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.text, fontFamily: fonts.uiMedium, fontSize: 13 },
  chipTextActive: { color: '#111111', fontFamily: fonts.uiBold },
  input: {
    backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, borderRadius: 8,
    color: colors.text, fontFamily: fonts.ui, fontSize: 15, paddingHorizontal: 14, paddingVertical: 12,
  },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  checkbox: {
    width: 22, height: 22, borderRadius: 6, borderWidth: 1, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg,
  },
  checkboxOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  clearButton: { alignSelf: 'flex-start', marginTop: 8 },
  clearText: { color: colors.accent, fontFamily: fonts.uiSemiBold },
  banner: {
    flexDirection: 'row', gap: 16, backgroundColor: colors.surface, borderWidth: 1,
    borderColor: colors.border, borderRadius: 8, padding: 20, marginTop: 20, alignItems: 'center',
  },
  bannerText: { flex: 1, gap: 8 },
  bannerTitle: { color: colors.text, fontFamily: fonts.brand, fontSize: 28, lineHeight: 34 },
  bannerSub: { color: colors.muted, fontFamily: fonts.ui, fontSize: 15, lineHeight: 22 },
  bannerButton: {
    backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 20,
    paddingVertical: 12, alignSelf: 'flex-start', marginTop: 8,
  },
  bannerButtonText: { color: '#111111', fontFamily: fonts.uiBold, fontSize: 15 },
  bannerCovers: { flexDirection: 'row', gap: 8 },
  section: { marginTop: 32 },
  sectionHeader: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 12, marginTop: 24 },
  sectionTitle: { color: colors.text, fontFamily: fonts.brand, fontSize: 24, marginTop: 24, marginBottom: 8 },
  sectionSub: { color: colors.muted, fontFamily: fonts.ui, fontSize: 13, marginTop: 2 },
  seeAllRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  seeAll: { color: colors.accent, fontFamily: fonts.uiSemiBold, fontSize: 14 },
  carousel: { paddingRight: 16 },
  card: { marginRight: 12 },
  heart: {
    position: 'absolute', top: 8, right: 20, width: 32, height: 32, borderRadius: 16,
    backgroundColor: 'rgba(18,19,21,0.72)', alignItems: 'center', justifyContent: 'center',
  },
  cardTitle: { color: colors.text, fontFamily: fonts.uiSemiBold, fontSize: 13, lineHeight: 17, marginTop: 8 },
  cardAuthor: { color: colors.muted, fontFamily: fonts.ui, fontSize: 12, marginTop: 2 },
  cardRating: { color: colors.muted, fontFamily: fonts.uiMedium, fontSize: 12, marginTop: 4 },
  cardFree: { color: colors.accent, fontFamily: fonts.uiSemiBold, fontSize: 13, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 16 },
  body: { color: colors.muted, fontFamily: fonts.ui, fontSize: 15, lineHeight: 22 },
  emptyCard: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: 8, padding: 24, marginTop: 24, gap: 8,
  },
  emptyTitle: { color: colors.text, fontFamily: fonts.brand, fontSize: 22 },
  authorInvite: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: 8, padding: 24, marginTop: 40, gap: 8,
  },
  authorInviteTitle: { color: colors.text, fontFamily: fonts.brand, fontSize: 26 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 16 },
  detailHeader: { flexDirection: 'row', gap: 20, marginTop: 20, alignItems: 'flex-start' },
  detailTitle: { color: colors.text, fontFamily: fonts.brand, fontSize: 32, lineHeight: 38 },
  detailSubtitle: { color: colors.muted, fontFamily: fonts.ui, fontSize: 16, marginTop: 4 },
  detailAuthor: { color: colors.text, fontFamily: fonts.uiSemiBold, fontSize: 17, marginTop: 8 },
  primaryButton: {
    backgroundColor: colors.accent, borderRadius: 999, paddingVertical: 15,
    alignItems: 'center', marginTop: 24,
  },
  primaryButtonText: { color: '#111111', fontFamily: fonts.uiBold, fontSize: 16 },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 8, alignItems: 'stretch' },
  secondaryButton: {
    borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingVertical: 14,
    paddingHorizontal: 20, alignItems: 'center', backgroundColor: colors.surface, marginTop: 8,
  },
  secondaryButtonText: { color: colors.text, fontFamily: fonts.uiSemiBold, fontSize: 15 },
  favoriteButton: {
    width: 52, borderWidth: 1, borderColor: colors.border, borderRadius: 999,
    backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', marginTop: 8,
  },
  message: { color: colors.accent, fontFamily: fonts.uiMedium, fontSize: 14, marginTop: 12 },
  detailsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  detailCell: {
    width: '31%', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: 8, padding: 14, gap: 4,
  },
  detailLabel: { color: colors.muted, fontFamily: fonts.uiSemiBold, fontSize: 11, letterSpacing: 1 },
  detailValue: { color: colors.text, fontFamily: fonts.uiSemiBold, fontSize: 15 },
  reviewCard: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: 8, padding: 16, marginBottom: 8, gap: 6,
  },
  reviewHead: { color: colors.text, fontFamily: fonts.uiSemiBold, fontSize: 14 },
  starsRow: { flexDirection: 'row', gap: 8, marginTop: 16 },
  reviewInput: { minHeight: 88, textAlignVertical: 'top', marginTop: 12 },
  miniCard: { width: 96, marginRight: 12 },
});
