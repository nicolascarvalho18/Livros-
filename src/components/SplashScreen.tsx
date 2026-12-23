import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, ImageBackground, Platform, StyleSheet, Text, View } from 'react-native';
import { BookOpen } from 'lucide-react-native';
import { fonts } from '../theme';
import { splashBgUri } from './splashBg';

const ORANGE = '#FF8500';

function prefersReducedMotion() {
  if (Platform.OS !== 'web') return false;
  try {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function SplashScreen({ leaving }: { leaving: boolean }) {
  const reduced = useMemo(prefersReducedMotion, []);
  const bg = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const bgScale = useRef(new Animated.Value(reduced ? 1 : 1.06)).current;
  const symbol = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const name = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const slogan = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const line = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const fadeOut = useRef(new Animated.Value(1)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0.25)).current;
  const rain = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduced) return;
    const entrance = Animated.sequence([
      Animated.parallel([
        Animated.timing(bg, { toValue: 1, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(bgScale, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      ]),
      Animated.timing(symbol, { toValue: 1, duration: 450, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(name, { toValue: 1, duration: 550, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.parallel([
        Animated.timing(slogan, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.timing(line, { toValue: 1, duration: 500, easing: Easing.out(Easing.quad), useNativeDriver: false }),
      ]),
    ]);
    entrance.start();
    const spinLoop = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 1100, easing: Easing.linear, useNativeDriver: true }),
    );
    const glowLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 0.45, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0.25, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    const rainLoop = Animated.loop(
      Animated.timing(rain, { toValue: 1, duration: 2600, easing: Easing.linear, useNativeDriver: true }),
    );
    spinLoop.start();
    glowLoop.start();
    rainLoop.start();
    return () => {
      entrance.stop();
      spinLoop.stop();
      glowLoop.stop();
      rainLoop.stop();
    };
  }, [bg, bgScale, glow, line, name, rain, reduced, slogan, spin, symbol]);

  useEffect(() => {
    if (!leaving) return;
    Animated.timing(fadeOut, {
      toValue: 0,
      duration: reduced ? 80 : 380,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [fadeOut, leaving, reduced]);

  const rise = (value: Animated.Value) => ({
    opacity: value,
    transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
  });
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const rainY = rain.interpolate({ inputRange: [0, 1], outputRange: [-40, 40] });

  return (
    <Animated.View style={[styles.root, { opacity: fadeOut }]} pointerEvents={leaving ? 'none' : 'auto'}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: bg, transform: [{ scale: bgScale }] }]}>
        <ImageBackground
          source={{ uri: splashBgUri }}
          style={styles.bg}
          imageStyle={styles.bgImage}
          resizeMode="cover"
          accessibilityLabel="Biblioteca clássica noturna com janela, chuva, lua, luminária e livro aberto"
        />
      </Animated.View>
      <View style={styles.veil} />
      {!reduced && (
        <Animated.View style={[styles.rain, { transform: [{ translateY: rainY }] }]} pointerEvents="none">
          {Array.from({ length: 26 }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.drop,
                {
                  left: `${8 + ((i * 37) % 84)}%`,
                  top: `${(i * 53) % 62}%`,
                  height: 18 + ((i * 29) % 26),
                  opacity: 0.05 + ((i * 13) % 10) / 90,
                },
              ]}
            />
          ))}
        </Animated.View>
      )}
      <Animated.View style={[styles.lampGlow, { opacity: glow }]} pointerEvents="none" />
      <View style={styles.center}>
        <Animated.View style={rise(symbol)}>
          <BookOpen size={72} color={ORANGE} strokeWidth={1.4} />
        </Animated.View>
        <Animated.Text style={[styles.name, rise(name)]}>AURA</Animated.Text>
        <Animated.Text style={[styles.slogan, rise(slogan)]}>Seu universo literário</Animated.Text>
        <Animated.View
          style={[
            styles.rule,
            { width: line.interpolate({ inputRange: [0, 1], outputRange: [0, 54] }) },
          ]}
        />
      </View>
      <View style={styles.loading}>
        <Animated.View style={[styles.spinner, { transform: [{ rotate }] }]} />
        <View style={styles.loadingRow}>
          <View style={styles.loadingLine} />
          <Text style={styles.loadingText}>Carregando...</Text>
          <View style={styles.loadingLine} />
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#101113',
    zIndex: 50,
    overflow: 'hidden',
  },
  bg: { flex: 1 },
  bgImage: { width: '100%', height: '100%' },
  veil: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(8,9,12,0.28)',
  },
  rain: { position: 'absolute', top: 0, left: 0, right: 0, height: '68%' },
  drop: {
    position: 'absolute',
    width: 1,
    backgroundColor: '#DCE8F5',
    borderRadius: 1,
    transform: [{ rotate: '8deg' }],
  },
  lampGlow: {
    position: 'absolute',
    left: -70,
    bottom: '24%',
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(255,133,0,0.35)',
  },
  center: {
    position: 'absolute',
    top: '17%',
    left: 24,
    right: 24,
    alignItems: 'center',
  },
  name: {
    color: '#FFFFFF',
    fontFamily: fonts.brand,
    fontSize: 76,
    letterSpacing: 10,
    marginTop: 6,
    textShadowColor: 'rgba(0,0,0,0.65)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 12,
  },
  slogan: {
    color: '#F5F3EF',
    fontFamily: fonts.ui,
    fontSize: 15,
    letterSpacing: 5,
    marginTop: 10,
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 8,
  },
  rule: { height: 2, backgroundColor: ORANGE, marginTop: 18, borderRadius: 1 },
  loading: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: '7%',
    alignItems: 'center',
    gap: 18,
  },
  spinner: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: 'rgba(255,133,0,0.25)',
    borderTopColor: ORANGE,
  },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  loadingLine: { width: 54, height: 1, backgroundColor: 'rgba(245,243,239,0.45)' },
  loadingText: {
    color: '#F5F3EF',
    fontFamily: fonts.ui,
    fontSize: 14,
    letterSpacing: 2,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
});
