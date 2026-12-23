import AsyncStorage from '@react-native-async-storage/async-storage';

// Entre Páginas — leitura compartilhada da AURA.
// Entidades persistidas neste aparelho (salas, participantes, convites,
// sessões, progressos, confirmações, comentários, críticas, mensagens,
// marcações, anotações, avaliações, diário e agendamentos), já no formato
// que a conta na nuvem vai sincronizar entre aparelhos. Nenhum dado é
// inventado: participante, progresso e mensagem só existem se alguém de
// verdade entrou, leu ou escreveu neste aparelho.

const KEY = 'aura:entre-paginas';

export type RoomMode = 'sincronizado' | 'livre';
export type RoomPrivacy = 'privada' | 'publica';
export type RoomStatus = 'ativa' | 'pausada' | 'concluida';
export type ParticipantState = 'lendo' | 'terminou' | 'aguardando' | 'ausente' | 'offline';

export type Participant = {
  email: string;
  name: string;
  joinedAt: number;
  /** Trecho atual (índice estável do parágrafo/capítulo), 0-based. */
  position: number;
  /** Confirmou que terminou o trecho compartilhado atual. */
  confirmedPosition?: number;
  lastSeenAt: number;
  /** Avaliou o livro ao concluir (1–5). */
  rating?: number;
  notifications: boolean;
};

export type RoomComment = {
  id: string;
  authorEmail: string;
  authorName: string;
  text: string;
  /** Trecho citado (posição estável + texto), quando comentário de trecho. */
  position?: number;
  quote?: string;
  chapter?: string;
  parentId?: string;
  mentions: string[];
  likes: string[];
  createdAt: number;
  editedAt?: number;
};

export type RoomCritique = {
  id: string;
  authorEmail: string;
  authorName: string;
  theme: string;
  text: string;
  rating?: number;
  /** Posição da leitura quando a crítica foi escrita (anti-spoiler). */
  position: number;
  likes: string[];
  createdAt: number;
};

export type RoomMessage = {
  id: string;
  authorEmail: string;
  authorName: string;
  text: string;
  quote?: string;
  replyToId?: string;
  reactions: Record<string, string[]>; // emoji -> e-mails
  createdAt: number;
  editedAt?: number;
  readBy: string[];
};

export type RoomMark = {
  id: string;
  authorEmail: string;
  authorName: string;
  position: number;
  quote: string;
  color: string;
  kind: 'destaque' | 'citacao' | 'anotacao';
  note?: string;
  shared: boolean;
  createdAt: number;
};

export type RoomMeeting = {
  id: string;
  title: string;
  dateLabel: string;
  timeLabel: string;
  chapterGoal: string;
  reminder: boolean;
  confirmedBy: string[];
  createdBy: string;
  createdAt: number;
};

export type ReadingRoom = {
  id: string;
  name: string;
  bookId: string;
  bookTitle: string;
  bookAuthor: string;
  ownerEmail: string;
  mode: RoomMode;
  privacy: RoomPrivacy;
  maxParticipants: number;
  startDateLabel?: string;
  goal?: string;
  inviteCode: string;
  inviteRevoked: boolean;
  status: RoomStatus;
  /** Trecho compartilhado atual no modo sincronizado. */
  sharedPosition: number;
  totalPositions: number;
  participants: Participant[];
  comments: RoomComment[];
  critiques: RoomCritique[];
  messages: RoomMessage[];
  marks: RoomMark[];
  meetings: RoomMeeting[];
  jointReview?: string;
  sharedToCommunity: boolean;
  createdAt: number;
  finishedAt?: number;
  lastActivityAt: number;
};

export type EntrePaginasData = { rooms: ReadingRoom[] };

const EMPTY: EntrePaginasData = { rooms: [] };

export async function loadEntrePaginas(): Promise<EntrePaginasData> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as EntrePaginasData;
    return { rooms: Array.isArray(parsed.rooms) ? parsed.rooms : [] };
  } catch {
    return EMPTY;
  }
}

export async function saveEntrePaginas(data: EntrePaginasData) {
  await AsyncStorage.setItem(KEY, JSON.stringify(data));
}

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Código de convite real e único entre as salas deste aparelho: AURA-XXXX. */
export function generateInviteCode(existing: ReadingRoom[]): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 200; attempt += 1) {
    let suffix = '';
    for (let i = 0; i < 4; i += 1) suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    const code = `AURA-${suffix}`;
    if (!existing.some((room) => room.inviteCode === code)) return code;
  }
  return `AURA-${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

export function inviteLink(code: string): string {
  return `https://livros-teal.vercel.app/?sala=${encodeURIComponent(code)}`;
}

export function findRoomByCode(rooms: ReadingRoom[], code: string): ReadingRoom | undefined {
  const clean = code.trim().toUpperCase();
  return rooms.find((room) => room.inviteCode === clean && !room.inviteRevoked);
}

export function isParticipant(room: ReadingRoom, email?: string | null): boolean {
  return !!email && room.participants.some((p) => p.email === email);
}

/** Estado real do participante a partir dos dados da sala (sem fingir presença). */
export function participantState(room: ReadingRoom, participant: Participant, now = Date.now()): ParticipantState {
  if (room.status === 'pausada') return 'ausente';
  const idleMinutes = (now - participant.lastSeenAt) / 60000;
  if (room.mode === 'sincronizado' && participant.confirmedPosition === room.sharedPosition) {
    const allConfirmed = room.participants.every((p) => p.confirmedPosition === room.sharedPosition);
    return allConfirmed ? 'lendo' : 'aguardando';
  }
  if (participant.position >= room.totalPositions - 1 && room.totalPositions > 0) return 'terminou';
  if (idleMinutes > 60 * 24) return 'offline';
  if (idleMinutes > 30) return 'ausente';
  return 'lendo';
}

export const PARTICIPANT_STATE_LABELS: Record<ParticipantState, string> = {
  lendo: 'Lendo',
  terminou: 'Terminou o trecho',
  aguardando: 'Aguardando os demais',
  ausente: 'Ausente',
  offline: 'Offline',
};

export function roomProgress(room: ReadingRoom): number {
  if (room.totalPositions <= 0) return 0;
  const position = room.mode === 'sincronizado'
    ? room.sharedPosition
    : Math.max(0, ...room.participants.map((p) => p.position));
  return Math.min(100, Math.round(((position + 1) / room.totalPositions) * 100));
}

export function participantProgress(room: ReadingRoom, participant: Participant): number {
  if (room.totalPositions <= 0) return 0;
  return Math.min(100, Math.round(((participant.position + 1) / room.totalPositions) * 100));
}

/**
 * Confirma o fim do trecho no modo sincronizado. O trecho só avança quando
 * TODOS os participantes ativos confirmaram — sem avanço duplicado: quem já
 * confirmou este trecho não confirma de novo.
 */
export function confirmTrecho(room: ReadingRoom, email: string): ReadingRoom {
  const now = Date.now();
  const participants = room.participants.map((p) =>
    p.email === email ? { ...p, confirmedPosition: room.sharedPosition, lastSeenAt: now } : p,
  );
  const allConfirmed = participants.length > 0 && participants.every((p) => p.confirmedPosition === room.sharedPosition);
  if (!allConfirmed) return { ...room, participants, lastActivityAt: now };
  const nextPosition = Math.min(room.totalPositions - 1, room.sharedPosition + 1);
  const finished = room.sharedPosition >= room.totalPositions - 1;
  return {
    ...room,
    participants: participants.map((p) => ({ ...p, position: Math.max(p.position, nextPosition), confirmedPosition: undefined })),
    sharedPosition: nextPosition,
    status: finished ? 'concluida' : room.status,
    finishedAt: finished ? now : room.finishedAt,
    lastActivityAt: now,
  };
}

export function touchParticipant(room: ReadingRoom, email: string): ReadingRoom {
  return {
    ...room,
    participants: room.participants.map((p) => (p.email === email ? { ...p, lastSeenAt: Date.now() } : p)),
  };
}

export function timeLabel(timestamp: number): string {
  const date = new Date(timestamp);
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  const time = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (sameDay) return time;
  return `${date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} · ${time}`;
}

export function dateLabel(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
}
