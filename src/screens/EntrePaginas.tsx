import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ImageBackground, Modal, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View,
  useWindowDimensions,
} from 'react-native';
import {
  ArrowRight, BookOpen, Bookmark, CalendarDays, Check, ChevronLeft, ChevronRight, Copy, Flag,
  Heart, Highlighter, Link2, Lock, MessageCircle, NotebookPen, Pause, Play, Plus, Quote,
  Send, Settings, Share2, Star, ThumbsUp, Trash2, Users, X,
} from 'lucide-react-native';
import QRCode from 'react-native-qrcode-svg';
import { books as catalogBooks, type Book } from '../data/books';
import { BookCover } from '../components/BookCard';
import { Avatar, Chip, EmptyState, PrimaryButton, ProgressBar, SecondaryButton } from '../components/ui';
import { storeBannerUri } from '../components/storeImages';
import { currentUser, type User } from '../services/auth';
import { loadCatalog } from '../services/catalog';
import { loadPosts, savePosts } from '../services/community';
import {
  PARTICIPANT_STATE_LABELS, confirmTrecho, dateLabel, findRoomByCode, generateInviteCode,
  inviteLink, isParticipant, loadEntrePaginas, newId, participantProgress, participantState,
  roomProgress, saveEntrePaginas, timeLabel, touchParticipant,
  type Participant, type ReadingRoom, type RoomMode,
} from '../services/entrePaginas';
import { colors, fonts, maxContentWidth, radius, spacing, tabBarClearance, touch, type } from '../theme';

// Entre Páginas — leitura compartilhada da AURA.
// "Mais do que ler juntos, viver a mesma história."
// Salas, comentários, críticas, chat, marcações, diário e encontros vivem
// neste aparelho por enquanto; a sincronização entre aparelhos diferentes
// chega com a conta na nuvem. Duas contas neste mesmo aparelho leem juntas
// de verdade na mesma sala.

type View_ =
  | { kind: 'central' }
  | { kind: 'present' }
  | { kind: 'create' }
  | { kind: 'invite'; roomId: string; justCreated?: boolean }
  | { kind: 'room'; roomId: string }
  | { kind: 'diary'; roomId: string }
  | { kind: 'finish'; roomId: string };

type RoomTab = 'ler' | 'comentarios' | 'criticas' | 'chat' | 'encontros';

const MARK_COLORS = ['#FF8500', '#E8B33D', '#E5484D', '#B26BE0', '#4D9DE0', '#3FB68B'];
const CRITIQUE_THEMES = [
  'Personagens', 'Narrativa', 'Enredo', 'Ritmo', 'Diálogos', 'Universo da obra',
  'Acontecimentos', 'Teorias', 'Avaliação do capítulo',
];

/** Trechos estáveis da obra: parágrafos dos capítulos ou da apresentação. */
export function bookTrechos(book: Book): { chapter: string; text: string }[] {
  if (book.chapters && book.chapters.length > 0) {
    const trechos: { chapter: string; text: string }[] = [];
    book.chapters.forEach((chapter) => {
      chapter.text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
        .forEach((text) => trechos.push({ chapter: chapter.title, text }));
    });
    if (trechos.length > 0) return trechos;
  }
  const sentences = book.synopsis.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
  const trechos = (sentences.length > 0 ? sentences : [book.synopsis]).map((text) => ({
    chapter: 'Apresentação da obra',
    text,
  }));
  trechos.push({
    chapter: 'Apresentação da obra',
    text: `Você está lendo a apresentação de “${book.title}”, de ${book.author}. O texto completo desta obra chega em breve à AURA — até lá, vocês já podem conversar, criticar e marcar trechos juntos por aqui.`,
  });
  return trechos;
}

async function copyText(text: string): Promise<boolean> {
  try {
    const nav = (globalThis as { navigator?: { clipboard?: { writeText: (t: string) => Promise<void> } } }).navigator;
    if (nav?.clipboard?.writeText) {
      await nav.clipboard.writeText(text);
      return true;
    }
  } catch { /* cai para o compartilhamento nativo */ }
  return false;
}

export function EntrePaginasBanner({ onOpen }: { onOpen: () => void }) {
  return (
    <ImageBackground source={{ uri: storeBannerUri }} style={styles.banner} imageStyle={styles.bannerImage}>
      <View style={styles.bannerShade}>
        <View style={styles.bannerIcon}><Users size={22} color={colors.accent} /></View>
        <Text style={styles.bannerTitle}>Entre Páginas</Text>
        <Text style={styles.bannerBody}>
          Leia com alguém, comente, critique e compartilhe cada capítulo.
        </Text>
        <Pressable style={styles.bannerButton} onPress={onOpen} accessibilityRole="button">
          <Text style={styles.bannerButtonText}>Iniciar leitura compartilhada</Text>
          <ArrowRight size={17} color={colors.onAccent} />
        </Pressable>
      </View>
    </ImageBackground>
  );
}

export function EntrePaginasScreen({
  onBack,
  onGoAccount,
  onGoStore,
}: {
  onBack: () => void;
  onGoAccount: () => void;
  onGoStore: () => void;
}) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [rooms, setRooms] = useState<ReadingRoom[]>([]);
  const [catalog, setCatalog] = useState<Book[]>(catalogBooks);
  const [view, setView] = useState<View_>({ kind: 'central' });
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const roomsRef = useRef<ReadingRoom[]>([]);
  roomsRef.current = rooms;

  const reload = useCallback(async () => {
    try {
      const [me, data, cat] = await Promise.all([currentUser(), loadEntrePaginas(), loadCatalog()]);
      setUser(me);
      setRooms(data.rooms);
      setCatalog(cat);
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const persist = useCallback(async (next: ReadingRoom[]) => {
    setRooms(next);
    await saveEntrePaginas({ rooms: next });
  }, []);

  const updateRoom = useCallback((roomId: string, updater: (room: ReadingRoom) => ReadingRoom) => {
    const next = roomsRef.current.map((room) => (room.id === roomId ? updater(room) : room));
    persist(next);
    return next.find((room) => room.id === roomId);
  }, [persist]);

  const bookOf = useCallback(
    (room: ReadingRoom): Book =>
      catalog.find((book) => book.id === room.bookId) ??
      catalogBooks.find((book) => book.id === room.bookId) ?? {
        id: room.bookId, title: room.bookTitle, author: room.bookAuthor, price: 0, free: true,
        shelf: 'Leitura compartilhada', synopsis: '', pages: 1, language: 'Português', color: '#2A2118',
      },
    [catalog],
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <BookOpen size={30} color={colors.accent} />
        <Text style={styles.centeredTitle}>Entre Páginas</Text>
        <Text style={styles.muted}>Preparando suas leituras compartilhadas…</Text>
      </View>
    );
  }
  if (loadError) {
    return (
      <View style={styles.centered}>
        <Text style={styles.centeredTitle}>Algo não carregou</Text>
        <Text style={styles.muted}>Feche e abra de novo. Suas salas continuam guardadas.</Text>
        <PrimaryButton label="Tentar de novo" onPress={reload} style={styles.centeredButton} />
      </View>
    );
  }
  if (!user) {
    return (
      <ScrollView style={styles.page} contentContainerStyle={styles.content}>
        <TopBar title="Entre Páginas" onBack={onBack} />
        <EntrePaginasBanner onOpen={onGoAccount} />
        <EmptyState
          title="Entre para ler junto"
          body="Crie sua conta grátis ou faça login para criar uma sala, convidar quem você ama e viver a mesma história."
          action={<PrimaryButton label="Criar conta ou entrar" onPress={onGoAccount} />}
        />
      </ScrollView>
    );
  }

  const room = 'roomId' in view ? rooms.find((item) => item.id === view.roomId) : undefined;

  return (
    <View style={styles.page}>
      {!!notice && (
        <Pressable style={styles.notice} onPress={() => setNotice('')}>
          <Text style={styles.noticeText}>{notice}</Text>
          <X size={16} color={colors.text} />
        </Pressable>
      )}
      {view.kind === 'present' ? (
        <PresentView onBack={() => setView({ kind: 'central' })} onCreate={() => setView({ kind: 'create' })}
          onJoin={() => setView({ kind: 'central' })} />
      ) : view.kind === 'create' ? (
        <CreateRoomView
          user={user} catalog={catalog} rooms={rooms}
          onBack={() => setView({ kind: 'central' })}
          onCreated={async (created) => {
            await persist([created, ...roomsRef.current]);
            setView({ kind: 'invite', roomId: created.id, justCreated: true });
          }}
        />
      ) : view.kind === 'invite' && room ? (
        <InviteView
          room={room} justCreated={view.justCreated} isOwner={room.ownerEmail === user.email}
          onBack={() => setView({ kind: 'central' })}
          onEnter={() => setView({ kind: 'room', roomId: room.id })}
          onRegenerate={() => updateRoom(room.id, (r) => ({
            ...r, inviteCode: generateInviteCode(roomsRef.current), inviteRevoked: false, lastActivityAt: Date.now(),
          }))}
          onRevoke={() => updateRoom(room.id, (r) => ({ ...r, inviteRevoked: true, lastActivityAt: Date.now() }))}
          setNotice={setNotice}
        />
      ) : view.kind === 'diary' && room ? (
        <DiaryView room={room} user={user} book={bookOf(room)}
          onBack={() => setView({ kind: 'room', roomId: room.id })} updateRoom={updateRoom} />
      ) : view.kind === 'finish' && room ? (
        <FinishView room={room} user={user} book={bookOf(room)}
          onBack={() => setView({ kind: 'central' })} onNext={onGoStore}
          onDiary={() => setView({ kind: 'diary', roomId: room.id })}
          updateRoom={updateRoom} setNotice={setNotice} />
      ) : view.kind === 'room' && room ? (
        <RoomView
          room={room} user={user} book={bookOf(room)}
          onBack={() => setView({ kind: 'central' })}
          onInvite={() => setView({ kind: 'invite', roomId: room.id })}
          onDiary={() => setView({ kind: 'diary', roomId: room.id })}
          onFinish={() => setView({ kind: 'finish', roomId: room.id })}
          updateRoom={updateRoom} setNotice={setNotice}
          onLeave={async () => {
            await persist(roomsRef.current.map((r) => r.id === room.id
              ? { ...r, participants: r.participants.filter((p) => p.email !== user.email), lastActivityAt: Date.now() }
              : r));
            setView({ kind: 'central' });
            setNotice('Você saiu da sala. Ela continua no seu histórico se voltar com o código.');
          }}
        />
      ) : (
        <CentralView
          user={user} rooms={rooms} bookOf={bookOf}
          onBack={onBack}
          onPresent={() => setView({ kind: 'present' })}
          onCreate={() => setView({ kind: 'create' })}
          onOpenRoom={(roomId) => {
            updateRoom(roomId, (r) => touchParticipant(r, user.email));
            setView({ kind: 'room', roomId });
          }}
          onJoin={async (code) => {
            const found = findRoomByCode(roomsRef.current, code);
            if (!found) return 'Código não encontrado. Confira as letras e tente de novo.';
            if (isParticipant(found, user.email)) {
              setView({ kind: 'room', roomId: found.id });
              return '';
            }
            if (found.participants.length >= found.maxParticipants) return 'Esta sala já está cheia.';
            const participant: Participant = {
              email: user.email, name: user.name, joinedAt: Date.now(),
              position: found.mode === 'sincronizado' ? found.sharedPosition : 0,
              lastSeenAt: Date.now(), notifications: true,
            };
            await persist(roomsRef.current.map((r) => r.id === found.id
              ? { ...r, participants: [...r.participants, participant], lastActivityAt: Date.now() }
              : r));
            setView({ kind: 'room', roomId: found.id });
            return '';
          }}
        />
      )}
    </View>
  );
}

function TopBar({ title, subtitle, onBack, right }: {
  title: string; subtitle?: string; onBack: () => void; right?: React.ReactNode;
}) {
  return (
    <View style={styles.topBar}>
      <Pressable onPress={onBack} accessibilityLabel="Voltar" style={styles.iconButton} hitSlop={8}>
        <ChevronLeft size={24} color={colors.text} />
      </Pressable>
      <View style={styles.topTitles}>
        <Text style={styles.topTitle} numberOfLines={1}>{title}</Text>
        {!!subtitle && <Text style={styles.topSub} numberOfLines={1}>{subtitle}</Text>}
      </View>
      {!!right && <View style={styles.topRight}>{right}</View>}
    </View>
  );
}

function PresentView({ onBack, onCreate, onJoin }: { onBack: () => void; onCreate: () => void; onJoin: () => void }) {
  const benefits = [
    { icon: Users, text: 'Leia em dupla ou em grupo' },
    { icon: MessageCircle, text: 'Comente trechos e compartilhe opiniões' },
    { icon: NotebookPen, text: 'Faça críticas e análises da história' },
    { icon: Highlighter, text: 'Marque trechos e crie anotações' },
    { icon: Check, text: 'Sincronize a leitura em tempo real' },
  ];
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <TopBar title="" onBack={onBack} />
      <ImageBackground source={{ uri: storeBannerUri }} style={styles.presentHero} imageStyle={styles.bannerImage}>
        <View style={styles.presentShade}>
          <BookOpen size={44} color={colors.accent} />
          <Text style={styles.presentTitle}>Entre Páginas</Text>
          <Text style={styles.presentSlogan}>Mais do que ler juntos,{'\n'}viver a mesma história.</Text>
        </View>
      </ImageBackground>
      <View style={styles.benefits}>
        {benefits.map((item) => {
          const Icon = item.icon;
          return (
            <View key={item.text} style={styles.benefitRow}>
              <Icon size={20} color={colors.accent} />
              <Text style={styles.benefitText}>{item.text}</Text>
            </View>
          );
        })}
      </View>
      <PrimaryButton label="Criar sala de leitura" onPress={onCreate} style={styles.fullButton} />
      <SecondaryButton label="Entrar com código" onPress={onJoin} style={styles.fullButton} />
      <Text style={styles.finePrint}>
        Suas salas ficam guardadas neste aparelho por enquanto. A leitura com quem está em outro
        aparelho chega com a conta na nuvem.
      </Text>
    </ScrollView>
  );
}

function CentralView({ user, rooms, bookOf, onBack, onPresent, onCreate, onOpenRoom, onJoin }: {
  user: User; rooms: ReadingRoom[]; bookOf: (room: ReadingRoom) => Book;
  onBack: () => void; onPresent: () => void; onCreate: () => void;
  onOpenRoom: (roomId: string) => void; onJoin: (code: string) => Promise<string>;
}) {
  const [code, setCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const mine = rooms.filter((room) => isParticipant(room, user.email));
  const ongoing = mine.filter((room) => room.status !== 'concluida');
  const finished = mine.filter((room) => room.status === 'concluida');
  const invitations = rooms.filter((room) => !isParticipant(room, user.email) && !room.inviteRevoked && room.privacy === 'publica');
  const history = [...mine].sort((a, b) => b.lastActivityAt - a.lastActivityAt);

  async function join() {
    if (code.trim().length < 4) { setJoinError('Digite o código da sala, como AURA-7F3K.'); return; }
    setJoinError(await onJoin(code));
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <TopBar title="Entre Páginas" subtitle="Mais do que ler juntos, viver a mesma história." onBack={onBack} />
      <EntrePaginasBanner onOpen={onPresent} />

      <View style={styles.joinCard}>
        <Text style={styles.cardTitle}>Entrar com código</Text>
        <Text style={styles.muted}>Recebeu um convite? Digite o código da sala para entrar na leitura.</Text>
        <View style={styles.inlineRow}>
          <TextInput
            style={[styles.input, styles.flexInput]} value={code} onChangeText={setCode}
            placeholder="AURA-7F3K" placeholderTextColor={colors.muted} autoCapitalize="characters"
          />
          <PrimaryButton label="Entrar" onPress={join} style={styles.inlineButton} />
        </View>
        {!!joinError && <Text style={styles.errorText}>{joinError}</Text>}
        <SecondaryButton label="Criar sala de leitura" onPress={onCreate} style={styles.fullButton} />
      </View>

      <SectionTitle title="Leituras em andamento" />
      {ongoing.length === 0 ? (
        <EmptyState title="Nenhuma leitura compartilhada ainda"
          body="Crie uma sala, escolha um livro e convide quem você ama para viver a mesma história."
          action={<PrimaryButton label="Criar minha primeira sala" onPress={onCreate} />} />
      ) : ongoing.map((room) => (
        <RoomCard key={room.id} room={room} book={bookOf(room)} onOpen={() => onOpenRoom(room.id)} />
      ))}

      {invitations.length > 0 && (
        <>
          <SectionTitle title="Convites e salas abertas" />
          {invitations.map((room) => (
            <RoomCard key={room.id} room={room} book={bookOf(room)} invite onOpen={() => onJoin(room.inviteCode)} />
          ))}
        </>
      )}

      {finished.length > 0 && (
        <>
          <SectionTitle title="Leituras concluídas" />
          {finished.map((room) => (
            <RoomCard key={room.id} room={room} book={bookOf(room)} onOpen={() => onOpenRoom(room.id)} />
          ))}
        </>
      )}

      {history.length > 0 && (
        <>
          <SectionTitle title="Histórico" />
          {history.map((room) => (
            <Pressable key={room.id} style={styles.historyRow} onPress={() => onOpenRoom(room.id)}>
              <BookOpen size={18} color={colors.accent} />
              <View style={styles.flexMin}>
                <Text style={styles.historyTitle} numberOfLines={1}>{room.name}</Text>
                <Text style={styles.muted} numberOfLines={1}>
                  {room.bookTitle} · última atividade {timeLabel(room.lastActivityAt)}
                </Text>
              </View>
              <ChevronRight size={18} color={colors.muted} />
            </Pressable>
          ))}
        </>
      )}
    </ScrollView>
  );
}

function SectionTitle({ title }: { title: string }) {
  return <Text style={styles.sectionTitle}>{title}</Text>;
}

function RoomCard({ room, book, onOpen, invite }: {
  room: ReadingRoom; book: Book; onOpen: () => void; invite?: boolean;
}) {
  const progress = roomProgress(room);
  return (
    <View style={styles.roomCard}>
      <BookCover book={book} width={64} />
      <View style={styles.roomCardBody}>
        <Text style={styles.roomName} numberOfLines={1}>{room.name}</Text>
        <Text style={styles.muted} numberOfLines={1}>{room.bookTitle} · {room.bookAuthor}</Text>
        <View style={styles.participantRow}>
          {room.participants.slice(0, 5).map((p) => <Avatar key={p.email} name={p.name} size={26} />)}
          <Text style={styles.muted}>
            {room.participants.length} {room.participants.length === 1 ? 'participante' : 'participantes'}
            {room.status === 'pausada' ? ' · pausada' : room.status === 'concluida' ? ' · concluída' : ''}
          </Text>
        </View>
        <ProgressBar value={progress} label={`${progress}%`} />
        <Text style={styles.caption}>Última atividade {timeLabel(room.lastActivityAt)}</Text>
        <PrimaryButton
          label={invite ? 'Aceitar convite' : room.status === 'concluida' ? 'Revisitar a leitura' : 'Continuar lendo juntos'}
          onPress={onOpen} style={styles.roomCardButton}
        />
      </View>
    </View>
  );
}

function CreateRoomView({ user, catalog, rooms, onBack, onCreated }: {
  user: User; catalog: Book[]; rooms: ReadingRoom[];
  onBack: () => void; onCreated: (room: ReadingRoom) => void;
}) {
  const [book, setBook] = useState<Book | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [name, setName] = useState('');
  const [mode, setMode] = useState<RoomMode>('sincronizado');
  const [privacy, setPrivacy] = useState<'privada' | 'publica'>('privada');
  const [maxParticipants, setMaxParticipants] = useState(2);
  const [startDate, setStartDate] = useState('');
  const [goal, setGoal] = useState('');
  const [error, setError] = useState('');
  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    const list = term
      ? catalog.filter((item) => `${item.title} ${item.author}`.toLowerCase().includes(term))
      : catalog;
    return list.slice(0, 30);
  }, [catalog, query]);

  function create() {
    if (!book) { setError('Escolha o livro da sala para continuar.'); return; }
    const trechos = bookTrechos(book);
    const now = Date.now();
    onCreated({
      id: newId('sala'),
      name: name.trim() || `Leitura de ${book.title}`,
      bookId: book.id, bookTitle: book.title, bookAuthor: book.author,
      ownerEmail: user.email, mode, privacy, maxParticipants,
      startDateLabel: startDate.trim() || undefined, goal: goal.trim() || undefined,
      inviteCode: generateInviteCode(rooms), inviteRevoked: false,
      status: 'ativa', sharedPosition: 0, totalPositions: trechos.length,
      participants: [{
        email: user.email, name: user.name, joinedAt: now, position: 0,
        lastSeenAt: now, notifications: true,
      }],
      comments: [], critiques: [], messages: [], marks: [], meetings: [],
      sharedToCommunity: false, createdAt: now, lastActivityAt: now,
    });
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <TopBar title="Criar sala de leitura" subtitle="Defina os detalhes da sua leitura compartilhada." onBack={onBack} />

      <Text style={styles.fieldLabel}>Livro da sala</Text>
      {book ? (
        <View style={styles.pickedBook}>
          <BookCover book={book} width={52} />
          <View style={styles.flexMin}>
            <Text style={styles.roomName} numberOfLines={2}>{book.title}</Text>
            <Text style={styles.muted} numberOfLines={1}>{book.author}</Text>
          </View>
          <Pressable style={styles.smallChip} onPress={() => setPickerOpen(true)}>
            <Text style={styles.smallChipText}>Trocar livro</Text>
          </Pressable>
        </View>
      ) : (
        <SecondaryButton label="Escolher livro da biblioteca ou do catálogo" onPress={() => setPickerOpen(true)} style={styles.fullButton} />
      )}

      <Text style={styles.fieldLabel}>Nome da sala</Text>
      <TextInput style={styles.input} value={name} onChangeText={(t) => setName(t.slice(0, 50))}
        placeholder="Ex.: Leitura com a Ana" placeholderTextColor={colors.muted} />
      <Text style={styles.captionRight}>{name.length}/50</Text>

      <Text style={styles.fieldLabel}>Modo de leitura</Text>
      <View style={styles.modeRow}>
        <Pressable style={[styles.modeCard, mode === 'sincronizado' && styles.modeActive]} onPress={() => setMode('sincronizado')}>
          <Users size={22} color={mode === 'sincronizado' ? colors.accent : colors.muted} />
          <Text style={styles.modeTitle}>Sincronizado</Text>
          <Text style={styles.muted}>O trecho avança quando todos confirmarem que terminaram.</Text>
        </Pressable>
        <Pressable style={[styles.modeCard, mode === 'livre' && styles.modeActive]} onPress={() => setMode('livre')}>
          <BookOpen size={22} color={mode === 'livre' ? colors.accent : colors.muted} />
          <Text style={styles.modeTitle}>Livre</Text>
          <Text style={styles.muted}>Cada participante lê no próprio ritmo e interage com os demais.</Text>
        </Pressable>
      </View>

      <Text style={styles.fieldLabel}>Quem vai ler com você</Text>
      <View style={styles.chipRow}>
        {[
          { label: 'Casal (2)', value: 2 }, { label: 'Amigos (até 6)', value: 6 },
          { label: 'Família (até 10)', value: 10 }, { label: 'Grupo (até 20)', value: 20 },
        ].map((option) => (
          <Chip key={option.value} label={option.label} active={maxParticipants === option.value}
            onPress={() => setMaxParticipants(option.value)} />
        ))}
      </View>

      <Text style={styles.fieldLabel}>Privacidade</Text>
      <View style={styles.chipRow}>
        <Chip label="Privada (com código)" active={privacy === 'privada'} onPress={() => setPrivacy('privada')} />
        <Chip label="Aberta na AURA" active={privacy === 'publica'} onPress={() => setPrivacy('publica')} />
      </View>
      <Text style={styles.muted}>
        {privacy === 'privada'
          ? 'Só entra quem tiver o código de convite.'
          : 'A sala aparece como convite aberto para leitores da AURA.'}
      </Text>

      <Text style={styles.fieldLabel}>Data de início (opcional)</Text>
      <TextInput style={styles.input} value={startDate} onChangeText={setStartDate}
        placeholder="Ex.: sábado, 10 de janeiro" placeholderTextColor={colors.muted} />
      <Text style={styles.fieldLabel}>Meta de leitura (opcional)</Text>
      <TextInput style={styles.input} value={goal} onChangeText={setGoal}
        placeholder="Ex.: um capítulo por noite" placeholderTextColor={colors.muted} />

      {!!error && <Text style={styles.errorText}>{error}</Text>}
      <PrimaryButton label="Criar sala" onPress={create} style={styles.fullButton} />
      <Text style={styles.finePrint}>
        O livro vem do catálogo grátis da AURA ou da sua biblioteca. Arquivos protegidos não são
        compartilhados entre participantes — cada pessoa lê com o acesso dela.
      </Text>

      <Modal visible={pickerOpen} transparent animationType="slide" onRequestClose={() => setPickerOpen(false)}>
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.cardTitle}>Escolher livro</Text>
              <Pressable onPress={() => setPickerOpen(false)} accessibilityLabel="Fechar" style={styles.iconButton}>
                <X size={20} color={colors.text} />
              </Pressable>
            </View>
            <TextInput style={styles.input} value={query} onChangeText={setQuery}
              placeholder="Buscar título ou autor" placeholderTextColor={colors.muted} />
            <ScrollView style={styles.pickerList}>
              {results.map((item) => (
                <Pressable key={item.id} style={styles.pickerRow} onPress={() => { setBook(item); setPickerOpen(false); setError(''); }}>
                  <BookCover book={item} width={40} />
                  <View style={styles.flexMin}>
                    <Text style={styles.historyTitle} numberOfLines={1}>{item.title}</Text>
                    <Text style={styles.muted} numberOfLines={1}>{item.author} · {item.shelf}</Text>
                  </View>
                  <ChevronRight size={18} color={colors.muted} />
                </Pressable>
              ))}
              {results.length === 0 && <Text style={styles.muted}>Nenhum livro encontrado com esse nome.</Text>}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

function InviteView({ room, justCreated, isOwner, onBack, onEnter, onRegenerate, onRevoke, setNotice }: {
  room: ReadingRoom; justCreated?: boolean; isOwner: boolean;
  onBack: () => void; onEnter: () => void; onRegenerate: () => void; onRevoke: () => void;
  setNotice: (text: string) => void;
}) {
  const link = inviteLink(room.inviteCode);
  async function shareInvite() {
    const message = `Vem ler comigo na AURA! Sala “${room.name}” — ${room.bookTitle}. Código: ${room.inviteCode} · ${link}`;
    try {
      await Share.share({ message, title: 'Convite Entre Páginas' });
    } catch {
      setNotice((await copyText(message)) ? 'Convite copiado. É só colar e enviar.' : `Código da sala: ${room.inviteCode}`);
    }
  }
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <TopBar title="Entre Páginas" onBack={onBack} />
      <View style={styles.inviteHero}>
        <View style={styles.successRing}><Check size={34} color={colors.accent} /></View>
        <Text style={styles.inviteTitle}>{justCreated ? 'Sala criada com sucesso!' : 'Convide para a sala'}</Text>
        <Text style={styles.mutedCenter}>
          Compartilhe o código com quem você quer convidar para ler “{room.bookTitle}” com você.
        </Text>
      </View>

      {room.inviteRevoked ? (
        <EmptyState title="Convite revogado"
          body="O código antigo não funciona mais. Gere um novo para convidar de novo."
          action={isOwner ? <PrimaryButton label="Gerar novo código" onPress={onRegenerate} /> : undefined} />
      ) : (
        <>
          <View style={styles.codeCard}>
            <Text style={styles.codeText}>{room.inviteCode}</Text>
            <Pressable accessibilityLabel="Copiar código" style={styles.iconButton}
              onPress={async () => setNotice((await copyText(room.inviteCode)) ? 'Código copiado.' : `Código: ${room.inviteCode}`)}>
              <Copy size={19} color={colors.text} />
            </Pressable>
          </View>
          <PrimaryButton label="Compartilhar convite" onPress={shareInvite} style={styles.fullButton} />
          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} /><Text style={styles.muted}>ou</Text><View style={styles.dividerLine} />
          </View>
          <View style={styles.qrRow}>
            <View style={styles.qrBox}>
              <QRCode value={link} size={132} color="#121315" backgroundColor="#FFFFFF" />
            </View>
            <View style={styles.flexMin}>
              <Text style={styles.cardTitle}>QR Code do convite</Text>
              <Text style={styles.muted}>Escaneie para abrir a AURA com o código da sala.</Text>
              <Pressable style={styles.linkRow}
                onPress={async () => setNotice((await copyText(link)) ? 'Link de convite copiado.' : link)}>
                <Link2 size={16} color={colors.accent} />
                <Text style={styles.linkText} numberOfLines={2}>{link}</Text>
              </Pressable>
            </View>
          </View>
          {isOwner && (
            <View style={styles.inlineRow}>
              <SecondaryButton label="Gerar novo código" onPress={onRegenerate} style={styles.flexButton} />
              <SecondaryButton label="Revogar convite" onPress={onRevoke} style={styles.flexButton} />
            </View>
          )}
        </>
      )}
      <SecondaryButton label="Ir para a sala" onPress={onEnter} style={styles.fullButton} />
    </ScrollView>
  );
}

function RoomView({ room, user, book, onBack, onInvite, onDiary, onFinish, updateRoom, setNotice, onLeave }: {
  room: ReadingRoom; user: User; book: Book;
  onBack: () => void; onInvite: () => void; onDiary: () => void; onFinish: () => void;
  updateRoom: (roomId: string, updater: (room: ReadingRoom) => ReadingRoom) => ReadingRoom | undefined;
  setNotice: (text: string) => void; onLeave: () => void;
}) {
  const { width } = useWindowDimensions();
  const desktop = width >= 1024;
  const [tab, setTab] = useState<RoomTab>('ler');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const me = room.participants.find((p) => p.email === user.email);
  const unread = room.messages.filter((m) => m.authorEmail !== user.email && !m.readBy.includes(user.email)).length;
  const progress = roomProgress(room);

  useEffect(() => {
    if (room.status === 'concluida') onFinish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.status]);

  const tabs: { id: RoomTab; label: string; badge?: number }[] = [
    { id: 'ler', label: 'Ler juntos' },
    { id: 'comentarios', label: 'Comentários' },
    { id: 'criticas', label: 'Críticas' },
    { id: 'chat', label: 'Chat', badge: unread },
    { id: 'encontros', label: 'Encontros' },
  ];

  const sidePanel = (
    <View style={desktop ? styles.sideColumn : undefined}>
      <View style={styles.participantsBlock}>
        {room.participants.map((participant) => {
          const state = participantState(room, participant);
          return (
            <View key={participant.email} style={styles.participantCard}>
              <Avatar name={participant.name} size={54} online={state === 'lendo'} />
              <Text style={styles.participantName} numberOfLines={1}>
                {participant.email === user.email ? `${participant.name} (você)` : participant.name}
              </Text>
              <Text style={styles.caption}>{PARTICIPANT_STATE_LABELS[state]}</Text>
              <ProgressBar value={participantProgress(room, participant)}
                label={`${participantProgress(room, participant)}%`} />
            </View>
          );
        })}
      </View>
      <Text style={styles.fieldLabel}>Progresso da leitura</Text>
      <ProgressBar value={progress} label={`${progress}%`} />
      <Text style={styles.muted}>
        {book.title} · trecho {Math.min(room.totalPositions, (room.mode === 'sincronizado' ? room.sharedPosition : me?.position ?? 0) + 1)} de {room.totalPositions}
        {room.goal ? ` · meta: ${room.goal}` : ''}
      </Text>
      {room.status === 'pausada' && (
        <Text style={styles.pausedNote}>Sessão pausada. Retome quando todo mundo estiver pronto.</Text>
      )}
      <SecondaryButton label="Nosso diário de leitura" onPress={onDiary} style={styles.fullButton} />
      <SecondaryButton label="Convidar para a sala" onPress={onInvite} style={styles.fullButton} />
    </View>
  );

  const tabContent = tab === 'ler' ? (
    <ReaderPane room={room} user={user} book={book} updateRoom={updateRoom} setNotice={setNotice}
      onGoComments={() => setTab('comentarios')} onGoCritiques={() => setTab('criticas')} />
  ) : tab === 'comentarios' ? (
    <CommentsPane room={room} user={user} updateRoom={updateRoom} />
  ) : tab === 'criticas' ? (
    <CritiquesPane room={room} user={user} updateRoom={updateRoom} />
  ) : tab === 'chat' ? (
    <ChatPane room={room} user={user} updateRoom={updateRoom} />
  ) : (
    <MeetingsPane room={room} user={user} updateRoom={updateRoom} />
  );

  return (
    <View style={styles.page}>
      <View style={[styles.content, styles.roomContent]}>
        <TopBar title={room.name} subtitle={`${room.bookTitle} · ${room.bookAuthor}`} onBack={onBack}
          right={
            <Pressable accessibilityLabel="Configurações da sala" style={styles.iconButton} onPress={() => setSettingsOpen(true)}>
              <Settings size={20} color={colors.text} />
            </Pressable>
          } />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsRow}>
          {tabs.map((item) => (
            <Pressable key={item.id} style={[styles.roomTab, tab === item.id && styles.roomTabActive]}
              onPress={() => setTab(item.id)}>
              <Text style={[styles.roomTabText, tab === item.id && styles.roomTabTextActive]}>{item.label}</Text>
              {!!item.badge && <View style={styles.badge}><Text style={styles.badgeText}>{item.badge}</Text></View>}
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {desktop ? (
        <View style={styles.desktopRow}>
          {leftOpen ? sidePanel : (
            <Pressable style={styles.collapseButton} onPress={() => setLeftOpen(true)} accessibilityLabel="Mostrar participantes">
              <Users size={18} color={colors.accent} />
            </Pressable>
          )}
          <ScrollView style={styles.desktopCenter} contentContainerStyle={styles.desktopCenterContent}>
            {tab === 'ler' ? tabContent : (
              <Text style={styles.mutedCenter}>A leitura fica no centro. Use as abas ao lado para comentários, críticas e chat.</Text>
            )}
            {tab === 'ler' && (
              <Pressable onPress={() => setLeftOpen(!leftOpen)}>
                <Text style={styles.linkText}>{leftOpen ? 'Recolher participantes' : 'Mostrar participantes'}</Text>
              </Pressable>
            )}
          </ScrollView>
          {rightOpen ? (
            <ScrollView style={styles.sideColumn} contentContainerStyle={styles.sideColumnContent}>
              {tab === 'ler' ? <CommentsPane room={room} user={user} updateRoom={updateRoom} compact /> : tabContent}
              <Pressable onPress={() => setRightOpen(false)}>
                <Text style={styles.linkText}>Recolher painel</Text>
              </Pressable>
            </ScrollView>
          ) : (
            <Pressable style={styles.collapseButton} onPress={() => setRightOpen(true)} accessibilityLabel="Mostrar comentários">
              <MessageCircle size={18} color={colors.accent} />
            </Pressable>
          )}
        </View>
      ) : (
        <ScrollView style={styles.page} contentContainerStyle={[styles.content, styles.roomScroll]}>
          {tab === 'ler' && sidePanel}
          {tabContent}
        </ScrollView>
      )}

      <RoomSettings
        visible={settingsOpen} room={room} user={user} onClose={() => setSettingsOpen(false)}
        updateRoom={updateRoom} setNotice={setNotice} onLeave={onLeave} onInvite={onInvite}
      />
    </View>
  );
}

function RoomSettings({ visible, room, user, onClose, updateRoom, setNotice, onLeave, onInvite }: {
  visible: boolean; room: ReadingRoom; user: User; onClose: () => void;
  updateRoom: (roomId: string, updater: (room: ReadingRoom) => ReadingRoom) => void;
  setNotice: (text: string) => void; onLeave: () => void; onInvite: () => void;
}) {
  const isOwner = room.ownerEmail === user.email;
  const me = room.participants.find((p) => p.email === user.email);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetBackdrop}>
        <View style={styles.sheet}>
          <View style={styles.sheetHeader}>
            <Text style={styles.cardTitle}>Configurações da sala</Text>
            <Pressable onPress={onClose} accessibilityLabel="Fechar" style={styles.iconButton}>
              <X size={20} color={colors.text} />
            </Pressable>
          </View>
          <ScrollView>
            <Text style={styles.muted}>
              {room.mode === 'sincronizado' ? 'Modo sincronizado' : 'Modo livre'} ·{' '}
              {room.privacy === 'privada' ? 'privada, só com código' : 'aberta na AURA'} · até {room.maxParticipants} participantes
              {room.startDateLabel ? ` · início: ${room.startDateLabel}` : ''}
            </Text>
            {room.status !== 'concluida' && (
              <SecondaryButton
                label={room.status === 'pausada' ? 'Retomar a sessão' : 'Pausar a sessão'}
                onPress={() => updateRoom(room.id, (r) => ({
                  ...r, status: r.status === 'pausada' ? 'ativa' : 'pausada', lastActivityAt: Date.now(),
                }))}
                style={styles.fullButton}
              />
            )}
            <SecondaryButton
              label={me?.notifications ? 'Silenciar notificações desta sala' : 'Ativar notificações desta sala'}
              onPress={() => updateRoom(room.id, (r) => ({
                ...r,
                participants: r.participants.map((p) => p.email === user.email ? { ...p, notifications: !p.notifications } : p),
              }))}
              style={styles.fullButton}
            />
            <SecondaryButton label="Ver convite e código" onPress={() => { onClose(); onInvite(); }} style={styles.fullButton} />

            <Text style={styles.fieldLabel}>Participantes</Text>
            {room.participants.map((participant) => (
              <View key={participant.email} style={styles.settingsRow}>
                <Avatar name={participant.name} size={36} />
                <View style={styles.flexMin}>
                  <Text style={styles.historyTitle} numberOfLines={1}>{participant.name}</Text>
                  <Text style={styles.caption}>
                    {participant.email === room.ownerEmail ? 'Criou a sala' : 'Participante'} · entrou em {dateLabel(participant.joinedAt)}
                  </Text>
                </View>
                {participant.email !== user.email && (
                  <>
                    <Pressable accessibilityLabel={`Denunciar ${participant.name}`} style={styles.iconButton}
                      onPress={() => setNotice('Denúncia registrada. A moderação da AURA vai olhar com calma.')}>
                      <Flag size={17} color={colors.muted} />
                    </Pressable>
                    {isOwner && (
                      confirmRemove === participant.email ? (
                        <Pressable style={styles.smallChipDanger}
                          onPress={() => {
                            updateRoom(room.id, (r) => ({
                              ...r,
                              participants: r.participants.filter((p) => p.email !== participant.email),
                              lastActivityAt: Date.now(),
                            }));
                            setConfirmRemove(null);
                            setNotice(`${participant.name} saiu da sala.`);
                          }}>
                          <Text style={styles.smallChipDangerText}>Confirmar</Text>
                        </Pressable>
                      ) : (
                        <Pressable accessibilityLabel={`Remover ${participant.name}`} style={styles.iconButton}
                          onPress={() => setConfirmRemove(participant.email)}>
                          <Trash2 size={17} color={colors.danger} />
                        </Pressable>
                      )
                    )}
                  </>
                )}
              </View>
            ))}
            <Text style={styles.finePrint}>
              Só participantes veem o chat, os comentários e as anotações compartilhadas desta sala.
              Anotações privadas são só suas.
            </Text>
            <SecondaryButton label="Sair da sala" onPress={() => { onClose(); onLeave(); }} style={styles.fullButton} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

type ReaderTheme = 'sepia' | 'claro' | 'escuro';

function ReaderPane({ room, user, book, updateRoom, setNotice, onGoComments, onGoCritiques }: {
  room: ReadingRoom; user: User; book: Book;
  updateRoom: (roomId: string, updater: (room: ReadingRoom) => ReadingRoom) => ReadingRoom | undefined;
  setNotice: (text: string) => void; onGoComments: () => void; onGoCritiques: () => void;
}) {
  const trechos = useMemo(() => bookTrechos(book), [book]);
  const me = room.participants.find((p) => p.email === user.email);
  const myPosition = room.mode === 'sincronizado' ? room.sharedPosition : me?.position ?? 0;
  const [position, setPosition] = useState(myPosition);
  const [theme, setTheme] = useState<ReaderTheme>('sepia');
  const [fontSize, setFontSize] = useState(18);
  const [fontName, setFontName] = useState<'Editorial' | 'OpenDyslexic' | 'Inter'>('Editorial');
  const [lineHeight, setLineHeight] = useState(1.65);
  const [margin, setMargin] = useState(22);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [action, setAction] = useState<'menu' | 'comentar' | 'critica' | 'anotacao'>('menu');
  const [draft, setDraft] = useState('');
  const [markColor, setMarkColor] = useState(MARK_COLORS[0]);
  const [noteShared, setNoteShared] = useState(true);
  const [bookmarks, setBookmarks] = useState<number[]>([]);

  useEffect(() => { setPosition(myPosition); }, [myPosition]);
  const current = trechos[Math.min(position, trechos.length - 1)];
  const palette = theme === 'sepia'
    ? { bg: '#F4ECD8', text: '#3B2F23', muted: '#7A6A55' }
    : theme === 'claro'
      ? { bg: '#FAFAF7', text: '#1A1A1A', muted: '#5A5A5A' }
      : { bg: '#17181B', text: '#F5F3EF', muted: '#A3A3A3' };
  const fontFamily = fontName === 'Inter' ? fonts.ui : fonts.brandMedium;
  const confirmed = me?.confirmedPosition === room.sharedPosition;
  const waitingFor = room.participants.filter((p) => p.confirmedPosition !== room.sharedPosition);
  const commentsAt = (pos: number) => room.comments.filter((c) => c.position === pos).length;
  const marksAt = (pos: number) => room.marks.filter((m) => m.position === pos && (m.shared || m.authorEmail === user.email));

  function moveTo(next: number) {
    const clamped = Math.max(0, Math.min(trechos.length - 1, next));
    setPosition(clamped);
    if (room.mode === 'livre') {
      updateRoom(room.id, (r) => ({
        ...r,
        participants: r.participants.map((p) => p.email === user.email
          ? { ...p, position: Math.max(p.position, clamped), lastSeenAt: Date.now() } : p),
        lastActivityAt: Date.now(),
      }));
    }
  }

  function finishTrecho() {
    const updated = updateRoom(room.id, (r) => confirmTrecho(r, user.email));
    if (updated && updated.sharedPosition > room.sharedPosition) {
      setNotice('Todo mundo terminou — próximo trecho liberado.');
    } else if (updated?.status === 'concluida') {
      setNotice('Vocês terminaram o livro juntos.');
    } else {
      setNotice('Você terminou este trecho. Aguardando os demais para avançar juntos.');
    }
  }

  function closeSheet() { setSelected(null); setAction('menu'); setDraft(''); }

  function saveSelection() {
    if (selected === null) return;
    const trecho = trechos[selected];
    const now = Date.now();
    if (action === 'comentar' && draft.trim()) {
      updateRoom(room.id, (r) => ({
        ...r, lastActivityAt: now,
        comments: [{
          id: newId('comentario'), authorEmail: user.email, authorName: user.name,
          text: draft.trim(), position: selected, quote: trecho.text, chapter: trecho.chapter,
          mentions: [], likes: [], createdAt: now,
        }, ...r.comments],
      }));
      setNotice('Comentário publicado no trecho.');
      closeSheet(); onGoComments(); return;
    }
    if (action === 'critica' && draft.trim()) {
      updateRoom(room.id, (r) => ({
        ...r, lastActivityAt: now,
        critiques: [{
          id: newId('critica'), authorEmail: user.email, authorName: user.name,
          theme: 'Avaliação do capítulo', text: draft.trim(), position: selected, likes: [], createdAt: now,
        }, ...r.critiques],
      }));
      setNotice('Crítica publicada.');
      closeSheet(); onGoCritiques(); return;
    }
    if (action === 'anotacao' && draft.trim()) {
      updateRoom(room.id, (r) => ({
        ...r, lastActivityAt: now,
        marks: [{
          id: newId('anotacao'), authorEmail: user.email, authorName: user.name,
          position: selected, quote: trecho.text, color: markColor, kind: 'anotacao',
          note: draft.trim(), shared: noteShared, createdAt: now,
        }, ...r.marks],
      }));
      setNotice(noteShared ? 'Anotação compartilhada com a sala.' : 'Anotação privada salva, só você vê.');
      closeSheet(); return;
    }
  }

  function addMark(kind: 'destaque' | 'citacao') {
    if (selected === null) return;
    updateRoom(room.id, (r) => ({
      ...r, lastActivityAt: Date.now(),
      marks: [{
        id: newId(kind), authorEmail: user.email, authorName: user.name,
        position: selected, quote: trechos[selected].text, color: markColor, kind,
        shared: true, createdAt: Date.now(),
      }, ...r.marks],
    }));
    setNotice(kind === 'destaque' ? 'Trecho destacado para a sala.' : 'Citação salva no diário da sala.');
    closeSheet();
  }

  async function shareTrecho() {
    if (selected === null) return;
    const message = `“${trechos[selected].text}” — ${book.title}, de ${book.author} (sala ${room.name} na AURA)`;
    updateRoom(room.id, (r) => ({
      ...r, lastActivityAt: Date.now(),
      messages: [...r.messages, {
        id: newId('msg'), authorEmail: user.email, authorName: user.name,
        text: 'Compartilhei um trecho da leitura:', quote: trechos[selected].text,
        reactions: {}, createdAt: Date.now(), readBy: [user.email],
      }],
    }));
    try { await Share.share({ message }); } catch { await copyText(message); }
    setNotice('Trecho compartilhado no chat da sala.');
    closeSheet();
  }

  return (
    <View>
      <View style={styles.readerHeader}>
        <View style={styles.flexMin}>
          <Text style={styles.cardTitle} numberOfLines={1}>{book.title}</Text>
          <Text style={styles.muted} numberOfLines={1}>
            {current.chapter} · trecho {position + 1} de {trechos.length}
          </Text>
        </View>
        <Pressable accessibilityLabel="Ajustes de leitura" style={styles.iconButton} onPress={() => setControlsOpen(!controlsOpen)}>
          <Text style={styles.aaText}>Aa</Text>
        </Pressable>
        <Pressable accessibilityLabel="Marcador neste trecho" style={styles.iconButton}
          onPress={() => {
            setBookmarks(bookmarks.includes(position) ? bookmarks.filter((b) => b !== position) : [...bookmarks, position]);
            setNotice(bookmarks.includes(position) ? 'Marcador removido.' : 'Trecho marcado para voltar depois.');
          }}>
          <Bookmark size={19} color={bookmarks.includes(position) ? colors.accent : colors.muted} />
        </Pressable>
      </View>

      {controlsOpen && (
        <View style={styles.readerControls}>
          <View style={styles.chipRow}>
            {(['sepia', 'claro', 'escuro'] as ReaderTheme[]).map((item) => (
              <Chip key={item} label={item === 'sepia' ? 'Sépia' : item === 'claro' ? 'Claro' : 'Escuro'}
                active={theme === item} onPress={() => setTheme(item)} />
            ))}
          </View>
          <View style={styles.chipRow}>
            {(['Editorial', 'OpenDyslexic', 'Inter'] as const).map((item) => (
              <Chip key={item} label={item} active={fontName === item} onPress={() => setFontName(item)} />
            ))}
          </View>
          <View style={styles.chipRow}>
            <Chip label="A−" onPress={() => setFontSize(Math.max(15, fontSize - 1))} />
            <Chip label="A+" onPress={() => setFontSize(Math.min(24, fontSize + 1))} />
            <Chip label="Espaçamento" onPress={() => setLineHeight(lineHeight >= 2 ? 1.45 : lineHeight + 0.2)} />
            <Chip label="Margens" onPress={() => setMargin(margin >= 38 ? 16 : margin + 8)} />
          </View>
          {bookmarks.length > 0 && (
            <View style={styles.chipRow}>
              {bookmarks.map((mark) => (
                <Chip key={mark} label={`Marcador · trecho ${mark + 1}`} onPress={() => moveTo(mark)} />
              ))}
            </View>
          )}
        </View>
      )}

      <View style={[styles.readerPage, { backgroundColor: palette.bg, paddingHorizontal: margin }]}>
        <Text style={[styles.readerChapter, { color: palette.text, fontFamily }]}>{current.chapter}</Text>
        {trechos.map((trecho, index) => {
          const isCurrent = index === position;
          const marks = marksAt(index);
          const commentCount = commentsAt(index);
          if (Math.abs(index - position) > 2 && trechos.length > 7) return null;
          return (
            <Pressable key={index} onPress={() => { moveTo(index); setSelected(index); }}
              accessibilityLabel={`Trecho ${index + 1}. Toque para destacar, comentar ou anotar.`}
              style={[
                styles.trecho,
                isCurrent && styles.trechoCurrent,
                marks[0] && { backgroundColor: `${marks[0].color}33` },
              ]}>
              <Text style={{ color: palette.text, fontFamily, fontSize, lineHeight: fontSize * lineHeight }}>
                {trecho.text}
              </Text>
              {(commentCount > 0 || marks.length > 0) && (
                <View style={styles.trechoMeta}>
                  {commentCount > 0 && (
                    <View style={styles.trechoBadge}>
                      <MessageCircle size={12} color={colors.accent} />
                      <Text style={styles.trechoBadgeText}>{commentCount}</Text>
                    </View>
                  )}
                  {marks.map((mark) => (
                    <View key={mark.id} style={[styles.markDot, { backgroundColor: mark.color }]} />
                  ))}
                </View>
              )}
            </Pressable>
          );
        })}
        <Text style={[styles.readerHint, { color: palette.muted }]}>
          Toque num trecho para destacar, comentar, criticar ou anotar.
        </Text>
      </View>

      <ProgressBar value={((position + 1) / trechos.length) * 100}
        label={`${position + 1} de ${trechos.length}`} />
      <View style={styles.inlineRow}>
        <SecondaryButton label="Trecho anterior" onPress={() => moveTo(position - 1)}
          disabled={position === 0} style={styles.flexButton} />
        {room.mode === 'livre' ? (
          <PrimaryButton label="Próximo trecho" onPress={() => moveTo(position + 1)}
            disabled={position >= trechos.length - 1} style={styles.flexButton} />
        ) : (
          <PrimaryButton
            label={confirmed ? 'Aguardando os demais' : 'Terminei de ler este trecho'}
            onPress={finishTrecho} disabled={confirmed || room.status === 'pausada'} style={styles.flexButton} />
        )}
      </View>
      {room.mode === 'sincronizado' && waitingFor.length > 0 && confirmed && (
        <Text style={styles.mutedCenter}>
          Faltam {waitingFor.map((p) => p.name).join(', ')} para o próximo trecho liberar.
        </Text>
      )}
      {room.mode === 'sincronizado' && position < room.sharedPosition && (
        <SecondaryButton label="Voltar ao trecho da sala" onPress={() => moveTo(room.sharedPosition)} style={styles.fullButton} />
      )}

      <Modal visible={selected !== null} transparent animationType="slide" onRequestClose={closeSheet}>
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.cardTitle}>Trecho selecionado</Text>
              <Pressable onPress={closeSheet} accessibilityLabel="Fechar" style={styles.iconButton}>
                <X size={20} color={colors.text} />
              </Pressable>
            </View>
            {selected !== null && (
              <Text style={styles.quoteText} numberOfLines={4}>“{trechos[selected].text}”</Text>
            )}
            {action === 'menu' ? (
              <>
                <View style={styles.colorRow}>
                  {MARK_COLORS.map((color) => (
                    <Pressable key={color} accessibilityLabel={`Cor ${color}`}
                      style={[styles.colorDot, { backgroundColor: color }, markColor === color && styles.colorDotActive]}
                      onPress={() => setMarkColor(color)} />
                  ))}
                </View>
                {[
                  { icon: Highlighter, label: 'Destacar', run: () => addMark('destaque') },
                  { icon: MessageCircle, label: 'Comentar', run: () => setAction('comentar') },
                  { icon: NotebookPen, label: 'Adicionar crítica', run: () => setAction('critica') },
                  { icon: Quote, label: 'Salvar citação', run: () => addMark('citacao') },
                  { icon: Bookmark, label: 'Criar anotação', run: () => setAction('anotacao') },
                  { icon: Share2, label: 'Compartilhar com participantes', run: shareTrecho },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <Pressable key={item.label} style={styles.menuRow} onPress={item.run}>
                      <Icon size={19} color={colors.accent} />
                      <Text style={styles.menuText}>{item.label}</Text>
                    </Pressable>
                  );
                })}
              </>
            ) : (
              <>
                <TextInput style={[styles.input, styles.textArea]} value={draft} onChangeText={setDraft} multiline
                  placeholder={action === 'comentar' ? 'O que esse trecho despertou em você?'
                    : action === 'critica' ? 'Sua análise deste trecho ou capítulo…'
                    : 'Sua anotação sobre este trecho…'}
                  placeholderTextColor={colors.muted} />
                {action === 'anotacao' && (
                  <View style={styles.chipRow}>
                    <Chip label="Compartilhada com a sala" active={noteShared} onPress={() => setNoteShared(true)} />
                    <Chip label="Privada, só minha" active={!noteShared} onPress={() => setNoteShared(false)} />
                  </View>
                )}
                <PrimaryButton label="Publicar" onPress={saveSelection} disabled={!draft.trim()} style={styles.fullButton} />
                <SecondaryButton label="Voltar" onPress={() => setAction('menu')} style={styles.fullButton} />
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function CommentsPane({ room, user, updateRoom, compact }: {
  room: ReadingRoom; user: User; compact?: boolean;
  updateRoom: (roomId: string, updater: (room: ReadingRoom) => ReadingRoom) => void;
}) {
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const roots = room.comments.filter((c) => !c.parentId);
  const repliesOf = (id: string) => room.comments.filter((c) => c.parentId === id).reverse();

  function publish() {
    if (!draft.trim()) return;
    const mentions = room.participants
      .filter((p) => draft.toLowerCase().includes(`@${p.name.split(' ')[0].toLowerCase()}`))
      .map((p) => p.email);
    if (editing) {
      updateRoom(room.id, (r) => ({
        ...r, lastActivityAt: Date.now(),
        comments: r.comments.map((c) => c.id === editing ? { ...c, text: draft.trim(), editedAt: Date.now() } : c),
      }));
      setEditing(null);
    } else {
      updateRoom(room.id, (r) => ({
        ...r, lastActivityAt: Date.now(),
        comments: [{
          id: newId('comentario'), authorEmail: user.email, authorName: user.name,
          text: draft.trim(), parentId: replyTo ?? undefined, mentions, likes: [], createdAt: Date.now(),
        }, ...r.comments],
      }));
    }
    setDraft(''); setReplyTo(null);
  }

  const renderComment = (comment: ReadingRoom['comments'][number], nested = false) => (
    <View key={comment.id} style={[styles.commentRow, nested && styles.commentNested]}>
      <Avatar name={comment.authorName} size={38} />
      <View style={styles.flexMin}>
        <Text style={styles.commentHead}>
          {comment.authorName} <Text style={styles.caption}>· {timeLabel(comment.createdAt)}{comment.editedAt ? ' · editado' : ''}</Text>
        </Text>
        {!!comment.quote && <Text style={styles.quoteSmall} numberOfLines={3}>“{comment.quote}”</Text>}
        <Text style={styles.bodyText}>{comment.text}</Text>
        <View style={styles.commentActions}>
          <Pressable style={styles.actionRow} accessibilityLabel="Curtir comentário"
            onPress={() => updateRoom(room.id, (r) => ({
              ...r,
              comments: r.comments.map((c) => c.id === comment.id
                ? { ...c, likes: c.likes.includes(user.email) ? c.likes.filter((e) => e !== user.email) : [...c.likes, user.email] }
                : c),
            }))}>
            <Heart size={15} color={comment.likes.includes(user.email) ? colors.danger : colors.muted} />
            <Text style={styles.caption}>{comment.likes.length}</Text>
          </Pressable>
          {!nested && (
            <Pressable onPress={() => setReplyTo(comment.id)}><Text style={styles.captionLink}>Responder</Text></Pressable>
          )}
          {comment.authorEmail === user.email && (
            <>
              <Pressable onPress={() => { setEditing(comment.id); setDraft(comment.text); }}>
                <Text style={styles.captionLink}>Editar</Text>
              </Pressable>
              <Pressable onPress={() => updateRoom(room.id, (r) => ({
                ...r, comments: r.comments.filter((c) => c.id !== comment.id && c.parentId !== comment.id),
              }))}>
                <Text style={styles.captionDanger}>Excluir</Text>
              </Pressable>
            </>
          )}
        </View>
        {repliesOf(comment.id).map((reply) => renderComment(reply, true))}
      </View>
    </View>
  );

  return (
    <View>
      {!compact && <Text style={styles.cardTitle}>Comentários da leitura</Text>}
      {roots.length === 0 ? (
        <EmptyState title="Nenhum comentário ainda"
          body="Comente um trecho ou capítulo e comece a conversa sobre a história." />
      ) : roots.map((comment) => renderComment(comment))}
      {!!replyTo && (
        <View style={styles.replyBanner}>
          <Text style={styles.caption}>Respondendo a um comentário</Text>
          <Pressable onPress={() => setReplyTo(null)}><X size={15} color={colors.muted} /></Pressable>
        </View>
      )}
      <View style={styles.chipRow}>
        {room.participants.filter((p) => p.email !== user.email).map((p) => (
          <Chip key={p.email} label={`@${p.name.split(' ')[0]}`}
            onPress={() => setDraft(`${draft}@${p.name.split(' ')[0]} `)} />
        ))}
      </View>
      <View style={styles.composerRow}>
        <TextInput style={[styles.input, styles.flexInput]} value={draft} onChangeText={setDraft}
          placeholder={editing ? 'Editar comentário…' : 'Adicionar um comentário…'} placeholderTextColor={colors.muted} />
        <Pressable style={styles.sendButton} onPress={publish} accessibilityLabel="Publicar comentário">
          <Send size={19} color={colors.onAccent} />
        </Pressable>
      </View>
    </View>
  );
}

function CritiquesPane({ room, user, updateRoom }: {
  room: ReadingRoom; user: User;
  updateRoom: (roomId: string, updater: (room: ReadingRoom) => ReadingRoom) => void;
}) {
  const [draft, setDraft] = useState('');
  const [theme, setTheme] = useState(CRITIQUE_THEMES[0]);
  const [rating, setRating] = useState(0);
  const [revealed, setRevealed] = useState<string[]>([]);
  const me = room.participants.find((p) => p.email === user.email);
  const myPosition = room.mode === 'sincronizado' ? room.sharedPosition : me?.position ?? 0;

  function publish() {
    if (!draft.trim()) return;
    updateRoom(room.id, (r) => ({
      ...r, lastActivityAt: Date.now(),
      critiques: [{
        id: newId('critica'), authorEmail: user.email, authorName: user.name, theme,
        text: draft.trim(), rating: rating || undefined, position: myPosition, likes: [], createdAt: Date.now(),
      }, ...r.critiques],
    }));
    setDraft(''); setRating(0);
  }

  return (
    <View>
      <Text style={styles.cardTitle}>Críticas da leitura</Text>
      <Text style={styles.muted}>
        Análises de personagens, narrativa, ritmo e teorias — separadas do chat, com proteção
        contra spoilers para quem ainda não chegou lá.
      </Text>
      {room.critiques.length === 0 ? (
        <EmptyState title="Nenhuma crítica ainda" body="Escreva a primeira análise desta leitura." />
      ) : room.critiques.map((critique) => {
        const spoiler = critique.position > myPosition && critique.authorEmail !== user.email && !revealed.includes(critique.id);
        return (
          <View key={critique.id} style={styles.commentRow}>
            <Avatar name={critique.authorName} size={38} />
            <View style={styles.flexMin}>
              <Text style={styles.commentHead}>
                {critique.authorName} <Text style={styles.caption}>· {critique.theme} · {timeLabel(critique.createdAt)}</Text>
              </Text>
              {!!critique.rating && (
                <View style={styles.starRow}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star key={star} size={15} color={star <= (critique.rating ?? 0) ? colors.accent : colors.border} />
                  ))}
                </View>
              )}
              {spoiler ? (
                <Pressable style={styles.spoilerBox} onPress={() => setRevealed([...revealed, critique.id])}>
                  <Lock size={16} color={colors.accent} />
                  <Text style={styles.muted}>Crítica de um trecho à frente do seu. Toque para revelar mesmo assim.</Text>
                </Pressable>
              ) : (
                <Text style={styles.bodyText}>{critique.text}</Text>
              )}
              <View style={styles.commentActions}>
                <Pressable style={styles.actionRow} accessibilityLabel="Curtir crítica"
                  onPress={() => updateRoom(room.id, (r) => ({
                    ...r,
                    critiques: r.critiques.map((c) => c.id === critique.id
                      ? { ...c, likes: c.likes.includes(user.email) ? c.likes.filter((e) => e !== user.email) : [...c.likes, user.email] }
                      : c),
                  }))}>
                  <Heart size={15} color={critique.likes.includes(user.email) ? colors.danger : colors.muted} />
                  <Text style={styles.caption}>{critique.likes.length}</Text>
                </Pressable>
                {critique.authorEmail === user.email && (
                  <Pressable onPress={() => updateRoom(room.id, (r) => ({
                    ...r, critiques: r.critiques.filter((c) => c.id !== critique.id),
                  }))}>
                    <Text style={styles.captionDanger}>Excluir</Text>
                  </Pressable>
                )}
              </View>
            </View>
          </View>
        );
      })}

      <Text style={styles.fieldLabel}>Nova crítica</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipScroll}>
        {CRITIQUE_THEMES.map((item) => (
          <Chip key={item} label={item} active={theme === item} onPress={() => setTheme(item)} />
        ))}
      </ScrollView>
      <View style={styles.starRow}>
        {[1, 2, 3, 4, 5].map((star) => (
          <Pressable key={star} onPress={() => setRating(rating === star ? 0 : star)}
            accessibilityLabel={`${star} estrelas`} style={styles.starButton}>
            <Star size={24} color={star <= rating ? colors.accent : colors.border} />
          </Pressable>
        ))}
        <Text style={styles.caption}>{rating ? `${rating} de 5` : 'Avaliação opcional'}</Text>
      </View>
      <TextInput style={[styles.input, styles.textArea]} value={draft} onChangeText={setDraft} multiline
        placeholder="Escreva sua crítica…" placeholderTextColor={colors.muted} />
      <PrimaryButton label="Publicar crítica" onPress={publish} disabled={!draft.trim()} style={styles.fullButton} />
    </View>
  );
}

function ChatPane({ room, user, updateRoom }: {
  room: ReadingRoom; user: User;
  updateRoom: (roomId: string, updater: (room: ReadingRoom) => ReadingRoom) => void;
}) {
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  useEffect(() => {
    if (room.messages.some((m) => m.authorEmail !== user.email && !m.readBy.includes(user.email))) {
      updateRoom(room.id, (r) => ({
        ...r,
        messages: r.messages.map((m) => m.readBy.includes(user.email) ? m : { ...m, readBy: [...m.readBy, user.email] }),
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.messages.length]);

  function publish() {
    if (!draft.trim()) return;
    if (editing) {
      updateRoom(room.id, (r) => ({
        ...r, messages: r.messages.map((m) => m.id === editing ? { ...m, text: draft.trim(), editedAt: Date.now() } : m),
      }));
      setEditing(null);
    } else {
      updateRoom(room.id, (r) => ({
        ...r, lastActivityAt: Date.now(),
        messages: [...r.messages, {
          id: newId('msg'), authorEmail: user.email, authorName: user.name, text: draft.trim(),
          replyToId: replyTo ?? undefined, reactions: {}, createdAt: Date.now(), readBy: [user.email],
        }],
      }));
    }
    setDraft(''); setReplyTo(null);
  }

  function react(messageId: string, kind: string) {
    updateRoom(room.id, (r) => ({
      ...r,
      messages: r.messages.map((m) => {
        if (m.id !== messageId) return m;
        const current = m.reactions[kind] ?? [];
        return {
          ...m,
          reactions: {
            ...m.reactions,
            [kind]: current.includes(user.email) ? current.filter((e) => e !== user.email) : [...current, user.email],
          },
        };
      }),
    }));
  }

  return (
    <View>
      <Text style={styles.cardTitle}>Chat da sala</Text>
      <Text style={styles.muted}>Conversa privada entre os participantes. Nunca aparece na comunidade.</Text>
      {room.messages.length === 0 && (
        <EmptyState title="Nenhuma mensagem ainda" body="Mande a primeira: “já terminou essa página?”" />
      )}
      <View style={styles.chatList}>
        {room.messages.map((message) => {
          const mine = message.authorEmail === user.email;
          const replied = message.replyToId ? room.messages.find((m) => m.id === message.replyToId) : undefined;
          return (
            <View key={message.id} style={[styles.bubbleRow, mine && styles.bubbleRowMine]}>
              {!mine && <Avatar name={message.authorName} size={32} />}
              <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                {!mine && <Text style={styles.bubbleAuthor}>{message.authorName}</Text>}
                {!!replied && <Text style={styles.bubbleQuote} numberOfLines={2}>↩ {replied.text}</Text>}
                {!!message.quote && <Text style={styles.bubbleQuote}>“{message.quote}”</Text>}
                <Text style={mine ? styles.bubbleTextMine : styles.bubbleText}>{message.text}</Text>
                <Text style={styles.bubbleTime}>
                  {timeLabel(message.createdAt)}{message.editedAt ? ' · editada' : ''}
                </Text>
                <View style={styles.commentActions}>
                  <Pressable style={styles.actionRow} onPress={() => react(message.id, 'coracao')} accessibilityLabel="Reagir com coração">
                    <Heart size={14} color={(message.reactions.coracao ?? []).includes(user.email) ? colors.danger : colors.muted} />
                    {!!(message.reactions.coracao?.length) && <Text style={styles.caption}>{message.reactions.coracao.length}</Text>}
                  </Pressable>
                  <Pressable style={styles.actionRow} onPress={() => react(message.id, 'joinha')} accessibilityLabel="Reagir com joinha">
                    <ThumbsUp size={14} color={(message.reactions.joinha ?? []).includes(user.email) ? colors.accent : colors.muted} />
                    {!!(message.reactions.joinha?.length) && <Text style={styles.caption}>{message.reactions.joinha.length}</Text>}
                  </Pressable>
                  <Pressable onPress={() => setReplyTo(message.id)}><Text style={styles.captionLink}>Responder</Text></Pressable>
                  {mine && (
                    <>
                      <Pressable onPress={() => { setEditing(message.id); setDraft(message.text); }}>
                        <Text style={styles.captionLink}>Editar</Text>
                      </Pressable>
                      <Pressable onPress={() => updateRoom(room.id, (r) => ({
                        ...r, messages: r.messages.filter((m) => m.id !== message.id),
                      }))}>
                        <Text style={styles.captionDanger}>Excluir</Text>
                      </Pressable>
                    </>
                  )}
                </View>
              </View>
            </View>
          );
        })}
      </View>
      {!!replyTo && (
        <View style={styles.replyBanner}>
          <Text style={styles.caption}>Respondendo a uma mensagem</Text>
          <Pressable onPress={() => setReplyTo(null)}><X size={15} color={colors.muted} /></Pressable>
        </View>
      )}
      <View style={styles.composerRow}>
        <TextInput style={[styles.input, styles.flexInput]} value={draft} onChangeText={setDraft}
          placeholder={editing ? 'Editar mensagem…' : 'Digite uma mensagem…'} placeholderTextColor={colors.muted} />
        <Pressable style={styles.sendButton} onPress={publish} accessibilityLabel="Enviar mensagem">
          <Send size={19} color={colors.onAccent} />
        </Pressable>
      </View>
    </View>
  );
}

function MeetingsPane({ room, user, updateRoom }: {
  room: ReadingRoom; user: User;
  updateRoom: (roomId: string, updater: (room: ReadingRoom) => ReadingRoom) => void;
}) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [goal, setGoal] = useState('');
  const [reminder, setReminder] = useState(true);
  const me = room.participants.find((p) => p.email === user.email);

  function create() {
    if (!title.trim() || !date.trim()) return;
    updateRoom(room.id, (r) => ({
      ...r, lastActivityAt: Date.now(),
      meetings: [...r.meetings, {
        id: newId('encontro'), title: title.trim(), dateLabel: date.trim(),
        timeLabel: time.trim() || 'horário a combinar', chapterGoal: goal.trim(),
        reminder, confirmedBy: [user.email], createdBy: user.email, createdAt: Date.now(),
      }],
    }));
    setTitle(''); setDate(''); setTime(''); setGoal('');
  }

  return (
    <View>
      <Text style={styles.cardTitle}>Encontros de leitura</Text>
      <Text style={styles.muted}>
        Agende o próximo capítulo juntos. Cada pessoa controla as próprias notificações
        {me?.notifications ? ' — as suas estão ativadas nesta sala.' : ' — as suas estão silenciadas nesta sala.'}
      </Text>
      {room.meetings.length === 0 ? (
        <EmptyState title="Nenhum encontro marcado" body="Marque data, horário e a meta do próximo encontro." />
      ) : room.meetings.map((meeting) => {
        const confirmed = meeting.confirmedBy.includes(user.email);
        return (
          <View key={meeting.id} style={styles.meetingCard}>
            <CalendarDays size={22} color={colors.accent} />
            <View style={styles.flexMin}>
              <Text style={styles.historyTitle}>{meeting.title}</Text>
              <Text style={styles.muted}>
                {meeting.dateLabel} · {meeting.timeLabel}
                {meeting.chapterGoal ? ` · meta: ${meeting.chapterGoal}` : ''}
                {meeting.reminder ? ' · com lembrete' : ''}
              </Text>
              <Text style={styles.caption}>
                Presença confirmada: {room.participants.filter((p) => meeting.confirmedBy.includes(p.email)).map((p) => p.name).join(', ') || 'ninguém ainda'}
              </Text>
              <View style={styles.inlineRow}>
                <SecondaryButton label={confirmed ? 'Presença confirmada' : 'Confirmar presença'}
                  onPress={() => updateRoom(room.id, (r) => ({
                    ...r,
                    meetings: r.meetings.map((m) => m.id === meeting.id
                      ? { ...m, confirmedBy: confirmed ? m.confirmedBy.filter((e) => e !== user.email) : [...m.confirmedBy, user.email] }
                      : m),
                  }))}
                  style={styles.flexButton} />
                {meeting.createdBy === user.email && (
                  <SecondaryButton label="Cancelar"
                    onPress={() => updateRoom(room.id, (r) => ({ ...r, meetings: r.meetings.filter((m) => m.id !== meeting.id) }))}
                    style={styles.flexButton} />
                )}
              </View>
            </View>
          </View>
        );
      })}
      <Text style={styles.fieldLabel}>Novo encontro</Text>
      <TextInput style={styles.input} value={title} onChangeText={setTitle}
        placeholder="Ex.: Capítulo 12 com café" placeholderTextColor={colors.muted} />
      <View style={styles.inlineRow}>
        <TextInput style={[styles.input, styles.flexInput]} value={date} onChangeText={setDate}
          placeholder="Data — ex.: sábado, 10/01" placeholderTextColor={colors.muted} />
        <TextInput style={[styles.input, styles.flexInput]} value={time} onChangeText={setTime}
          placeholder="Hora — ex.: 20h" placeholderTextColor={colors.muted} />
      </View>
      <TextInput style={styles.input} value={goal} onChangeText={setGoal}
        placeholder="Meta — ex.: até o capítulo 14" placeholderTextColor={colors.muted} />
      <View style={styles.chipRow}>
        <Chip label="Lembrar participantes" active={reminder} onPress={() => setReminder(true)} />
        <Chip label="Sem lembrete" active={!reminder} onPress={() => setReminder(false)} />
      </View>
      <PrimaryButton label="Agendar encontro" onPress={create} disabled={!title.trim() || !date.trim()} style={styles.fullButton} />
    </View>
  );
}

function DiaryView({ room, user, book, onBack, updateRoom }: {
  room: ReadingRoom; user: User; book: Book; onBack: () => void;
  updateRoom: (roomId: string, updater: (room: ReadingRoom) => ReadingRoom) => void;
}) {
  const [review, setReview] = useState(room.jointReview ?? '');
  const quotes = room.marks.filter((m) => m.kind === 'citacao' || m.kind === 'destaque');
  const sharedNotes = room.marks.filter((m) => m.kind === 'anotacao' && m.shared);
  const myNotes = room.marks.filter((m) => m.kind === 'anotacao' && !m.shared && m.authorEmail === user.email);
  const topComments = [...room.comments].sort((a, b) => b.likes.length - a.likes.length).slice(0, 5);
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <TopBar title="Nosso diário de leitura" subtitle={room.name} onBack={onBack} />
      <View style={styles.roomCard}>
        <BookCover book={book} width={72} />
        <View style={styles.roomCardBody}>
          <Text style={styles.roomName}>{room.bookTitle}</Text>
          <Text style={styles.muted}>{room.bookAuthor}</Text>
          <Text style={styles.caption}>
            Começou em {dateLabel(room.createdAt)}
            {room.finishedAt ? ` · terminou em ${dateLabel(room.finishedAt)}` : ' · leitura em andamento'}
          </Text>
          <Text style={styles.caption}>
            Com {room.participants.map((p) => p.name).join(', ')}
            {room.goal ? ` · meta: ${room.goal}` : ''}
          </Text>
          <ProgressBar value={roomProgress(room)} label={`${roomProgress(room)}%`} />
          {room.participants.some((p) => p.rating) && (
            <Text style={styles.caption}>
              Avaliações: {room.participants.filter((p) => p.rating).map((p) => `${p.name} ${p.rating}/5`).join(' · ')}
            </Text>
          )}
        </View>
      </View>

      <SectionTitle title="Citações e destaques favoritos" />
      {quotes.length === 0
        ? <Text style={styles.muted}>Nenhuma citação salva ainda. Toque num trecho durante a leitura para guardar.</Text>
        : quotes.map((mark) => (
          <View key={mark.id} style={[styles.diaryQuote, { borderLeftColor: mark.color }]}>
            <Text style={styles.bodyText}>“{mark.quote}”</Text>
            <Text style={styles.caption}>Guardado por {mark.authorName} · {timeLabel(mark.createdAt)}</Text>
          </View>
        ))}

      <SectionTitle title="Anotações compartilhadas" />
      {sharedNotes.length === 0
        ? <Text style={styles.muted}>Nenhuma anotação compartilhada ainda.</Text>
        : sharedNotes.map((mark) => (
          <View key={mark.id} style={styles.diaryQuote}>
            <Text style={styles.bodyText}>{mark.note}</Text>
            <Text style={styles.caption}>Sobre “{mark.quote}” · {mark.authorName}</Text>
          </View>
        ))}
      {myNotes.length > 0 && (
        <>
          <SectionTitle title="Suas anotações privadas" />
          {myNotes.map((mark) => (
            <View key={mark.id} style={styles.diaryQuote}>
              <Text style={styles.bodyText}>{mark.note}</Text>
              <Text style={styles.caption}>Só você vê · {timeLabel(mark.createdAt)}</Text>
            </View>
          ))}
        </>
      )}

      <SectionTitle title="Comentários marcantes" />
      {topComments.length === 0
        ? <Text style={styles.muted}>Os comentários mais curtidos da sala aparecem aqui.</Text>
        : topComments.map((comment) => (
          <View key={comment.id} style={styles.diaryQuote}>
            <Text style={styles.bodyText}>{comment.text}</Text>
            <Text style={styles.caption}>{comment.authorName} · {comment.likes.length} curtidas</Text>
          </View>
        ))}

      <SectionTitle title="Resenha conjunta" />
      <TextInput style={[styles.input, styles.textArea]} value={review} onChangeText={setReview} multiline
        placeholder="Escrevam juntos o que essa história deixou em vocês…" placeholderTextColor={colors.muted} />
      <PrimaryButton label="Salvar resenha conjunta" style={styles.fullButton}
        onPress={() => updateRoom(room.id, (r) => ({ ...r, jointReview: review.trim(), lastActivityAt: Date.now() }))} />
      <Text style={styles.finePrint}>
        O diário fica guardado mesmo depois de terminar o livro, para vocês revisitarem quando quiserem.
      </Text>
    </ScrollView>
  );
}

function FinishView({ room, user, book, onBack, onNext, onDiary, updateRoom, setNotice }: {
  room: ReadingRoom; user: User; book: Book;
  onBack: () => void; onNext: () => void; onDiary: () => void;
  updateRoom: (roomId: string, updater: (room: ReadingRoom) => ReadingRoom) => void;
  setNotice: (text: string) => void;
}) {
  const me = room.participants.find((p) => p.email === user.email);
  const [rating, setRating] = useState(me?.rating ?? 0);
  const [review, setReview] = useState(room.jointReview ?? '');
  const [authorizeShare, setAuthorizeShare] = useState(false);

  async function shareToCommunity() {
    if (!authorizeShare) {
      setNotice('Para compartilhar na comunidade, confirme a autorização dos participantes.');
      return;
    }
    const posts = await loadPosts();
    await savePosts([{
      id: newId('leitura-juntos'), authorEmail: user.email, authorName: user.name, role: user.role,
      type: 'recomendacao',
      title: `Terminamos ${room.bookTitle} juntos`,
      text: review.trim() || `Mais uma história vivida juntos na sala ${room.name}, com ${room.participants.map((p) => p.name).join(', ')}.`,
      bookId: room.bookId, bookTitle: room.bookTitle, bookAuthor: room.bookAuthor,
      spoiler: false, createdAt: Date.now(), likes: [], comments: [], commentsEnabled: true, savedBy: [],
    }, ...posts]);
    updateRoom(room.id, (r) => ({ ...r, sharedToCommunity: true, jointReview: review.trim() }));
    setNotice('Conclusão compartilhada na comunidade.');
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <TopBar title="Entre Páginas" onBack={onBack} />
      <View style={styles.inviteHero}>
        <View style={styles.successRing}><BookOpen size={32} color={colors.accent} /></View>
        <Text style={styles.inviteTitle}>Mais uma história vivida juntos</Text>
        <Text style={styles.mutedCenter}>
          {room.bookTitle}, de {room.bookAuthor} · com {room.participants.map((p) => p.name).join(', ')}
        </Text>
        <Text style={styles.caption}>
          {dateLabel(room.createdAt)}{room.finishedAt ? ` até ${dateLabel(room.finishedAt)}` : ''} · leitura concluída
        </Text>
      </View>
      <View style={styles.finishCover}><BookCover book={book} width={128} /></View>
      <ProgressBar value={100} label="100%" />

      <Text style={styles.fieldLabel}>Sua avaliação do livro</Text>
      <View style={styles.starRow}>
        {[1, 2, 3, 4, 5].map((star) => (
          <Pressable key={star} accessibilityLabel={`${star} estrelas`} style={styles.starButton}
            onPress={() => {
              setRating(star);
              updateRoom(room.id, (r) => ({
                ...r,
                participants: r.participants.map((p) => p.email === user.email ? { ...p, rating: star } : p),
              }));
            }}>
            <Star size={30} color={star <= rating ? colors.accent : colors.border} />
          </Pressable>
        ))}
      </View>

      <Text style={styles.fieldLabel}>Resenha conjunta</Text>
      <TextInput style={[styles.input, styles.textArea]} value={review} onChangeText={setReview} multiline
        placeholder="O que essa história deixou em vocês?" placeholderTextColor={colors.muted} />
      <SecondaryButton label="Salvar no diário" style={styles.fullButton}
        onPress={() => { updateRoom(room.id, (r) => ({ ...r, jointReview: review.trim() })); setNotice('Resenha salva no diário da sala.'); }} />
      <SecondaryButton label="Abrir nosso diário de leitura" onPress={onDiary} style={styles.fullButton} />

      {!room.sharedToCommunity && (
        <>
          <Pressable style={styles.checkRow} onPress={() => setAuthorizeShare(!authorizeShare)}>
            <View style={[styles.checkBox, authorizeShare && styles.checkBoxActive]}>
              {authorizeShare && <Check size={14} color={colors.onAccent} />}
            </View>
            <Text style={styles.flexMinText}>
              Todos os participantes autorizam compartilhar esta conclusão na comunidade.
            </Text>
          </Pressable>
          <SecondaryButton label="Compartilhar na comunidade" onPress={shareToCommunity} style={styles.fullButton} />
        </>
      )}
      <PrimaryButton label="Escolher próxima leitura" onPress={onNext} style={styles.fullButton} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  content: {
    paddingHorizontal: spacing.lg, paddingBottom: tabBarClearance,
    maxWidth: maxContentWidth, width: '100%', alignSelf: 'center',
  },
  centered: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
  centeredTitle: { color: colors.text, ...type.title, textAlign: 'center' },
  centeredButton: { alignSelf: 'stretch', marginTop: spacing.md },
  notice: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginHorizontal: spacing.lg, marginTop: spacing.md,
    backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.accent,
    borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    maxWidth: maxContentWidth, width: '92%', alignSelf: 'center',
  },
  noticeText: { flex: 1, minWidth: 0, color: colors.text, ...type.body },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.md, paddingBottom: spacing.sm, minWidth: 0 },
  topTitles: { flex: 1, minWidth: 0 },
  topTitle: { color: colors.text, ...type.title },
  topSub: { color: colors.muted, ...type.caption, marginTop: 2 },
  topRight: { flexDirection: 'row', gap: spacing.sm, flexShrink: 0 },
  iconButton: {
    width: touch, height: touch, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, flexShrink: 0,
  },
  banner: { borderRadius: radius.md, overflow: 'hidden', marginTop: spacing.md },
  bannerImage: { borderRadius: radius.md },
  bannerShade: { backgroundColor: 'rgba(14,13,12,0.66)', padding: spacing.xl },
  bannerIcon: {
    width: 44, height: 44, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.accent,
    alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md,
  },
  bannerTitle: { color: colors.text, ...type.display },
  bannerBody: { color: '#EDE8DF', ...type.body, marginTop: spacing.sm, maxWidth: 440 },
  bannerButton: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, alignSelf: 'flex-start',
    minHeight: touch, backgroundColor: colors.accent, borderRadius: radius.pill,
    paddingHorizontal: spacing.xl, paddingVertical: spacing.md, marginTop: spacing.lg,
  },
  bannerButtonText: { color: colors.onAccent, fontFamily: fonts.uiBold, fontSize: 15 },
  presentHero: { borderRadius: radius.md, overflow: 'hidden', marginTop: spacing.sm },
  presentShade: { backgroundColor: 'rgba(14,13,12,0.62)', padding: spacing.xl, alignItems: 'center' },
  presentTitle: { color: colors.text, ...type.display, marginTop: spacing.md, textAlign: 'center' },
  presentSlogan: { color: '#EDE8DF', ...type.body, marginTop: spacing.sm, textAlign: 'center' },
  benefits: { marginTop: spacing.xl, gap: spacing.lg },
  benefitRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minWidth: 0 },
  benefitText: { flex: 1, minWidth: 0, color: colors.text, ...type.body },
  fullButton: { marginTop: spacing.md },
  finePrint: { color: colors.muted, ...type.caption, marginTop: spacing.lg },
  joinCard: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.md, padding: spacing.lg, marginTop: spacing.lg,
  },
  cardTitle: { color: colors.text, ...type.subheading },
  muted: { color: colors.muted, ...type.body },
  mutedCenter: { color: colors.muted, ...type.body, textAlign: 'center' },
  caption: { color: colors.muted, ...type.caption },
  captionRight: { color: colors.muted, ...type.caption, textAlign: 'right', marginTop: spacing.xs },
  bodyText: { color: colors.text, ...type.body, marginTop: 2 },
  errorText: { color: colors.danger, ...type.body, marginTop: spacing.md },
  input: {
    minHeight: touch + 4, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.md, color: colors.text, fontFamily: fonts.ui, fontSize: 15,
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md, marginTop: spacing.sm,
  },
  textArea: { minHeight: 96, textAlignVertical: 'top' },
  inlineRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm, alignItems: 'stretch' },
  flexInput: { flex: 1, minWidth: 0, marginTop: 0 },
  flexButton: { flex: 1, minWidth: 0 },
  inlineButton: { minWidth: 96 },
  flexMin: { flex: 1, minWidth: 0 },
  flexMinText: { flex: 1, minWidth: 0, color: colors.text, ...type.body },
  sectionTitle: { color: colors.text, ...type.heading, marginTop: spacing.xl, marginBottom: spacing.md },
  roomCard: {
    flexDirection: 'row', gap: spacing.lg, backgroundColor: colors.surface, borderWidth: 1,
    borderColor: colors.border, borderRadius: radius.md, padding: spacing.lg, marginTop: spacing.md,
  },
  roomCardBody: { flex: 1, minWidth: 0, gap: spacing.xs },
  roomName: { color: colors.text, ...type.subheading },
  participantRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap', marginVertical: spacing.xs },
  roomCardButton: { marginTop: spacing.sm },
  historyRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touch,
    paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  historyTitle: { color: colors.text, fontFamily: fonts.uiSemiBold, fontSize: 15 },
  fieldLabel: { color: colors.text, ...type.label, marginTop: spacing.xl, marginBottom: spacing.xs },
  pickedBook: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md,
  },
  smallChip: {
    minHeight: 38, justifyContent: 'center', borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.pill, paddingHorizontal: spacing.md, flexShrink: 0,
  },
  smallChipText: { color: colors.text, fontFamily: fonts.uiMedium, fontSize: 13 },
  smallChipDanger: {
    minHeight: 38, justifyContent: 'center', borderWidth: 1, borderColor: colors.danger,
    borderRadius: radius.pill, paddingHorizontal: spacing.md, flexShrink: 0,
  },
  smallChipDangerText: { color: colors.danger, fontFamily: fonts.uiSemiBold, fontSize: 13 },
  modeRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm },
  modeCard: {
    flex: 1, minWidth: 0, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.md, padding: spacing.lg, gap: spacing.sm,
  },
  modeActive: { borderColor: colors.accent },
  modeTitle: { color: colors.text, ...type.subheading },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm },
  chipScroll: { paddingVertical: spacing.sm },
  sheetBackdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg,
    padding: spacing.xl, paddingBottom: spacing.xxl, maxHeight: '88%',
    maxWidth: 720, width: '100%', alignSelf: 'center',
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, marginBottom: spacing.sm },
  pickerList: { marginTop: spacing.md },
  pickerRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touch,
    paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  inviteHero: { alignItems: 'center', gap: spacing.md, marginTop: spacing.xl },
  successRing: {
    width: 76, height: 76, borderRadius: 38, borderWidth: 2, borderColor: colors.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  inviteTitle: { color: colors.text, ...type.title, textAlign: 'center' },
  codeCard: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.md, paddingHorizontal: spacing.xl, paddingVertical: spacing.lg, marginTop: spacing.xl,
  },
  codeText: { color: colors.text, fontFamily: fonts.brand, fontSize: 26, letterSpacing: 3 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginVertical: spacing.lg },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  qrRow: { flexDirection: 'row', gap: spacing.lg, alignItems: 'center', flexWrap: 'wrap' },
  qrBox: { backgroundColor: '#FFFFFF', borderRadius: radius.md, padding: spacing.md },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm, minHeight: touch },
  linkText: { color: colors.accent, fontFamily: fonts.uiSemiBold, fontSize: 13, flex: 1, minWidth: 0 },
  roomContent: { paddingBottom: 0 },
  roomScroll: { paddingTop: spacing.sm },
  tabsRow: { gap: spacing.sm, paddingVertical: spacing.md },
  roomTab: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 40, flexShrink: 0,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.lg,
  },
  roomTabActive: { borderColor: colors.accent, backgroundColor: colors.surface },
  roomTabText: { color: colors.muted, fontFamily: fonts.uiSemiBold, fontSize: 14 },
  roomTabTextActive: { color: colors.accent },
  badge: {
    minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.accent,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5,
  },
  badgeText: { color: colors.onAccent, fontFamily: fonts.uiBold, fontSize: 11 },
  desktopRow: {
    flex: 1, flexDirection: 'row', gap: spacing.lg, paddingHorizontal: spacing.lg,
    maxWidth: maxContentWidth, width: '100%', alignSelf: 'center', minHeight: 0,
  },
  sideColumn: { width: 300, flexShrink: 0 },
  sideColumnContent: { paddingBottom: tabBarClearance },
  desktopCenter: { flex: 1, minWidth: 0 },
  desktopCenterContent: { paddingBottom: tabBarClearance },
  collapseButton: {
    width: touch, height: touch, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, flexShrink: 0,
  },
  participantsBlock: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.sm },
  participantCard: {
    flexGrow: 1, flexBasis: 140, minWidth: 0, alignItems: 'center', gap: spacing.xs,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.md, padding: spacing.md,
  },
  participantName: { color: colors.text, fontFamily: fonts.uiSemiBold, fontSize: 14, textAlign: 'center' },
  pausedNote: { color: colors.accent, ...type.body, marginTop: spacing.md },
  settingsRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touch,
    paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  readerHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.lg, minWidth: 0 },
  aaText: { color: colors.text, fontFamily: fonts.uiSemiBold, fontSize: 15 },
  readerControls: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.md, padding: spacing.md, marginTop: spacing.md, gap: spacing.xs,
  },
  readerPage: { borderRadius: radius.md, paddingVertical: spacing.xl, marginTop: spacing.md, marginBottom: spacing.lg },
  readerChapter: { fontSize: 26, lineHeight: 33, textAlign: 'center', marginBottom: spacing.lg },
  trecho: { borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, marginBottom: spacing.sm },
  trechoCurrent: { borderWidth: 1, borderColor: colors.accent },
  trechoMeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  trechoBadge: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  trechoBadgeText: { color: colors.accent, fontFamily: fonts.uiSemiBold, fontSize: 12 },
  markDot: { width: 10, height: 10, borderRadius: 5 },
  readerHint: { ...type.caption, textAlign: 'center', marginTop: spacing.md },
  quoteText: { color: colors.text, fontFamily: fonts.brandMedium, fontSize: 16, lineHeight: 24, marginVertical: spacing.md },
  quoteSmall: { color: colors.muted, fontFamily: fonts.brandMedium, fontSize: 13, lineHeight: 19, marginTop: 2 },
  colorRow: { flexDirection: 'row', gap: spacing.md, marginVertical: spacing.md },
  colorDot: { width: 34, height: 34, borderRadius: 17 },
  colorDotActive: { borderWidth: 3, borderColor: colors.text },
  menuRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touch + 4,
    paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  menuText: { color: colors.text, ...type.body, flex: 1, minWidth: 0 },
  commentRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg, minWidth: 0 },
  commentNested: { marginTop: spacing.md, marginLeft: spacing.sm },
  commentHead: { color: colors.text, fontFamily: fonts.uiSemiBold, fontSize: 14 },
  commentActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginTop: spacing.sm, flexWrap: 'wrap' },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32 },
  captionLink: { color: colors.muted, fontFamily: fonts.uiSemiBold, fontSize: 12 },
  captionDanger: { color: colors.danger, fontFamily: fonts.uiSemiBold, fontSize: 12 },
  replyBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, marginTop: spacing.md,
  },
  composerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.md },
  sendButton: {
    width: touch + 4, height: touch + 4, borderRadius: radius.pill, backgroundColor: colors.accent,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  starRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm },
  starButton: { width: touch, height: touch, alignItems: 'center', justifyContent: 'center' },
  spoilerBox: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.sm,
  },
  chatList: { marginTop: spacing.md, gap: spacing.md },
  bubbleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, minWidth: 0 },
  bubbleRowMine: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '82%', minWidth: 0, borderRadius: radius.lg, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  bubbleMine: { backgroundColor: colors.accentDark, borderBottomRightRadius: radius.sm },
  bubbleTheirs: { backgroundColor: colors.surfaceAlt, borderBottomLeftRadius: radius.sm },
  bubbleAuthor: { color: colors.accent, fontFamily: fonts.uiSemiBold, fontSize: 12, marginBottom: 2 },
  bubbleQuote: { color: '#EDE8DF', fontFamily: fonts.brandMedium, fontSize: 13, lineHeight: 19, marginBottom: spacing.xs },
  bubbleText: { color: colors.text, ...type.body },
  bubbleTextMine: { color: '#FFF7EC', ...type.body },
  bubbleTime: { color: 'rgba(245,243,239,0.65)', fontFamily: fonts.ui, fontSize: 11, textAlign: 'right', marginTop: spacing.xs },
  meetingCard: {
    flexDirection: 'row', gap: spacing.md, backgroundColor: colors.surface, borderWidth: 1,
    borderColor: colors.border, borderRadius: radius.md, padding: spacing.lg, marginTop: spacing.md,
  },
  diaryQuote: {
    borderLeftWidth: 3, borderLeftColor: colors.accent, backgroundColor: colors.surface,
    borderRadius: radius.sm, padding: spacing.md, marginTop: spacing.md, gap: spacing.xs,
  },
  finishCover: { alignItems: 'center', marginVertical: spacing.xl },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.lg, minHeight: touch },
  checkBox: {
    width: 24, height: 24, borderRadius: 6, borderWidth: 1, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  checkBoxActive: { backgroundColor: colors.accent, borderColor: colors.accent },
});
