import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import type { Book } from './src/data/books';
import { AuraChat } from './src/components/AuraChat';
import { AccountScreen, BookScreen, CommunityScreen, HomeScreen, StoreScreen } from './src/screens/Screens';

type Tab = 'home' | 'library' | 'store' | 'community' | 'account';

const tabs: { id: Tab; label: string }[] = [
  { id: 'home', label: '⌂ Início' },
  { id: 'library', label: '▦ Biblioteca' },
  { id: 'store', label: '🛍 Loja' },
  { id: 'community', label: '👥 Comunidade' },
  { id: 'account', label: '☰ Mais' },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [book, setBook] = useState<Book | null>(null);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {book ? (
        <BookScreen book={book} onBack={() => setBook(null)} />
      ) : tab === 'store' ? (
        <StoreScreen onOpenBook={setBook} />
      ) : tab === 'community' ? (
        <CommunityScreen />
      ) : tab === 'account' ? (
        <AccountScreen />
      ) : (
        <HomeScreen onOpenBook={setBook} onGoAccount={() => setTab('account')} />
      )}
      <AuraChat />
      <View style={styles.tabBar}>
        {tabs.map((item) => (
          <Pressable
            key={item.id}
            style={styles.tab}
            onPress={() => {
              setBook(null);
              setTab(item.id);
            }}
          >
            <Text style={[styles.tabText, tab === item.id && styles.tabActive]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B0B10' },
  tabBar: { flexDirection: 'row', backgroundColor: '#111118', borderTopColor: '#23232F', borderTopWidth: 1, paddingVertical: 14 },
  tab: { flex: 1, alignItems: 'center' },
  tabText: { color: '#9AA0B4', fontWeight: '700', fontSize: 11, textAlign: 'center' },
  tabActive: { color: '#F5C518' },
});
