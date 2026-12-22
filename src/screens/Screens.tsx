import React, { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { books, type Book } from '../data/books';
import { BookCard } from '../components/BookCard';

export function HomeScreen({ onOpenBook }: { onOpenBook: (book: Book) => void }) {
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
        <Text style={styles.helloTitle}>🛍  Olá, Nicolas</Text>
        <Text style={styles.body}>Publique e venda seus livros direto na AURA, e leia em dupla com quem você ama.</Text>
        <Pressable style={styles.orangeButton}><Text style={styles.orangeButtonText}>Ver a loja</Text></Pressable>
        <Pressable style={styles.outlineButton}><Text style={styles.outlineButtonText}>Minha biblioteca</Text></Pressable>
      </View>
      <Text style={styles.serifHeading}>Da sua biblioteca</Text>
      <View style={styles.roomCard}>
        <Text style={styles.roomTitle}>Sua primeira leitura em dupla</Text>
        <Text style={styles.body}>Você cria a sala, envia o PDF do livro e passa o código pra sua dupla. A página só vira quando todo mundo apertar “terminei” — igual lobby de jogo.</Text>
        <Pressable style={styles.blueButton}><Text style={styles.blueButtonText}>Criar sala de leitura</Text></Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}>
        <View style={[styles.chip, styles.chipGreen]}><Text style={styles.chipText}>Grátis · 16</Text></View>
        <View style={[styles.chip, styles.chipOrange]}><Text style={styles.chipText}>Lançamentos</Text></View>
        <View style={styles.chip}><Text style={styles.chipText}>Romance</Text></View>
        <View style={styles.chip}><Text style={styles.chipText}>Suspense</Text></View>
      </ScrollView>
      <Text style={styles.storeLink}>Ver a loja toda · 91 livros e crescendo todo dia  ›</Text>
      <Text style={styles.serifHeading}>Romance para ler a dois</Text>
      <FlatList horizontal data={books.filter((b) => b.shelf === 'Romance')} keyExtractor={(item) => item.id}
        renderItem={({ item }) => <BookCard book={item} onPress={() => onOpenBook(item)} />} showsHorizontalScrollIndicator={false} />
      {['Mais lidos','Suspense','Clássicos grátis','Fantasia'].map((shelf) => (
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
  return (
    <ScrollView style={styles.page}>
      <Text style={styles.title}>Comunidade</Text>
      <Text style={styles.body}>Indique livros, siga leitores e autores, comente e descubra o que o Brasil está lendo.</Text>
      {[
        ['Marina indicou Dom Casmurro', '“Traiu ou não traiu? Lendo em dupla a discussão fica melhor ainda.”'],
        ['Rafael indicou A paciente silenciosa', '“O final me pegou de um jeito que precisei comentar na hora.”'],
        ['Lana Tyler, autora na AURA', '“Publiquei direto aqui e vendo sem editora no meio.”'],
      ].map(([title, text]) => (
        <View key={title} style={styles.post}>
          <Text style={styles.postTitle}>{title}</Text>
          <Text style={styles.body}>{text}</Text>
          <Text style={styles.link}>Curtir · Comentar · Seguir</Text>
        </View>
      ))}
    </ScrollView>
  );
}

export function AccountScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  return (
    <ScrollView style={styles.page}>
      <Text style={styles.title}>Minha conta AURA</Text>
      <Text style={styles.body}>Conta própria de leitor ou autor, com verificação em dois fatores.</Text>
      <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="E-mail" placeholderTextColor="#777" autoCapitalize="none" />
      <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholder="Senha" placeholderTextColor="#777" secureTextEntry />
      <TextInput style={styles.input} value={code} onChangeText={setCode} placeholder="Código do autenticador (2FA)" placeholderTextColor="#777" keyboardType="number-pad" />
      <Pressable style={styles.buy}><Text style={styles.buyText}>Entrar</Text></Pressable>
      <Pressable style={styles.secondary}><Text style={styles.secondaryText}>Criar conta de leitor ou autor</Text></Pressable>
      <Text style={styles.heading}>Publicar meu livro</Text>
      <Text style={styles.body}>Autor publica e vende direto na AURA, com capa, preço, PDF e declaração de direitos.</Text>
      <Pressable style={styles.buy}><Text style={styles.buyText}>Publicar livro</Text></Pressable>
      <Text style={styles.heading}>Segurança da conta</Text>
      <Text style={styles.body}>Verificação em dois fatores, aparelhos conectados e histórico de atividades.</Text>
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
