import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Book } from '../data/books';

export function BookCard({ book, onPress }: { book: Book; onPress: () => void }) {
  return (
    <Pressable style={styles.card} onPress={onPress}>
      <View style={[styles.cover, { backgroundColor: book.color }]}>
        <Text style={styles.coverTitle}>{book.title}</Text>
      </View>
      <Text style={styles.title}>{book.title}</Text>
      <Text style={styles.author}>{book.author}</Text>
      <Text style={styles.rating}>★ {book.rating}</Text>
      <Text style={styles.price}>{book.free ? 'Grátis' : `R$ ${book.price.toFixed(2).replace('.', ',')}`}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { width: 150, marginRight: 14 },
  cover: { height: 210, borderRadius: 10, backgroundColor: '#1D1D28', padding: 12, justifyContent: 'flex-end' },
  coverTitle: { color: '#F5C518', fontWeight: '800', fontSize: 18 },
  title: { color: '#FFFFFF', fontWeight: '700', marginTop: 8 },
  author: { color: '#9AA0B4', marginTop: 2 },
  rating: { color: '#F5C518', marginTop: 2 },
  price: { color: '#F5C518', fontWeight: '800', marginTop: 4 },
});
