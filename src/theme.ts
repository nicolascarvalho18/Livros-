// Design System da AURA — tokens centralizados (identidade escura + laranja).
// Toda tela nova ou refatorada consome daqui: cor, fonte, espaçamento,
// raio, tipografia e altura mínima de toque. Nada de valor solto na tela.
export const colors = {
  bg: '#121315',
  surface: '#1B1C1F',
  surfaceAlt: '#222327',
  accent: '#FF8500',
  accentDark: '#B35E00',
  text: '#F5F3EF',
  muted: '#A3A3A3',
  border: '#303136',
  onAccent: '#181002',
  danger: '#E5484D',
  success: '#3FB68B',
  overlay: 'rgba(10,10,12,0.72)',
};

export const fonts = {
  ui: 'Inter_400Regular',
  uiMedium: 'Inter_500Medium',
  uiSemiBold: 'Inter_600SemiBold',
  uiBold: 'Inter_700Bold',
  brand: 'PlayfairDisplay_700Bold',
  brandMedium: 'PlayfairDisplay_600SemiBold',
};

/** Espaçamento em múltiplos de 4/8 — margens de tela 16–24. */
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

/** Altura mínima de qualquer botão/alvo de toque. */
export const touch = 44;

/** Largura máxima do conteúdo (desktop não estica a leitura). */
export const maxContentWidth = 1200;

/** Escala tipográfica editorial: Playfair nos títulos, Inter na interface. */
export const type = {
  display: { fontFamily: fonts.brand, fontSize: 34, lineHeight: 40 },
  title: { fontFamily: fonts.brand, fontSize: 28, lineHeight: 34 },
  heading: { fontFamily: fonts.uiBold, fontSize: 20, lineHeight: 26 },
  subheading: { fontFamily: fonts.uiSemiBold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: fonts.ui, fontSize: 14, lineHeight: 21 },
  caption: { fontFamily: fonts.ui, fontSize: 12, lineHeight: 17 },
  label: { fontFamily: fonts.uiSemiBold, fontSize: 13, lineHeight: 18 },
} as const;

/** Altura da navegação inferior + respiro, para o conteúdo nunca ficar atrás dela. */
export const tabBarClearance = 96;
