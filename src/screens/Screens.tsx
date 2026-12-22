import React, { useEffect, useState } from 'react';
import { addPost, currentUser, listPosts, login, logout, register, type CommunityPost, type User } from '../services/auth';
import { FlatList, ImageBackground, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { books, type Book } from '../data/books';
import { BookCard } from '../components/BookCard';

export function HomeScreen({ onOpenBook, onGoAccount }: { onOpenBook: (book: Book) => void; onGoAccount: () => void }) {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => { currentUser().then(setUser); }, []);
  const shelf = (name: string) => books.filter((b) => b.shelf === name);
  const Row = ({ title, subtitle, data }: { title: string; subtitle?: string; data: Book[] }) => (
    <View>
      <Text style={styles.rowTitle}>{title}</Text>
      {!!subtitle && <Text style={styles.rowSub}>{subtitle}</Text>}
      <View style={styles.divider} />
      <FlatList horizontal data={data} keyExtractor={(item) => item.id}
        renderItem={({ item }) => <BookCard book={item} onPress={() => onOpenBook(item)} />}
        showsHorizontalScrollIndicator={false} />
      <Text style={styles.seeAll}>Ver tudo <Text style={styles.seeAllArrow}>›</Text></Text>
    </View>
  );
  return (
    <ScrollView style={styles.page}>
      <View style={styles.topRow}>
        <Text style={styles.brand}>AURA <Text style={styles.brandSub}>Livros</Text></Text>
        <Text style={styles.navActive}>Início</Text>
        <Text style={styles.navItem}>Biblioteca</Text>
        <Text style={styles.navItem}>Loja</Text>
        <Text style={styles.navItem}>AURA+</Text>
        <Text style={styles.bell}>🔔</Text>
        <View style={styles.profileAvatar}><Text style={styles.profileInitial}>{user ? user.name.charAt(0).toUpperCase() : 'A'}</Text></View>
      </View>
      <View style={styles.search}><Text style={styles.searchText}>⌕  Pesquisar livros, autores ou gêneros</Text></View>
      {!user && (
        <View style={styles.helloCard}>
          <Text style={styles.helloTitle}>Bem-vindo à AURA</Text>
          <Text style={styles.body}>Crie sua conta grátis pra ler 91 livros, entrar na comunidade e ler em dupla.</Text>
          <Pressable style={styles.orangeButton} onPress={onGoAccount}><Text style={styles.orangeButtonText}>Criar minha conta</Text></Pressable>
        </View>
      )}
      <Text style={styles.serifHeading}>📖 Da sua biblioteca</Text>
      <FlatList horizontal data={books.slice(0, 2)} keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <View>
            <BookCard book={item} onPress={() => onOpenBook(item)} />
            <View style={styles.progressTrack}><View style={[styles.progressFill, { width: index === 0 ? '20%' : '1%' }]} /></View>
            <Text style={styles.progressText}>{index === 0 ? '20%' : '1%'}</Text>
          </View>
        )} showsHorizontalScrollIndicator={false} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}>
        {['AURA+ grátis', 'Romance', 'Suspense', 'Aventura', 'Poesia', 'Filosofia', 'Infantil'].map((chip, i) => (
          <View key={chip} style={[styles.categoryChip, i === 0 && styles.chipOrange]}>
            <Text style={styles.categoryChipText}>{chip}</Text>
          </View>
        ))}
      </ScrollView>
      <ImageBackground source={{ uri: 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=1200' }} style={styles.banner} imageStyle={styles.bannerImage}>
        <View style={styles.bannerShade}>
          <Text style={styles.bannerLogo}>AURA<Text style={styles.logoOrange}>+</Text></Text>
          <Text style={styles.bannerTitle}>91 livros grátis{'\n'}para ler quando quiser</Text>
          <Text style={styles.body}>Romances, clássicos, poesia, filosofia{'\n'}e muito mais. Tudo em um só lugar.</Text>
          <Pressable style={styles.orangeButton}><Text style={styles.orangeButtonText}>Ler grátis agora</Text></Pressable>
          <Text style={styles.dots}>● <Text style={styles.dotsOff}>● ● ●</Text></Text>
        </View>
      </ImageBackground>
      <View style={styles.addCard}><Text style={styles.addIcon}>📖</Text><Text style={styles.addText}>Adicionar{'\n'}livros</Text></View>
      <Row title="Recomendado para você" subtitle="Com base nas suas leituras recentes" data={shelf('Romance')} />
      <Text style={styles.rowTitle}>Explore por gênero</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}>
        {[['♡','Romance'],['🎩','Clássicos'],['🪶','Poesia'],['🧠','Filosofia'],['⛰','Aventura'],['▦','Ver todos']].map(([icon, label], i) => (
          <View key={label} style={[styles.genreCard, i === 0 && styles.genreActive]}>
            <Text style={styles.genreIcon}>{icon}</Text>
            <Text style={styles.genreLabel}>{label}</Text>
          </View>
        ))}
      </ScrollView>
      <Row title="Outros similares aos seus livros recentes" subtitle="Baseado na sua atividade na AURA" data={shelf('Suspense')} />
      <Row title="Mais de Machado de Assis" subtitle="Clássicos brasileiros grátis" data={books.filter((b) => b.author === 'Machado de Assis')} />
      <Row title="Aventura para ler a dois" data={shelf('Aventura')} />
      <Row title="Poesia e filosofia" data={[...shelf('Poesia'), ...shelf('Filosofia')]} />
      <Text style={styles.serifHeading}>Ler em dupla</Text>
      <View style={styles.roomCard}>
        <Text style={styles.roomTitle}>Sua primeira leitura em dupla</Text>
        <Text style={styles.body}>Você cria a sala, envia o PDF e passa o código pra sua dupla. A página só vira quando todo mundo apertar “terminei”.</Text>
        <Pressable style={styles.blueButton}><Text style={styles.blueButtonText}>Criar sala de leitura</Text></Pressable>
      </View>
    </ScrollView>
  );
}

export function StoreScreen({ onOpenBook }: { onOpenBook: (book: Book) => void }) {
  const [query, setQuery] = useState('');
  const visible = books.filter((book) => `${book.title} ${book.author}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <ScrollView style={styles.page}>
      <Text style={styles.title}>Loja AURA</Text>
      <TextInput style={styles.input} value={query} onChangeText={setQuery} placeholder="Buscar livro ou autor" placeholderTextColor="#777" />
      {visible.map((book) => (
        <BookCard key={book.id} book={book} onPress={() => onOpenBook(book)} />
      ))}
    </ScrollView>
  );
}

export function BookScreen({ book, onBack }: { book: Book; onBack: () => void }) {
  return (
    <ScrollView style={styles.page}>
      <Pressable onPress={onBack}><Text style={styles.link}>Voltar</Text></Pressable>
      <Text style={styles.bookTitle}>{book.title.toUpperCase()}</Text>
      <Text style={styles.author}>{book.author}</Text>
      <Text style={styles.price}>{book.free ? 'Grátis' : `R$ ${book.price.toFixed(2).replace('.', ',')}`}</Text>
      <Pressable style={styles.buy}><Text style={styles.buyText}>{book.free ? 'Ler agora' : 'Comprar na AURA'}</Text></Pressable>
      <Text style={styles.heading}>Detalhes do livro</Text>
      <Text style={styles.body}>{book.pages} páginas · {book.language} · {book.shelf}</Text>
      <Text style={styles.heading}>Visão geral</Text>
      <Text style={styles.body}>{book.synopsis}</Text>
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
  useEffect(() => { currentUser().then(setUser); listPosts().then(setPosts); }, []);
  async function publish() {
    if (!user) { setMessage('Crie sua conta ou faça login pra compartilhar com a comunidade.'); return; }
    if (!title.trim() || !text.trim()) { setMessage('Preenche o título e a descrição do livro.'); return; }
    if (!rights) { setMessage('Confirma que o livro é seu ou de domínio público pra compartilhar o PDF.'); return; }
    const post: CommunityPost = { id: String(Date.now()), authorName: user.name, title: title.trim(), text: text.trim() };
    await addPost(post);
    setPosts([post, ...posts]);
    setTitle(''); setText(''); setRights(false);
    setMessage('Compartilhado com a comunidade. Obrigado por fazer a AURA crescer!');
  }
  return (
    <ScrollView style={styles.page}>
      <Text style={styles.title}>Comunidade</Text>
      <Text style={styles.body}>Indique livros, compartilhe o seu livro em PDF pra comunidade ler, siga leitores e autores e descubra o que o Brasil está lendo.</Text>
      <Text style={styles.heading}>Compartilhar um livro</Text>
      <TextInput style={styles.input} value={title} onChangeText={setTitle} placeholder="Título do livro" placeholderTextColor="#777" />
      <TextInput style={styles.input} value={text} onChangeText={setText} placeholder="Do que o livro fala? Quantas páginas?" placeholderTextColor="#777" multiline />
      <Pressable onPress={() => setRights(!rights)}>
        <Text style={styles.body}>{rights ? '☑' : '☐'} O livro é meu ou de domínio público e posso compartilhar o PDF</Text>
      </Pressable>
      {!!message && <Text style={styles.link}>{message}</Text>}
      <Pressable style={styles.buy} onPress={publish}><Text style={styles.buyText}>Compartilhar com a comunidade</Text></Pressable>
      {posts.map((post) => (
        <View key={post.id} style={styles.post}>
          <Text style={styles.postTitle}>{post.authorName} compartilhou: {post.title}</Text>
          <Text style={styles.body}>{post.text}</Text>
          <Text style={styles.link}>Ler · Curtir · Comentar · Seguir</Text>
        </View>
      ))}
      {[
        ['Marina indicou Dom Casmurro', '“Traiu ou não traiu? Lendo em dupla a discussão fica melhor ainda.”'],
        ['Rafael indicou O Cão dos Baskerville', '“O final me pegou de um jeito que precisei comentar na hora.”'],
      ].map(([t, text2]) => (
        <View key={t} style={styles.post}>
          <Text style={styles.postTitle}>{t}</Text>
          <Text style={styles.body}>{text2}</Text>
          <Text style={styles.link}>Curtir · Comentar · Seguir</Text>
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
  useEffect(() => { currentUser().then(setUser); }, []);
  async function submit() {
    try {
      const logged = mode === 'register' ? await register(name, email, password, role) : await login(email, password);
      setUser(logged);
      setMessage('');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não deu certo. Tenta de novo.');
    }
  }
  if (user) {
    return (
      <ScrollView style={styles.page}>
        <Text style={styles.title}>Olá, {user.name}</Text>
        <Text style={styles.body}>{user.email} · {user.role === 'author' ? 'Autor na AURA' : 'Leitor na AURA'}</Text>
        <Text style={styles.heading}>Segurança da conta</Text>
        <Text style={styles.body}>Verificação em dois fatores, aparelhos conectados e histórico de atividades.</Text>
        <TextInput style={styles.input} value={code} onChangeText={setCode} placeholder="Código do autenticador (2FA)" placeholderTextColor="#777" keyboardType="number-pad" />
        <Pressable style={styles.buy}><Text style={styles.buyText}>Ativar verificação em dois fatores</Text></Pressable>
        <Text style={styles.heading}>Publicar meu livro</Text>
        <Text style={styles.body}>Compartilhe seu livro com a comunidade na aba Comunidade, com capa, descrição, páginas e PDF.</Text>
        <Pressable style={styles.secondary} onPress={async () => { await logout(); setUser(null); }}>
          <Text style={styles.secondaryText}>Sair da conta</Text>
        </Pressable>
      </ScrollView>
    );
  }
  return (
    <ScrollView style={styles.page}>
      <Text style={styles.title}>{mode === 'register' ? 'Criar conta na AURA' : 'Entrar na AURA'}</Text>
      <Text style={styles.body}>Conta própria de leitor ou autor. Depois do cadastro, seu nome aparece no app e sua biblioteca fica salva.</Text>
      {mode === 'register' && (
        <>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Seu nome" placeholderTextColor="#777" />
          <View style={{ flexDirection: 'row', marginBottom: 12 }}>
            <Pressable style={[styles.chip, role === 'reader' && styles.chipOrange]} onPress={() => setRole('reader')}><Text style={styles.chipText}>Leitor</Text></Pressable>
            <Pressable style={[styles.chip, role === 'author' && styles.chipOrange]} onPress={() => setRole('author')}><Text style={styles.chipText}>Autor</Text></Pressable>
          </View>
        </>
      )}
      <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="E-mail" placeholderTextColor="#777" autoCapitalize="none" keyboardType="email-address" />
      <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholder="Senha" placeholderTextColor="#777" secureTextEntry />
      {!!message && <Text style={styles.link}>{message}</Text>}
      <Pressable style={styles.buy} onPress={submit}><Text style={styles.buyText}>{mode === 'register' ? 'Criar minha conta' : 'Entrar'}</Text></Pressable>
      <Pressable style={styles.secondary} onPress={() => setMode(mode === 'register' ? 'login' : 'register')}>
        <Text style={styles.secondaryText}>{mode === 'register' ? 'Já tenho conta' : 'Criar conta nova'}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#0B0B10', padding: 20 },
  logo: { color: '#FFFFFF', fontSize: 54, fontWeight: '900', letterSpacing: 3, fontFamily: 'serif' },
  subtitle: { color: '#9AA0B4', marginBottom: 24 },
  title: { color: '#FFFFFF', fontSize: 30, fontWeight: '900', marginBottom: 14 },
  heading: { color: '#FFFFFF', fontSize: 22, fontWeight: '800', marginTop: 26, marginBottom: 12 },
  body: { color: '#C9CDD8', lineHeight: 22 },
  input: { backgroundColor: '#171722', color: '#FFFFFF', borderRadius: 12, padding: 14, marginBottom: 12 },
  link: { color: '#F5C518', fontWeight: '800', marginBottom: 16 },
  bookTitle: { color: '#FFFFFF', fontSize: 32, fontWeight: '900' },
  author: { color: '#5EA8FF', fontSize: 18, marginTop: 8 },
  price: { color: '#FF4D4D', fontSize: 24, fontWeight: '900', marginVertical: 18 },
  buy: { backgroundColor: '#FF8A00', borderRadius: 12, padding: 16, alignItems: 'center', marginVertical: 12 },
  buyText: { color: '#111111', fontWeight: '900', fontSize: 16 },
  secondary: { borderColor: '#2A2A3A', borderWidth: 1, borderRadius: 12, padding: 16, alignItems: 'center' },
  secondaryText: { color: '#FFFFFF', fontWeight: '700' },

  heroRow: { flexDirection: 'row', alignItems: 'center', marginTop: 18 },
  avatar: { width: 86, height: 86, borderRadius: 43, backgroundColor: '#FFF7ED', borderWidth: 3, borderColor: '#FF8A00', alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  avatarEmoji: { fontSize: 44 },
  heroText: { flex: 1 },
  logoOrange: { color: '#FF8A00' },
  heroTitle: { color: '#FFFFFF', fontWeight: '800', fontSize: 17 },
  heroSub: { color: '#C9CDD8', fontStyle: 'italic', marginTop: 4, lineHeight: 20 },
  search: { backgroundColor: '#171722', borderRadius: 999, padding: 16, marginVertical: 22, borderWidth: 1, borderColor: '#2A2A3A' },
  searchText: { color: '#9AA0B4', fontSize: 16 },
  helloCard: { backgroundColor: '#101827', borderRadius: 22, padding: 20, borderWidth: 1, borderColor: '#1F2A3D' },
  helloTitle: { color: '#FFFFFF', fontSize: 24, fontWeight: '900', marginBottom: 10 },
  orangeButton: { backgroundColor: '#FF8A00', borderRadius: 999, padding: 17, alignItems: 'center', marginTop: 18 },
  orangeButtonText: { color: '#111111', fontWeight: '900', fontSize: 17 },
  outlineButton: { borderRadius: 999, padding: 17, alignItems: 'center', marginTop: 12, borderWidth: 1, borderColor: '#8A93A6' },
  outlineButtonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 17 },
  serifHeading: { color: '#FFFFFF', fontSize: 30, fontWeight: '900', marginTop: 30, marginBottom: 14, fontFamily: 'serif' },
  roomCard: { backgroundColor: '#14141C', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#2A2A3A' },
  roomTitle: { color: '#FFFFFF', fontSize: 26, fontWeight: '900', fontFamily: 'serif', marginBottom: 10 },
  blueButton: { backgroundColor: '#2196F3', borderRadius: 999, paddingVertical: 15, paddingHorizontal: 22, alignSelf: 'flex-start', marginTop: 16 },
  blueButtonText: { color: '#FFFFFF', fontWeight: '900', fontSize: 16 },
  chips: { marginTop: 22 },
  chip: { backgroundColor: '#171722', borderRadius: 16, paddingVertical: 22, paddingHorizontal: 26, marginRight: 12, borderWidth: 1, borderColor: '#2A2A3A' },
  chipGreen: { backgroundColor: '#047857' },
  chipOrange: { backgroundColor: '#FF8A00' },
  chipText: { color: '#FFFFFF', fontWeight: '900', fontSize: 18 },
  storeLink: { color: '#38BDF8', fontWeight: '700', fontSize: 16, marginTop: 22 },

  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 },
  topTitle: { color: '#FFFFFF', fontSize: 30, fontWeight: '900', fontFamily: 'serif' },
  bell: { fontSize: 22 },
  badge: { color: '#38BDF8', fontWeight: '900', fontSize: 14 },
  progressTrack: { height: 4, backgroundColor: '#2A2A3A', borderRadius: 2, marginTop: 8, width: 150 },
  progressFill: { height: 4, backgroundColor: '#FF8A00', borderRadius: 2 },
  progressText: { color: '#9AA0B4', alignSelf: 'flex-end', marginTop: 4, width: 150, textAlign: 'right' },
  categoryChip: { backgroundColor: '#171722', borderRadius: 14, paddingVertical: 20, paddingHorizontal: 24, marginRight: 12, borderWidth: 1, borderColor: '#2A2A3A' },
  categoryChipText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
  banner: { backgroundColor: '#0F1B2D', borderRadius: 20, padding: 22, marginTop: 24 },
  bannerLogo: { color: '#FF8A00', fontSize: 38, fontWeight: '900' },
  bannerTitle: { color: '#FFFFFF', fontSize: 24, fontWeight: '900', marginVertical: 8 },
  bannerButton: { backgroundColor: '#FFFFFF', borderRadius: 999, paddingVertical: 14, paddingHorizontal: 22, alignSelf: 'flex-start', marginTop: 16 },
  bannerButtonText: { color: '#111111', fontWeight: '800', fontSize: 16 },
  rowTitle: { color: '#FFFFFF', fontSize: 21, fontWeight: '800', marginTop: 30 },
  rowSub: { color: '#9AA0B4', fontStyle: 'italic', marginTop: 4 },
  divider: { height: 1, backgroundColor: '#2A2A3A', marginVertical: 14 },
  seeAll: { color: '#38BDF8', fontWeight: '700', fontSize: 16, marginTop: 14 },
  seeAllArrow: { color: '#38BDF8' },

  brand: { color: '#FFFFFF', fontSize: 26, fontWeight: '900', fontFamily: 'serif' },
  brandSub: { fontSize: 16, fontWeight: '400', fontFamily: 'sans-serif' },
  navActive: { color: '#FF8A00', fontWeight: '900', borderBottomWidth: 3, borderBottomColor: '#FF8A00', paddingBottom: 4 },
  navItem: { color: '#E5E7EB', fontWeight: '600' },
  profileAvatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#1F2937', borderWidth: 2, borderColor: '#F5C518', alignItems: 'center', justifyContent: 'center' },
  profileInitial: { color: '#FFFFFF', fontWeight: '900' },
  bannerImage: { borderRadius: 20 },
  bannerShade: { backgroundColor: 'rgba(5,5,10,0.55)', borderRadius: 20, padding: 4 },
  dots: { color: '#FF8A00', marginTop: 14, fontSize: 10 },
  dotsOff: { color: '#6B7280' },
  addCard: { width: 150, height: 210, borderRadius: 14, borderWidth: 1, borderColor: '#2A2A3A', backgroundColor: '#101018', alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  addIcon: { fontSize: 34 },
  addText: { color: '#E5E7EB', textAlign: 'center', marginTop: 10, lineHeight: 20 },
  genreCard: { width: 118, borderRadius: 16, backgroundColor: '#171722', borderWidth: 1, borderColor: '#2A2A3A', paddingVertical: 18, alignItems: 'center', marginRight: 12 },
  genreActive: { backgroundColor: '#3B1226', borderColor: '#7F1D4D' },
  genreIcon: { fontSize: 24, color: '#FFFFFF' },
  genreLabel: { color: '#E5E7EB', marginTop: 8, fontWeight: '600' },
  post: { backgroundColor: '#171722', borderRadius: 16, padding: 16, marginTop: 18 },
  postTitle: { color: '#FFFFFF', fontWeight: '800', marginBottom: 8 },
});

export const shelves = ['Mais lidos', 'Romance', 'Suspense', 'Clássicos grátis', 'Fantasia', 'Autoajuda'];
