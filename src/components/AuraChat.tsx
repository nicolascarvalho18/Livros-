import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Send, Sparkles, X } from 'lucide-react-native';
import { books } from '../data/books';
import { colors, fonts } from '../theme';

export function AuraChat({ onOpenBook, compact = false }: { onOpenBook?: (id: string) => void; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [answer, setAnswer] = useState('Oi! Me pede um livro: romance, suspense, poesia, grátis...');
  const [suggested, setSuggested] = useState<string | null>(null);

  function send() {
    const text = message.trim().toLowerCase();
    if (!text) return;
    const shelf = text.includes('romance')
      ? 'Romance'
      : text.includes('suspense') || text.includes('mistério') || text.includes('misterio')
        ? 'Suspense'
        : text.includes('poesia')
          ? 'Poesia'
          : text.includes('filosofia')
            ? 'Filosofia'
            : text.includes('aventura')
              ? 'Aventura'
              : text.includes('infantil') || text.includes('criança')
                ? 'Infantil'
                : null;
    const found = shelf ? books.find((book) => book.shelf === shelf) : books[0];
    if (found) {
      setAnswer(`Para você: “${found.title}”, de ${found.author}. ${found.synopsis} É grátis e lê aqui dentro.`);
      setSuggested(found.id);
    }
    setMessage('');
  }

  if (!open) {
    return (
      <Pressable
        style={[styles.fab, compact && styles.fabCompact]}
        onPress={() => setOpen(true)}
        accessibilityLabel="Perguntar à Aura"
      >
        <Sparkles size={20} color={colors.accent} />
        {!compact && <Text style={styles.fabText}>Aura</Text>}
      </Pressable>
    );
  }

  return (
    <View style={[styles.panel, compact && styles.panelCompact]}>
      <View style={styles.panelHeader}>
        <View style={styles.panelTitleRow}>
          <Sparkles size={18} color={colors.accent} />
          <Text style={styles.panelTitle}>Aura</Text>
        </View>
        <Pressable onPress={() => setOpen(false)} accessibilityLabel="Fechar conversa com a Aura">
          <X size={20} color={colors.muted} />
        </Pressable>
      </View>
      <Text style={styles.answer}>{answer}</Text>
      {suggested && onOpenBook && (
        <Pressable
          style={styles.openButton}
          onPress={() => {
            setOpen(false);
            onOpenBook(suggested);
          }}
        >
          <Text style={styles.openButtonText}>Ver o livro</Text>
        </Pressable>
      )}
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={message}
          onChangeText={setMessage}
          placeholder="Quero um romance pra ler a dois"
          placeholderTextColor={colors.muted}
          onSubmitEditing={send}
        />
        <Pressable style={styles.sendButton} onPress={send} accessibilityLabel="Enviar pergunta">
          <Send size={18} color="#101114" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  fabText: { color: colors.text, fontFamily: fonts.uiSemiBold, fontSize: 14 },
  // Na Loja, botão circular compacto acima da navegação, sem cobrir capas/botões.
  fabCompact: {
    right: 16,
    bottom: 88,
    width: 48,
    height: 48,
    borderRadius: 24,
    paddingHorizontal: 0,
    paddingVertical: 0,
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  panelCompact: { bottom: 146 },
  panel: {
    position: 'absolute',
    right: 16,
    left: 16,
    bottom: 76,
    maxWidth: 460,
    alignSelf: 'flex-end',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 16,
  },
  panelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  panelTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  panelTitle: { color: colors.text, fontFamily: fonts.brand, fontSize: 18 },
  answer: { color: colors.text, fontFamily: fonts.ui, fontSize: 14, lineHeight: 21, marginVertical: 12 },
  openButton: { alignSelf: 'flex-start', borderWidth: 1, borderColor: colors.accent, borderRadius: 6, paddingHorizontal: 14, paddingVertical: 8, marginBottom: 12 },
  openButtonText: { color: colors.accent, fontFamily: fonts.uiSemiBold, fontSize: 13 },
  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    flex: 1,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    color: colors.text,
    fontFamily: fonts.ui,
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  sendButton: { backgroundColor: colors.accent, borderRadius: 6, padding: 11 },
});
