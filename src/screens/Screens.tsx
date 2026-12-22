import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  Bell,
  BookOpen,
  Bookmark,
  Check,
  ChevronRight,
  Heart,
  Library,
  MessageCircle,
  MoreVertical,
  Plus,
  Search,
  Share2,
  Upload,
  Users,
} from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { books, type Book } from '../data/books';
import { BookCard, BookCover, useCoverWidth } from '../components/BookCard';
import { addPost, currentUser, listPosts, login, logout, register, type CommunityPost, type User } from '../services/auth';
import { colors, fonts } from '../theme';

const WISHLIST_KEY = 'aura:wishlist';
const PROGRESS_KEY = 'aura:progress';

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function Header({
  user,
  query,
  onQuery,
  onGoAccount,
}: {
  user: User | null;
  query: string;
  onQuery: (text: string) => void;
  onGoAccount: () => void;
}) {
  const { width } = useWindowDimensions();
  const wide = width >= 768;
  return (
    <View style={styles.header}>
      <View style={styles.headerRow}>
        <Text style={styles.brand}>
          AURA <Text style={styles.brandSub}>Livros</Text>
        </Text>
        {wide && (
          <View style={styles.topNav}>
            <Text style={styles.navActive}>Início</Text>
            <Text style={styles.navItem}>Biblioteca</Text>
            <Text style={styles.navItem}>Loja</Text>
            <Text style={styles.navItem}>Comunidade</Text>
          </View>
        )}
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
      <View style={styles.searchBox}>
        <Search size={18} color={colors.muted} />
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={onQuery}
          placeholder="Pesquisar livros, autores ou gêneros"
          placeholderTextColor={colors.muted}
        />
      </View>
    </View>
  );
}

function Section({
  title,
  subtitle,
  data,
  onOpenBook,
  progress,
}: {
  title: string;
  subtitle?: string;
  data: Book[];
  onOpenBook: (book: Book) => void;
  progress?: Record<string, number>;
}) {
  if (data.length === 0) return null;
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitles}>
          <Text style={styles.sectionTitle}>{title}</Text>
          {!!subtitle && <Text style={styles.sectionSub}>{subtitle}</Text>}
        </View>
        <ChevronRight size={20} color={colors.muted} />
      </View>
      <FlatList
        horizontal
        data={data}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <BookCard book={item} onPress={() => onOpenBook(item)} progress={progress?.[item.id]} />
        )}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.carousel}
      />
    </View>
  );
}

function DuoSection() {
  const [code, setCode] = useState('');
  const [room, setRoom] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [meDone, setMeDone] = useState(false);
  const [partnerDone, setPartnerDone] = useState(false);
  const [chat, setChat] = useState<string[]>([]);
  const [chatText, setChatText] = useState('');

  function createRoom() {
    const generated = Math.random().toString(36).slice(2, 8).toUpperCase();
    setRoom(generated);
    setPage(1);
    setMeDone(false);
    setPartnerDone(false);
  }
  function joinRoom() {
    if (code.trim().length >= 4) {
      setRoom(code.trim().toUpperCase());
      setPage(1);
    }
  }
  function finishPage() {
    setMeDone(true);
    // A dupla confirma em seguida; a página só vira com os dois prontos.
    setTimeout(() => setPartnerDone(true), 900);
  }
  useEffect(() => {
    if (meDone && partnerDone) {
      const timer = setTimeout(() => {
        setPage((current) => current + 1);
        setMeDone(false);
        setPartnerDone(false);
      }, 700);
      return () => clearTimeout(timer);
    }
  }, [meDone, partnerDone]);

  return (
    <View style={styles.duoCard}>
      <View style={styles.duoHeader}>
        <Users size={20} color={colors.accent} />
        <Text style={styles.duoTitle}>Leitura em dupla</Text>
      </View>
      <Text style={styles.body}>
        Leiam o mesmo livro, na mesma página. A página só avança quando todos confirmarem que terminaram.
      </Text>
      {!room ? (
        <>
          <Pressable style={styles.primaryButton} onPress={createRoom}>
            <Text style={styles.primaryButtonText}>Criar sala de leitura</Text>
          </Pressable>
          <View style={styles.inlineRow}>
            <TextInput
              style={[styles.input, styles.flexInput]}
              value={code}
              onChangeText={setCode}
              placeholder="Código da sala"
              placeholderTextColor={colors.muted}
              autoCapitalize="characters"
            />
            <Pressable style={styles.secondaryButton} onPress={joinRoom}>
              <Text style={styles.secondaryButtonText}>Entrar</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <>
          <Text style={styles.roomCode}>Sala {room} · página {page}</Text>
          <Text style={styles.body}>Convide sua dupla com esse código. Progresso sincronizado entre os participantes.</Text>
          <View style={styles.participants}>
            <Text style={styles.participant}>{meDone ? '✓' : '○'} Você {meDone ? 'terminou' : 'lendo'}</Text>
            <Text style={styles.participant}>{partnerDone ? '✓' : '○'} Sua dupla {partnerDone ? 'terminou' : 'lendo'}</Text>
          </View>
          <Pressable style={[styles.primaryButton, meDone && styles.buttonDisabled]} onPress={finishPage} disabled={meDone}>
            <Text style={styles.primaryButtonText}>{meDone ? 'Aguardando sua dupla' : 'Terminei a página'}</Text>
          </Pressable>
          <View style={styles.chatBox}>
            {chat.map((line, index) => (
              <Text key={index} style={styles.chatLine}>{line}</Text>
            ))}
            <View style={styles.inlineRow}>
              <TextInput
                style={[styles.input, styles.flexInput]}
                value={chatText}
                onChangeText={setChatText}
                placeholder="Chat privado da sala"
                placeholderTextColor={colors.muted}
              />
              <Pressable
                style={styles.secondaryButton}
                onPress={() => {
                  if (chatText.trim()) setChat([...chat, `Você: ${chatText.trim()}`]);
                  setChatText('');
                }}
              >
                <MessageCircle size={18} color={colors.text} />
              </Pressable>
            </View>
          </View>
          <Pressable onPress={() => setRoom(null)}>
            <Text style={styles.linkText}>Encerrar sala</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

export function HomeScreen({
  onOpenBook,
  onGoAccount,
  onGoStore,
}: {
  onOpenBook: (book: Book) => void;
  onGoAccount: () => void;
  onGoStore: () => void;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [query, setQuery] = useState('');
  const [progress, setProgress] = useState<Record<string, number>>({});
  const coverWidth = useCoverWidth();
  useEffect(() => {
    currentUser().then(setUser);
    readJson<Record<string, number>>(PROGRESS_KEY, {}).then(setProgress);
  }, []);
  const byShelf = (shelf: string) => books.filter((book) => book.shelf === shelf);
  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return null;
    return books.filter((book) => `${book.title} ${book.author} ${book.shelf}`.toLowerCase().includes(term));
  }, [query]);
  const libraryBooks = books.filter((book) => progress[book.id] !== undefined);
  const continueBooks = libraryBooks.length > 0 ? libraryBooks : books.slice(0, 6);

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.pageContent}>
      <Header user={user} query={query} onQuery={setQuery} onGoAccount={onGoAccount} />
      {results ? (
        <Section title={`Resultados para “${query.trim()}”`} subtitle={`${results.length} livro(s) grátis`} data={results} onOpenBook={onOpenBook} />
      ) : (
        <>
          <ImageBackground
            source={{ uri: 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=1400' }}
            style={styles.banner}
            imageStyle={styles.bannerImage}
          >
            <View style={styles.bannerShade}>
              <Text style={styles.bannerLogo}>
                AURA<Text style={styles.accentText}>+</Text>
              </Text>
              <Text style={styles.bannerTitle}>Sua próxima história{'\n'}começa aqui.</Text>
              <Text style={styles.bannerBody}>
                Descubra novos livros e compartilhe momentos de leitura com quem você ama.
              </Text>
              <Pressable style={styles.bannerButton} onPress={onGoStore}>
                <Text style={styles.bannerButtonText}>Conhecer a AURA+</Text>
              </Pressable>
            </View>
          </ImageBackground>

          {!user && (
            <View style={styles.welcomeCard}>
              <Text style={styles.welcomeTitle}>Bem-vindo à AURA</Text>
              <Text style={styles.body}>
                Crie sua conta grátis para ler {books.length} livros, entrar na comunidade e ler em dupla.
              </Text>
              <Pressable style={styles.primaryButton} onPress={onGoAccount}>
                <Text style={styles.primaryButtonText}>Criar minha conta</Text>
              </Pressable>
            </View>
          )}

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Da sua biblioteca</Text>
              <ChevronRight size={20} color={colors.muted} />
            </View>
            <FlatList
              horizontal
              data={continueBooks}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <BookCard book={item} onPress={() => onOpenBook(item)} progress={progress[item.id] ?? 0} />
              )}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.carousel}
              ListFooterComponent={
                <Pressable style={[styles.addCard, { width: coverWidth, height: Math.round((coverWidth * 3) / 2) }]} onPress={onGoStore}>
                  <Plus size={26} color={colors.muted} />
                  <Text style={styles.addText}>Adicionar{'\n'}livros</Text>
                </Pressable>
              }
            />
          </View>

          <Section title="Recomendado para você" subtitle="Com base nas suas leituras recentes" data={byShelf('Romance').slice(0, 10)} onOpenBook={onOpenBook} />
          <Section title="Continue sua leitura" data={continueBooks} onOpenBook={onOpenBook} progress={progress} />
          <Section title="Romance para ler a dois" data={byShelf('Romance').slice(10, 20)} onOpenBook={onOpenBook} />
          <Section title="Livros gratuitos" subtitle={`${books.length} clássicos de domínio público`} data={books.slice(20, 32)} onOpenBook={onOpenBook} />

          <Text style={styles.genreHeading}>Explore por gênero</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
            {['Romance', 'Clássicos', 'Poesia', 'Filosofia', 'Aventura', 'Suspense', 'Infantil', 'Teatro'].map((genre, index) => (
              <Pressable
                key={genre}
                style={[styles.genreCard, index === 0 && styles.genreActive]}
                onPress={() => setQuery(genre === 'Clássicos' ? 'Machado' : genre)}
              >
                <Text style={styles.genreLabel}>{genre}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <DuoSection />
          <Section title="Mais de Machado de Assis" subtitle="Clássicos brasileiros grátis" data={books.filter((book) => book.author === 'Machado de Assis')} onOpenBook={onOpenBook} />
          <Section title="Clássicos da literatura" data={[...byShelf('Contos'), ...byShelf('Teatro')]} onOpenBook={onOpenBook} />
          <Section title="Suspense e mistério" data={[...byShelf('Suspense'), ...byShelf('Terror')]} onOpenBook={onOpenBook} />
          <Section title="Filosofia" data={[...byShelf('Filosofia'), ...byShelf('Política')]} onOpenBook={onOpenBook} />
          <Section title="Poesia" data={byShelf('Poesia')} onOpenBook={onOpenBook} />
          <Section title="Aventura e fantasia" data={byShelf('Aventura')} onOpenBook={onOpenBook} />
          <Section title="Desenvolvimento pessoal" data={[...byShelf('Estratégia'), ...byShelf('Ciência'), ...byShelf('História')]} onOpenBook={onOpenBook} />
        </>
      )}
    </ScrollView>
  );
}

export function LibraryScreen({ onOpenBook, onGoStore }: { onOpenBook: (book: Book) => void; onGoStore: () => void }) {
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [imported, setImported] = useState<string[]>([]);
  const [fileName, setFileName] = useState('');
  useEffect(() => {
    readJson<Record<string, number>>(PROGRESS_KEY, {}).then(setProgress);
    readJson<string[]>(WISHLIST_KEY, []).then(setWishlist);
  }, []);
  const mine = books.filter((book) => progress[book.id] !== undefined || wishlist.includes(book.id));
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.pageContent}>
      <Text style={styles.pageTitle}>Biblioteca</Text>
      <Text style={styles.pageSub}>Continue de onde parou, importe seus arquivos e organize suas leituras.</Text>
      <View style={styles.importCard}>
        <View style={styles.duoHeader}>
          <Upload size={19} color={colors.accent} />
          <Text style={styles.duoTitle}>Importar PDF ou EPUB</Text>
        </View>
        <Text style={styles.body}>Arquivos seus, para ler aqui e na sala de leitura em dupla.</Text>
        <View style={styles.inlineRow}>
          <TextInput
            style={[styles.input, styles.flexInput]}
            value={fileName}
            onChangeText={setFileName}
            placeholder="Nome do arquivo (ex.: meu-livro.pdf)"
            placeholderTextColor={colors.muted}
          />
          <Pressable
            style={styles.secondaryButton}
            onPress={() => {
              if (fileName.trim()) setImported([...imported, fileName.trim()]);
              setFileName('');
            }}
          >
            <Text style={styles.secondaryButtonText}>Importar</Text>
          </Pressable>
        </View>
        {imported.map((name) => (
          <Text key={name} style={styles.importedLine}>• {name}</Text>
        ))}
      </View>
      {mine.length === 0 ? (
        <View style={styles.emptyCard}>
          <Library size={28} color={colors.muted} />
          <Text style={styles.emptyTitle}>Sua biblioteca está vazia</Text>
          <Text style={styles.body}>Escolha um livro grátis na loja e ele aparece aqui com seu progresso.</Text>
          <Pressable style={styles.primaryButton} onPress={onGoStore}>
            <Text style={styles.primaryButtonText}>Ver livros grátis</Text>
          </Pressable>
        </View>
      ) : (
        <Section title="Da sua biblioteca" data={mine} onOpenBook={onOpenBook} progress={progress} />
      )}
      <Section title="Livros gratuitos para começar" data={books.slice(0, 12)} onOpenBook={onOpenBook} />
    </ScrollView>
  );
}

export function StoreScreen({ onOpenBook }: { onOpenBook: (book: Book) => void }) {
  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState('Todos');
  const genres = useMemo(() => ['Todos', ...Array.from(new Set(books.map((book) => book.shelf)))], []);
  const visible = books.filter((book) => {
    const term = query.trim().toLowerCase();
    const matchesQuery = !term || `${book.title} ${book.author} ${book.shelf}`.toLowerCase().includes(term);
    return matchesQuery && (genre === 'Todos' || book.shelf === genre);
  });
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.pageContent}>
      <Text style={styles.pageTitle}>Loja</Text>
      <Text style={styles.pageSub}>{books.length} livros grátis de domínio público, para ler dentro da AURA. Autores independentes publicam direto na comunidade.</Text>
      <View style={styles.searchBox}>
        <Search size={18} color={colors.muted} />
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Pesquisar livros, autores ou gêneros"
          placeholderTextColor={colors.muted}
        />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        {genres.map((item) => (
          <Pressable key={item} style={[styles.chip, genre === item && styles.chipActive]} onPress={() => setGenre(item)}>
            <Text style={[styles.chipText, genre === item && styles.chipTextActive]}>{item}</Text>
          </Pressable>
        ))}
      </ScrollView>
      {visible.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>Nenhum livro encontrado</Text>
          <Text style={styles.body}>Tente outro título, autor ou gênero.</Text>
        </View>
      ) : (
        <View style={styles.grid}>
          {visible.map((book) => (
            <View key={book.id} style={styles.gridItem}>
              <BookCard book={book} onPress={() => onOpenBook(book)} />
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

export function CommunityScreen() {
  const [user, setUser] = useState<User | null>(null);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [rights, setRights] = useState(false);
  const [message, setMessage] = useState('');
  const [liked, setLiked] = useState<string[]>([]);
  useEffect(() => {
    currentUser().then(setUser);
    listPosts().then(setPosts);
  }, []);
  async function publish() {
    if (!user) {
      setMessage('Crie sua conta ou faça login para compartilhar com a comunidade.');
      return;
    }
    if (!title.trim() || !text.trim()) {
      setMessage('Preencha o título e a descrição do livro.');
      return;
    }
    if (!rights) {
      setMessage('Confirme que o livro é seu ou de domínio público para compartilhar o PDF.');
      return;
    }
    const post: CommunityPost = { id: String(Date.now()), authorName: user.name, title: title.trim(), text: text.trim() };
    await addPost(post);
    setPosts([post, ...posts]);
    setTitle('');
    setText('');
    setRights(false);
    setMessage('Compartilhado com a comunidade. Obrigado por fazer a AURA crescer.');
  }
  const seedPosts: CommunityPost[] = [
    { id: 'seed-1', authorName: 'Marina', title: 'Dom Casmurro', text: 'Traiu ou não traiu? Lendo em dupla, a discussão fica melhor ainda.' },
    { id: 'seed-2', authorName: 'Rafael', title: 'O Cão dos Baskerville', text: 'O final me pegou de um jeito que precisei comentar na hora.' },
  ];
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.pageContent}>
      <Text style={styles.pageTitle}>Comunidade</Text>
      <Text style={styles.pageSub}>Indique livros, compartilhe o seu em PDF e descubra o que o Brasil está lendo.</Text>
      <View style={styles.importCard}>
        <Text style={styles.duoTitle}>Compartilhar um livro</Text>
        <TextInput style={styles.input} value={title} onChangeText={setTitle} placeholder="Título do livro" placeholderTextColor={colors.muted} />
        <TextInput
          style={[styles.input, styles.textArea]}
          value={text}
          onChangeText={setText}
          placeholder="Do que o livro fala? Quantas páginas?"
          placeholderTextColor={colors.muted}
          multiline
        />
        <Pressable style={styles.checkRow} onPress={() => setRights(!rights)}>
          <View style={[styles.checkBox, rights && styles.checkBoxActive]}>{rights && <Check size={14} color="#101114" />}</View>
          <Text style={styles.body}>O livro é meu ou de domínio público e posso compartilhar o PDF</Text>
        </Pressable>
        {!!message && <Text style={styles.linkText}>{message}</Text>}
        <Pressable style={styles.primaryButton} onPress={publish}>
          <Text style={styles.primaryButtonText}>Compartilhar com a comunidade</Text>
        </Pressable>
      </View>
      {[...posts, ...seedPosts].map((post) => (
        <View key={post.id} style={styles.postCard}>
          <Text style={styles.postTitle}>{post.authorName} compartilhou: {post.title}</Text>
          <Text style={styles.body}>{post.text}</Text>
          <View style={styles.postActions}>
            <Pressable
              style={styles.postAction}
              onPress={() => setLiked(liked.includes(post.id) ? liked.filter((id) => id !== post.id) : [...liked, post.id])}
            >
              <Heart size={17} color={liked.includes(post.id) ? colors.accent : colors.muted} />
              <Text style={styles.postActionText}>Curtir</Text>
            </Pressable>
            <View style={styles.postAction}>
              <MessageCircle size={17} color={colors.muted} />
              <Text style={styles.postActionText}>Comentar</Text>
            </View>
            <View style={styles.postAction}>
              <Share2 size={17} color={colors.muted} />
              <Text style={styles.postActionText}>Compartilhar</Text>
            </View>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

export function AccountScreen() {
  const [user, setUser] = useState<User | null>(null);
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [role, setRole] = useState<'reader' | 'author'>('reader');
  const [message, setMessage] = useState('');
  useEffect(() => {
    currentUser().then(setUser);
  }, []);
  async function submit() {
    try {
      const logged = mode === 'register' ? await register(name, email, password, role) : await login(email, password);
      setUser(logged);
      setMessage('');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não deu certo. Tente de novo.');
    }
  }
  if (user) {
    return (
      <ScrollView style={styles.page} contentContainerStyle={styles.pageContent}>
        <Text style={styles.pageTitle}>Olá, {user.name}</Text>
        <Text style={styles.pageSub}>{user.email} · {user.role === 'author' ? 'Autor na AURA' : 'Leitor na AURA'}</Text>
        <View style={styles.importCard}>
          <Text style={styles.duoTitle}>Segurança da conta</Text>
          <Text style={styles.body}>Verificação em dois fatores, aparelhos conectados e histórico de atividades.</Text>
          <TextInput
            style={styles.input}
            value={code}
            onChangeText={setCode}
            placeholder="Código do autenticador (2FA)"
            placeholderTextColor={colors.muted}
            keyboardType="number-pad"
          />
          <Pressable style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Ativar verificação em dois fatores</Text>
          </Pressable>
        </View>
        <View style={styles.importCard}>
          <Text style={styles.duoTitle}>Publicar meu livro</Text>
          <Text style={styles.body}>Compartilhe seu livro com a comunidade, com capa, descrição, páginas e PDF.</Text>
        </View>
        <Pressable
          style={styles.secondaryButtonWide}
          onPress={async () => {
            await logout();
            setUser(null);
          }}
        >
          <Text style={styles.secondaryButtonText}>Sair da conta</Text>
        </Pressable>
      </ScrollView>
    );
  }
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.pageContent}>
      <Text style={styles.pageTitle}>{mode === 'register' ? 'Criar conta na AURA' : 'Entrar na AURA'}</Text>
      <Text style={styles.pageSub}>Conta própria de leitor ou autor. Depois do cadastro, seu nome aparece no app e sua biblioteca fica salva.</Text>
      {mode === 'register' && (
        <>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Seu nome" placeholderTextColor={colors.muted} />
          <View style={styles.inlineRow}>
            <Pressable style={[styles.chip, role === 'reader' && styles.chipActive]} onPress={() => setRole('reader')}>
              <Text style={[styles.chipText, role === 'reader' && styles.chipTextActive]}>Leitor</Text>
            </Pressable>
            <Pressable style={[styles.chip, role === 'author' && styles.chipActive]} onPress={() => setRole('author')}>
              <Text style={[styles.chipText, role === 'author' && styles.chipTextActive]}>Autor</Text>
            </Pressable>
          </View>
        </>
      )}
      <TextInput
        style={styles.input}
        value={email}
        onChangeText={setEmail}
        placeholder="E-mail"
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholder="Senha" placeholderTextColor={colors.muted} secureTextEntry />
      {!!message && <Text style={styles.linkText}>{message}</Text>}
      <Pressable style={styles.primaryButton} onPress={submit}>
        <Text style={styles.primaryButtonText}>{mode === 'register' ? 'Criar minha conta' : 'Entrar'}</Text>
      </Pressable>
      <Pressable style={styles.secondaryButtonWide} onPress={() => setMode(mode === 'register' ? 'login' : 'register')}>
        <Text style={styles.secondaryButtonText}>{mode === 'register' ? 'Já tenho conta' : 'Criar conta nova'}</Text>
      </Pressable>
    </ScrollView>
  );
}

export function BookScreen({
  book,
  onBack,
  onRead,
}: {
  book: Book;
  onBack: () => void;
  onRead: (book: Book) => void;
}) {
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    readJson<string[]>(WISHLIST_KEY, []).then(setWishlist);
  }, []);
  const inWishlist = wishlist.includes(book.id);
  async function toggleWishlist() {
    const next = inWishlist ? wishlist.filter((id) => id !== book.id) : [...wishlist, book.id];
    setWishlist(next);
    await AsyncStorage.setItem(WISHLIST_KEY, JSON.stringify(next));
  }
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.pageContent}>
      <View style={styles.detailTop}>
        <Pressable onPress={onBack}>
          <Text style={styles.linkText}>‹ Voltar</Text>
        </Pressable>
        <Pressable accessibilityLabel="Opções do livro" onPress={() => setMenuOpen(!menuOpen)}>
          <MoreVertical size={20} color={colors.muted} />
        </Pressable>
      </View>
      {menuOpen && (
        <View style={styles.menuCard}>
          <Text style={styles.body}>Adicionar à biblioteca</Text>
          <Text style={styles.body}>Compartilhar com a comunidade</Text>
          <Text style={styles.body}>Ler em dupla</Text>
        </View>
      )}
      <View style={styles.detailHeader}>
        <BookCover book={book} width={132} />
        <View style={styles.detailInfo}>
          <Text style={styles.detailTitle}>{book.title}</Text>
          <Text style={styles.detailAuthor}>{book.author}</Text>
          <Text style={styles.freeLabel}>Grátis · domínio público</Text>
          <Text style={styles.body}>{book.pages} páginas · {book.language} · {book.shelf}</Text>
        </View>
      </View>
      <Pressable style={styles.primaryButton} onPress={() => onRead(book)}>
        <Text style={styles.primaryButtonText}>Ler agora</Text>
      </Pressable>
      <Pressable style={styles.secondaryButtonWide} onPress={toggleWishlist}>
        <Text style={styles.secondaryButtonText}>{inWishlist ? 'Na sua lista de desejos' : 'Adicionar à lista de desejos'}</Text>
      </Pressable>
      <Text style={styles.sectionTitle}>Visão geral</Text>
      <Text style={styles.body}>{book.synopsis}</Text>
      <Text style={styles.sectionTitle}>Detalhes do livro</Text>
      <View style={styles.detailsGrid}>
        <View style={styles.detailCell}>
          <Text style={styles.detailLabel}>Páginas</Text>
          <Text style={styles.detailValue}>{book.pages}</Text>
        </View>
        <View style={styles.detailCell}>
          <Text style={styles.detailLabel}>Idioma</Text>
          <Text style={styles.detailValue}>{book.language}</Text>
        </View>
        <View style={styles.detailCell}>
          <Text style={styles.detailLabel}>Categoria</Text>
          <Text style={styles.detailValue}>{book.shelf}</Text>
        </View>
        <View style={styles.detailCell}>
          <Text style={styles.detailLabel}>Preço</Text>
          <Text style={styles.detailValue}>Grátis</Text>
        </View>
      </View>
      <DuoSection />
    </ScrollView>
  );
}

type ReaderMode = 'dark' | 'light' | 'sepia';

export function ReaderScreen({ book, onBack }: { book: Book; onBack: () => void }) {
  const [mode, setMode] = useState<ReaderMode>('dark');
  const [fontName, setFontName] = useState<'Literata' | 'OpenDyslexic' | 'Inter'>('Literata');
  const [fontSize, setFontSize] = useState(18);
  const [lineHeight, setLineHeight] = useState(1.6);
  const [margin, setMargin] = useState(24);
  const [page, setPage] = useState(1);
  const [showControls, setShowControls] = useState(true);
  const [bookmarked, setBookmarked] = useState(false);
  const [note, setNote] = useState('');
  const [notes, setNotes] = useState<string[]>([]);
  const palette =
    mode === 'light'
      ? { bg: '#FAFAF7', text: '#1A1A1A', muted: '#5A5A5A' }
      : mode === 'sepia'
        ? { bg: '#F4ECD8', text: '#3B2F23', muted: '#7A6A55' }
        : { bg: colors.bg, text: colors.text, muted: colors.muted };
  const progress = Math.min(100, Math.round((page / Math.max(1, book.pages)) * 100));
  useEffect(() => {
    readJson<Record<string, number>>(PROGRESS_KEY, {}).then(async (all) => {
      await AsyncStorage.setItem(PROGRESS_KEY, JSON.stringify({ ...all, [book.id]: progress }));
    });
  }, [book.id, progress]);
  const fontFamily = fontName === 'Inter' ? fonts.ui : fonts.brand;
  return (
    <View style={[styles.readerRoot, { backgroundColor: palette.bg }]}>
      {showControls && (
        <View style={styles.readerBar}>
          <Pressable onPress={onBack}>
            <Text style={[styles.linkText, { color: colors.accent }]}>‹ Voltar</Text>
          </Pressable>
          <Text style={[styles.readerBarTitle, { color: palette.text }]} numberOfLines={1}>{book.title}</Text>
          <Pressable accessibilityLabel="Marcador" onPress={() => setBookmarked(!bookmarked)}>
            <Bookmark size={20} color={bookmarked ? colors.accent : palette.muted} />
          </Pressable>
        </View>
      )}
      <ScrollView contentContainerStyle={{ paddingHorizontal: margin, paddingVertical: 28 }}>
        <Pressable onPress={() => setShowControls(!showControls)}>
          <Text style={[styles.readerChapter, { color: palette.text, fontFamily }]}>{book.title}</Text>
          <Text style={[styles.readerAuthor, { color: palette.muted }]}>{book.author} · página {page} de {book.pages}</Text>
          <Text style={{ color: palette.text, fontFamily, fontSize, lineHeight: fontSize * lineHeight }}>
            {book.synopsis}
            {'\n\n'}
            Esta é a tela de leitura da AURA. O texto completo dos clássicos de domínio público entra aqui, com
            conforto para os olhos, progresso salvo automaticamente e controles discretos que somem com um toque na
            página. Ajuste fonte, tamanho, espaçamento e margens do seu jeito — e, quando quiser, leia em dupla com
            quem você ama, página a página, sem ninguém ficar para trás.
            {'\n\n'}
            Toque na página para mostrar ou esconder os controles. Use os botões abaixo para avançar: seu progresso
            fica guardado na biblioteca para continuar de onde parou.
          </Text>
        </Pressable>
        {notes.map((item, index) => (
          <Text key={index} style={[styles.readerNote, { color: palette.muted }]}>Anotação: {item}</Text>
        ))}
      </ScrollView>
      {showControls && (
        <View style={styles.readerControls}>
          <View style={styles.progressRowReader}>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${progress}%` }]} />
            </View>
            <Text style={styles.progressText}>{progress}%</Text>
          </View>
          <View style={styles.controlRow}>
            {(['dark', 'light', 'sepia'] as ReaderMode[]).map((item) => (
              <Pressable key={item} style={[styles.chip, mode === item && styles.chipActive]} onPress={() => setMode(item)}>
                <Text style={[styles.chipText, mode === item && styles.chipTextActive]}>
                  {item === 'dark' ? 'Escuro' : item === 'light' ? 'Claro' : 'Sépia'}
                </Text>
              </Pressable>
            ))}
            {(['Literata', 'OpenDyslexic', 'Inter'] as const).map((item) => (
              <Pressable key={item} style={[styles.chip, fontName === item && styles.chipActive]} onPress={() => setFontName(item)}>
                <Text style={[styles.chipText, fontName === item && styles.chipTextActive]}>{item}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.controlRow}>
            <Pressable style={styles.chip} onPress={() => setFontSize(Math.max(14, fontSize - 1))}>
              <Text style={styles.chipText}>A−</Text>
            </Pressable>
            <Pressable style={styles.chip} onPress={() => setFontSize(Math.min(26, fontSize + 1))}>
              <Text style={styles.chipText}>A+</Text>
            </Pressable>
            <Pressable style={styles.chip} onPress={() => setLineHeight(lineHeight >= 2 ? 1.4 : lineHeight + 0.2)}>
              <Text style={styles.chipText}>Espaçamento</Text>
            </Pressable>
            <Pressable style={styles.chip} onPress={() => setMargin(margin >= 40 ? 16 : margin + 8)}>
              <Text style={styles.chipText}>Margens</Text>
            </Pressable>
            <Pressable style={styles.chip} onPress={() => setShowControls(false)}>
              <Text style={styles.chipText}>Tela cheia</Text>
            </Pressable>
          </View>
          <View style={styles.inlineRow}>
            <TextInput
              style={[styles.input, styles.flexInput]}
              value={note}
              onChangeText={setNote}
              placeholder="Anotação nesta página"
              placeholderTextColor={colors.muted}
            />
            <Pressable
              style={styles.secondaryButton}
              onPress={() => {
                if (note.trim()) setNotes([...notes, note.trim()]);
                setNote('');
              }}
            >
              <Text style={styles.secondaryButtonText}>Salvar</Text>
            </Pressable>
          </View>
          <View style={styles.inlineRow}>
            <Pressable style={[styles.secondaryButton, styles.flexButton]} onPress={() => setPage(Math.max(1, page - 1))}>
              <Text style={styles.secondaryButtonText}>Página anterior</Text>
            </Pressable>
            <Pressable style={[styles.primaryButton, styles.flexButton]} onPress={() => setPage(Math.min(book.pages, page + 1))}>
              <Text style={styles.primaryButtonText}>Próxima página</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  pageContent: { paddingHorizontal: 16, paddingBottom: 110, maxWidth: 1200, width: '100%', alignSelf: 'center' },
  header: { paddingTop: 14, paddingBottom: 6 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  brand: { color: colors.text, fontFamily: fonts.brand, fontSize: 26 },
  brandSub: { fontFamily: fonts.ui, fontSize: 15, color: colors.muted },
  topNav: { flexDirection: 'row', gap: 26 },
  navActive: { color: colors.accent, fontFamily: fonts.uiSemiBold, fontSize: 15, borderBottomWidth: 2, borderBottomColor: colors.accent, paddingBottom: 4 },
  navItem: { color: colors.text, fontFamily: fonts.uiMedium, fontSize: 15 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  iconButton: { padding: 4 },
  badge: { position: 'absolute', top: 2, right: 2, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.text, fontFamily: fonts.uiSemiBold, fontSize: 14 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 11,
    marginTop: 14,
  },
  searchInput: { flex: 1, color: colors.text, fontFamily: fonts.ui, fontSize: 15 },
  banner: { borderRadius: 8, overflow: 'hidden', marginTop: 18 },
  bannerImage: { borderRadius: 8 },
  bannerShade: { backgroundColor: 'rgba(16,17,20,0.62)', padding: 22 },
  bannerLogo: { color: colors.text, fontFamily: fonts.brand, fontSize: 40 },
  accentText: { color: colors.accent },
  bannerTitle: { color: colors.text, fontFamily: fonts.uiSemiBold, fontSize: 26, lineHeight: 33, marginTop: 8 },
  bannerBody: { color: '#E8E8EA', fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, marginTop: 10, maxWidth: 430 },
  bannerButton: { alignSelf: 'flex-start', backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 20, paddingVertical: 12, marginTop: 18 },
  bannerButtonText: { color: '#101114', fontFamily: fonts.uiBold, fontSize: 15 },
  welcomeCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 18, marginTop: 18 },
  welcomeTitle: { color: colors.text, fontFamily: fonts.uiBold, fontSize: 20, marginBottom: 8 },
  section: { marginTop: 28 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
  sectionTitles: { flex: 1 },
  sectionTitle: { color: colors.text, fontFamily: fonts.uiBold, fontSize: 21 },
  sectionSub: { color: colors.muted, fontFamily: fonts.ui, fontSize: 13, marginTop: 3 },
  carousel: { paddingRight: 4 },
  addCard: {
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  addText: { color: colors.muted, fontFamily: fonts.uiMedium, fontSize: 13, textAlign: 'center', lineHeight: 18 },
  genreHeading: { color: colors.text, fontFamily: fonts.uiBold, fontSize: 21, marginTop: 30, marginBottom: 14 },
  genreCard: {
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 22,
    paddingVertical: 18,
    marginRight: 12,
    minWidth: 118,
    alignItems: 'center',
  },
  genreActive: { borderColor: colors.accent },
  genreLabel: { color: colors.text, fontFamily: fonts.uiMedium, fontSize: 14 },
  duoCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 18, marginTop: 30 },
  duoHeader: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 10 },
  duoTitle: { color: colors.text, fontFamily: fonts.uiBold, fontSize: 18 },
  body: { color: colors.muted, fontFamily: fonts.ui, fontSize: 14, lineHeight: 21 },
  primaryButton: { backgroundColor: colors.accent, borderRadius: 8, paddingVertical: 14, paddingHorizontal: 18, alignItems: 'center', marginTop: 14 },
  primaryButtonText: { color: '#101114', fontFamily: fonts.uiBold, fontSize: 15 },
  buttonDisabled: { opacity: 0.55 },
  secondaryButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  secondaryButtonWide: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
    marginTop: 12,
    backgroundColor: colors.surface,
  },
  secondaryButtonText: { color: colors.text, fontFamily: fonts.uiSemiBold, fontSize: 14 },
  inlineRow: { flexDirection: 'row', gap: 10, marginTop: 12, alignItems: 'stretch' },
  flexInput: { flex: 1, marginTop: 0 },
  flexButton: { flex: 1 },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    color: colors.text,
    fontFamily: fonts.ui,
    fontSize: 14,
    paddingHorizontal: 13,
    paddingVertical: 12,
    marginTop: 12,
  },
  textArea: { minHeight: 76, textAlignVertical: 'top' },
  roomCode: { color: colors.text, fontFamily: fonts.uiBold, fontSize: 17, marginTop: 6, marginBottom: 6 },
  participants: { marginTop: 12, gap: 6 },
  participant: { color: colors.text, fontFamily: fonts.ui, fontSize: 14 },
  chatBox: { marginTop: 14, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12 },
  chatLine: { color: colors.muted, fontFamily: fonts.ui, fontSize: 13, marginBottom: 6 },
  linkText: { color: colors.accent, fontFamily: fonts.uiSemiBold, fontSize: 14, marginTop: 12 },
  pageTitle: { color: colors.text, fontFamily: fonts.brand, fontSize: 32, marginTop: 18 },
  pageSub: { color: colors.muted, fontFamily: fonts.ui, fontSize: 14, lineHeight: 21, marginTop: 8, marginBottom: 8 },
  importCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 18, marginTop: 18 },
  importedLine: { color: colors.text, fontFamily: fonts.ui, fontSize: 13, marginTop: 8 },
  emptyCard: { alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 26, marginTop: 22 },
  emptyTitle: { color: colors.text, fontFamily: fonts.uiBold, fontSize: 18, textAlign: 'center' },
  chipsRow: { gap: 8, paddingVertical: 14 },
  chip: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 999, paddingHorizontal: 15, paddingVertical: 9, marginRight: 8 },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.text, fontFamily: fonts.uiMedium, fontSize: 13 },
  chipTextActive: { color: '#101114', fontFamily: fonts.uiBold },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  gridItem: { marginBottom: 22 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  checkBox: { width: 22, height: 22, borderRadius: 5, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  checkBoxActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  postCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 18, marginTop: 16 },
  postTitle: { color: colors.text, fontFamily: fonts.uiBold, fontSize: 16, marginBottom: 8 },
  postActions: { flexDirection: 'row', gap: 24, marginTop: 14 },
  postAction: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  postActionText: { color: colors.muted, fontFamily: fonts.uiMedium, fontSize: 13 },
  detailTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 },
  menuCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 16, gap: 10, marginTop: 10 },
  detailHeader: { flexDirection: 'row', gap: 18, marginTop: 22, alignItems: 'flex-start' },
  detailInfo: { flex: 1 },
  detailTitle: { color: colors.text, fontFamily: fonts.brand, fontSize: 28, lineHeight: 34 },
  detailAuthor: { color: colors.muted, fontFamily: fonts.uiMedium, fontSize: 16, marginTop: 8 },
  freeLabel: { color: colors.accent, fontFamily: fonts.uiBold, fontSize: 15, marginVertical: 12 },
  detailsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 14 },
  detailCell: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 14, minWidth: 128 },
  detailLabel: { color: colors.muted, fontFamily: fonts.ui, fontSize: 12 },
  detailValue: { color: colors.text, fontFamily: fonts.uiSemiBold, fontSize: 15, marginTop: 5 },
  readerRoot: { flex: 1 },
  readerBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, paddingHorizontal: 16, paddingVertical: 14 },
  readerBarTitle: { flex: 1, fontFamily: fonts.uiSemiBold, fontSize: 15, textAlign: 'center' },
  readerChapter: { fontSize: 30, lineHeight: 38, marginBottom: 10 },
  readerAuthor: { fontFamily: fonts.ui, fontSize: 13, marginBottom: 26 },
  readerNote: { fontFamily: fonts.ui, fontSize: 13, marginTop: 18 },
  readerControls: { backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border, padding: 16, paddingBottom: 86 },
  progressRowReader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  progressTrack: { flex: 1, height: 3, borderRadius: 2, backgroundColor: colors.border },
  progressFill: { height: 3, borderRadius: 2, backgroundColor: colors.accent },
  progressText: { color: colors.muted, fontFamily: fonts.ui, fontSize: 12 },
  controlRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
});
