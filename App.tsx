import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { PlayfairDisplay_600SemiBold, PlayfairDisplay_700Bold } from '@expo-google-fonts/playfair-display';
import { Home, Library, Menu, ShoppingBag, Users } from 'lucide-react-native';
import { books, type Book } from './src/data/books';
import { AuraChat } from './src/components/AuraChat';
import { SplashScreen } from './src/components/SplashScreen';
import { currentUser } from './src/services/auth';
import { AccountScreen, HomeScreen, ReaderScreen } from './src/screens/Screens';
import { BookDetailScreen, StoreScreen } from './src/screens/StoreScreen';
import { AuthorCenter } from './src/screens/AuthorCenter';
import { AdminPanel } from './src/screens/AdminPanel';
import { LibraryScreen } from './src/screens/LibraryScreen';
import { CommunityScreen } from './src/screens/CommunityScreen';
import { EntrePaginasScreen } from './src/screens/EntrePaginas';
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
  const [authorCenter, setAuthorCenter] = useState(false);
  const [adminPanel, setAdminPanel] = useState(false);
  const [entrePaginas, setEntrePaginas] = useState(false);
  const [booting, setBooting] = useState(true);
  const [splashLeaving, setSplashLeaving] = useState(false);
  const bootStartedAt = useRef(Date.now());

  useEffect(() => {
    if (!fontsLoaded) return;
    let cancelled = false;
    (async () => {
      let loggedIn = false;
      try {
        loggedIn = Boolean(await currentUser());
      } catch {
        loggedIn = false;
      }
      if (cancelled) return;
      setAccountLoggedIn(loggedIn);
      setTab(loggedIn ? 'home' : 'account');
      const elapsed = Date.now() - bootStartedAt.current;
      const wait = Math.max(0, 1500 - elapsed);
      setTimeout(() => {
        if (cancelled) return;
        setSplashLeaving(true);
        setTimeout(() => {
          if (!cancelled) setBooting(false);
        }, 400);
      }, wait);
    })();
    return () => {
      cancelled = true;
    };
  }, [fontsLoaded]);

  function go(next: Tab) {
    setBook(null);
    setReading(null);
    setAuthorCenter(false);
    setAdminPanel(false);
    setEntrePaginas(false);
    setTab(next);
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {entrePaginas ? (
        <EntrePaginasScreen onBack={() => setEntrePaginas(false)} onGoAccount={() => go('account')} onGoStore={() => go('store')} />
      ) : reading ? (
        <ReaderScreen book={reading} onBack={() => setReading(null)} />
      ) : book ? (
        <BookDetailScreen book={book} onBack={() => setBook(null)} onRead={setReading} onOpenBook={setBook} />
      ) : adminPanel ? (
        <AdminPanel
          onBack={() => setAdminPanel(false)}
          onOpenAuthorCenter={() => {
            setAdminPanel(false);
            setAuthorCenter(true);
          }}
          onGoReader={() => go('home')}
        />
      ) : authorCenter ? (
        <AuthorCenter
          onBackToReader={() => setAuthorCenter(false)}
          onGoAccount={() => go('account')}
          onGoCommunity={() => go('community')}
          onOpenBook={setBook}
        />
      ) : tab === 'library' ? (
        <LibraryScreen onOpenBook={setBook} onRead={setReading} onGoStore={() => go('store')} onGoAccount={() => go('account')} />
      ) : tab === 'store' ? (
        <StoreScreen onOpenBook={setBook} onGoAccount={() => go('account')} onOpenAuthorCenter={() => setAuthorCenter(true)} />
      ) : tab === 'community' ? (
        <CommunityScreen onOpenBook={setBook} onGoAccount={() => go('account')} onOpenEntrePaginas={() => setEntrePaginas(true)} />
      ) : tab === 'account' ? (
        <AccountScreen onAuthStateChange={setAccountLoggedIn} onOpenAuthorCenter={() => setAuthorCenter(true)} onOpenAdmin={() => setAdminPanel(true)} />
      ) : (
        <HomeScreen onOpenBook={setBook} onGoAccount={() => go('account')} onGoStore={() => go('store')} onOpenEntrePaginas={() => setEntrePaginas(true)} />
      )}
      {!booting && !reading && !entrePaginas && !authorCenter && !adminPanel && !(tab === 'account' && accountLoggedIn === false) && (
        <AuraChat
          compact
          onOpenBook={(id) => {
            const found = books.find((item) => item.id === id);
            if (found) setBook(found);
          }}
        />
      )}
      {!booting && !entrePaginas && !authorCenter && !adminPanel && !(tab === 'account' && accountLoggedIn === false && !book && !reading) && (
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
      {booting && <SplashScreen leaving={splashLeaving} />}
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
    paddingTop: 8,
    paddingBottom: 14,
  },
  tab: { flex: 1, minWidth: 0, minHeight: 44, alignItems: 'center', justifyContent: 'center', gap: 4 },
  tabText: { color: colors.muted, fontFamily: fonts.uiMedium, fontSize: 11, textAlign: 'center' },
  tabActive: { color: colors.accent },
});
