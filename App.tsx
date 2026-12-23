import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { PlayfairDisplay_600SemiBold, PlayfairDisplay_700Bold } from '@expo-google-fonts/playfair-display';
import { BookOpen, Home, Library, Menu, ShoppingBag, Users } from 'lucide-react-native';
import { books, type Book } from './src/data/books';
import { AuraChat } from './src/components/AuraChat';
import {
  AccountScreen,
  BookScreen,
  HomeScreen,
  ReaderScreen,
  StoreScreen,
} from './src/screens/Screens';
import { LibraryScreen } from './src/screens/LibraryScreen';
import { CommunityScreen } from './src/screens/CommunityScreen';
import { colors, fonts } from './src/theme';

type Tab = 'home' | 'library' | 'store' | 'community' | 'account';

const tabs: { id: Tab; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Início', icon: Home },
  { id: 'library', label: 'Biblioteca', icon: Library },
  { id: 'store', label: 'Loja', icon: ShoppingBag },
  { id: 'community', label: 'Comunidade', icon: Users },
  { id: 'account', label: 'Mais', icon: Menu },
];

export default function App() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    PlayfairDisplay_600SemiBold,
    PlayfairDisplay_700Bold,
  });
  const [tab, setTab] = useState<Tab>('home');
  const [book, setBook] = useState<Book | null>(null);
  const [reading, setReading] = useState<Book | null>(null);
  const [accountLoggedIn, setAccountLoggedIn] = useState<boolean | null>(null);

  if (!fontsLoaded) {
    return (
      <View style={styles.loading}>
        <StatusBar style="light" />
        <BookOpen size={30} color={colors.accent} />
        <Text style={styles.loadingText}>AURA Livros</Text>
      </View>
    );
  }

  function go(next: Tab) {
    setBook(null);
    setReading(null);
    setTab(next);
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {reading ? (
        <ReaderScreen book={reading} onBack={() => setReading(null)} />
      ) : book ? (
        <BookScreen book={book} onBack={() => setBook(null)} onRead={setReading} />
      ) : tab === 'library' ? (
        <LibraryScreen onOpenBook={setBook} onRead={setReading} onGoStore={() => go('store')} onGoAccount={() => go('account')} />
      ) : tab === 'store' ? (
        <StoreScreen onOpenBook={setBook} />
      ) : tab === 'community' ? (
        <CommunityScreen onOpenBook={setBook} onGoAccount={() => go('account')} />
      ) : tab === 'account' ? (
        <AccountScreen onAuthStateChange={setAccountLoggedIn} />
      ) : (
        <HomeScreen onOpenBook={setBook} onGoAccount={() => go('account')} onGoStore={() => go('store')} />
      )}
      {!reading && !(tab === 'account' && accountLoggedIn === false) && (
        <AuraChat
          onOpenBook={(id) => {
            const found = books.find((item) => item.id === id);
            if (found) setBook(found);
          }}
        />
      )}
      {!(tab === 'account' && accountLoggedIn === false && !book && !reading) && (
      <View style={styles.tabBar}>
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id && !book && !reading;
          return (
            <Pressable key={item.id} style={styles.tab} onPress={() => go(item.id)} accessibilityLabel={item.label}>
              <Icon size={22} color={active ? colors.accent : colors.muted} />
              <Text style={[styles.tabText, active && styles.tabActive]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  loading: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: 14 },
  loadingText: { color: colors.text, fontFamily: fonts.brand, fontSize: 26 },
  tabBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    paddingTop: 9,
    paddingBottom: 12,
  },
  tab: { flex: 1, alignItems: 'center', gap: 4 },
  tabText: { color: colors.muted, fontFamily: fonts.uiMedium, fontSize: 11 },
  tabActive: { color: colors.accent },
});
