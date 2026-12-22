import React, { useEffect, useState } from 'react';
import { addPost, currentUser, listPosts, login, logout, register, type CommunityPost, type User } from '../services/auth';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { books, type Book } from '../data/books';
import { BookCard } from '../components/BookCard';

export function HomeScreen({ onOpenBook, onGoAccount }: { onOpenBook: (book: Book) => void; onGoAccount: () => void }) {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => { currentUser().then(setUser); }, []);
  return (
    <ScrollView style={styles.page}>
      <View style={styles.heroRow}>
        <View style={styles.avatar}><Text style={styles.avatarEmoji}>👩🏽‍🏫</Text></View>
        <View style={styles.heroText}>
          <Text style={styles.logo}><Text style={styles.logoOrange}>A</Text>URA<Text style={styles.logoOrange}>.</Text></Text>
          <Text style={styles.heroTitle}>O leitor brasileiro pra ler em dupla</Text>
          <Text style={styles.heroSub}>sua leitura, sua aura — página a página com quem você ama</Text>
        </View>
      </View>
      <View style={styles.search}><Text style={styles.searchText}>⌕  Pesquisar livros na AURA</Text></View>
      <View style={styles.helloCard}>
        {user ? (
          <>
            <Text style={styles.helloTitle}>Olá, {user.name.split(' ')[0]}</Text>
            <Text style={styles.body}>91 livros grátis pra ler aqui dentro, comunidade pra indicar e compartilhar, e leitura em dupla com quem você ama.</Text>
            <Pressable style={styles.orangeButton}><Text style={styles.orangeButtonText}>Ver os livros grátis</Text></Pressable>
            <Pressable style={styles.outlineButton}><Text style={styles.outlineButtonText}>Minha biblioteca</Text></Pressable>
          </>
        ) : (
          <>
            <Text style={styles.helloTitle}>Bem-vindo à AURA</Text>
            <Text style={styles.body}>Crie sua conta grátis pra ler 91 livros, entrar na comunidade, compartilhar seus livros e ler em dupla.</Text>
            <Pressable style={styles.orangeButton} onPress={onGoAccount}><Text style={styles.orangeButtonText}>Criar minha conta</Text></Pressable>
            <Pressable style={styles.outlineButton} onPress={onGoAccount}><Text style={styles.outlineButtonText}>Já tenho conta</Text></Pressable>
          </>
        )}
      </View>
      <Text style={styles.serifHeading}>Da sua biblioteca</Text>
      <View style={styles.roomCard}>
        <Text style={styles.roomTitle}>Sua primeira leitura em dupla</Text>
        <Text style={styles.body}>Você cria a sala, envia o PDF do livro e passa o código pra sua dupla. A página só vira quando todo mundo apertar “terminei” — igual lobby de jogo.</Text>
        <Pressable style={styles.blueButton}><Text style={styles.blueButtonText}>Criar sala de leitura</Text></Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}>
        <View style={[styles.chip, styles.chipGreen]}><Text style={styles.chipText}>Grátis · 91</Text></View>
        <View style={[styles.chip, styles.chipOrange]}><Text style={styles.chipText}>Lançamentos</Text></View>
        <View style={styles.chip}><Text style={styles.chipText}>Romance</Text></View>
        <View style={styles.chip}><Text style={styles.chipText}>Suspense</Text></View>
      </ScrollView>
      <Text style={styles.storeLink}>Ver todos os 91 livros grátis  ›</Text>
      <Text style={styles.serifHeading}>Romance para ler a dois</Text>
      <FlatList horizontal data={books.filter((b) => b.shelf === 'Romance')} keyExtractor={(item) => item.id}
        renderItem={({ item }) => <BookCard book={item} onPress={() => onOpenBook(item)} />} showsHorizontalScrollIndicator={false} />
      {['Suspense','Aventura','Poesia','Filosofia','Infantil'].map((shelf) => (
        <View key={shelf}>
          <Text style={styles.serifHeading}>{shelf}</Text>
          <FlatList horizontal data={books.filter((b) => b.shelf === shelf)} keyExtractor={(item) => item.id}
            renderItem={({ item }) => <BookCard book={item} onPress={() => onOpenBook(item)} />} showsHorizontalScrollIndicator={false} />
        </View>
      ))}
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
  post: { backgroundColor: '#171722', borderRadius: 16, padding: 16, marginTop: 18 },
  postTitle: { color: '#FFFFFF', fontWeight: '800', marginBottom: 8 },
});

export const shelves = ['Mais lidos', 'Romance', 'Suspense', 'Clássicos grátis', 'Fantasia', 'Autoajuda'];
