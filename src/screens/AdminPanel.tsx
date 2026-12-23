import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  Archive,
  BookOpen,
  Check,
  ChevronLeft,
  Eye,
  EyeOff,
  Flag,
  Library,
  MessageSquare,
  PenLine,
  ShieldCheck,
  Star,
  Trash2,
  Users,
} from 'lucide-react-native';
import { books } from '../data/books';
import { currentUser, isAdmin, listUsers, setRole, type User } from '../services/auth';
import {
  DISCOVERY_CLUBS,
  loadClubs,
  loadPosts,
  saveClubs,
  savePosts,
  type Club,
  type CommunityPost,
} from '../services/community';
import {
  WORK_STATUS_LABELS,
  loadReviews,
  loadWorks,
  saveReviews,
  saveWorks,
  type AuthorWork,
  type BookReview,
  type WorkStatus,
} from '../services/catalog';
import { colors as c, fonts } from '../theme';

// Painel do Administrador: controle total sobre os dados DESTE aparelho
// enquanto o backend não entra. Com o backend, o mesmo painel enxerga
// todos os usuários de verdade, com validação no servidor. Nenhuma senha
// ou hash é exibido aqui — só nome, e-mail e papel.
type PublicUser = { name: string; email: string; role: 'reader' | 'author'; isAdmin: boolean };

export function AdminPanel({
  onBack,
  onOpenAuthorCenter,
  onGoReader,
}: {
  onBack: () => void;
  onOpenAuthorCenter: () => void;
  onGoReader: () => void;
}) {
  const [me, setMe] = useState<User | null>(null);
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [works, setWorks] = useState<AuthorWork[]>([]);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [reviews, setReviews] = useState<BookReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  async function reload() {
    const [found, allUsers, allWorks, allPosts, allClubs, allReviews] = await Promise.all([
      currentUser(),
      listUsers(),
      loadWorks(),
      loadPosts(),
      loadClubs(),
      loadReviews(),
    ]);
    setMe(found);
    setUsers(allUsers);
    setWorks(allWorks);
    setPosts(allPosts);
    setClubs(allClubs);
    setReviews(allReviews);
    setLoading(false);
  }

  useEffect(() => {
    reload();
  }, []);

  if (!loading && !isAdmin(me)) {
    return (
      <ScrollView style={styles.page} contentContainerStyle={styles.content}>
        <Pressable style={styles.backRow} onPress={onBack}>
          <ChevronLeft size={20} color={c.accent} />
          <Text style={styles.linkText}>Voltar</Text>
        </Pressable>
        <Text style={styles.title}>Painel do Administrador</Text>
        <Text style={styles.body}>
          Esta área é só do dono da AURA. Entre com a conta de administrador para acessar o controle total.
        </Text>
      </ScrollView>
    );
  }

  const worksByStatus = (status: WorkStatus) => works.filter((work) => work.status === status).length;
  const publishedWorks = worksByStatus('publicado');
  const customClubs = clubs.filter((club) => !DISCOVERY_CLUBS.some((item) => item.id === club.id));
  const reportedCount = posts.filter((post) => post.hidden).length;

  function confirm(key: string, action: () => Promise<void>) {
    if (confirmKey !== key) {
      setConfirmKey(key);
      return;
    }
    setConfirmKey(null);
    action();
  }

  async function persistPosts(next: CommunityPost[], message: string) {
    setPosts(next);
    await savePosts(next);
    setNotice(message);
  }

  async function persistWorks(next: AuthorWork[], message: string) {
    setWorks(next);
    await saveWorks(next);
    setNotice(message);
  }

  async function setWorkStatus(work: AuthorWork, status: WorkStatus) {
    const next = works.map((item) =>
      item.id === work.id
        ? { ...item, status, updatedAt: Date.now(), publishedAt: status === 'publicado' ? Date.now() : item.publishedAt }
        : item,
    );
    await persistWorks(next, `Obra “${work.title}” agora está: ${WORK_STATUS_LABELS[status]}.`);
  }

  const stats: { label: string; value: number; icon: typeof Users }[] = [
    { label: 'Contas neste aparelho', value: users.length, icon: Users },
    { label: 'Obras de autores', value: works.length, icon: PenLine },
    { label: 'Obras publicadas', value: publishedWorks, icon: BookOpen },
    { label: 'Em análise', value: worksByStatus('em-analise'), icon: Flag },
    { label: 'Publicações da comunidade', value: posts.length, icon: MessageSquare },
    { label: 'Clubes criados', value: customClubs.length, icon: Users },
    { label: 'Avaliações de livros', value: reviews.length, icon: Star },
    { label: 'Livros no catálogo', value: books.length + publishedWorks, icon: Library },
  ];

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Pressable style={styles.backRow} onPress={onBack}>
        <ChevronLeft size={20} color={c.accent} />
        <Text style={styles.linkText}>Voltar</Text>
      </Pressable>
      <View style={styles.titleRow}>
        <ShieldCheck size={26} color={c.accent} />
        <Text style={styles.title}>Painel do Administrador</Text>
      </View>
      <Text style={styles.body}>
        Controle total sobre os dados deste aparelho: contas, obras, publicações, clubes e avaliações. Com o
        backend no ar, este painel passa a enxergar todos os usuários de verdade, com validação no servidor.
      </Text>

      <View style={styles.modeRow}>
        <View style={[styles.modeButton, styles.modeActive]}>
          <ShieldCheck size={16} color="#111111" />
          <Text style={styles.modeActiveText}>Administrador</Text>
        </View>
        <Pressable
          style={styles.modeButton}
          onPress={async () => {
            if (me) await setRole(me.email, 'author');
            onOpenAuthorCenter();
          }}
        >
          <PenLine size={16} color={c.text} />
          <Text style={styles.modeText}>Autor</Text>
        </Pressable>
        <Pressable
          style={styles.modeButton}
          onPress={async () => {
            if (me) await setRole(me.email, 'reader');
            onGoReader();
          }}
        >
          <BookOpen size={16} color={c.text} />
          <Text style={styles.modeText}>Leitor</Text>
        </Pressable>
      </View>

      {!!notice && <Text style={styles.notice}>{notice}</Text>}
      {loading ? (
        <Text style={styles.body}>Carregando os dados deste aparelho...</Text>
      ) : (
        <>
          <Text style={styles.sectionTitle}>Visão geral</Text>
          <View style={styles.statsGrid}>
            {stats.map((stat) => {
              const Icon = stat.icon;
              return (
                <View key={stat.label} style={styles.statCard}>
                  <Icon size={18} color={c.accent} />
                  <Text style={styles.statValue}>{stat.value}</Text>
                  <Text style={styles.statLabel}>{stat.label}</Text>
                </View>
              );
            })}
          </View>
          <Text style={styles.body}>
            Obras por status: rascunho {worksByStatus('rascunho')} · em análise {worksByStatus('em-analise')} ·
            publicado {publishedWorks} · arquivado {worksByStatus('arquivado')} · alterações solicitadas{' '}
            {worksByStatus('alteracoes')}. Publicações ocultas pela moderação: {reportedCount}.
          </Text>

          <Text style={styles.sectionTitle}>Contas cadastradas</Text>
          {users.length === 0 ? (
            <Text style={styles.body}>Nenhuma conta cadastrada neste aparelho ainda.</Text>
          ) : (
            users.map((user) => (
              <View key={user.email} style={styles.rowCard}>
                <View style={styles.rowMain}>
                  <Text style={styles.rowTitle}>{user.name}</Text>
                  <Text style={styles.rowSub}>{user.email}</Text>
                </View>
                <Text style={[styles.badge, user.isAdmin && styles.badgeAdmin]}>
                  {user.isAdmin ? 'Administrador' : user.role === 'author' ? 'Autor' : 'Leitor'}
                </Text>
              </View>
            ))
          )}

          <Text style={styles.sectionTitle}>Obras de autores</Text>
          {works.length === 0 ? (
            <Text style={styles.body}>Nenhuma obra de autor neste aparelho ainda.</Text>
          ) : (
            works.map((work) => (
              <View key={work.id} style={styles.rowCard}>
                <View style={styles.rowMain}>
                  <Text style={styles.rowTitle}>{work.title || 'Obra sem título'}</Text>
                  <Text style={styles.rowSub}>
                    {work.penName} · {work.ownerEmail} · {WORK_STATUS_LABELS[work.status]}
                  </Text>
                  <View style={styles.actionsRow}>
                    {work.status !== 'publicado' && (
                      <Pressable style={styles.actionButton} onPress={() => setWorkStatus(work, 'publicado')}>
                        <Check size={14} color={c.accent} />
                        <Text style={styles.actionText}>Aprovar e publicar</Text>
                      </Pressable>
                    )}
                    {work.status !== 'alteracoes' && (
                      <Pressable style={styles.actionButton} onPress={() => setWorkStatus(work, 'alteracoes')}>
                        <Flag size={14} color={c.text} />
                        <Text style={styles.actionText}>Solicitar alterações</Text>
                      </Pressable>
                    )}
                    {work.status !== 'arquivado' && (
                      <Pressable style={styles.actionButton} onPress={() => setWorkStatus(work, 'arquivado')}>
                        <Archive size={14} color={c.text} />
                        <Text style={styles.actionText}>Arquivar</Text>
                      </Pressable>
                    )}
                    <Pressable
                      style={styles.actionButton}
                      onPress={() =>
                        confirm(`work-${work.id}`, async () => {
                          await persistWorks(
                            works.filter((item) => item.id !== work.id),
                            `Obra “${work.title}” excluída.`,
                          );
                        })
                      }
                    >
                      <Trash2 size={14} color="#FF6B6B" />
                      <Text style={styles.actionDanger}>
                        {confirmKey === `work-${work.id}` ? 'Confirmar exclusão' : 'Excluir'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ))
          )}

          <Text style={styles.sectionTitle}>Publicações da comunidade</Text>
          {posts.length === 0 ? (
            <Text style={styles.body}>Nenhuma publicação neste aparelho ainda.</Text>
          ) : (
            posts.map((post) => (
              <View key={post.id} style={styles.rowCard}>
                <View style={styles.rowMain}>
                  <Text style={styles.rowTitle}>{post.title || post.bookTitle || 'Publicação'}</Text>
                  <Text style={styles.rowSub}>
                    {post.authorName} · {post.likes.length} curtidas · {post.comments.length} comentários
                    {post.hidden ? ' · oculta pela moderação' : ''}
                  </Text>
                  <Text style={styles.body} numberOfLines={2}>
                    {post.text}
                  </Text>
                  <View style={styles.actionsRow}>
                    <Pressable
                      style={styles.actionButton}
                      onPress={() =>
                        persistPosts(
                          posts.map((item) => (item.id === post.id ? { ...item, hidden: !item.hidden } : item)),
                          post.hidden ? 'Publicação visível de novo.' : 'Publicação ocultada do feed.',
                        )
                      }
                    >
                      {post.hidden ? <Eye size={14} color={c.accent} /> : <EyeOff size={14} color={c.text} />}
                      <Text style={styles.actionText}>{post.hidden ? 'Mostrar' : 'Ocultar'}</Text>
                    </Pressable>
                    <Pressable
                      style={styles.actionButton}
                      onPress={() =>
                        confirm(`post-${post.id}`, async () => {
                          await persistPosts(
                            posts.filter((item) => item.id !== post.id),
                            'Publicação excluída.',
                          );
                        })
                      }
                    >
                      <Trash2 size={14} color="#FF6B6B" />
                      <Text style={styles.actionDanger}>
                        {confirmKey === `post-${post.id}` ? 'Confirmar exclusão' : 'Excluir'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ))
          )}

          <Text style={styles.sectionTitle}>Clubes de leitura</Text>
          {clubs.map((club) => {
            const discovery = DISCOVERY_CLUBS.some((item) => item.id === club.id);
            return (
              <View key={club.id} style={styles.rowCard}>
                <View style={styles.rowMain}>
                  <Text style={styles.rowTitle}>{club.name}</Text>
                  <Text style={styles.rowSub}>
                    {club.members.length} participantes{discovery ? ' · clube de descoberta da AURA' : ` · dono ${club.ownerEmail}`}
                  </Text>
                  {!discovery && (
                    <View style={styles.actionsRow}>
                      <Pressable
                        style={styles.actionButton}
                        onPress={() =>
                          confirm(`club-${club.id}`, async () => {
                            const next = clubs.filter((item) => item.id !== club.id);
                            setClubs(next);
                            await saveClubs(next);
                            setNotice(`Clube “${club.name}” excluído.`);
                          })
                        }
                      >
                        <Trash2 size={14} color="#FF6B6B" />
                        <Text style={styles.actionDanger}>
                          {confirmKey === `club-${club.id}` ? 'Confirmar exclusão' : 'Excluir clube'}
                        </Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              </View>
            );
          })}

          <Text style={styles.sectionTitle}>Avaliações de livros</Text>
          {reviews.length === 0 ? (
            <Text style={styles.body}>Nenhuma avaliação neste aparelho ainda.</Text>
          ) : (
            reviews.map((review) => {
              const book = books.find((item) => item.id === review.bookId);
              return (
                <View key={review.id} style={styles.rowCard}>
                  <View style={styles.rowMain}>
                    <Text style={styles.rowTitle}>
                      {book?.title ?? review.bookId} · {review.rating} de 5
                    </Text>
                    <Text style={styles.rowSub}>{review.authorName}</Text>
                    {!!review.text && (
                      <Text style={styles.body} numberOfLines={2}>
                        {review.text}
                      </Text>
                    )}
                    <View style={styles.actionsRow}>
                      <Pressable
                        style={styles.actionButton}
                        onPress={() =>
                          confirm(`review-${review.id}`, async () => {
                            const next = reviews.filter((item) => item.id !== review.id);
                            setReviews(next);
                            await saveReviews(next);
                            setNotice('Avaliação excluída.');
                          })
                        }
                      >
                        <Trash2 size={14} color="#FF6B6B" />
                        <Text style={styles.actionDanger}>
                          {confirmKey === `review-${review.id}` ? 'Confirmar exclusão' : 'Excluir'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: c.bg },
  content: { padding: 20, paddingBottom: 110, maxWidth: 860, width: '100%', alignSelf: 'center' },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 14 },
  linkText: { color: c.accent, fontFamily: fonts.uiSemiBold, fontSize: 15 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { color: c.text, fontFamily: fonts.brand, fontSize: 30 },
  body: { color: c.muted, fontFamily: fonts.ui, fontSize: 14, lineHeight: 20, marginTop: 8 },
  notice: { color: c.accent, fontFamily: fonts.uiSemiBold, fontSize: 14, marginTop: 14 },
  modeRow: { flexDirection: 'row', gap: 8, marginTop: 18 },
  modeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  modeActive: { backgroundColor: c.accent, borderColor: c.accent },
  modeText: { color: c.text, fontFamily: fonts.uiSemiBold, fontSize: 13 },
  modeActiveText: { color: '#111111', fontFamily: fonts.uiBold, fontSize: 13 },
  sectionTitle: { color: c.text, fontFamily: fonts.brandMedium, fontSize: 22, marginTop: 28, marginBottom: 12 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: {
    width: '23%',
    minWidth: 140,
    flexGrow: 1,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 8,
    padding: 14,
    gap: 4,
  },
  statValue: { color: c.text, fontFamily: fonts.uiBold, fontSize: 24 },
  statLabel: { color: c.muted, fontFamily: fonts.ui, fontSize: 12, lineHeight: 16 },
  rowCard: {
    flexDirection: 'row',
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 8,
    padding: 14,
    marginBottom: 10,
    gap: 10,
  },
  rowMain: { flex: 1 },
  rowTitle: { color: c.text, fontFamily: fonts.uiSemiBold, fontSize: 15 },
  rowSub: { color: c.muted, fontFamily: fonts.ui, fontSize: 13, marginTop: 3 },
  badge: {
    color: c.muted,
    fontFamily: fonts.uiSemiBold,
    fontSize: 12,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    overflow: 'hidden',
    alignSelf: 'flex-start',
  },
  badgeAdmin: { color: '#111111', backgroundColor: c.accent, borderColor: c.accent },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  actionText: { color: c.text, fontFamily: fonts.uiSemiBold, fontSize: 12 },
  actionDanger: { color: '#FF6B6B', fontFamily: fonts.uiSemiBold, fontSize: 12 },
});
