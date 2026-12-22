import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

export function AuraChat() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [answer, setAnswer] = useState('Oi! Me pede um livro: romance, suspense, grátis...');

  function send() {
    const text = message.trim().toLowerCase();
    if (!text) return;
    setAnswer(
      text.includes('grátis') || text.includes('gratis')
        ? 'Começa por Dom Casmurro, grátis e inteiro aqui na AURA.'
        : text.includes('romance')
          ? 'Pra romance, vai de Meu número certo ou A hipótese do amor.'
          : 'Separei os mais lidos da comunidade pra você na Loja.',
    );
    setMessage('');
  }

  if (!open) {
    return (
      <Pressable style={styles.fab} onPress={() => setOpen(true)}>
        <Text style={styles.fabAvatar}>👩🏽‍🏫</Text><View><Text style={styles.fabText}>Aura</Text>
        <Text style={styles.fabSub}>me pede um livro</Text></View>
      </Pressable>
    );
  }

  return (
    <View style={styles.panel}>
      <Pressable onPress={() => setOpen(false)}>
        <Text style={styles.close}>Fechar</Text>
      </Pressable>
      <Text style={styles.answer}>{answer}</Text>
      <TextInput
        style={styles.input}
        value={message}
        onChangeText={setMessage}
        placeholder="Quero um romance pra ler a dois"
        placeholderTextColor="#777"
      />
      <Pressable style={styles.button} onPress={send}>
        <Text style={styles.buttonText}>Perguntar</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fabAvatar: { fontSize: 34, marginRight: 10 },
  fab: { flexDirection: 'row', alignItems: 'center', position: 'absolute', right: 16, bottom: 92, backgroundColor: '#171722', borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12, borderWidth: 1, borderColor: '#F5C518' },
  fabText: { color: '#FFFFFF', fontWeight: '800' },
  fabSub: { color: '#9AA0B4', fontSize: 12 },
  panel: { position: 'absolute', right: 16, left: 16, bottom: 92, backgroundColor: '#171722', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#2A2A3A' },
  close: { color: '#F5C518', fontWeight: '700', alignSelf: 'flex-end' },
  answer: { color: '#FFFFFF', marginVertical: 10, lineHeight: 20 },
  input: { backgroundColor: '#0B0B10', color: '#FFFFFF', borderRadius: 10, padding: 12 },
  button: { backgroundColor: '#F5C518', borderRadius: 10, padding: 12, marginTop: 10, alignItems: 'center' },
  buttonText: { fontWeight: '800', color: '#111111' },
});
