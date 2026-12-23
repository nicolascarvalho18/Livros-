import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  Bell,
  Bookmark,
  BookOpen,
  Check,
  ChevronLeft,
  Eye,
  EyeOff,
  Flag,
  Heart,
  Home,
  Library,
  MessageCircle,
  MoreVertical,
  PenLine,
  Plus,
  Search,
  Share2,
  ShoppingBag,
  Star,
  Trophy,
  Upload,
  UserRound,
  Users,
  VolumeX,
  X,
} from 'lucide-react-native';
import * as DocumentPicker from 'expo-document-picker';
import { books, type Book } from '../data/books';
import { BookCover } from '../components/BookCard';
import { currentUser, listUsers, type User } from '../services/auth';
import { loadLibrary, loadProgress, type LibraryState } from '../services/library';
import {
  POST_TYPE_LABELS,
  loadChallenges,
  loadClubs,
  loadPosts,
  loadProfiles,
  profileOf,
  saveChallenges,
  saveClubs,
  savePosts,
  saveProfiles,
  timeAgo,
  usernameFromEmail,
  type ChallengesState,
  type Club,
  type CommunityPost,
  type CommunityProfile,
  type PostType,
} from '../services/community';
import { fonts } from '../theme';
import { EntrePaginasBanner } from './EntrePaginas';

// Paleta da Comunidade (referência do usuário)
const c = {
  bg: '#121315',
  surface: '#1B1C1F',
  surfaceAlt: '#222327',
  accent: '#FF8500',
  text: '#F5F3EF',
  muted: '#A3A3A3',
  border: '#303136',
};

type Tab = 'para-voce' | 'seguindo' | 'clubes' | 'autores' | 'em-alta';
const TABS: { id: Tab; label: string }[] = [
  { id: 'para-voce', label: 'Para você' },
  { id: 'seguindo', label: 'Seguindo' },
  { id: 'clubes', label: 'Clubes' },
  { id: 'autores', label: 'Autores' },
  { id: 'em-alta', label: 'Em alta' },
];

type PublicUser = Omit<User, 'passwordHash'>;

const BRAZILIAN_AUTHORS = [
  'Machado de Assis', 'Aluísio Azevedo', 'José de Alencar', 'Joaquim Manuel de Macedo',
  'Manuel Antônio de Almeida', 'Lima Barreto', 'Euclides da Cunha', 'Mário de Andrade',
  'Graciliano Ramos', 'Bernardo Guimarães', 'Visconde de Taunay', 'Raul Pompeia',
  'Cruz e Sousa', 'Castro Alves', 'Álvares de Azevedo', 'Júlia Lopes de Almeida',
  'Maria Firmina dos Reis',
];

function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.avatarText, { fontSize: size * 0.42 }]}>{name.charAt(0).toUpperCase() || 'A'}</Text>
    </View>
  );
}

export function CommunityScreen({
  onOpenBook,
  onGoAccount,
  onOpenEntrePaginas,
}: {
  onOpenBook: (book: Book) => void;
  onGoAccount: () => void;
  onOpenEntrePaginas?: () => void;
}) {
  const { width } = useWindowDimensions();
  const desktop = width >= 1024;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [user, setUser] = useState<User | null>(null);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [profiles, setProfiles] = useState<Record<string, CommunityProfile>>({});
  const [clubs, setClubs] = useState<Club[]>([]);
  const [challenges, setChallenges] = useState<ChallengesState>({ annualGoal: 12 });
  const [library, setLibrary] = useState<LibraryState | null>(null);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [tab, setTab] = useState<Tab>('para-voce');
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [openClubId, setOpenClubId] = useState<string | null>(null);
  const [profileEmail, setProfileEmail] = useState<string | null>(null);
  const [revealedSpoilers, setRevealedSpoilers] = useState<string[]>([]);
  const [openComments, setOpenComments] = useState<string[]>([]);
  const [menuPostId, setMenuPostId] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    (async () => {
      try {
        const [me, allUsers, allPosts, allProfiles, allClubs, allChallenges, lib, prog] = await Promise.all([
          currentUser(), listUsers(), loadPosts(), loadProfiles(), loadClubs(), loadChallenges(),
          loadLibrary(), loadProgress(),
        ]);
        setUser(me);
        setUsers(allUsers);
        setPosts(allPosts);
        setProfiles(allProfiles);
        setClubs(allClubs);
        setChallenges(allChallenges);
        setLibrary(lib);
        setProgress(prog);
      } catch {
        setError('Não foi possível carregar a comunidade agora. Feche e abra de novo.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const myProfile = user ? profileOf(profiles, user.email) : null;

  async function persistPosts(next: CommunityPost[]) {
    setPosts(next);
    await savePosts(next);
  }
  async function persistProfiles(next: Record<string, CommunityProfile>) {
    setProfiles(next);
    await saveProfiles(next);
  }
  async function persistClubs(next: Club[]) {
    setClubs(next);
    await saveClubs(next);
  }
  function updateMyProfile(patch: Partial<CommunityProfile>) {
    if (!user || !myProfile) return;
    persistProfiles({ ...profiles, [user.email]: { ...myProfile, ...patch } });
  }
  function requireLogin(action: string): boolean {
    if (user) return true;
    setNotice(`Crie sua conta ou faça login para ${action}.`);
    return false;
  }

  const visiblePosts = useMemo(() => {
    const term = query.trim().toLowerCase();
    let list = posts.filter((post) => {
      if (post.hidden) return false; // ocultada pela moderação
      if (myProfile && post.authorEmail && myProfile.blocked.includes(post.authorEmail)) return false;
      if (myProfile && post.authorEmail && myProfile.muted.includes(post.authorEmail)) return false;
      if (!term) return true;
      return `${post.authorName} ${post.title ?? ''} ${post.text} ${post.bookTitle ?? ''} ${post.bookAuthor ?? ''}`
        .toLowerCase()
        .includes(term);
    });
    if (tab === 'seguindo') {
      const following = myProfile?.following ?? [];
      list = list.filter((post) => post.authorEmail && following.includes(post.authorEmail));
    }
    if (tab === 'autores') list = list.filter((post) => post.role === 'author');
    if (tab === 'em-alta') {
      list = [...list].sort(
        (a, b) => b.likes.length + b.comments.length - (a.likes.length + a.comments.length) || b.createdAt - a.createdAt,
      );
    }
    return list;
  }, [posts, query, tab, myProfile]);

  const authors = useMemo(() => users.filter((item) => item.role === 'author'), [users]);
  const openClub = clubs.find((club) => club.id === openClubId) ?? null;

  function followersOf(email: string) {
    return Object.entries(profiles).filter(([, profile]) => profile.following.includes(email)).length;
  }

  async function toggleLike(post: CommunityPost) {
    if (!requireLogin('curtir publicações') || !user) return;
    const liked = post.likes.includes(user.email);
    await persistPosts(
      posts.map((item) =>
        item.id === post.id
          ? { ...item, likes: liked ? item.likes.filter((e) => e !== user.email) : [...item.likes, user.email] }
          : item,
      ),
    );
  }
  async function toggleSave(post: CommunityPost) {
    if (!requireLogin('salvar publicações') || !user) return;
    const saved = post.savedBy.includes(user.email);
    await persistPosts(
      posts.map((item) =>
        item.id === post.id
          ? { ...item, savedBy: saved ? item.savedBy.filter((e) => e !== user.email) : [...item.savedBy, user.email] }
          : item,
      ),
    );
    setNotice(saved ? 'Publicação removida dos salvos.' : 'Publicação salva no seu perfil.');
  }
  async function addComment(post: CommunityPost) {
    if (!requireLogin('comentar') || !user) return;
    const text = (commentDrafts[post.id] ?? '').trim();
    if (!text) return;
    await persistPosts(
      posts.map((item) =>
        item.id === post.id
          ? {
              ...item,
              comments: [
                ...item.comments,
                { id: String(Date.now()), authorEmail: user.email, authorName: user.name, text, createdAt: Date.now() },
              ],
            }
          : item,
      ),
    );
    setCommentDrafts({ ...commentDrafts, [post.id]: '' });
  }
  function toggleFollow(email: string) {
    if (!requireLogin('seguir leitores e autores') || !myProfile) return;
    const following = myProfile.following.includes(email);
    updateMyProfile({
      following: following ? myProfile.following.filter((e) => e !== email) : [...myProfile.following, email],
    });
  }

  // ---------- peças ----------
  const header = (
    <View>
      <View style={styles.topRow}>
        <View style={styles.logoRow}>
          <BookOpen size={26} color={c.accent} />
          <Text style={styles.logo}>AURA</Text>
        </View>
        <View style={styles.topActions}>
          <Pressable
            style={styles.iconButton}
            accessibilityLabel="Notificações"
            onPress={() => setNotice('Sem notificações novas por aqui. Quando alguém interagir com você, aparece aqui.')}
          >
            <Bell size={20} color={c.text} />
          </Pressable>
          <Pressable
            accessibilityLabel="Meu perfil literário"
            onPress={() => (user ? setProfileEmail(user.email) : onGoAccount())}
          >
            <Avatar name={user?.name ?? 'A'} size={36} />
          </Pressable>
        </View>
      </View>
      <Text style={styles.title}>Comunidade</Text>
      <Text style={styles.subtitle}>Histórias conectam pessoas.</Text>
      <View style={styles.searchBox}>
        <Search size={18} color={c.muted} />
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar leitores, autores, clubes e publicações"
          placeholderTextColor={c.muted}
        />
        {!!query && (
          <Pressable onPress={() => setQuery('')} accessibilityLabel="Limpar busca">
            <X size={16} color={c.muted} />
          </Pressable>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsRow}>
        {TABS.map((item) => (
          <Pressable
            key={item.id}
            style={styles.tabItem}
            onPress={() => {
              setTab(item.id);
              setOpenClubId(null);
              setProfileEmail(null);
            }}
          >
            <Text style={[styles.tabText, tab === item.id && styles.tabTextActive]}>{item.label}</Text>
            <View style={[styles.tabIndicator, tab === item.id && styles.tabIndicatorActive]} />
          </Pressable>
        ))}
      </ScrollView>
      {!!onOpenEntrePaginas && tab === 'para-voce' && !openClubId && !profileEmail && (
        <EntrePaginasBanner onOpen={onOpenEntrePaginas} />
      )}
      {!!notice && (
        <Pressable style={styles.notice} onPress={() => setNotice('')}>
          <Text style={styles.noticeText}>{notice}</Text>
        </Pressable>
      )}
    </View>
  );

  const composerBar = (
    <View style={styles.composerBar}>
      <Avatar name={user?.name ?? 'A'} size={40} />
      <Pressable
        style={styles.composerField}
        onPress={() => (user ? setComposerOpen(true) : setNotice('Crie sua conta ou faça login para publicar na comunidade.'))}
      >
        <Text style={styles.composerPlaceholder}>O que você está lendo?</Text>
      </Pressable>
      <Pressable
        style={styles.newPostButton}
        accessibilityLabel="Nova publicação"
        onPress={() => (user ? setComposerOpen(true) : onGoAccount())}
      >
        <PenLine size={18} color="#121315" />
      </Pressable>
    </View>
  );

  function renderPost(post: CommunityPost) {
    const book = post.bookId ? books.find((item) => item.id === post.bookId) : undefined;
    const mine = !!user && post.authorEmail === user.email;
    const liked = !!user && post.likes.includes(user.email);
    const saved = !!user && post.savedBy.includes(user.email);
    const spoilerHidden = post.spoiler && !revealedSpoilers.includes(post.id);
    const commentsOpen = openComments.includes(post.id);
    const authorProfile = post.authorEmail ? profileOf(profiles, post.authorEmail) : undefined;
    return (
      <View key={post.id} style={styles.post}>
        <View style={styles.postHeader}>
          <Pressable
            style={styles.postAuthorRow}
            onPress={() => post.authorEmail && setProfileEmail(post.authorEmail)}
          >
            <Avatar name={post.authorName} size={42} />
            <View style={styles.postAuthorTexts}>
              <Text style={styles.postAuthorName}>{post.authorName}</Text>
              <Text style={styles.postMeta}>
                {post.role === 'author' ? 'Autor' : 'Leitor'}
                {post.authorEmail ? ` · @${usernameFromEmail(post.authorEmail, authorProfile)}` : ''} · {timeAgo(post.createdAt)}
              </Text>
            </View>
          </Pressable>
          {!!user && !!post.authorEmail && !mine && (
            <Pressable
              style={[styles.followButton, myProfile?.following.includes(post.authorEmail) && styles.followingButton]}
              onPress={() => toggleFollow(post.authorEmail)}
            >
              <Text style={[styles.followText, myProfile?.following.includes(post.authorEmail) && styles.followingText]}>
                {myProfile?.following.includes(post.authorEmail) ? 'Seguindo' : 'Seguir'}
              </Text>
            </Pressable>
          )}
          <Pressable
            style={styles.iconButton}
            accessibilityLabel="Opções da publicação"
            onPress={() => setMenuPostId(menuPostId === post.id ? null : post.id)}
          >
            <MoreVertical size={19} color={c.muted} />
          </Pressable>
        </View>
        <Text style={styles.postType}>{POST_TYPE_LABELS[post.type]}{post.clubId ? ` · ${clubs.find((club) => club.id === post.clubId)?.name ?? 'Clube'}` : ''}</Text>
        {!!post.title && post.title !== post.bookTitle && <Text style={styles.postTitle}>{post.title}</Text>}
        {spoilerHidden ? (
          <Pressable
            style={styles.spoilerBox}
            onPress={() => setRevealedSpoilers([...revealedSpoilers, post.id])}
          >
            <EyeOff size={17} color={c.accent} />
            <Text style={styles.spoilerText}>Contém spoiler. Toque para revelar.</Text>
          </Pressable>
        ) : (
          <Text style={styles.postText}>{post.text}</Text>
        )}
        {!!post.imageUri && <Image source={{ uri: post.imageUri }} style={styles.postImage} resizeMode="cover" />}
        {!!post.pdfName && (
          <View style={styles.pdfRow}>
            <BookOpen size={17} color={c.accent} />
            <Text style={styles.pdfText}>{post.pdfName} · PDF compartilhado com declaração de direitos</Text>
          </View>
        )}
        {(book || post.bookTitle) && (
          <Pressable
            style={styles.bookRow}
            onPress={() => book && onOpenBook(book)}
            disabled={!book}
          >
            {book ? (
              <BookCover book={book} width={46} />
            ) : (
              <View style={styles.bookFallback}><BookOpen size={20} color={c.accent} /></View>
            )}
            <View style={styles.bookTexts}>
              <Text style={styles.bookTitle}>{book?.title ?? post.bookTitle}</Text>
              <Text style={styles.bookAuthor}>{book?.author ?? post.bookAuthor ?? ''}</Text>
              {!!post.rating && (
                <View style={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star key={star} size={14} color={c.accent} fill={star <= (post.rating ?? 0) ? c.accent : 'transparent'} />
                  ))}
                  <Text style={styles.ratingText}>avaliação de {post.authorName.split(' ')[0]}</Text>
                </View>
              )}
            </View>
          </Pressable>
        )}
        {menuPostId === post.id && (
          <View style={styles.menuBox}>
            {mine ? (
              <>
                <Pressable
                  style={styles.menuItem}
                  onPress={async () => {
                    await persistPosts(
                      posts.map((item) => (item.id === post.id ? { ...item, commentsEnabled: !item.commentsEnabled } : item)),
                    );
                    setMenuPostId(null);
                  }}
                >
                  <MessageCircle size={16} color={c.text} />
                  <Text style={styles.menuText}>{post.commentsEnabled ? 'Desativar comentários' : 'Ativar comentários'}</Text>
                </Pressable>
                <Pressable
                  style={styles.menuItem}
                  onPress={async () => {
                    await persistPosts(posts.filter((item) => item.id !== post.id));
                    setMenuPostId(null);
                    setNotice('Publicação excluída.');
                  }}
                >
                  <X size={16} color={c.text} />
                  <Text style={styles.menuText}>Excluir publicação</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Pressable
                  style={styles.menuItem}
                  onPress={() => {
                    if (!requireLogin('denunciar publicações') || !myProfile) return;
                    if (!myProfile.reports.includes(post.id)) {
                      updateMyProfile({ reports: [...myProfile.reports, post.id] });
                    }
                    setMenuPostId(null);
                    setNotice('Denúncia registrada. A moderação da AURA vai olhar com calma.');
                  }}
                >
                  <Flag size={16} color={c.text} />
                  <Text style={styles.menuText}>Denunciar publicação</Text>
                </Pressable>
                {!!post.authorEmail && (
                  <>
                    <Pressable
                      style={styles.menuItem}
                      onPress={() => {
                        if (!requireLogin('silenciar perfis') || !myProfile) return;
                        updateMyProfile({ muted: [...myProfile.muted, post.authorEmail] });
                        setMenuPostId(null);
                        setNotice(`${post.authorName} silenciado. As publicações dele somem do seu feed.`);
                      }}
                    >
                      <VolumeX size={16} color={c.text} />
                      <Text style={styles.menuText}>Silenciar {post.authorName.split(' ')[0]}</Text>
                    </Pressable>
                    <Pressable
                      style={styles.menuItem}
                      onPress={() => {
                        if (!requireLogin('bloquear usuários') || !myProfile) return;
                        updateMyProfile({ blocked: [...myProfile.blocked, post.authorEmail] });
                        setMenuPostId(null);
                        setNotice(`${post.authorName} bloqueado. Vocês não se veem mais por aqui.`);
                      }}
                    >
                      <EyeOff size={16} color={c.text} />
                      <Text style={styles.menuText}>Bloquear {post.authorName.split(' ')[0]}</Text>
                    </Pressable>
                  </>
                )}
              </>
            )}
          </View>
        )}
        <View style={styles.postActions}>
          <Pressable style={styles.postAction} onPress={() => toggleLike(post)} accessibilityLabel="Curtir">
            <Heart size={19} color={liked ? c.accent : c.muted} fill={liked ? c.accent : 'transparent'} />
            <Text style={styles.postActionText}>{post.likes.length > 0 ? post.likes.length : 'Curtir'}</Text>
          </Pressable>
          <Pressable
            style={styles.postAction}
            accessibilityLabel="Comentários"
            onPress={() =>
              setOpenComments(commentsOpen ? openComments.filter((id) => id !== post.id) : [...openComments, post.id])
            }
          >
            <MessageCircle size={19} color={c.muted} />
            <Text style={styles.postActionText}>{post.comments.length > 0 ? post.comments.length : 'Comentar'}</Text>
          </Pressable>
          <Pressable
            style={styles.postAction}
            accessibilityLabel="Compartilhar"
            onPress={() =>
              Share.share({ message: `${post.authorName} na AURA: ${post.text}` }).catch(() =>
                setNotice('Compartilhamento não disponível agora.'),
              )
            }
          >
            <Share2 size={19} color={c.muted} />
            <Text style={styles.postActionText}>Compartilhar</Text>
          </Pressable>
          <Pressable style={styles.postAction} onPress={() => toggleSave(post)} accessibilityLabel="Salvar publicação">
            <Bookmark size={19} color={saved ? c.accent : c.muted} fill={saved ? c.accent : 'transparent'} />
            <Text style={styles.postActionText}>{saved ? 'Salvo' : 'Salvar'}</Text>
          </Pressable>
        </View>
        {commentsOpen && (
          <View style={styles.commentsBox}>
            {post.comments.length === 0 && (
              <Text style={styles.mutedText}>
                {post.commentsEnabled ? 'Nenhum comentário ainda. Comece a conversa.' : 'Comentários desativados nesta publicação.'}
              </Text>
            )}
            {post.comments.map((comment) => (
              <View key={comment.id} style={styles.commentRow}>
                <Avatar name={comment.authorName} size={30} />
                <View style={styles.commentTexts}>
                  <Text style={styles.commentAuthor}>
                    {comment.authorName} <Text style={styles.commentTime}>· {timeAgo(comment.createdAt)}</Text>
                  </Text>
                  <Text style={styles.commentText}>{comment.text}</Text>
                </View>
              </View>
            ))}
            {post.commentsEnabled &&
              (user ? (
                <View style={styles.commentComposer}>
                  <Avatar name={user.name} size={30} />
                  <TextInput
                    style={styles.commentInput}
                    value={commentDrafts[post.id] ?? ''}
                    onChangeText={(text) => setCommentDrafts({ ...commentDrafts, [post.id]: text })}
                    placeholder="Escreva um comentário"
                    placeholderTextColor={c.muted}
                  />
                  <Pressable style={styles.commentSend} onPress={() => addComment(post)}>
                    <Text style={styles.commentSendText}>Enviar</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable onPress={onGoAccount}>
                  <Text style={styles.linkText}>Crie sua conta para comentar</Text>
                </Pressable>
              ))}
          </View>
        )}
      </View>
    );
  }

  const clubsCarousel = (
    <View style={styles.block}>
      <View style={styles.blockHeader}>
        <Text style={styles.blockTitle}>Clubes de leitura</Text>
        <Pressable onPress={() => setTab('clubes')}>
          <Text style={styles.linkText}>Ver todos</Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
        {clubs.map((club) => (
          <Pressable key={club.id} style={styles.clubCard} onPress={() => setOpenClubId(club.id)}>
            <Users size={22} color={c.accent} />
            <Text style={styles.clubName}>{club.name}</Text>
            <Text style={styles.clubMeta}>
              {club.members.length === 0 ? 'Seja o primeiro a participar' : `${club.members.length} participante${club.members.length > 1 ? 's' : ''}`}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );

  const finishedBooks = useMemo(() => {
    if (!library) return [] as Book[];
    return books.filter((book) => library.entries[book.id]?.finished || (progress[book.id] ?? 0) >= 100);
  }, [library, progress]);
  const readingBooks = useMemo(() => {
    if (!library) return [] as Book[];
    return books.filter((book) => {
      const value = progress[book.id] ?? 0;
      return value > 0 && value < 100 && !library.entries[book.id]?.finished;
    });
  }, [library, progress]);

  const challengesBlock = (
    <View style={styles.block}>
      <View style={styles.blockHeader}>
        <Trophy size={19} color={c.accent} />
        <Text style={[styles.blockTitle, styles.blockTitleInline]}>Desafios de leitura</Text>
      </View>
      {!user ? (
        <Text style={styles.mutedText}>Crie sua conta e leia na AURA para acompanhar seus desafios com progresso real.</Text>
      ) : (
        <>
          <ChallengeRow
            label={`Meta anual: ${finishedBooks.length} de ${challenges.annualGoal} livros`}
            value={finishedBooks.length}
            goal={challenges.annualGoal}
          />
          <View style={styles.goalRow}>
            <Text style={styles.mutedText}>Ajustar meta anual</Text>
            {[6, 12, 24, 52].map((goal) => (
              <Pressable
                key={goal}
                style={[styles.goalChip, challenges.annualGoal === goal && styles.goalChipActive]}
                onPress={async () => {
                  const next = { annualGoal: goal };
                  setChallenges(next);
                  await saveChallenges(next);
                }}
              >
                <Text style={[styles.goalChipText, challenges.annualGoal === goal && styles.goalChipTextActive]}>{goal}</Text>
              </Pressable>
            ))}
          </View>
          <ChallengeRow
            label="Desafio mensal: livros em leitura neste mês"
            value={readingBooks.filter((book) => {
              const at = library?.entries[book.id]?.lastReadAt;
              if (!at) return false;
              const date = new Date(at);
              const now = new Date();
              return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
            }).length}
            goal={1}
          />
          <ChallengeRow
            label="Literatura brasileira concluída"
            value={finishedBooks.filter((book) => BRAZILIAN_AUTHORS.includes(book.author)).length}
            goal={5}
          />
          <ChallengeRow
            label="Clássicos da literatura concluídos"
            value={finishedBooks.length}
            goal={10}
          />
          <ChallengeRow
            label="Leitura coletiva: clubes participando"
            value={clubs.filter((club) => club.members.includes(user.email)).length}
            goal={1}
          />
          <Text style={styles.mutedText}>Progresso contado só do que você leu e concluiu de verdade na AURA.</Text>
        </>
      )}
    </View>
  );

  const authorsBlock = (
    <View style={styles.block}>
      <Text style={styles.blockTitle}>Descubra novos autores brasileiros</Text>
      {authors.length === 0 ? (
        <Text style={styles.mutedText}>
          Nenhum autor por aqui ainda. Autores que criarem conta como autor aparecem nesta lista.
        </Text>
      ) : (
        authors.map((author) => {
          const profile = profileOf(profiles, author.email);
          return (
            <View key={author.email} style={styles.authorRow}>
              <Pressable style={styles.postAuthorRow} onPress={() => setProfileEmail(author.email)}>
                <Avatar name={author.name} size={44} />
                <View style={styles.postAuthorTexts}>
                  <Text style={styles.postAuthorName}>{author.name}</Text>
                  <Text style={styles.postMeta}>
                    @{usernameFromEmail(author.email, profile)} · {followersOf(author.email)} seguidor
                    {followersOf(author.email) === 1 ? '' : 'es'}
                  </Text>
                  {!!profile.bio && <Text style={styles.authorBio} numberOfLines={2}>{profile.bio}</Text>}
                </View>
              </Pressable>
              {!!user && user.email !== author.email && (
                <Pressable
                  style={[styles.followButton, myProfile?.following.includes(author.email) && styles.followingButton]}
                  onPress={() => toggleFollow(author.email)}
                >
                  <Text style={[styles.followText, myProfile?.following.includes(author.email) && styles.followingText]}>
                    {myProfile?.following.includes(author.email) ? 'Seguindo' : 'Seguir'}
                  </Text>
                </Pressable>
              )}
            </View>
          );
        })
      )}
    </View>
  );

  // ---------- telas internas ----------
  function renderClubPage(club: Club) {
    const book = club.bookId ? books.find((item) => item.id === club.bookId) : undefined;
    const member = !!user && club.members.includes(user.email);
    const clubPosts = posts.filter((post) => post.clubId === club.id && !post.hidden);
    return (
      <View>
        <Pressable style={styles.backRow} onPress={() => setOpenClubId(null)}>
          <ChevronLeft size={20} color={c.accent} />
          <Text style={styles.linkText}>Voltar para a comunidade</Text>
        </Pressable>
        <Text style={styles.clubPageTitle}>{club.name}</Text>
        <Text style={styles.bodyText}>{club.description}</Text>
        <Text style={styles.mutedText}>
          {club.members.length === 0
            ? 'Nenhum participante ainda. Seja a primeira pessoa a entrar.'
            : `${club.members.length} participante${club.members.length > 1 ? 's' : ''} no clube.`}
        </Text>
        <View style={styles.rulesBox}>
          <Text style={styles.rulesTitle}>Regras do clube</Text>
          <Text style={styles.bodyText}>{club.rules}</Text>
        </View>
        {!!book && (
          <Pressable style={styles.bookRow} onPress={() => onOpenBook(book)}>
            <BookCover book={book} width={46} />
            <View style={styles.bookTexts}>
              <Text style={styles.mutedText}>Livro em discussão</Text>
              <Text style={styles.bookTitle}>{book.title}</Text>
              <Text style={styles.bookAuthor}>{book.author} · grátis na AURA</Text>
            </View>
          </Pressable>
        )}
        <Pressable
          style={[styles.primaryButton, member && styles.secondaryWide]}
          onPress={async () => {
            if (!requireLogin('participar de clubes') || !user) return;
            await persistClubs(
              clubs.map((item) =>
                item.id === club.id
                  ? { ...item, members: member ? item.members.filter((e) => e !== user.email) : [...item.members, user.email] }
                  : item,
              ),
            );
            setNotice(member ? `Você saiu de ${club.name}.` : `Você entrou em ${club.name}. Boa leitura!`);
          }}
        >
          <Text style={member ? styles.secondaryWideText : styles.primaryButtonText}>
            {member ? 'Sair do clube' : 'Participar do clube'}
          </Text>
        </Pressable>
        <Text style={styles.blockTitle}>Discussões do clube</Text>
        {clubPosts.length === 0 ? (
          <Text style={styles.mutedText}>Nenhuma publicação neste clube ainda. Comece a conversa com uma nova publicação.</Text>
        ) : (
          clubPosts.map(renderPost)
        )}
      </View>
    );
  }

  function renderProfile(email: string) {
    const person = users.find((item) => item.email === email);
    if (!person) return <Text style={styles.mutedText}>Perfil não encontrado.</Text>;
    const profile = profileOf(profiles, email);
    const mine = user?.email === email;
    const personPosts = posts.filter((post) => post.authorEmail === email && !post.hidden);
    const reviews = personPosts.filter((post) => post.type === 'resenha');
    const works = personPosts.filter((post) => post.type === 'obra-propria' || post.type === 'pdf');
    const showLibrary = mine || profile.showLibrary;
    return (
      <View>
        <Pressable style={styles.backRow} onPress={() => setProfileEmail(null)}>
          <ChevronLeft size={20} color={c.accent} />
          <Text style={styles.linkText}>Voltar para a comunidade</Text>
        </Pressable>
        <View style={styles.profileCover}>
          <BookOpen size={30} color={c.accent} />
        </View>
        <View style={styles.profileHead}>
          <Avatar name={person.name} size={72} />
          {!!user && !mine && (
            <Pressable
              style={[styles.followButton, myProfile?.following.includes(email) && styles.followingButton]}
              onPress={() => toggleFollow(email)}
            >
              <Text style={[styles.followText, myProfile?.following.includes(email) && styles.followingText]}>
                {myProfile?.following.includes(email) ? 'Seguindo' : 'Seguir'}
              </Text>
            </Pressable>
          )}
        </View>
        <Text style={styles.profileName}>{person.name}</Text>
        <Text style={styles.postMeta}>
          @{usernameFromEmail(email, profile)} · {person.role === 'author' ? 'Autor na AURA' : 'Leitor na AURA'}
        </Text>
        {!!profile.bio && <Text style={styles.bodyText}>{profile.bio}</Text>}
        {profile.genres.length > 0 && (
          <View style={styles.genreRow}>
            {profile.genres.map((genre) => (
              <View key={genre} style={styles.genreChip}><Text style={styles.genreChipText}>{genre}</Text></View>
            ))}
          </View>
        )}
        <Text style={styles.mutedText}>
          {followersOf(email)} seguidor{followersOf(email) === 1 ? '' : 'es'} · {profile.following.length} seguindo
        </Text>
        {mine && <ProfileEditor profile={profile} onSave={updateMyProfile} role={person.role} />}
        {showLibrary ? (
          <>
            <Text style={styles.blockTitle}>Leituras atuais</Text>
            {mine && readingBooks.length > 0 ? (
              readingBooks.map((book) => (
                <Pressable key={book.id} style={styles.bookRow} onPress={() => onOpenBook(book)}>
                  <BookCover book={book} width={40} />
                  <View style={styles.bookTexts}>
                    <Text style={styles.bookTitle}>{book.title}</Text>
                    <Text style={styles.bookAuthor}>{book.author} · {progress[book.id] ?? 0}% lido</Text>
                  </View>
                </Pressable>
              ))
            ) : (
              <Text style={styles.mutedText}>
                {mine ? 'Nenhuma leitura em andamento. Abra um livro grátis e comece.' : 'A biblioteca desta pessoa é privada por enquanto.'}
              </Text>
            )}
            <Text style={styles.blockTitle}>Livros lidos</Text>
            <Text style={styles.mutedText}>
              {mine
                ? finishedBooks.length === 0
                  ? 'Nenhum livro concluído ainda.'
                  : finishedBooks.map((book) => book.title).join(' · ')
                : 'As leituras desta pessoa são privadas por enquanto.'}
            </Text>
            {mine && library && library.collections.length > 0 && (
              <>
                <Text style={styles.blockTitle}>Coleções públicas</Text>
                {library.collections.map((collection) => (
                  <Text key={collection.id} style={styles.bodyText}>
                    {collection.name} ·{' '}
                    {Object.values(library.entries).filter((entry) => entry.collectionIds.includes(collection.id)).length} livro(s)
                  </Text>
                ))}
              </>
            )}
          </>
        ) : (
          <Text style={styles.mutedText}>Biblioteca privada.</Text>
        )}
        {person.role === 'author' && (
          <>
            <Text style={styles.blockTitle}>Obras publicadas</Text>
            {works.length === 0 ? (
              <Text style={styles.mutedText}>Nenhuma obra divulgada ainda.</Text>
            ) : (
              works.map(renderPost)
            )}
          </>
        )}
        <Text style={styles.blockTitle}>Resenhas</Text>
        {reviews.length === 0 ? <Text style={styles.mutedText}>Nenhuma resenha publicada ainda.</Text> : reviews.map(renderPost)}
        <Text style={styles.blockTitle}>Publicações</Text>
        {personPosts.length === 0 ? (
          <Text style={styles.mutedText}>Nenhuma publicação ainda.</Text>
        ) : (
          personPosts.filter((post) => post.type !== 'resenha').map(renderPost)
        )}
      </View>
    );
  }

  function renderFeed() {
    if (tab === 'clubes') {
      return (
        <View>
          {clubsCarousel}
          <CreateClub
            user={user}
            onGoAccount={onGoAccount}
            onCreate={async (club) => {
              await persistClubs([club, ...clubs]);
              setNotice(`Clube ${club.name} criado. Convide leitores para participar.`);
              setOpenClubId(club.id);
            }}
          />
        </View>
      );
    }
    if (tab === 'autores') {
      return (
        <View>
          {authorsBlock}
          <Text style={styles.blockTitle}>Publicações de autores</Text>
          {visiblePosts.length === 0 ? (
            <EmptyState
              title="Nenhuma publicação de autor ainda"
              text="Quando um autor cadastrado publicar capítulos, novidades ou obras, aparece aqui."
            />
          ) : (
            visiblePosts.map(renderPost)
          )}
        </View>
      );
    }
    return (
      <View>
        {tab === 'para-voce' && clubsCarousel}
        {visiblePosts.length === 0 ? (
          <EmptyState
            title={
              tab === 'seguindo'
                ? 'Nada de quem você segue, ainda'
                : query
                  ? 'Nada encontrado nessa busca'
                  : 'A comunidade está começando'
            }
            text={
              tab === 'seguindo'
                ? user
                  ? 'Siga leitores e autores para ver as publicações deles aqui.'
                  : 'Crie sua conta para seguir leitores e autores.'
                : 'Publique uma resenha, recomende um livro ou compartilhe sua obra com a comunidade.'
            }
          />
        ) : (
          visiblePosts.map(renderPost)
        )}
        {tab === 'para-voce' && !desktop && (
          <>
            {authorsBlock}
            {challengesBlock}
          </>
        )}
      </View>
    );
  }

  if (loading) {
    return (
      <View style={[styles.page, styles.centered]}>
        <BookOpen size={30} color={c.accent} />
        <Text style={styles.mutedText}>Carregando a comunidade…</Text>
      </View>
    );
  }

  const center = (
    <View style={styles.centerColumn}>
      {header}
      {composerBar}
      {error ? (
        <EmptyState title="Algo deu errado" text={error} />
      ) : openClub ? (
        renderClubPage(openClub)
      ) : profileEmail ? (
        renderProfile(profileEmail)
      ) : (
        renderFeed()
      )}
      <View style={styles.footerSpace} />
    </View>
  );

  return (
    <View style={styles.page}>
      <ScrollView contentContainerStyle={[styles.pageContent, desktop && styles.desktopContent]}>
        {desktop ? (
          <View style={styles.desktopRow}>
            <View style={styles.leftColumn}>
              <View style={styles.logoRow}>
                <BookOpen size={24} color={c.accent} />
                <Text style={styles.logo}>AURA</Text>
              </View>
              {[
                { icon: Home, label: 'Início' },
                { icon: Library, label: 'Biblioteca' },
                { icon: ShoppingBag, label: 'Loja' },
                { icon: Users, label: 'Comunidade' },
              ].map((item) => (
                <View key={item.label} style={styles.sideItem}>
                  <item.icon size={19} color={item.label === 'Comunidade' ? c.accent : c.muted} />
                  <Text style={[styles.sideText, item.label === 'Comunidade' && styles.sideTextActive]}>{item.label}</Text>
                </View>
              ))}
              {user ? (
                <Pressable style={styles.sideProfile} onPress={() => setProfileEmail(user.email)}>
                  <Avatar name={user.name} size={40} />
                  <View>
                    <Text style={styles.postAuthorName}>{user.name}</Text>
                    <Text style={styles.postMeta}>@{usernameFromEmail(user.email, myProfile ?? undefined)}</Text>
                  </View>
                </Pressable>
              ) : (
                <Pressable style={styles.primaryButton} onPress={onGoAccount}>
                  <Text style={styles.primaryButtonText}>Criar conta grátis</Text>
                </Pressable>
              )}
              <Text style={styles.mutedText}>
                Atalhos: use as abas Para você, Seguindo, Clubes, Autores e Em alta no centro.
              </Text>
            </View>
            {center}
            <View style={styles.rightColumn}>
              {clubsCarousel}
              {authorsBlock}
              <View style={styles.block}>
                <Text style={styles.blockTitle}>Discussões populares</Text>
                {posts.filter((post) => post.comments.length > 0).length === 0 ? (
                  <Text style={styles.mutedText}>Nenhuma discussão comentada ainda. Comente numa publicação para começar.</Text>
                ) : (
                  [...posts]
                    .filter((post) => post.comments.length > 0)
                    .sort((a, b) => b.comments.length - a.comments.length)
                    .slice(0, 3)
                    .map((post) => (
                      <Text key={post.id} style={styles.bodyText}>
                        {post.title ?? post.bookTitle ?? post.text.slice(0, 60)} · {post.comments.length} comentário(s)
                      </Text>
                    ))
                )}
              </View>
              {challengesBlock}
            </View>
          </View>
        ) : (
          center
        )}
      </ScrollView>
      <Composer
        open={composerOpen}
        desktop={desktop}
        user={user}
        clubs={clubs}
        initialClubId={openClubId ?? undefined}
        onClose={() => setComposerOpen(false)}
        onPublish={async (post) => {
          await persistPosts([post, ...posts]);
          setComposerOpen(false);
          setNotice('Publicado na comunidade. Obrigado por fazer a AURA crescer.');
        }}
      />
    </View>
  );
}

function ChallengeRow({ label, value, goal }: { label: string; value: number; goal: number }) {
  const pct = goal > 0 ? Math.min(100, Math.round((value / goal) * 100)) : 0;
  return (
    <View style={styles.challengeRow}>
      <View style={styles.challengeTexts}>
        <Text style={styles.bodyText}>{label}</Text>
        <Text style={styles.mutedText}>{value} de {goal}</Text>
      </View>
      <View style={styles.challengeTrack}>
        <View style={[styles.challengeFill, { width: `${pct}%` }]} />
      </View>
    </View>
  );
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <View style={styles.emptyBox}>
      <BookOpen size={26} color={c.accent} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.mutedText}>{text}</Text>
    </View>
  );
}

function CreateClub({
  user,
  onGoAccount,
  onCreate,
}: {
  user: User | null;
  onGoAccount: () => void;
  onCreate: (club: Club) => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [message, setMessage] = useState('');
  if (!user) {
    return (
      <View style={styles.block}>
        <Text style={styles.blockTitle}>Criar um clube</Text>
        <Text style={styles.mutedText}>Crie sua conta para fundar um clube de leitura na AURA.</Text>
        <Pressable style={styles.primaryButton} onPress={onGoAccount}>
          <Text style={styles.primaryButtonText}>Criar conta grátis</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <View style={styles.block}>
      <Text style={styles.blockTitle}>Criar um clube</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Nome do clube" placeholderTextColor={c.muted} />
      <TextInput
        style={[styles.input, styles.textArea]}
        value={description}
        onChangeText={setDescription}
        placeholder="Do que o clube vai falar? Que livros vocês leem?"
        placeholderTextColor={c.muted}
        multiline
      />
      {!!message && <Text style={styles.linkText}>{message}</Text>}
      <Pressable
        style={styles.primaryButton}
        onPress={() => {
          if (!name.trim() || !description.trim()) {
            setMessage('Dê um nome e uma descrição para o clube.');
            return;
          }
          onCreate({
            id: `clube-${Date.now()}`,
            name: name.trim(),
            description: description.trim(),
            rules: 'Respeito sempre. Spoiler só sinalizado. PDF só próprio, autorizado ou de domínio público.',
            ownerEmail: user.email,
            members: [user.email],
            createdAt: Date.now(),
          });
          setName('');
          setDescription('');
          setMessage('');
        }}
      >
        <Text style={styles.primaryButtonText}>Criar clube</Text>
      </Pressable>
    </View>
  );
}

function ProfileEditor({
  profile,
  onSave,
  role,
}: {
  profile: CommunityProfile;
  onSave: (patch: Partial<CommunityProfile>) => void;
  role: 'reader' | 'author';
}) {
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio);
  const [genres, setGenres] = useState(profile.genres.join(', '));
  const [saved, setSaved] = useState(false);
  return (
    <View style={styles.block}>
      <Text style={styles.blockTitle}>Editar perfil literário</Text>
      <TextInput
        style={styles.input}
        value={username}
        onChangeText={setUsername}
        placeholder="Nome de usuário (sem @)"
        placeholderTextColor={c.muted}
        autoCapitalize="none"
      />
      <TextInput
        style={[styles.input, styles.textArea]}
        value={bio}
        onChangeText={setBio}
        placeholder={role === 'author' ? 'Sua biografia de autor: o que você escreve?' : 'Sua bio de leitor: o que você ama ler?'}
        placeholderTextColor={c.muted}
        multiline
      />
      <TextInput
        style={styles.input}
        value={genres}
        onChangeText={setGenres}
        placeholder="Gêneros favoritos, separados por vírgula"
        placeholderTextColor={c.muted}
      />
      <Pressable
        style={styles.checkRow}
        onPress={() => onSave({ showLibrary: !profile.showLibrary })}
      >
        <View style={[styles.checkBox, profile.showLibrary && styles.checkBoxActive]}>
          {profile.showLibrary && <Check size={14} color="#121315" />}
        </View>
        <Text style={styles.bodyText}>Mostrar minha biblioteca no perfil público</Text>
      </Pressable>
      {saved && <Text style={styles.linkText}>Perfil salvo.</Text>}
      <Pressable
        style={styles.primaryButton}
        onPress={() => {
          onSave({
            username: username.trim().replace(/^@/, '').replace(/\s+/g, '').toLowerCase(),
            bio: bio.trim(),
            genres: genres.split(',').map((genre) => genre.trim()).filter(Boolean).slice(0, 6),
          });
          setSaved(true);
        }}
      >
        <Text style={styles.primaryButtonText}>Salvar perfil</Text>
      </Pressable>
    </View>
  );
}

function Composer({
  open,
  desktop,
  user,
  clubs,
  initialClubId,
  onClose,
  onPublish,
}: {
  open: boolean;
  desktop: boolean;
  user: User | null;
  clubs: Club[];
  initialClubId?: string;
  onClose: () => void;
  onPublish: (post: CommunityPost) => void;
}) {
  const [type, setType] = useState<PostType>('recomendacao');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [bookQuery, setBookQuery] = useState('');
  const [bookId, setBookId] = useState<string | undefined>(undefined);
  const [rating, setRating] = useState(0);
  const [spoiler, setSpoiler] = useState(false);
  const [rights, setRights] = useState(false);
  const [pdfName, setPdfName] = useState('');
  const [imageUri, setImageUri] = useState('');
  const [clubId, setClubId] = useState<string | undefined>(initialClubId);
  const [message, setMessage] = useState('');
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    if (open) setClubId(initialClubId);
  }, [open, initialClubId]);

  const bookMatches = useMemo(() => {
    const term = bookQuery.trim().toLowerCase();
    if (!term) return [] as Book[];
    return books.filter((book) => `${book.title} ${book.author}`.toLowerCase().includes(term)).slice(0, 5);
  }, [bookQuery]);
  const selectedBook = bookId ? books.find((book) => book.id === bookId) : undefined;
  const needsRights = type === 'pdf' || type === 'trecho' || type === 'obra-propria';

  async function pickPdf() {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf' });
      if (!result.canceled && result.assets?.[0]) setPdfName(result.assets[0].name);
    } catch {
      setMessage('Não foi possível abrir o seletor de arquivos agora.');
    }
  }
  async function pickImage() {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: 'image/*' });
      if (!result.canceled && result.assets?.[0]) setImageUri(result.assets[0].uri);
    } catch {
      setMessage('Não foi possível abrir o seletor de imagens agora.');
    }
  }

  function publish() {
    if (!user) return;
    if (!text.trim()) {
      setMessage('Escreva alguma coisa para publicar.');
      return;
    }
    if (needsRights && !rights) {
      setMessage('Confirme os direitos: obra própria, autorizada ou de domínio público.');
      return;
    }
    if (type === 'pdf' && !pdfName) {
      setMessage('Escolha o arquivo PDF para compartilhar.');
      return;
    }
    setPublishing(true);
    onPublish({
      id: String(Date.now()),
      authorEmail: user.email,
      authorName: user.name,
      role: user.role,
      type,
      title: title.trim() || undefined,
      text: text.trim(),
      bookId,
      bookTitle: selectedBook ? undefined : title.trim() || undefined,
      rating: rating > 0 ? rating : undefined,
      spoiler,
      imageUri: imageUri || undefined,
      pdfName: pdfName || undefined,
      clubId,
      createdAt: Date.now(),
      likes: [],
      comments: [],
      commentsEnabled: true,
      savedBy: [],
    });
    setTitle('');
    setText('');
    setBookQuery('');
    setBookId(undefined);
    setRating(0);
    setSpoiler(false);
    setRights(false);
    setPdfName('');
    setImageUri('');
    setMessage('');
    setPublishing(false);
  }

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.modalBackdrop, desktop && styles.modalBackdropDesktop]}>
        <View style={[styles.sheet, desktop && styles.sheetDesktop]}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Nova publicação</Text>
            <Pressable onPress={onClose} accessibilityLabel="Fechar">
              <X size={22} color={c.text} />
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
              {(Object.keys(POST_TYPE_LABELS) as PostType[]).map((item) => (
                <Pressable
                  key={item}
                  style={[styles.chip, type === item && styles.chipActive]}
                  onPress={() => setType(item)}
                >
                  <Text style={[styles.chipText, type === item && styles.chipTextActive]}>{POST_TYPE_LABELS[item]}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder={
                type === 'obra-propria' || type === 'pdf' ? 'Título do livro' : 'Título (opcional)'
              }
              placeholderTextColor={c.muted}
            />
            <TextInput
              style={[styles.input, styles.textAreaLarge]}
              value={text}
              onChangeText={setText}
              placeholder={
                type === 'resenha'
                  ? 'O que você achou do livro? Sem medo de opinião.'
                  : type === 'pergunta'
                    ? 'Qual é a sua pergunta para a comunidade?'
                    : type === 'atualizacao'
                      ? 'Em que página você está? Como está a leitura?'
                      : 'Compartilhe com a comunidade…'
              }
              placeholderTextColor={c.muted}
              multiline
            />
            <Text style={styles.fieldLabel}>Livro relacionado (catálogo grátis da AURA)</Text>
            {selectedBook ? (
              <View style={styles.bookRow}>
                <BookCover book={selectedBook} width={40} />
                <View style={styles.bookTexts}>
                  <Text style={styles.bookTitle}>{selectedBook.title}</Text>
                  <Text style={styles.bookAuthor}>{selectedBook.author}</Text>
                </View>
                <Pressable onPress={() => setBookId(undefined)} accessibilityLabel="Remover livro">
                  <X size={18} color={c.muted} />
                </Pressable>
              </View>
            ) : (
              <>
                <TextInput
                  style={styles.input}
                  value={bookQuery}
                  onChangeText={setBookQuery}
                  placeholder="Buscar no catálogo grátis"
                  placeholderTextColor={c.muted}
                />
                {bookMatches.map((book) => (
                  <Pressable
                    key={book.id}
                    style={styles.bookRow}
                    onPress={() => {
                      setBookId(book.id);
                      setBookQuery('');
                    }}
                  >
                    <BookCover book={book} width={36} />
                    <View style={styles.bookTexts}>
                      <Text style={styles.bookTitle}>{book.title}</Text>
                      <Text style={styles.bookAuthor}>{book.author}</Text>
                    </View>
                  </Pressable>
                ))}
              </>
            )}
            {(type === 'resenha' || type === 'recomendacao') && (
              <>
                <Text style={styles.fieldLabel}>Sua avaliação (opcional)</Text>
                <View style={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Pressable key={star} onPress={() => setRating(rating === star ? 0 : star)} accessibilityLabel={`${star} estrelas`}>
                      <Star size={26} color={c.accent} fill={star <= rating ? c.accent : 'transparent'} />
                    </Pressable>
                  ))}
                </View>
              </>
            )}
            {type === 'foto' && (
              <Pressable style={styles.secondaryWide} onPress={pickImage}>
                <Text style={styles.secondaryWideText}>{imageUri ? 'Foto escolhida. Trocar foto' : 'Escolher fotografia'}</Text>
              </Pressable>
            )}
            {!!imageUri && <Image source={{ uri: imageUri }} style={styles.postImage} resizeMode="cover" />}
            {type === 'pdf' && (
              <Pressable style={styles.secondaryWide} onPress={pickPdf}>
                <Upload size={17} color={c.text} />
                <Text style={styles.secondaryWideText}>{pdfName || 'Escolher arquivo PDF'}</Text>
              </Pressable>
            )}
            <Text style={styles.fieldLabel}>Publicar em um clube (opcional)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
              <Pressable style={[styles.chip, !clubId && styles.chipActive]} onPress={() => setClubId(undefined)}>
                <Text style={[styles.chipText, !clubId && styles.chipTextActive]}>Feed geral</Text>
              </Pressable>
              {clubs.map((club) => (
                <Pressable
                  key={club.id}
                  style={[styles.chip, clubId === club.id && styles.chipActive]}
                  onPress={() => setClubId(club.id)}
                >
                  <Text style={[styles.chipText, clubId === club.id && styles.chipTextActive]}>{club.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Pressable style={styles.checkRow} onPress={() => setSpoiler(!spoiler)}>
              <View style={[styles.checkBox, spoiler && styles.checkBoxActive]}>
                {spoiler && <Check size={14} color="#121315" />}
              </View>
              <Text style={styles.bodyText}>Esta publicação contém spoiler</Text>
            </Pressable>
            {needsRights && (
              <Pressable style={styles.checkRow} onPress={() => setRights(!rights)}>
                <View style={[styles.checkBox, rights && styles.checkBoxActive]}>
                  {rights && <Check size={14} color="#121315" />}
                </View>
                <Text style={styles.bodyText}>
                  Confirmo que é obra própria, autorizada ou de domínio público
                </Text>
              </Pressable>
            )}
            {!!message && <Text style={styles.linkText}>{message}</Text>}
            <Pressable style={[styles.primaryButton, publishing && styles.buttonDisabled]} onPress={publish} disabled={publishing}>
              <Text style={styles.primaryButtonText}>{publishing ? 'Publicando…' : 'Publicar'}</Text>
            </Pressable>
            <View style={styles.footerSpace} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: c.bg },
  centered: { alignItems: 'center', justifyContent: 'center', gap: 12 },
  pageContent: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 96 },
  desktopContent: { paddingHorizontal: 24 },
  desktopRow: { flexDirection: 'row', gap: 28, maxWidth: 1280, alignSelf: 'center', width: '100%' },
  leftColumn: { width: 220, gap: 16, paddingTop: 6 },
  centerColumn: { flex: 1, maxWidth: 640, width: '100%', alignSelf: 'center' },
  rightColumn: { width: 320, gap: 4 },
  footerSpace: { height: 28 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { color: c.text, fontFamily: fonts.brand, fontSize: 24, letterSpacing: 2 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconButton: { padding: 6 },
  avatar: { backgroundColor: c.surfaceAlt, borderWidth: 1, borderColor: c.border, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: c.accent, fontFamily: fonts.brand },
  title: { color: c.text, fontFamily: fonts.brand, fontSize: 32, lineHeight: 38, marginTop: 14 },
  subtitle: { color: c.muted, fontFamily: fonts.ui, fontSize: 15, marginTop: 4 },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.surface,
    borderWidth: 1, borderColor: c.border, borderRadius: 999, paddingHorizontal: 16, marginTop: 16,
  },
  searchInput: { flex: 1, color: c.text, fontFamily: fonts.ui, fontSize: 15, paddingVertical: 13 },
  tabsRow: { gap: 22, paddingTop: 18 },
  tabItem: { alignItems: 'center', gap: 8 },
  tabText: { color: c.muted, fontFamily: fonts.uiSemiBold, fontSize: 15 },
  tabTextActive: { color: c.text },
  tabIndicator: { height: 3, width: '100%', borderRadius: 2, backgroundColor: 'transparent' },
  tabIndicatorActive: { backgroundColor: c.accent },
  notice: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 8, padding: 12, marginTop: 14 },
  noticeText: { color: c.text, fontFamily: fonts.ui, fontSize: 14, lineHeight: 20 },
  composerBar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18 },
  composerField: {
    flex: 1, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border,
    borderRadius: 999, paddingHorizontal: 16, paddingVertical: 13,
  },
  composerPlaceholder: { color: c.muted, fontFamily: fonts.ui, fontSize: 15 },
  newPostButton: {
    width: 46, height: 46, borderRadius: 23, backgroundColor: c.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  block: { marginTop: 28 },
  blockHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  blockTitle: { color: c.text, fontFamily: fonts.brand, fontSize: 21, marginTop: 24, marginBottom: 12 },
  blockTitleInline: { marginTop: 0, marginBottom: 0, marginLeft: 8 },
  carousel: { gap: 12, paddingRight: 8 },
  clubCard: {
    width: 168, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border,
    borderRadius: 8, padding: 16, gap: 8,
  },
  clubName: { color: c.text, fontFamily: fonts.uiSemiBold, fontSize: 15, lineHeight: 20 },
  clubMeta: { color: c.muted, fontFamily: fonts.ui, fontSize: 13, lineHeight: 18 },
  post: { borderBottomWidth: 1, borderBottomColor: c.border, paddingVertical: 20 },
  postHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  postAuthorRow: { flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1 },
  postAuthorTexts: { flex: 1 },
  postAuthorName: { color: c.text, fontFamily: fonts.uiSemiBold, fontSize: 15 },
  postMeta: { color: c.muted, fontFamily: fonts.ui, fontSize: 13, marginTop: 2 },
  followButton: { borderWidth: 1, borderColor: c.accent, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  followingButton: { borderColor: c.border, backgroundColor: c.surface },
  followText: { color: c.accent, fontFamily: fonts.uiSemiBold, fontSize: 13 },
  followingText: { color: c.muted },
  postType: { color: c.accent, fontFamily: fonts.uiSemiBold, fontSize: 12, letterSpacing: 0.6, marginTop: 14, textTransform: 'uppercase' },
  postTitle: { color: c.text, fontFamily: fonts.brand, fontSize: 20, marginTop: 6 },
  postText: { color: c.text, fontFamily: fonts.ui, fontSize: 15.5, lineHeight: 23, marginTop: 8 },
  spoilerBox: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.surface,
    borderWidth: 1, borderColor: c.border, borderRadius: 8, padding: 14, marginTop: 10,
  },
  spoilerText: { color: c.muted, fontFamily: fonts.uiMedium, fontSize: 14 },
  postImage: { width: '100%', height: 280, borderRadius: 8, marginTop: 14, backgroundColor: c.surface },
  pdfRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 12 },
  pdfText: { color: c.muted, fontFamily: fonts.ui, fontSize: 14, flex: 1 },
  bookRow: {
    flexDirection: 'row', alignItems: 'center', gap: 13, backgroundColor: c.surface,
    borderWidth: 1, borderColor: c.border, borderRadius: 8, padding: 12, marginTop: 14,
  },
  bookFallback: {
    width: 46, height: 69, borderRadius: 4, backgroundColor: c.surfaceAlt,
    borderWidth: 1, borderColor: c.border, alignItems: 'center', justifyContent: 'center',
  },
  bookTexts: { flex: 1, gap: 3 },
  bookTitle: { color: c.text, fontFamily: fonts.uiSemiBold, fontSize: 15 },
  bookAuthor: { color: c.muted, fontFamily: fonts.ui, fontSize: 13.5 },
  starsRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  ratingText: { color: c.muted, fontFamily: fonts.ui, fontSize: 12.5, marginLeft: 6 },
  menuBox: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 8, padding: 8, marginTop: 12 },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 11, paddingHorizontal: 10 },
  menuText: { color: c.text, fontFamily: fonts.ui, fontSize: 14.5 },
  postActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16, paddingRight: 8 },
  postAction: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 6 },
  postActionText: { color: c.muted, fontFamily: fonts.uiMedium, fontSize: 13.5 },
  commentsBox: { marginTop: 14, gap: 14 },
  commentRow: { flexDirection: 'row', gap: 10 },
  commentTexts: { flex: 1 },
  commentAuthor: { color: c.text, fontFamily: fonts.uiSemiBold, fontSize: 14 },
  commentTime: { color: c.muted, fontFamily: fonts.ui, fontSize: 12.5 },
  commentText: { color: c.text, fontFamily: fonts.ui, fontSize: 14.5, lineHeight: 21, marginTop: 2 },
  commentComposer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  commentInput: {
    flex: 1, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 999,
    color: c.text, fontFamily: fonts.ui, fontSize: 14.5, paddingHorizontal: 15, paddingVertical: 11,
    
  },
  commentSend: { paddingHorizontal: 6, paddingVertical: 8 },
  commentSendText: { color: c.accent, fontFamily: fonts.uiSemiBold, fontSize: 14.5 },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: c.border },
  authorBio: { color: c.muted, fontFamily: fonts.ui, fontSize: 13.5, lineHeight: 19, marginTop: 4 },
  challengeRow: { marginTop: 14, gap: 8 },
  challengeTexts: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  challengeTrack: { height: 5, borderRadius: 3, backgroundColor: c.border, overflow: 'hidden' },
  challengeFill: { height: 5, borderRadius: 3, backgroundColor: c.accent },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, flexWrap: 'wrap' },
  goalChip: { borderWidth: 1, borderColor: c.border, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 7 },
  goalChipActive: { backgroundColor: c.accent, borderColor: c.accent },
  goalChipText: { color: c.text, fontFamily: fonts.uiSemiBold, fontSize: 13 },
  goalChipTextActive: { color: '#121315' },
  emptyBox: {
    alignItems: 'center', gap: 10, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border,
    borderRadius: 8, padding: 28, marginTop: 24,
  },
  emptyTitle: { color: c.text, fontFamily: fonts.brand, fontSize: 20, textAlign: 'center' },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 22, paddingVertical: 6 },
  clubPageTitle: { color: c.text, fontFamily: fonts.brand, fontSize: 30, marginTop: 10 },
  bodyText: { color: c.text, fontFamily: fonts.ui, fontSize: 15, lineHeight: 22, marginTop: 8 },
  mutedText: { color: c.muted, fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, marginTop: 8, textAlign: 'left' },
  rulesBox: { backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 8, padding: 16, marginTop: 16 },
  rulesTitle: { color: c.text, fontFamily: fonts.uiSemiBold, fontSize: 15 },
  primaryButton: {
    backgroundColor: c.accent, borderRadius: 999, paddingVertical: 15, alignItems: 'center',
    justifyContent: 'center', flexDirection: 'row', gap: 9, marginTop: 18,
  },
  primaryButtonText: { color: '#121315', fontFamily: fonts.uiBold, fontSize: 15.5 },
  buttonDisabled: { opacity: 0.55 },
  secondaryWide: {
    borderWidth: 1, borderColor: c.border, borderRadius: 999, paddingVertical: 14, alignItems: 'center',
    justifyContent: 'center', flexDirection: 'row', gap: 9, marginTop: 14, backgroundColor: c.surface,
  },
  secondaryWideText: { color: c.text, fontFamily: fonts.uiSemiBold, fontSize: 15 },
  profileCover: {
    height: 130, borderRadius: 8, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border,
    alignItems: 'center', justifyContent: 'center', marginTop: 16,
  },
  profileHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: -36, paddingHorizontal: 14 },
  profileName: { color: c.text, fontFamily: fonts.brand, fontSize: 28, marginTop: 12 },
  genreRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  genreChip: { borderWidth: 1, borderColor: c.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  genreChipText: { color: c.text, fontFamily: fonts.uiMedium, fontSize: 13 },
  input: {
    backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 8,
    color: c.text, fontFamily: fonts.ui, fontSize: 15, paddingHorizontal: 15, paddingVertical: 13,
    marginTop: 12,
  },
  textArea: { minHeight: 84, textAlignVertical: 'top' },
  textAreaLarge: { minHeight: 130, textAlignVertical: 'top' },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 11, marginTop: 16, paddingVertical: 4 },
  checkBox: {
    width: 22, height: 22, borderRadius: 6, borderWidth: 1, borderColor: c.border,
    alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface,
  },
  checkBoxActive: { backgroundColor: c.accent, borderColor: c.accent },
  linkText: { color: c.accent, fontFamily: fonts.uiSemiBold, fontSize: 14.5, marginTop: 12 },
  sideItem: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 9 },
  sideText: { color: c.muted, fontFamily: fonts.uiMedium, fontSize: 15.5 },
  sideTextActive: { color: c.accent, fontFamily: fonts.uiSemiBold },
  sideProfile: { flexDirection: 'row', alignItems: 'center', gap: 11, marginTop: 10 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.62)', justifyContent: 'flex-end' },
  modalBackdropDesktop: { justifyContent: 'center', alignItems: 'center', padding: 24 },
  sheet: {
    backgroundColor: c.bg, borderTopLeftRadius: 18, borderTopRightRadius: 18,
    borderWidth: 1, borderColor: c.border, paddingHorizontal: 18, paddingTop: 16,
    maxHeight: '92%',
  },
  sheetDesktop: { width: '100%', maxWidth: 620, borderRadius: 14, maxHeight: '88%' },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sheetTitle: { color: c.text, fontFamily: fonts.brand, fontSize: 24 },
  chipsRow: { gap: 9, paddingVertical: 10, paddingRight: 8 },
  chip: { borderWidth: 1, borderColor: c.border, borderRadius: 999, paddingHorizontal: 15, paddingVertical: 9, backgroundColor: c.surface },
  chipActive: { backgroundColor: c.accent, borderColor: c.accent },
  chipText: { color: c.text, fontFamily: fonts.uiSemiBold, fontSize: 13.5 },
  chipTextActive: { color: '#121315' },
  fieldLabel: { color: c.muted, fontFamily: fonts.uiSemiBold, fontSize: 13, marginTop: 18, letterSpacing: 0.4 },
});
