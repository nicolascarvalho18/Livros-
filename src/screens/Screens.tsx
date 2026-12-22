import React, { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { books, type Book } from '../data/books';
import { BookCard } from '../components/BookCard';

export function HomeScreen({ onOpenBook }: { onOpenBook: (book: Book) => void }) {
  return (
    <ScrollView style={styles.page}>
      <Text style={styles.logo}>AURA</Text>
      <Text style={styles.subtitle}>O leitor brasileiro feito para ler junto.</Text>
      <Text style={styles.heading}>Mais lidos</Text>
      <FlatList
        horizontal
        data={books}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <BookCard book={item} onPress={() => onOpenBook(item)} />}
        showsHorizontalScrollIndicator={false}
      />
      {['Romance','Suspense','Clássicos grátis','Fantasia'].map((shelf) => (
        <View key={shelf}>
          <Text style={styles.heading}>{shelf}</Text>
          <FlatList horizontal data={books.filter((b) => b.shelf === shelf)} keyExtractor={(item) => item.id}
            renderItem={({ item }) => <BookCard book={item} onPress={() => onOpenBook(item)} />}
            showsHorizontalScrollIndicator={false} />
        </View>
      ))}
      <Text style={styles.heading}>Ler em dupla</Text>
      <Text style={styles.body}>Crie uma sala, envie seu PDF e a página só vira quando todo mundo apertar “terminei”.</Text>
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
  logo: { color: '#FFFFFF', fontSize: 42, fontWeight: '900', letterSpacing: 2 },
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
  post: { backgroundColor: '#171722', borderRadius: 16, padding: 16, marginTop: 18 },
  postTitle: { color: '#FFFFFF', fontWeight: '800', marginBottom: 8 },
});

export const shelves = ['Mais lidos', 'Romance', 'Suspense', 'Clássicos grátis', 'Fantasia', 'Autoajuda'];
