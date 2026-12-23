import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  BookOpen,
  Check,
  Eye,
  FileUp,
  Home,
  ImagePlus,
  Library,
  Menu,
  PenLine,
  Plus,
  Settings,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react-native';
import type { Book } from '../data/books';
import { BookCover } from '../components/BookCard';
import { currentUser, listUsers, setRole, type User } from '../services/auth';
import {
  announceWorkInCommunity,
  loadAuthorProfiles,
  loadReadEvents,
  loadReviews,
  loadWorks,
  saveAuthorProfile,
  saveWorks,
  workToBook,
  WORK_STATUS_LABELS,
  type AuthorProfileExtra,
  type AuthorWork,
  type BookReview,
  type ReadEvent,
  type WorkStatus,
} from '../services/catalog';
import { loadPosts, loadProfiles, profileOf, type CommunityPost } from '../services/community';
import { colors, fonts } from '../theme';

type Section = 'painel' | 'obras' | 'publicar' | 'estatisticas' | 'leitores' | 'comunidade' | 'perfil' | 'config' | 'financeiro';

const GENRES = [
  'Romance', 'Romance brasileiro', 'Romance de época', 'Dark romance', 'Fantasia', 'Fantasia medieval',
  'Suspense', 'Investigação criminal', 'Terror', 'Ficção científica', 'Poesia', 'Contos',
  'Desenvolvimento pessoal', 'Tecnologia e programação', 'Infantil', 'Biografia',
];
const CLASSIFICATIONS = ['Livre', '10 anos', '12 anos', '14 anos', '16 anos', '18 anos'];

function blankWork(ownerEmail: string, penName: string): AuthorWork {
  const now = Date.now();
  return {
    id: `obra-${now}`,
    ownerEmail,
    title: '',
    subtitle: '',
    penName,
    synopsis: '',
    genre: 'Romance',
    language: 'Português',
    classification: 'Livre',
    keywords: [],
    chapters: [{ id: `cap-${now}`, title: 'Capítulo 1', text: '' }],
    rightsDeclared: false,
    publicDomain: false,
    visibility: 'publica',
    freePreview: true,
    status: 'rascunho',
    createdAt: now,
    updatedAt: now,
  };
}

export function AuthorCenter({
  onBackToReader,
  onGoAccount,
  onGoCommunity,
  onOpenBook,
}: {
  onBackToReader: () => void;
  onGoAccount: () => void;
  onGoCommunity: () => void;
  onOpenBook: (book: Book) => void;
}) {
  const { width } = useWindowDimensions();
  const wide = width >= 1024;
  const [user, setUser] = useState<User | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [section, setSection] = useState<Section>('painel');
  const [works, setWorks] = useState<AuthorWork[]>([]);
  const [reviews, setReviews] = useState<BookReview[]>([]);
  const [reads, setReads] = useState<ReadEvent[]>([]);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [followers, setFollowers] = useState(0);
  const [profile, setProfile] = useState<AuthorProfileExtra>({ penName: '', bio: '', genres: [] });
  const [editing, setEditing] = useState<AuthorWork | null>(null);
  const [step, setStep] = useState(1);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [focusWrite, setFocusWrite] = useState(false);
  const [period, setPeriod] = useState<7 | 30 | 90>(30);
  const [message, setMessage] = useState('');
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function reload() {
    const [foundUser, loadedWorks, loadedReviews, loadedReads, loadedPosts, profiles, authorProfiles] =
      await Promise.all([
        currentUser(), loadWorks(), loadReviews(), loadReadEvents(), loadPosts(), loadProfiles(), loadAuthorProfiles(),
      ]);
    setUser(foundUser);
    setWorks(loadedWorks);
    setReviews(loadedReviews);
    setReads(loadedReads);
    setPosts(loadedPosts);
    if (foundUser) {
      setFollowers(
        Object.entries(profiles).filter(([email, item]) => email !== foundUser.email && item.following.includes(foundUser.email)).length,
      );
      setProfile(authorProfiles[foundUser.email] ?? { penName: foundUser.name, bio: '', genres: [] });
    }
    setLoaded(true);
  }

  useEffect(() => {
    reload();
  }, []);

  const myWorks = useMemo(
    () => (user ? works.filter((work) => work.ownerEmail === user.email) : []),
    [works, user],
  );
  const myWorkIds = useMemo(() => new Set(myWorks.map((work) => work.id)), [myWorks]);
  const myReads = useMemo(() => reads.filter((event) => myWorkIds.has(event.bookId)), [reads, myWorkIds]);
  const myReviews = useMemo(() => reviews.filter((review) => myWorkIds.has(review.bookId)), [reviews, myWorkIds]);
  const uniqueReaders = useMemo(
    () => new Set(myReads.map((event) => event.readerEmail).filter((email) => email !== user?.email)).size,
    [myReads, user],
  );

  async function persist(nextWorks: AuthorWork[]) {
    setWorks(nextWorks);
    await saveWorks(nextWorks);
  }

  async function upsertWork(work: AuthorWork) {
    if (!user || work.ownerEmail !== user.email) return;
    const stamped = { ...work, updatedAt: Date.now() };
    const exists = works.some((item) => item.id === work.id);
    const next = exists ? works.map((item) => (item.id === work.id ? stamped : item)) : [stamped, ...works];
    await persist(next);
    setEditing(stamped);
  }

  function updateEditing(patch: Partial<AuthorWork>, autosave = false) {
    if (!editing) return;
    const next = { ...editing, ...patch };
    setEditing(next);
    if (autosave) {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => upsertWork(next), 800);
    }
  }

  async function becomeAuthor() {
    if (!user) return;
    const updated = await setRole(user.email, 'author');
    if (updated) {
      setUser(updated);
      setMessage('Agora você também é autor na AURA, na mesma conta.');
    }
  }

  async function pickCover() {
    const result = await DocumentPicker.getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    if (asset.size && asset.size > 8 * 1024 * 1024) {
      setMessage('A capa precisa ter até 8 MB.');
      return;
    }
    updateEditing({ coverUri: asset.uri, coverName: asset.name });
    setMessage('Capa selecionada. Confira a prévia: o ideal é proporção 2:3 (ex.: 1600×2400).');
  }

  async function pickManuscript() {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'application/epub+zip'],
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    const name = asset.name.toLowerCase();
    const kind = name.endsWith('.pdf') ? 'pdf' : name.endsWith('.epub') ? 'epub' : null;
    if (!kind) {
      setMessage('Formato não aceito: envie PDF ou EPUB.');
      return;
    }
    if (asset.size && asset.size > 50 * 1024 * 1024) {
      setMessage('O arquivo precisa ter até 50 MB.');
      return;
    }
    updateEditing({ fileName: asset.name, fileKind: kind });
    setMessage(`Arquivo ${asset.name} anexado ao rascunho.`);
  }

  async function submitWork(target: 'publicado' | 'em-analise') {
    if (!editing || !user) return;
    if (!editing.title.trim() || !editing.synopsis.trim() || !editing.penName.trim()) {
      setMessage('Preencha título, autor/pseudônimo e sinopse antes de enviar.');
      setStep(1);
      return;
    }
    const hasContent = editing.chapters.some((chapter) => chapter.text.trim().length > 0) || Boolean(editing.fileName);
    if (!hasContent) {
      setMessage('Adicione ao menos um capítulo escrito ou um arquivo PDF/EPUB.');
      setStep(3);
      return;
    }
    if (!editing.rightsDeclared) {
      setMessage('Confirme a declaração de direitos autorais para publicar.');
      setStep(4);
      return;
    }
    const finalWork: AuthorWork = {
      ...editing,
      status: target,
      publishedAt: target === 'publicado' ? Date.now() : editing.publishedAt,
    };
    await upsertWork(finalWork);
    if (target === 'publicado' && finalWork.visibility === 'publica') {
      await announceWorkInCommunity(finalWork, user.name);
      setMessage('Obra publicada: já está na Loja e anunciada na Comunidade.');
    } else {
      setMessage('Obra enviada para análise editorial.');
    }
    setEditing(null);
    setSection('obras');
    reload();
  }

  if (!loaded) {
    return (
      <View style={styles.center}>
        <Text style={styles.body}>Carregando a Central do Autor...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <ScrollView style={styles.page} contentContainerStyle={styles.pageContent}>
        <Pressable style={styles.backRow} onPress={onBackToReader}>
          <ArrowLeft size={18} color={colors.accent} />
          <Text style={styles.link}>Voltar</Text>
        </Pressable>
        <Text style={styles.heroTitle}>Central do Autor</Text>
        <Text style={styles.body}>Entre na sua conta para publicar suas histórias na AURA.</Text>
        <Pressable style={styles.primaryButton} onPress={onGoAccount}>
          <Text style={styles.primaryButtonText}>Entrar ou criar conta</Text>
        </Pressable>
      </ScrollView>
    );
  }

  if (user.role !== 'author') {
    return (
      <ScrollView style={styles.page} contentContainerStyle={styles.pageContent}>
        <Pressable style={styles.backRow} onPress={onBackToReader}>
          <ArrowLeft size={18} color={colors.accent} />
          <Text style={styles.link}>Voltar ao modo Leitor</Text>
        </Pressable>
        <Text style={styles.heroTitle}>Suas histórias começam aqui</Text>
        <Text style={styles.body}>
          Você está como Leitor. Ative o modo Autor na mesma conta para publicar livros, acompanhar leitores e
          aparecer na Loja e na Comunidade — sem criar outra conta.
        </Text>
        {!!message && <Text style={styles.message}>{message}</Text>}
        <Pressable style={styles.primaryButton} onPress={becomeAuthor}>
          <Text style={styles.primaryButtonText}>Ativar modo Autor</Text>
        </Pressable>
      </ScrollView>
    );
  }

  const navItems: { id: Section; label: string; icon: typeof Home }[] = [
    { id: 'painel', label: 'Visão geral', icon: Home },
    { id: 'obras', label: 'Minhas obras', icon: Library },
    { id: 'publicar', label: 'Nova publicação', icon: PenLine },
    { id: 'estatisticas', label: 'Estatísticas', icon: BarChart3 },
    { id: 'leitores', label: 'Leitores', icon: Users },
    { id: 'comunidade', label: 'Comunidade', icon: Users },
    { id: 'perfil', label: 'Perfil', icon: Eye },
    { id: 'financeiro', label: 'Financeiro', icon: Wallet },
    { id: 'config', label: 'Configurações', icon: Settings },
  ];
  const mobileNav: { id: Section; label: string }[] = [
    { id: 'painel', label: 'Painel' },
    { id: 'obras', label: 'Obras' },
    { id: 'publicar', label: 'Publicar' },
    { id: 'comunidade', label: 'Comunidade' },
    { id: 'config', label: 'Mais' },
  ];

  function startNewWork() {
    setEditing(blankWork(user!.email, profile.penName || user!.name));
    setStep(1);
    setChapterIndex(0);
    setSection('publicar');
    setMessage('');
  }

  function openWork(work: AuthorWork, targetStep = 1) {
    setEditing(work);
    setStep(targetStep);
    setChapterIndex(0);
    setSection('publicar');
    setMessage('');
  }

  const chartData = Array.from({ length: period }, (_, index) => {
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() - (period - 1 - index));
    const next = day.getTime() + 24 * 60 * 60 * 1000;
    return myReads.filter((event) => event.at >= day.getTime() && event.at < next).length;
  });
  const chartMax = Math.max(1, ...chartData);

  const stats = [
    ['Obras publicadas', myWorks.filter((work) => work.status === 'publicado').length],
    ['Obras em rascunho', myWorks.filter((work) => work.status === 'rascunho').length],
    ['Total de leitores', uniqueReaders],
    ['Leituras registradas', myReads.length],
    ['Seguidores', followers],
    ['Avaliações recebidas', myReviews.length],
  ] as const;

  const field = (
    label: string,
    value: string,
    onChange: (text: string) => void,
    placeholder: string,
    multiline = false,
  ) => (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={[styles.input, multiline && styles.multiline]}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        multiline={multiline}
      />
    </View>
  );

  const chipGroup = (options: string[], value: string, onPick: (item: string) => void) => (
    <View style={styles.chipsRow}>
      {options.map((item) => (
        <Pressable key={item} style={[styles.chip, value === item && styles.chipActive]} onPress={() => onPick(item)}>
          <Text style={[styles.chipText, value === item && styles.chipTextActive]}>{item}</Text>
        </Pressable>
      ))}
    </View>
  );

  const toggleRow = (label: string, value: boolean, onToggle: () => void) => (
    <Pressable style={styles.toggleRow} onPress={onToggle} accessibilityRole="switch" accessibilityState={{ checked: value }}>
      <View style={[styles.checkbox, value && styles.checkboxOn]}>{value && <Check size={14} color="#111111" />}</View>
      <Text style={[styles.body, styles.flex]}>{label}</Text>
    </Pressable>
  );

  function renderWizard() {
    if (!editing) {
      return (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Nova publicação</Text>
          <Text style={styles.body}>Comece uma obra nova ou continue um rascunho em Minhas obras.</Text>
          <Pressable style={styles.primaryButton} onPress={startNewWork}>
            <Text style={styles.primaryButtonText}>Publicar novo livro</Text>
          </Pressable>
        </View>
      );
    }
    const chapter = editing.chapters[chapterIndex] ?? editing.chapters[0];
    const wordCount = chapter ? chapter.text.split(/\s+/).filter(Boolean).length : 0;
    const stepTitles = ['Informações', 'Capa', 'Conteúdo', 'Direitos', 'Distribuição', 'Revisão'];
    return (
      <View>
        <View style={styles.stepsRow}>
          {stepTitles.map((title, index) => (
            <Pressable key={title} style={styles.stepItem} onPress={() => setStep(index + 1)}>
              <View style={[styles.stepDot, step === index + 1 && styles.stepDotOn]}>
                <Text style={[styles.stepNumber, step === index + 1 && styles.stepNumberOn]}>{index + 1}</Text>
              </View>
              <Text style={[styles.stepLabel, step === index + 1 && styles.stepLabelOn]}>{title}</Text>
            </Pressable>
          ))}
        </View>

        {step === 1 && (
          <View style={styles.card}>
            {field('Título', editing.title, (text) => updateEditing({ title: text }), 'Título da obra')}
            {field('Subtítulo', editing.subtitle, (text) => updateEditing({ subtitle: text }), 'Subtítulo (opcional)')}
            {field('Autor ou pseudônimo', editing.penName, (text) => updateEditing({ penName: text }), 'Como seu nome aparece na capa')}
            {field('Sinopse', editing.synopsis, (text) => updateEditing({ synopsis: text }), 'Do que a história fala?', true)}
            <Text style={styles.fieldLabel}>Gênero</Text>
            {chipGroup(GENRES, editing.genre, (genre) => updateEditing({ genre }))}
            {field('Idioma', editing.language, (text) => updateEditing({ language: text }), 'Português')}
            <Text style={styles.fieldLabel}>Classificação indicativa</Text>
            {chipGroup(CLASSIFICATIONS, editing.classification, (classification) => updateEditing({ classification }))}
            {field(
              'Palavras-chave (separadas por vírgula)',
              editing.keywords.join(', '),
              (text) => updateEditing({ keywords: text.split(',').map((item) => item.trim()).filter(Boolean) }),
              'romance, mistério, Brasil',
            )}
          </View>
        )}

        {step === 2 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Identidade visual</Text>
            <Text style={styles.body}>Envie a capa da obra. Proporção ideal 2:3 (ex.: 1600×2400), até 8 MB.</Text>
            <View style={styles.coverPreviewRow}>
              <BookCover book={workToBook(editing)} width={132} />
              <View style={styles.flex}>
                <Pressable style={styles.secondaryButton} onPress={pickCover}>
                  <ImagePlus size={18} color={colors.text} />
                  <Text style={styles.secondaryButtonText}>{editing.coverUri ? 'Trocar capa' : 'Enviar capa'}</Text>
                </Pressable>
                {!!editing.coverName && <Text style={styles.body}>{editing.coverName}</Text>}
                {!editing.coverUri && (
                  <Text style={styles.body}>Sem capa enviada, a Loja mostra uma composição tipográfica editorial com título e autor.</Text>
                )}
              </View>
            </View>
          </View>
        )}

        {step === 3 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Conteúdo</Text>
            <Pressable style={styles.secondaryButton} onPress={pickManuscript}>
              <FileUp size={18} color={colors.text} />
              <Text style={styles.secondaryButtonText}>Enviar PDF ou EPUB (até 50 MB)</Text>
            </Pressable>
            {!!editing.fileName && <Text style={styles.body}>Arquivo anexado: {editing.fileName}</Text>}
            <Text style={styles.fieldLabel}>Capítulos</Text>
            <View style={styles.chipsRow}>
              {editing.chapters.map((item, index) => (
                <Pressable
                  key={item.id}
                  style={[styles.chip, chapterIndex === index && styles.chipActive]}
                  onPress={() => setChapterIndex(index)}
                >
                  <Text style={[styles.chipText, chapterIndex === index && styles.chipTextActive]}>
                    {index + 1}. {item.title || 'Sem título'}
                  </Text>
                </Pressable>
              ))}
              <Pressable
                style={styles.chip}
                onPress={() => {
                  const next = [...editing.chapters, { id: `cap-${Date.now()}`, title: `Capítulo ${editing.chapters.length + 1}`, text: '' }];
                  updateEditing({ chapters: next });
                  setChapterIndex(next.length - 1);
                }}
              >
                <Text style={styles.chipText}>+ Novo capítulo</Text>
              </Pressable>
            </View>
            {chapter && (
              <>
                {field('Título do capítulo', chapter.title, (text) => {
                  const chapters = editing.chapters.map((item, index) => (index === chapterIndex ? { ...item, title: text } : item));
                  updateEditing({ chapters }, true);
                }, 'Capítulo 1')}
                <View style={styles.editorHead}>
                  <Text style={styles.body}>{wordCount} palavras · salvamento automático do rascunho</Text>
                  <Pressable onPress={() => setFocusWrite(!focusWrite)}>
                    <Text style={styles.link}>{focusWrite ? 'Sair do modo foco' : 'Modo sem distrações'}</Text>
                  </Pressable>
                </View>
                <TextInput
                  style={[styles.input, styles.editor, focusWrite && styles.editorFocus]}
                  value={chapter.text}
                  onChangeText={(text) => {
                    const chapters = editing.chapters.map((item, index) => (index === chapterIndex ? { ...item, text } : item));
                    updateEditing({ chapters }, true);
                  }}
                  placeholder="Escreva aqui. Separe os parágrafos com uma linha em branco."
                  placeholderTextColor={colors.muted}
                  multiline
                />
                <View style={styles.actionRow}>
                  <Pressable
                    style={styles.secondaryButton}
                    onPress={() => {
                      if (chapterIndex === 0) return;
                      const chapters = [...editing.chapters];
                      [chapters[chapterIndex - 1], chapters[chapterIndex]] = [chapters[chapterIndex], chapters[chapterIndex - 1]];
                      updateEditing({ chapters }, true);
                      setChapterIndex(chapterIndex - 1);
                    }}
                  >
                    <Text style={styles.secondaryButtonText}>Subir capítulo</Text>
                  </Pressable>
                  <Pressable
                    style={styles.secondaryButton}
                    onPress={() => {
                      if (editing.chapters.length <= 1) return;
                      const chapters = editing.chapters.filter((_, index) => index !== chapterIndex);
                      updateEditing({ chapters }, true);
                      setChapterIndex(0);
                    }}
                  >
                    <Trash2 size={16} color={colors.text} />
                    <Text style={styles.secondaryButtonText}>Excluir capítulo</Text>
                  </Pressable>
                </View>
                <Text style={styles.fieldLabel}>Prévia de leitura</Text>
                <View style={styles.previewCard}>
                  <Text style={styles.previewTitle}>{chapter.title}</Text>
                  <Text style={styles.previewText}>{chapter.text || 'O texto do capítulo aparece aqui.'}</Text>
                </View>
              </>
            )}
          </View>
        )}

        {step === 4 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Direitos autorais</Text>
            {toggleRow(
              'Declaro que sou o autor desta obra ou tenho autorização para publicá-la, e aceito os termos da AURA.',
              editing.rightsDeclared,
              () => updateEditing({ rightsDeclared: !editing.rightsDeclared }),
            )}
            {toggleRow('Esta obra é de domínio público.', editing.publicDomain, () =>
              updateEditing({ publicDomain: !editing.publicDomain }),
            )}
            <Text style={styles.body}>
              Obras protegidas sem autorização não podem ser publicadas. Denúncias de direitos são registradas para
              moderação; a validação no servidor chega com o backend da AURA.
            </Text>
          </View>
        )}

        {step === 5 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Distribuição</Text>
            <Text style={styles.body}>Publicação gratuita na Loja e na Comunidade da AURA.</Text>
            <View style={styles.unavailableCard}>
              <Text style={styles.body}>
                Publicação comercial indisponível por enquanto: a AURA ainda não tem integração de pagamentos, então
                nenhum preço ou cobrança é criado.
              </Text>
            </View>
            <Text style={styles.fieldLabel}>Visibilidade</Text>
            {chipGroup(['Pública', 'Privada'], editing.visibility === 'publica' ? 'Pública' : 'Privada', (item) =>
              updateEditing({ visibility: item === 'Pública' ? 'publica' : 'privada' }),
            )}
            {toggleRow('Permitir prévia gratuita dos primeiros capítulos.', editing.freePreview, () =>
              updateEditing({ freePreview: !editing.freePreview }),
            )}
          </View>
        )}

        {step === 6 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Revisão</Text>
            <View style={styles.coverPreviewRow}>
              <BookCover book={workToBook(editing)} width={110} />
              <View style={styles.flex}>
                <Text style={styles.workTitle}>{editing.title || 'Obra sem título'}</Text>
                {!!editing.subtitle && <Text style={styles.body}>{editing.subtitle}</Text>}
                <Text style={styles.body}>{editing.penName} · {editing.genre} · {editing.language}</Text>
                <Text style={styles.body}>{editing.chapters.length} capítulos · {editing.classification} · Grátis</Text>
                <Text style={styles.body}>{editing.synopsis || 'Sem sinopse.'}</Text>
              </View>
            </View>
            <Pressable style={styles.primaryButton} onPress={() => submitWork('publicado')}>
              <Text style={styles.primaryButtonText}>Publicar agora</Text>
            </Pressable>
            <Pressable style={styles.secondaryButton} onPress={() => submitWork('em-analise')}>
              <Text style={styles.secondaryButtonText}>Enviar para análise editorial</Text>
            </Pressable>
          </View>
        )}

        {!!message && <Text style={styles.message}>{message}</Text>}
        <View style={styles.actionRow}>
          <Pressable
            style={styles.secondaryButton}
            onPress={async () => {
              await upsertWork({ ...editing, status: editing.status === 'publicado' ? 'publicado' : 'rascunho' });
              setMessage('Rascunho salvo neste aparelho. Só você vê seus rascunhos.');
            }}
          >
            <Text style={styles.secondaryButtonText}>Salvar rascunho</Text>
          </Pressable>
          {step > 1 && (
            <Pressable style={styles.secondaryButton} onPress={() => setStep(step - 1)}>
              <Text style={styles.secondaryButtonText}>Voltar</Text>
            </Pressable>
          )}
          {step < 6 && (
            <Pressable style={styles.nextButton} onPress={() => setStep(step + 1)}>
              <Text style={styles.primaryButtonText}>Continuar</Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  }

  function renderWorks() {
    if (myWorks.length === 0) {
      return (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Nenhuma obra ainda</Text>
          <Text style={styles.body}>Sua primeira história pode começar agora, como rascunho privado.</Text>
          <Pressable style={styles.primaryButton} onPress={startNewWork}>
            <Text style={styles.primaryButtonText}>Publicar novo livro</Text>
          </Pressable>
        </View>
      );
    }
    return myWorks.map((work) => {
      const workReads = reads.filter((event) => event.bookId === work.id).length;
      const workReviews = reviews.filter((review) => review.bookId === work.id);
      return (
        <View key={work.id} style={styles.workCard}>
          <BookCover book={workToBook(work)} width={72} />
          <View style={styles.flex}>
            <Text style={styles.workTitle}>{work.title || 'Obra sem título'}</Text>
            <Text style={styles.body}>
              {work.genre} · {work.chapters.length} capítulos · {workReads} leituras · {workReviews.length} avaliações
            </Text>
            <Text style={styles.body}>
              {WORK_STATUS_LABELS[work.status]}
              {work.publishedAt ? ` · publicado em ${new Date(work.publishedAt).toLocaleDateString('pt-BR')}` : ''}
            </Text>
            <View style={styles.chipsRow}>
              <Pressable style={styles.chip} onPress={() => openWork(work, 1)}>
                <Text style={styles.chipText}>Editar</Text>
              </Pressable>
              <Pressable style={styles.chip} onPress={() => openWork(work, 3)}>
                <Text style={styles.chipText}>Capítulos</Text>
              </Pressable>
              <Pressable style={styles.chip} onPress={() => onOpenBook(workToBook(work))}>
                <Text style={styles.chipText}>Visualizar</Text>
              </Pressable>
              <Pressable style={styles.chip} onPress={() => setSection('estatisticas')}>
                <Text style={styles.chipText}>Desempenho</Text>
              </Pressable>
              {(['rascunho', 'arquivado'] as WorkStatus[]).map((status) => (
                <Pressable
                  key={status}
                  style={styles.chip}
                  onPress={async () => {
                    await persist(works.map((item) => (item.id === work.id ? { ...item, status, updatedAt: Date.now() } : item)));
                  }}
                >
                  <Text style={styles.chipText}>{status === 'rascunho' ? 'Voltar a rascunho' : 'Arquivar'}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      );
    });
  }

  const content = (() => {
    switch (section) {
      case 'publicar':
        return renderWizard();
      case 'obras':
        return (
          <View>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>Minhas obras</Text>
              <Pressable style={styles.smallPrimary} onPress={startNewWork}>
                <Plus size={16} color="#111111" />
                <Text style={styles.smallPrimaryText}>Nova obra</Text>
              </Pressable>
            </View>
            {renderWorks()}
          </View>
        );
      case 'estatisticas':
        return (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Estatísticas</Text>
            <View style={styles.chipsRow}>
              {([7, 30, 90] as const).map((value) => (
                <Pressable key={value} style={[styles.chip, period === value && styles.chipActive]} onPress={() => setPeriod(value)}>
                  <Text style={[styles.chipText, period === value && styles.chipTextActive]}>{value} dias</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.chart}>
              {chartData.map((value, index) => (
                <View key={index} style={styles.chartColumn}>
                  <View style={[styles.chartBar, { height: Math.max(3, (value / chartMax) * 110) }]} />
                </View>
              ))}
            </View>
            <Text style={styles.body}>
              {chartData.reduce((a, b) => a + b, 0)} leituras registradas nos últimos {period} dias, neste aparelho.
              Métricas de outros aparelhos chegam com o backend.
            </Text>
          </View>
        );
      case 'leitores': {
        const workPosts = posts.filter((post) => post.bookId && myWorkIds.has(post.bookId));
        return (
          <View>
            <Text style={styles.sectionTitle}>Leitores</Text>
            <Text style={styles.body}>{followers} seguidores · {uniqueReaders} leitores · {myReviews.length} avaliações</Text>
            {myReviews.length === 0 && workPosts.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.body}>Ainda sem comentários ou avaliações nas suas obras. Eles aparecem aqui quando leitores interagirem.</Text>
              </View>
            ) : (
              <>
                {myReviews.map((review) => (
                  <View key={review.id} style={styles.card}>
                    <Text style={styles.workTitle}>{review.authorName} · {'★'.repeat(review.rating)}</Text>
                    {!!review.text && <Text style={styles.body}>{review.text}</Text>}
                  </View>
                ))}
                {workPosts.flatMap((post) =>
                  post.comments.map((comment) => (
                    <View key={comment.id} style={styles.card}>
                      <Text style={styles.workTitle}>{comment.authorName}</Text>
                      <Text style={styles.body}>{comment.text}</Text>
                    </View>
                  )),
                )}
              </>
            )}
          </View>
        );
      }
      case 'comunidade':
        return (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Comunidade</Text>
            <Text style={styles.body}>Divulgue suas obras, participe de clubes e converse com leitores.</Text>
            <Pressable style={styles.primaryButton} onPress={onGoCommunity}>
              <Text style={styles.primaryButtonText}>Abrir a Comunidade</Text>
            </Pressable>
          </View>
        );
      case 'perfil':
        return (
          <View>
            <View style={styles.profileHead}>
              <View style={styles.profileAvatar}>
                <Text style={styles.profileInitial}>{(profile.penName || user.name).charAt(0).toUpperCase()}</Text>
              </View>
              <View style={styles.flex}>
                <Text style={styles.workTitle}>{profile.penName || user.name}</Text>
                <Text style={styles.body}>{followers} seguidores · {myWorks.filter((w) => w.status === 'publicado').length} obras publicadas</Text>
              </View>
            </View>
            <View style={styles.card}>
              {field('Nome ou pseudônimo', profile.penName, (text) => setProfile({ ...profile, penName: text }), 'Seu nome de autor')}
              {field('Biografia', profile.bio, (text) => setProfile({ ...profile, bio: text }), 'Conte quem você é e o que escreve', true)}
              <Text style={styles.fieldLabel}>Gêneros literários</Text>
              <View style={styles.chipsRow}>
                {GENRES.slice(0, 10).map((genre) => {
                  const active = profile.genres.includes(genre);
                  return (
                    <Pressable
                      key={genre}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() =>
                        setProfile({
                          ...profile,
                          genres: active ? profile.genres.filter((item) => item !== genre) : [...profile.genres, genre],
                        })
                      }
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{genre}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Pressable
                style={styles.primaryButton}
                onPress={async () => {
                  await saveAuthorProfile(user.email, profile);
                  setMessage('Perfil público de autor atualizado.');
                }}
              >
                <Text style={styles.primaryButtonText}>Salvar perfil</Text>
              </Pressable>
              {!!message && <Text style={styles.message}>{message}</Text>}
            </View>
            <Text style={styles.sectionTitle}>Obras publicadas</Text>
            {renderWorks()}
          </View>
        );
      case 'financeiro':
        return (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Financeiro</Text>
            <Text style={styles.body}>
              Vendas, royalties e repasses ficam disponíveis quando a AURA tiver integração de pagamentos. Até lá,
              suas obras são gratuitas e nenhum valor é criado ou cobrado.
            </Text>
          </View>
        );
      case 'config':
        return (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Configurações</Text>
            <Text style={styles.body}>
              Conta de autor ativa neste aparelho. Rascunhos são privados e só você edita suas obras; a validação no
              servidor e a moderação completa chegam com o backend da AURA.
            </Text>
            <Pressable style={styles.secondaryButton} onPress={() => setSection('financeiro')}>
              <Wallet size={18} color={colors.text} />
              <Text style={styles.secondaryButtonText}>Financeiro</Text>
            </Pressable>
            <Pressable style={styles.secondaryButton} onPress={onBackToReader}>
              <Text style={styles.secondaryButtonText}>Voltar ao modo Leitor</Text>
            </Pressable>
          </View>
        );
      default:
        return (
          <View>
            <View style={styles.statsGrid}>
              {stats.map(([label, value]) => (
                <View key={label} style={styles.statCard}>
                  <Text style={styles.statValue}>{value}</Text>
                  <Text style={styles.statLabel}>{label}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.sectionTitle}>Minhas obras recentes</Text>
            {renderWorks()}
          </View>
        );
    }
  })();

  return (
    <View style={styles.root}>
      {wide && (
        <View style={styles.sidebar}>
          <Text style={styles.brand}>AURA</Text>
          <Text style={styles.sideCaption}>Central do Autor</Text>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <Pressable
                key={item.id}
                style={styles.sideItemRow}
                onPress={() => (item.id === 'comunidade' ? onGoCommunity() : setSection(item.id))}
              >
                <Icon size={18} color={active ? colors.accent : colors.muted} />
                <Text style={[styles.sideItem, active && styles.sideItemActive]}>{item.label}</Text>
              </Pressable>
            );
          })}
          <Pressable onPress={onBackToReader}>
            <Text style={styles.sideReader}>Modo Leitor</Text>
          </Pressable>
        </View>
      )}
      <ScrollView style={styles.page} contentContainerStyle={styles.pageContent}>
        <View style={styles.headerRow}>
          <View style={styles.flex}>
            {!wide && <Text style={styles.brand}>AURA</Text>}
            <Text style={styles.caption}>Central do Autor</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable style={styles.modeSwitch} onPress={onBackToReader}>
              <Text style={styles.modeSwitchText}>Leitor</Text>
            </Pressable>
            <View style={[styles.modeSwitch, styles.modeSwitchOn]}>
              <Text style={[styles.modeSwitchText, styles.modeSwitchTextOn]}>Autor</Text>
            </View>
            <Pressable accessibilityLabel="Notificações" style={styles.iconButton}>
              <Bell size={20} color={colors.text} />
            </Pressable>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{user.name.charAt(0).toUpperCase()}</Text>
            </View>
          </View>
        </View>

        {section === 'painel' && (
          <View style={styles.hero}>
            <Text style={styles.heroTitle}>Suas histórias começam aqui</Text>
            <Text style={styles.body}>Publique, acompanhe e conecte-se com seus leitores.</Text>
            <Pressable style={styles.primaryButton} onPress={startNewWork}>
              <Text style={styles.primaryButtonText}>Publicar novo livro</Text>
            </Pressable>
          </View>
        )}
        {!!message && section !== 'publicar' && section !== 'perfil' && <Text style={styles.message}>{message}</Text>}
        {content}
      </ScrollView>

      {!wide && (
        <View style={styles.mobileNav}>
          {mobileNav.map((item) => (
            <Pressable
              key={item.id}
              style={styles.mobileNavItem}
              onPress={() => (item.id === 'comunidade' ? onGoCommunity() : setSection(item.id))}
            >
              <Text style={[styles.mobileNavText, section === item.id && styles.mobileNavTextOn]}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row', backgroundColor: colors.bg },
  page: { flex: 1, backgroundColor: colors.bg },
  pageContent: { paddingHorizontal: 16, paddingBottom: 130, maxWidth: 1100, width: '100%', alignSelf: 'center' },
  center: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  sidebar: {
    width: 240, borderRightWidth: 1, borderRightColor: colors.border,
    padding: 24, gap: 16, backgroundColor: colors.surface,
  },
  brand: { color: colors.text, fontFamily: fonts.brand, fontSize: 26, letterSpacing: 1 },
  sideCaption: { color: colors.accent, fontFamily: fonts.uiSemiBold, fontSize: 13, marginBottom: 8 },
  sideItemRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sideItem: { color: colors.muted, fontFamily: fonts.uiMedium, fontSize: 15 },
  sideItemActive: { color: colors.accent, fontFamily: fonts.uiBold },
  sideReader: { color: colors.accent, fontFamily: fonts.uiSemiBold, marginTop: 24 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 16, gap: 12 },
  caption: { color: colors.accent, fontFamily: fonts.uiSemiBold, fontSize: 13, marginTop: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  modeSwitch: {
    borderWidth: 1, borderColor: colors.border, borderRadius: 999,
    paddingHorizontal: 14, paddingVertical: 8, backgroundColor: colors.surface,
  },
  modeSwitchOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  modeSwitchText: { color: colors.muted, fontFamily: fonts.uiSemiBold, fontSize: 13 },
  modeSwitchTextOn: { color: '#111111' },
  iconButton: { padding: 4 },
  avatar: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: colors.text, fontFamily: fonts.uiSemiBold },
  hero: { marginTop: 24, gap: 8 },
  heroTitle: { color: colors.text, fontFamily: fonts.brand, fontSize: 36, lineHeight: 42 },
  body: { color: colors.muted, fontFamily: fonts.ui, fontSize: 15, lineHeight: 22 },
  message: { color: colors.accent, fontFamily: fonts.uiMedium, fontSize: 14, marginTop: 16 },
  link: { color: colors.accent, fontFamily: fonts.uiSemiBold, fontSize: 14 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 16 },
  primaryButton: {
    backgroundColor: colors.accent, borderRadius: 999, paddingVertical: 15,
    paddingHorizontal: 24, alignItems: 'center', marginTop: 16, alignSelf: 'flex-start',
  },
  primaryButtonText: { color: '#111111', fontFamily: fonts.uiBold, fontSize: 15 },
  nextButton: {
    backgroundColor: colors.accent, borderRadius: 999, paddingVertical: 14,
    paddingHorizontal: 24, alignItems: 'center',
  },
  secondaryButton: {
    flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.border,
    borderRadius: 999, paddingVertical: 13, paddingHorizontal: 20, backgroundColor: colors.surface,
  },
  secondaryButtonText: { color: colors.text, fontFamily: fonts.uiSemiBold, fontSize: 14 },
  smallPrimary: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.accent,
    borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10,
  },
  smallPrimaryText: { color: '#111111', fontFamily: fonts.uiBold, fontSize: 14 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 24 },
  statCard: {
    width: '31%', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: 8, padding: 16, gap: 4,
  },
  statValue: { color: colors.text, fontFamily: fonts.brand, fontSize: 30 },
  statLabel: { color: colors.muted, fontFamily: fonts.uiMedium, fontSize: 12 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { color: colors.text, fontFamily: fonts.brand, fontSize: 26, marginTop: 32, marginBottom: 12 },
  card: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: 8, padding: 20, marginTop: 16, gap: 12,
  },
  cardTitle: { color: colors.text, fontFamily: fonts.brand, fontSize: 24 },
  workCard: {
    flexDirection: 'row', gap: 16, backgroundColor: colors.surface, borderWidth: 1,
    borderColor: colors.border, borderRadius: 8, padding: 16, marginBottom: 8,
  },
  workTitle: { color: colors.text, fontFamily: fonts.uiBold, fontSize: 17 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1, borderColor: colors.border, borderRadius: 999,
    paddingHorizontal: 14, paddingVertical: 8, backgroundColor: colors.bg,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.text, fontFamily: fonts.uiMedium, fontSize: 13 },
  chipTextActive: { color: '#111111', fontFamily: fonts.uiBold },
  stepsRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 24, marginBottom: 8 },
  stepItem: { alignItems: 'center', gap: 6, flex: 1 },
  stepDot: {
    width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
  },
  stepDotOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  stepNumber: { color: colors.muted, fontFamily: fonts.uiBold, fontSize: 13 },
  stepNumberOn: { color: '#111111' },
  stepLabel: { color: colors.muted, fontFamily: fonts.uiMedium, fontSize: 11 },
  stepLabelOn: { color: colors.accent },
  fieldWrap: { gap: 6 },
  fieldLabel: { color: colors.muted, fontFamily: fonts.uiSemiBold, fontSize: 12, letterSpacing: 1, marginTop: 8 },
  input: {
    backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, borderRadius: 8,
    color: colors.text, fontFamily: fonts.ui, fontSize: 15, paddingHorizontal: 14, paddingVertical: 12,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  coverPreviewRow: { flexDirection: 'row', gap: 20, alignItems: 'flex-start' },
  editorHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  editor: { minHeight: 260, textAlignVertical: 'top', fontSize: 17, lineHeight: 28 },
  editorFocus: { minHeight: 480, fontSize: 19, lineHeight: 32 },
  previewCard: {
    backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border,
    borderRadius: 8, padding: 20, gap: 12,
  },
  previewTitle: { color: colors.text, fontFamily: fonts.brand, fontSize: 24 },
  previewText: { color: colors.text, fontFamily: fonts.brandMedium, fontSize: 17, lineHeight: 28 },
  toggleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 6 },
  checkbox: {
    width: 22, height: 22, borderRadius: 6, borderWidth: 1, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, marginTop: 2,
  },
  checkboxOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  unavailableCard: {
    backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 16,
  },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16, alignItems: 'center' },
  chart: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 130,
    borderBottomWidth: 1, borderBottomColor: colors.border, paddingTop: 16,
  },
  chartColumn: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  chartBar: { width: '70%', minWidth: 3, backgroundColor: colors.accent, borderRadius: 2 },
  profileHead: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 24 },
  profileAvatar: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: colors.surface,
    borderWidth: 2, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center',
  },
  profileInitial: { color: colors.text, fontFamily: fonts.brand, fontSize: 30 },
  mobileNav: {
    position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row',
    backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border,
    paddingTop: 12, paddingBottom: 16,
  },
  mobileNavItem: { flex: 1, alignItems: 'center' },
  mobileNavText: { color: colors.muted, fontFamily: fonts.uiSemiBold, fontSize: 12 },
  mobileNavTextOn: { color: colors.accent },
});
