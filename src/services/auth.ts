import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';

// Banco local da AURA (contas, sessão e comunidade ficam salvos no aparelho
// enquanto o backend próprio não entra; a estrutura é a mesma do servidor).
const USERS_KEY = 'aura:users';
const SESSION_KEY = 'aura:session';
const POSTS_KEY = 'aura:community-posts';

export type User = { name: string; email: string; role: 'reader' | 'author'; passwordHash: string };
export type CommunityPost = { id: string; authorName: string; title: string; text: string; bookTitle?: string };

async function hash(text: string) {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `aura:${text}`);
}

async function readUsers(): Promise<User[]> {
  const raw = await AsyncStorage.getItem(USERS_KEY);
  return raw ? (JSON.parse(raw) as User[]) : [];
}

export async function register(name: string, email: string, password: string, role: 'reader' | 'author') {
  const users = await readUsers();
  const cleanEmail = email.trim().toLowerCase();
  if (users.some((user) => user.email === cleanEmail)) throw new Error('Esse e-mail já tem conta. Faça login.');
  const user: User = { name: name.trim(), email: cleanEmail, role, passwordHash: await hash(password) };
  await AsyncStorage.setItem(USERS_KEY, JSON.stringify([...users, user]));
  await AsyncStorage.setItem(SESSION_KEY, cleanEmail);
  return user;
}

export async function login(email: string, password: string) {
  const users = await readUsers();
  const cleanEmail = email.trim().toLowerCase();
  const user = users.find((item) => item.email === cleanEmail);
  if (!user || user.passwordHash !== (await hash(password))) throw new Error('E-mail ou senha incorretos.');
  await AsyncStorage.setItem(SESSION_KEY, cleanEmail);
  return user;
}

export async function currentUser(): Promise<User | null> {
  const email = await AsyncStorage.getItem(SESSION_KEY);
  if (!email) return null;
  const users = await readUsers();
  return users.find((user) => user.email === email) ?? null;
}

/** Contas cadastradas neste aparelho, só com dados públicos (sem senha). */
export async function listUsers(): Promise<Omit<User, 'passwordHash'>[]> {
  const users = await readUsers();
  return users.map(({ name, email, role }) => ({ name, email, role }));
}

export async function logout() {
  await AsyncStorage.removeItem(SESSION_KEY);
}

export async function listPosts(): Promise<CommunityPost[]> {
  const raw = await AsyncStorage.getItem(POSTS_KEY);
  return raw ? (JSON.parse(raw) as CommunityPost[]) : [];
}

export async function addPost(post: CommunityPost) {
  const posts = await listPosts();
  await AsyncStorage.setItem(POSTS_KEY, JSON.stringify([post, ...posts]));
}

/** Alterna o perfil da conta (leitor/autor) sem criar outra conta. */
export async function setRole(email: string, role: 'reader' | 'author'): Promise<User | null> {
  const users = await readUsers();
  const next = users.map((user) => (user.email === email ? { ...user, role } : user));
  await AsyncStorage.setItem(USERS_KEY, JSON.stringify(next));
  return next.find((user) => user.email === email) ?? null;
}
