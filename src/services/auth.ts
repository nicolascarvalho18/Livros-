import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';

// Banco local da AURA (contas, sessão e comunidade ficam salvos no aparelho
// enquanto o backend próprio não entra; a estrutura é a mesma do servidor).
const USERS_KEY = 'aura:users';
const SESSION_KEY = 'aura:session';
const POSTS_KEY = 'aura:community-posts';

export type User = { name: string; email: string; role: 'reader' | 'author'; passwordHash: string };

// Administrador da AURA: o papel nasce do e-mail do dono, nunca de uma
// escolha na interface e nunca de uma senha guardada no código. O dono cria
// a conta dele na tela de cadastro com este e-mail e a senha que ele
// escolheu; ao entrar, o sistema o reconhece como administrador. Conta
// comum jamais vira admin pela UI. Com o backend, esta checagem migra para
// o servidor, que é quem valida de verdade.
export const OWNER_EMAIL = 'nicolasbdhshdh@gmail.com';

export function isAdminEmail(email?: string | null): boolean {
  return !!email && email.trim().toLowerCase() === OWNER_EMAIL;
}

export function isAdmin(user?: Pick<User, 'email'> | null): boolean {
  return isAdminEmail(user?.email);
}

/** Papel efetivo para exibição: admin (dono) acima de autor/leitor. */
export function effectiveRole(user: Pick<User, 'email' | 'role'>): 'admin' | 'author' | 'reader' {
  return isAdmin(user) ? 'admin' : user.role;
}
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
export async function listUsers(): Promise<(Omit<User, 'passwordHash'> & { isAdmin: boolean })[]> {
  const users = await readUsers();
  return users.map(({ name, email, role }) => ({ name, email, role, isAdmin: isAdminEmail(email) }));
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
