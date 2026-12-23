import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { Book } from '../data/books';
import { colors, fonts } from '../theme';

// Capas reais via Open Library (busca por título/autor, imagem da edição).
// Cache em memória para não repetir a busca ao rolar os carrosséis.
const coverCache = new Map<string, string | null>();

async function fetchCover(book: Book): Promise<string | null> {
  const key = book.id;
  if (coverCache.has(key)) return coverCache.get(key) ?? null;
  try {
    const query = encodeURIComponent(`${book.title} ${book.author}`);
    const response = await fetch(`https://openlibrary.org/search.json?q=${query}&limit=5&fields=cover_i,title`);
    const data = await response.json();
    const docs: { cover_i?: number }[] = data?.docs ?? [];
    const withCover = docs.find((doc) => doc.cover_i);
    const url = withCover?.cover_i ? `https://covers.openlibrary.org/b/id/${withCover.cover_i}-M.jpg` : null;
    coverCache.set(key, url);
    return url;
  } catch {
    coverCache.set(key, null);
    return null;
  }
}

export function useCoverWidth() {
  const { width } = useWindowDimensions();
  const content = Math.min(width, 1200);
  if (content >= 1024) return 148;
  if (content >= 768) return 132;
  // Celular: ~3 capas por linha, margens de 16px e espaçamento de 12px.
  return Math.floor((content - 32 - 24) / 3);
}

export function BookCover({ book, width }: { book: Book; width: number }) {
  const [uri, setUri] = useState<string | null | undefined>(book.coverUri ?? coverCache.get(book.id));
  const height = Math.round((width * 3) / 2);
  useEffect(() => {
    let alive = true;
    if (uri === undefined) {
      fetchCover(book).then((url) => {
        if (alive) setUri(url);
      });
    }
    return () => {
      alive = false;
    };
  }, [book, uri]);

  if (uri === undefined) {
    return <View style={[styles.skeleton, { width, height }]} accessibilityLabel={`Carregando capa de ${book.title}`} />;
  }
  if (!uri) {
    // Fallback editorial discreto quando a Open Library não tem a capa.
    return (
      <View style={[styles.fallback, { width, height, backgroundColor: book.color }]}>
        <Text style={styles.fallbackAuthor} numberOfLines={2}>{book.author.toUpperCase()}</Text>
        <Text style={styles.fallbackTitle} numberOfLines={5}>{book.title}</Text>
        <Text style={styles.fallbackMark}>AURA</Text>
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={[styles.cover, { width, height }]}
      resizeMode="cover"
      accessibilityLabel={`Capa de ${book.title}, de ${book.author}`}
      onError={() => setUri(null)}
    />
  );
}

export function BookCard({
  book,
  onPress,
  progress,
  showMeta = true,
}: {
  book: Book;
  onPress: () => void;
  progress?: number;
  showMeta?: boolean;
}) {
  const width = useCoverWidth();
  return (
    <Pressable style={[styles.card, { width }]} onPress={onPress} accessibilityRole="button">
      <BookCover book={book} width={width} />
      {progress !== undefined && (
        <View style={styles.progressRow}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.min(100, Math.max(0, progress))}%` }]} />
          </View>
          <Text style={styles.progressText}>{progress}%</Text>
        </View>
      )}
      {showMeta && (
        <>
          <Text style={styles.title} numberOfLines={2}>{book.title}</Text>
          <Text style={styles.author} numberOfLines={1}>{book.author}</Text>
          <Text style={styles.free}>Grátis</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { marginRight: 12 },
  cover: { borderRadius: 4, backgroundColor: colors.surface },
  skeleton: { borderRadius: 4, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border },
  fallback: {
    borderRadius: 4,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    justifyContent: 'space-between',
  },
  fallbackAuthor: { color: '#E8DFD2', fontFamily: fonts.uiSemiBold, fontSize: 9, letterSpacing: 1 },
  fallbackTitle: { color: '#F5F3EF', fontFamily: fonts.brand, fontSize: 15, lineHeight: 19 },
  fallbackMark: { color: colors.accent, fontFamily: fonts.brand, fontSize: 11, letterSpacing: 2 },
  title: { color: colors.text, fontFamily: fonts.uiSemiBold, fontSize: 13, lineHeight: 17, marginTop: 8 },
  author: { color: colors.muted, fontFamily: fonts.ui, fontSize: 12, marginTop: 2 },
  free: { color: colors.accent, fontFamily: fonts.uiSemiBold, fontSize: 12, marginTop: 3 },
  progressRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6, gap: 6 },
  progressTrack: { flex: 1, height: 3, borderRadius: 2, backgroundColor: colors.border },
  progressFill: { height: 3, borderRadius: 2, backgroundColor: colors.accent },
  progressText: { color: colors.muted, fontFamily: fonts.ui, fontSize: 11 },
});
