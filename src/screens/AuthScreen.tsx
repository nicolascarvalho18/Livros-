import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { ArrowRight, BookOpen, Check, Eye, EyeOff, Lock, Mail, PenLine, User as UserIcon } from 'lucide-react-native';
import { login, register, type User } from '../services/auth';
import { fonts } from '../theme';

const palette = {
  bg: '#101113',
  surface: '#18191C',
  accent: '#FF8500',
  text: '#F5F3EF',
  muted: '#A3A3A3',
  border: '#343434',
  error: '#FF7A6B',
  success: '#7BC47F',
};

const LIBRARY_PHOTO =
  'https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1600&q=80';

type Mode = 'register' | 'login';
type Field = 'name' | 'email' | 'password' | 'confirm';

export function AuthScreen({ onAuthenticated }: { onAuthenticated: (user: User) => void }) {
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const [mode, setMode] = useState<Mode>('register');
  const [role, setRole] = useState<'reader' | 'author'>('reader');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [focused, setFocused] = useState<Field | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState('');

  const errors = useMemo<Partial<Record<Field, string>>>(() => {
    const next: Partial<Record<Field, string>> = {};
    if (mode === 'register' && name.trim().length < 2) next.name = 'Informe seu nome completo.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) next.email = 'Informe um e-mail válido.';
    if (password.length < 6) next.password = 'A senha precisa ter pelo menos 6 caracteres.';
    if (mode === 'register' && confirm !== password) next.confirm = 'As senhas não conferem.';
    return next;
  }, [mode, name, email, password, confirm]);

  const valid = Object.keys(errors).length === 0;

  function switchMode(next: Mode) {
    setMode(next);
    setMessage('');
    setSuccess('');
    setTouched({});
  }

  async function submit() {
    setTouched({ name: true, email: true, password: true, confirm: true });
    setMessage('');
    if (!valid || loading) return;
    setLoading(true);
    try {
      const user =
        mode === 'register' ? await register(name, email, password, role) : await login(email, password);
      setSuccess(mode === 'register' ? 'Conta criada. Bem-vindo à AURA.' : 'Login feito. Boa leitura.');
      setTimeout(() => onAuthenticated(user), 450);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não deu certo. Tente de novo.');
      setLoading(false);
    }
  }

  const field = (
    key: Field,
    icon: React.ReactNode,
    input: React.ReactNode,
  ) => (
    <View style={styles.fieldWrap}>
      <View
        style={[
          styles.field,
          focused === key && styles.fieldFocused,
          touched[key] && errors[key] ? styles.fieldError : null,
          touched[key] && !errors[key] ? styles.fieldOk : null,
        ]}
      >
        {icon}
        {input}
        {touched[key] && !errors[key] ? <Check size={17} color={palette.success} /> : null}
      </View>
      {touched[key] && errors[key] ? <Text style={styles.errorText}>{errors[key]}</Text> : null}
    </View>
  );

  const inputProps = (key: Field) => ({
    style: styles.input,
    placeholderTextColor: palette.muted,
    onFocus: () => setFocused(key),
    onBlur: () => {
      setFocused(null);
      setTouched((prev) => ({ ...prev, [key]: true }));
    },
  });

  const form = (
    <View style={[styles.formCard, wide && styles.formCardWide]}>
      <Text style={styles.title}>{mode === 'register' ? 'Criar sua conta' : 'Bem-vindo de volta'}</Text>
      <Text style={styles.subtitle}>
        {mode === 'register'
          ? 'Um novo capítulo da sua história começa aqui.'
          : 'Continue de onde sua história parou.'}
      </Text>

      {mode === 'register' && (
        <View style={styles.roleRow} accessibilityRole="tablist">
          <Pressable
            style={[styles.roleButton, role === 'reader' && styles.roleActive]}
            onPress={() => setRole('reader')}
            accessibilityLabel="Sou leitor"
          >
            <BookOpen size={18} color={role === 'reader' ? '#171310' : palette.text} />
            <Text style={[styles.roleText, role === 'reader' && styles.roleTextActive]}>Leitor</Text>
          </Pressable>
          <Pressable
            style={[styles.roleButton, role === 'author' && styles.roleActive]}
            onPress={() => setRole('author')}
            accessibilityLabel="Sou autor"
          >
            <PenLine size={18} color={role === 'author' ? '#171310' : palette.text} />
            <Text style={[styles.roleText, role === 'author' && styles.roleTextActive]}>Autor</Text>
          </Pressable>
        </View>
      )}

      {mode === 'register' &&
        field(
          'name',
          <UserIcon size={19} color={palette.muted} />,
          <TextInput
            {...inputProps('name')}
            value={name}
            onChangeText={setName}
            placeholder="Nome completo"
            autoComplete="name"
            returnKeyType="next"
          />,
        )}

      {field(
        'email',
        <Mail size={19} color={palette.muted} />,
        <TextInput
          {...inputProps('email')}
          value={email}
          onChangeText={setEmail}
          placeholder="E-mail"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          returnKeyType="next"
        />,
      )}

      {field(
        'password',
        <Lock size={19} color={palette.muted} />,
        <>
          <TextInput
            {...inputProps('password')}
            value={password}
            onChangeText={setPassword}
            placeholder="Senha"
            secureTextEntry={!showPassword}
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            returnKeyType={mode === 'register' ? 'next' : 'done'}
            onSubmitEditing={mode === 'login' ? submit : undefined}
          />
          <Pressable
            onPress={() => setShowPassword((v) => !v)}
            accessibilityLabel={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
            hitSlop={10}
          >
            {showPassword ? (
              <EyeOff size={19} color={palette.muted} />
            ) : (
              <Eye size={19} color={palette.muted} />
            )}
          </Pressable>
        </>,
      )}

      {mode === 'register' &&
        field(
          'confirm',
          <Lock size={19} color={palette.muted} />,
          <>
            <TextInput
              {...inputProps('confirm')}
              value={confirm}
              onChangeText={setConfirm}
              placeholder="Confirmar senha"
              secureTextEntry={!showConfirm}
              autoComplete="new-password"
              returnKeyType="done"
              onSubmitEditing={submit}
            />
            <Pressable
              onPress={() => setShowConfirm((v) => !v)}
              accessibilityLabel={showConfirm ? 'Ocultar confirmação de senha' : 'Mostrar confirmação de senha'}
              hitSlop={10}
            >
              {showConfirm ? (
                <EyeOff size={19} color={palette.muted} />
              ) : (
                <Eye size={19} color={palette.muted} />
              )}
            </Pressable>
          </>,
        )}

      {mode === 'login' && (
        <Pressable
          style={styles.forgot}
          onPress={() =>
            setMessage('A recuperação de senha por e-mail chega com o backend da AURA. Por enquanto, confira a senha e tente de novo.')
          }
        >
          <Text style={styles.forgotText}>Esqueci minha senha</Text>
        </Pressable>
      )}

      {!!message && <Text style={styles.messageError}>{message}</Text>}
      {!!success && <Text style={styles.messageSuccess}>{success}</Text>}

      <Pressable
        style={({ pressed }) => [
          styles.primaryButton,
          (!valid || loading) && styles.primaryDisabled,
          pressed && valid && !loading && styles.primaryPressed,
        ]}
        onPress={submit}
        disabled={loading}
        accessibilityLabel={mode === 'register' ? 'Criar minha conta' : 'Entrar'}
      >
        {loading ? (
          <ActivityIndicator color="#171310" />
        ) : (
          <>
            <Text style={styles.primaryText}>{mode === 'register' ? 'Criar minha conta' : 'Entrar'}</Text>
            <ArrowRight size={19} color="#171310" />
          </>
        )}
      </Pressable>

      <Pressable
        style={styles.switchLink}
        onPress={() => switchMode(mode === 'register' ? 'login' : 'register')}
      >
        <Text style={styles.switchText}>
          {mode === 'register' ? 'Já tem uma conta? ' : 'Ainda não tem uma conta? '}
          <Text style={styles.switchAccent}>{mode === 'register' ? 'Entrar' : 'Cadastre-se'}</Text>
        </Text>
      </Pressable>
    </View>
  );

  const brand = (
    <View style={styles.brandRow}>
      <BookOpen size={30} color={palette.accent} />
      <Text style={styles.brandText}>AURA</Text>
    </View>
  );

  if (wide) {
    return (
      <View style={styles.wideRoot}>
        <ImageBackground source={{ uri: LIBRARY_PHOTO }} style={styles.widePhoto} resizeMode="cover">
          <View style={styles.photoOverlay}>
            {brand}
            <View>
              <Text style={styles.photoTitle}>Sua próxima{'\n'}leitura começa{'\n'}aqui</Text>
              <Text style={styles.photoSub}>Livros, autores e uma{'\n'}comunidade que vive{'\n'}histórias.</Text>
              <View style={styles.photoDots}>
                <View style={[styles.dot, styles.dotActive]} />
                <View style={styles.dot} />
                <View style={styles.dot} />
              </View>
            </View>
          </View>
        </ImageBackground>
        <ScrollView style={styles.wideFormSide} contentContainerStyle={styles.wideFormContent}>
          {form}
        </ScrollView>
      </View>
    );
  }

  return (
    <ScrollView style={styles.mobileRoot} contentContainerStyle={styles.mobileContent}>
      <ImageBackground source={{ uri: LIBRARY_PHOTO }} style={styles.mobilePhoto} resizeMode="cover">
        <View style={styles.mobilePhotoOverlay}>
          <View style={styles.mobileBrand}>{brand}</View>
          <Text style={styles.mobilePhotoTitle}>Sua próxima leitura começa aqui</Text>
          <Text style={styles.mobilePhotoSub}>Livros, autores e uma comunidade que vive histórias.</Text>
        </View>
      </ImageBackground>
      <View style={styles.mobileFormWrap}>{form}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wideRoot: { flex: 1, flexDirection: 'row', backgroundColor: palette.bg },
  widePhoto: { flex: 1 },
  photoOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10,10,12,0.52)',
    padding: 48,
    justifyContent: 'space-between',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandText: { color: palette.text, fontFamily: fonts.brand, fontSize: 30, letterSpacing: 2 },
  photoTitle: { color: palette.text, fontFamily: fonts.brand, fontSize: 52, lineHeight: 58 },
  photoSub: { color: '#D8D2C8', fontFamily: fonts.ui, fontSize: 18, lineHeight: 27, marginTop: 22 },
  photoDots: { flexDirection: 'row', gap: 8, marginTop: 34, alignItems: 'center' },
  dot: { width: 18, height: 3, borderRadius: 2, backgroundColor: 'rgba(245,243,239,0.4)' },
  dotActive: { width: 42, backgroundColor: palette.accent },
  wideFormSide: { flex: 1, backgroundColor: palette.bg },
  wideFormContent: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  mobileRoot: { flex: 1, backgroundColor: palette.bg },
  mobileContent: { flexGrow: 1, paddingBottom: 32 },
  mobilePhoto: { height: 248 },
  mobilePhotoOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10,10,12,0.55)',
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 24,
    justifyContent: 'flex-end',
  },
  mobileBrand: { position: 'absolute', top: 24, left: 0, right: 0, alignItems: 'center' },
  mobilePhotoTitle: { color: palette.text, fontFamily: fonts.brand, fontSize: 32, lineHeight: 37 },
  mobilePhotoSub: { color: '#D8D2C8', fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, marginTop: 10 },
  mobileFormWrap: { paddingHorizontal: 24, marginTop: 24 },
  formCard: {
    width: '100%',
    backgroundColor: 'rgba(24,25,28,0.88)',
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 20,
    padding: 26,
  },
  formCardWide: { maxWidth: 480 },
  title: { color: palette.text, fontFamily: fonts.brand, fontSize: 36, textAlign: 'center' },
  subtitle: {
    color: palette.muted,
    fontFamily: fonts.ui,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 26,
  },
  roleRow: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 999,
    padding: 4,
    marginBottom: 18,
    backgroundColor: 'rgba(16,17,19,0.65)',
  },
  roleButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  roleActive: { backgroundColor: palette.accent },
  roleText: { color: palette.text, fontFamily: fonts.uiSemiBold, fontSize: 15 },
  roleTextActive: { color: '#171310' },
  fieldWrap: { marginBottom: 14 },
  field: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 14,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(16,17,19,0.72)',
  },
  fieldFocused: { borderColor: palette.accent },
  fieldError: { borderColor: palette.error },
  fieldOk: { borderColor: 'rgba(123,196,127,0.65)' },
  input: {
    flex: 1,
    minHeight: 52,
    color: palette.text,
    fontFamily: fonts.ui,
    fontSize: 16,
  },
  errorText: { color: palette.error, fontFamily: fonts.ui, fontSize: 13, marginTop: 7, marginLeft: 4 },
  forgot: { alignSelf: 'flex-end', paddingVertical: 4, marginBottom: 8 },
  forgotText: { color: palette.accent, fontFamily: fonts.uiSemiBold, fontSize: 14 },
  messageError: { color: palette.error, fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, marginBottom: 14 },
  messageSuccess: { color: palette.success, fontFamily: fonts.uiSemiBold, fontSize: 14, marginBottom: 14 },
  primaryButton: {
    minHeight: 58,
    borderRadius: 999,
    backgroundColor: palette.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 8,
  },
  primaryPressed: { opacity: 0.88 },
  primaryDisabled: { opacity: 0.45 },
  primaryText: { color: '#171310', fontFamily: fonts.uiBold, fontSize: 17 },
  switchLink: { alignItems: 'center', paddingVertical: 18 },
  switchText: { color: palette.muted, fontFamily: fonts.ui, fontSize: 15 },
  switchAccent: { color: palette.accent, fontFamily: fonts.uiBold },
});
