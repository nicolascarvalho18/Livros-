import AsyncStorage from '@react-native-async-storage/async-storage';

// Comunidade literária da AURA, persistida no aparelho (AsyncStorage) até o
// backend próprio entrar. Só dado real: publicações, curtidas, comentários,
// seguidores, clubes e desafios nascem do uso neste aparelho. Nada é
// simulado — contagens começam em zero e crescem com o uso de verdade.
// As publicações antigas (compartilhamento de livro) vivem na mesma chave
// de sempre e são migradas na leitura, sem perder nenhuma.
const POSTS_KEY = 'aura:community-posts';
const PROFILES_KEY = 'aura:community-profiles';
const CLUBS_KEY = 'aura:community-clubs';
const CHALLENGES_KEY = 'aura:community-challenges';

export type PostType =
  | 'resenha'
  | 'recomendacao'
  | 'texto'
  | 'atualizacao'
  | 'foto'
  | 'trecho'
  | 'obra-propria'
  | 'pdf'
  | 'pergunta';

export const POST_TYPE_LABELS: Record<PostType, string> = {
  resenha: 'Resenha literária',
  recomendacao: 'Recomendação de livro',
  texto: 'Publicação de texto',
  atualizacao: 'Atualização de leitura',
  foto: 'Fotografia',
  trecho: 'Trecho autorizado',
  'obra-propria': 'Obra própria',
  pdf: 'PDF autorizado',
  pergunta: 'Pergunta / discussão',
};

export type PostComment = {
  id: string;
  authorEmail: string;
  authorName: string;
  text: string;
  createdAt: number;
};

export type CommunityPost = {
  id: string;
  authorEmail: string; // '' nas publicações antigas, sem conta vinculada
  authorName: string;
  role: 'reader' | 'author';
  type: PostType;
  title?: string;
  text: string;
  bookId?: string; // livro do catálogo grátis relacionado
  bookTitle?: string; // título livre (obra própria, PDF, livro fora do catálogo)
  bookAuthor?: string;
  rating?: number; // 1 a 5, só quando o próprio usuário avaliou
  spoiler: boolean;
  imageUri?: string;
  pdfName?: string;
  clubId?: string;
  createdAt: number; // 0 nas publicações antigas sem data registrada
  likes: string[]; // e-mails de quem curtiu
  comments: PostComment[];
  commentsEnabled: boolean;
  savedBy: string[]; // e-mails de quem salvou
  hidden?: boolean; // ocultada pela moderação (administrador)
};

export type CommunityProfile = {
  username: string;
  bio: string;
  genres: string[];
  following: string[]; // e-mails seguidos
  blocked: string[];
  muted: string[];
  reports: string[]; // ids de publicações denunciadas
  showLibrary: boolean; // privacidade da biblioteca no perfil público
};

export type Club = {
  id: string;
  name: string;
  description: string;
  rules: string;
  bookId?: string; // livro em discussão, do catálogo grátis
  ownerEmail: string; // '' nos clubes de descoberta da AURA
  members: string[]; // e-mails participantes (reais, locais)
  createdAt: number;
};

export type ChallengesState = { annualGoal: number };

const emptyProfile: CommunityProfile = {
  username: '',
  bio: '',
  genres: [],
  following: [],
  blocked: [],
  muted: [],
  reports: [],
  showLibrary: true,
};

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

type LegacyPost = { id: string; authorName: string; title: string; text: string };

function migratePost(raw: Partial<CommunityPost> & LegacyPost): CommunityPost {
  const numericId = Number(raw.id);
  return {
    id: raw.id,
    authorEmail: raw.authorEmail ?? '',
    authorName: raw.authorName,
    role: raw.role ?? 'reader',
    type: raw.type ?? 'recomendacao',
    title: raw.title,
    text: raw.text,
    bookId: raw.bookId,
    bookTitle: raw.bookTitle ?? (raw.type ? undefined : raw.title),
    bookAuthor: raw.bookAuthor,
    rating: raw.rating,
    spoiler: raw.spoiler ?? false,
    imageUri: raw.imageUri,
    pdfName: raw.pdfName,
    clubId: raw.clubId,
    createdAt: raw.createdAt ?? (Number.isFinite(numericId) && numericId > 1000000000000 ? numericId : 0),
    likes: raw.likes ?? [],
    comments: raw.comments ?? [],
    commentsEnabled: raw.commentsEnabled ?? true,
    savedBy: raw.savedBy ?? [],
    hidden: raw.hidden ?? false,
  };
}

export async function loadPosts(): Promise<CommunityPost[]> {
  const raw = await readJson<(Partial<CommunityPost> & LegacyPost)[]>(POSTS_KEY, []);
  return raw.map(migratePost).sort((a, b) => b.createdAt - a.createdAt);
}

export async function savePosts(posts: CommunityPost[]) {
  await AsyncStorage.setItem(POSTS_KEY, JSON.stringify(posts));
}

export async function loadProfiles(): Promise<Record<string, CommunityProfile>> {
  return readJson<Record<string, CommunityProfile>>(PROFILES_KEY, {});
}

export async function saveProfiles(profiles: Record<string, CommunityProfile>) {
  await AsyncStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
}

export function profileOf(profiles: Record<string, CommunityProfile>, email: string): CommunityProfile {
  return { ...emptyProfile, ...(profiles[email] ?? {}) };
}

// Clubes de descoberta da AURA: espaços por categoria, sem membros inventados.
// A participação é real e local; a contagem começa em zero neste aparelho.
export const DISCOVERY_CLUBS: Omit<Club, 'members' | 'createdAt'>[] = [
  { id: 'clube-romance-brasileiro', name: 'Romance brasileiro', description: 'Do Machado aos autores independentes de hoje: o romance feito no Brasil.', rules: 'Respeito sempre. Spoiler só sinalizado. Nada de PDF sem direito de compartilhamento.', bookId: 'livro-1', ownerEmail: '' },
  { id: 'clube-romance-epoca', name: 'Romance de época', description: 'Bailes, cartas e amores de outro século.', rules: 'Respeito sempre. Spoiler só sinalizado.', ownerEmail: '' },
  { id: 'clube-dark-romance', name: 'Dark romance', description: 'Romances intensos e sombrios, com aviso de conteúdo.', rules: 'Aviso de conteúdo obrigatório. Respeito sempre.', ownerEmail: '' },
  { id: 'clube-fantasia-medieval', name: 'Fantasia medieval', description: 'Espadas, reinos e jornadas épicas.', rules: 'Respeito sempre. Spoiler só sinalizado.', ownerEmail: '' },
  { id: 'clube-fantasia-epica', name: 'Fantasia épica', description: 'Mundos vastos, sagas longas e mapas rabiscados.', rules: 'Respeito sempre. Spoiler só sinalizado.', ownerEmail: '' },
  { id: 'clube-suspense-psicologico', name: 'Suspense psicológico', description: 'Mentes, segredos e viradas que tiram o sono.', rules: 'Spoiler só sinalizado. Respeito sempre.', ownerEmail: '' },
  { id: 'clube-investigacao', name: 'Investigação criminal', description: 'Detetives, pistas e o prazer de desvendar o caso.', rules: 'Spoiler só sinalizado. Respeito sempre.', bookId: 'livro-93', ownerEmail: '' },
  { id: 'clube-terror-misterio', name: 'Terror e mistério', description: 'Para ler com a luz acesa: clássicos e novos medos.', rules: 'Aviso de conteúdo quando precisar. Respeito sempre.', ownerEmail: '' },
  { id: 'clube-classicos', name: 'Literatura clássica', description: 'Os livros que atravessaram séculos, lidos sem pressa.', rules: 'Respeito sempre. Spoiler só sinalizado.', bookId: 'livro-2', ownerEmail: '' },
  { id: 'clube-autores-independentes', name: 'Autores independentes', description: 'Escritores brasileiros publicando direto, leitores descobrindo.', rules: 'Divulgue sua obra com respeito. Nada de spam.', ownerEmail: '' },
  { id: 'clube-ficcao-cientifica', name: 'Ficção científica', description: 'Futuros, planetas e perguntas sobre o presente.', rules: 'Respeito sempre. Spoiler só sinalizado.', ownerEmail: '' },
  { id: 'clube-poesia', name: 'Poesia', description: 'Versos para reler, compartilhar e guardar.', rules: 'Trecho só autorizado ou de domínio público.', ownerEmail: '' },
];

export async function loadClubs(): Promise<Club[]> {
  const stored = await readJson<Club[]>(CLUBS_KEY, []);
  const byId = new Map(stored.map((club) => [club.id, club]));
  const discovery = DISCOVERY_CLUBS.map(
    (club) => byId.get(club.id) ?? { ...club, members: [], createdAt: 0 },
  );
  const custom = stored.filter((club) => !DISCOVERY_CLUBS.some((item) => item.id === club.id));
  return [...custom, ...discovery];
}

export async function saveClubs(clubs: Club[]) {
  await AsyncStorage.setItem(CLUBS_KEY, JSON.stringify(clubs));
}

export async function loadChallenges(): Promise<ChallengesState> {
  return readJson<ChallengesState>(CHALLENGES_KEY, { annualGoal: 12 });
}

export async function saveChallenges(state: ChallengesState) {
  await AsyncStorage.setItem(CHALLENGES_KEY, JSON.stringify(state));
}

export function usernameFromEmail(email: string, profile?: CommunityProfile): string {
  if (profile?.username) return profile.username;
  return email.split('@')[0]?.replace(/[^a-z0-9._]/gi, '').toLowerCase() || 'leitor';
}

export function timeAgo(createdAt: number): string {
  if (!createdAt) return 'publicação anterior';
  const diff = Date.now() - createdAt;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `há ${days} d`;
  return new Date(createdAt).toLocaleDateString('pt-BR');
}
