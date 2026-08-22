import { Injectable, computed, effect, signal } from '@angular/core';
import { CATEGORIES, MEMBERS, REPLIES, REPORTS, TOPICS } from '../data/mock';
import { badgesFor, memberActivity } from '../data/query';
import type {
  Category,
  Member,
  MemberRole,
  Reply,
  Report,
  ReportReason,
  Topic,
  TopicStatus,
  VoteDirection,
} from '../data/types';

const STORAGE_KEY = 'fo-data';

const nextId = (rows: { id: number }[]) => (rows.length ? Math.max(...rows.map((r) => r.id)) + 1 : 1);

interface Data {
  categories: Category[];
  topics: Topic[];
  replies: Reply[];
  members: Member[];
  reports: Report[];
}

interface Persisted extends Data {
  topicVotes: Record<number, VoteDirection>;
  replyVotes: Record<number, VoteDirection>;
  currentMemberId: number;
}

/**
 * Recalcula tudo que é métrica: contadores de categoria, resumo do tópico e
 * reputação/distintivos do membro. Nada disso é editado à mão em lugar nenhum.
 */
function derive(data: Data): Data {
  const topics = data.topics.map((topic) => {
    const visible = data.replies.filter((r) => r.topicId === topic.id && !r.hidden);
    const best = visible.find((r) => r.best);
    const lastReplyAt = visible.reduce((acc, r) => (r.at > acc ? r.at : acc), topic.at);
    return {
      ...topic,
      replyCount: visible.length,
      lastReplyAt,
      bestReplyId: best ? best.id : null,
      solved: Boolean(best),
    };
  });

  const categories = data.categories
    .map((c) => ({
      ...c,
      topicCount: topics.filter((t) => t.categoryId === c.id && t.status !== 'oculto').length,
    }))
    .sort((a, b) => a.order - b.order);

  const members = data.members.map((m) => {
    const activity = memberActivity(m, topics, data.replies);
    return {
      ...m,
      topicCount: activity.topicCount,
      replyCount: activity.replyCount,
      reputation: activity.reputation,
      badges: badgesFor(m, activity),
    };
  });

  return { categories, topics, replies: data.replies, members, reports: data.reports };
}

export interface NewTopicInput {
  title: string;
  categoryId: number;
  authorId: number;
  body: string;
  tags: string[];
  status?: TopicStatus;
}

export interface NewCategoryInput {
  name: string;
  slug: string;
  description: string;
  icon: string;
  color: string;
  order: number;
  moderatorIds: number[];
  staffOnly: boolean;
}

const seed = (): Data =>
  derive({
    categories: CATEGORIES.map((c) => ({ ...c, moderatorIds: [...c.moderatorIds] })),
    topics: TOPICS.map((t) => ({ ...t, tags: [...t.tags] })),
    replies: REPLIES.map((r) => ({ ...r })),
    members: MEMBERS.map((m) => ({ ...m, badges: [...m.badges] })),
    reports: REPORTS.map((r) => ({ ...r })),
  });

function load(): Persisted {
  const fallback: Persisted = {
    ...seed(),
    topicVotes: {},
    replyVotes: {},
    currentMemberId: 1,
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: Partial<Persisted> } & Partial<Persisted>;
      const s = parsed.state ?? parsed;
      const merged = { ...fallback, ...s };
      // O que veio do armazenamento pode ter derivados velhos: recalcula.
      return { ...merged, ...derive(merged) };
    }
  } catch {}
  return fallback;
}

@Injectable({ providedIn: 'root' })
export class ForumService {
  private initial = load();

  readonly categories = signal<Category[]>(this.initial.categories);
  readonly topics = signal<Topic[]>(this.initial.topics);
  readonly replies = signal<Reply[]>(this.initial.replies);
  readonly members = signal<Member[]>(this.initial.members);
  readonly reports = signal<Report[]>(this.initial.reports);

  /** Membro que representa quem está navegando (conta demo). */
  readonly currentMemberId = signal<number>(this.initial.currentMemberId);

  /** Voto do usuário por tópico e por resposta — tri-estado. */
  readonly topicVotes = signal<Record<number, VoteDirection>>(this.initial.topicVotes);
  readonly replyVotes = signal<Record<number, VoteDirection>>(this.initial.replyVotes);

  readonly currentMember = computed(() =>
    this.members().find((m) => m.id === this.currentMemberId())
  );

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            categories: this.categories(),
            topics: this.topics(),
            replies: this.replies(),
            members: this.members(),
            reports: this.reports(),
            topicVotes: this.topicVotes(),
            replyVotes: this.replyVotes(),
            currentMemberId: this.currentMemberId(),
          })
        );
      } catch {}
    });
  }

  /** Aplica a mudança e recalcula os derivados numa tacada só. */
  private commit(patch: Partial<Data>) {
    const next = derive({
      categories: this.categories(),
      topics: this.topics(),
      replies: this.replies(),
      members: this.members(),
      reports: this.reports(),
      ...patch,
    });
    this.categories.set(next.categories);
    this.topics.set(next.topics);
    this.replies.set(next.replies);
    this.members.set(next.members);
    this.reports.set(next.reports);
  }

  refresh() {
    this.commit({});
  }

  // ---- Categorias --------------------------------------------------------

  addCategory(data: NewCategoryInput): Category {
    const category: Category = { ...data, id: nextId(this.categories()), topicCount: 0 };
    this.commit({ categories: [...this.categories(), category] });
    return category;
  }

  updateCategory(id: number, patch: Partial<Category>) {
    this.commit({ categories: this.categories().map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  }

  removeCategory(id: number, moveToId: number | null) {
    const categories = this.categories().filter((c) => c.id !== id);
    const fallback = moveToId ?? (categories.length ? categories[0].id : null);
    const topics = fallback
      ? this.topics().map((t) => (t.categoryId === id ? { ...t, categoryId: fallback } : t))
      : this.topics().filter((t) => t.categoryId !== id);
    const keptIds = topics.map((t) => t.id);
    this.commit({
      categories,
      topics,
      replies: this.replies().filter((r) => keptIds.includes(r.topicId)),
    });
  }

  moveCategoryOrder(id: number, direction: -1 | 1) {
    const rows = [...this.categories()].sort((a, b) => a.order - b.order);
    const index = rows.findIndex((c) => c.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= rows.length) return;
    const swapped = [...rows];
    const tmp = swapped[index];
    swapped[index] = swapped[target];
    swapped[target] = tmp;
    this.commit({ categories: swapped.map((c, i) => ({ ...c, order: i + 1 })) });
  }

  // ---- Tópicos -----------------------------------------------------------

  addTopic(data: NewTopicInput): Topic {
    const now = new Date().toISOString();
    const base = data.title
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const id = nextId(this.topics());
    const topic: Topic = {
      id,
      slug: base ? `${base}-${id}` : `topico-${id}`,
      title: data.title,
      categoryId: data.categoryId,
      authorId: data.authorId,
      body: data.body,
      at: now,
      tags: data.tags,
      status: data.status ?? 'aberto',
      views: 0,
      upvotes: 0,
      downvotes: 0,
      replyCount: 0,
      lastReplyAt: now,
      bestReplyId: null,
      solved: false,
    };
    this.commit({ topics: [...this.topics(), topic] });
    return topic;
  }

  updateTopic(id: number, patch: Partial<Topic>) {
    this.commit({ topics: this.topics().map((t) => (t.id === id ? { ...t, ...patch } : t)) });
  }

  removeTopic(id: number) {
    this.commit({
      topics: this.topics().filter((t) => t.id !== id),
      replies: this.replies().filter((r) => r.topicId !== id),
      reports: this.reports().filter((r) => !(r.targetType === 'topico' && r.targetId === id)),
    });
  }

  setTopicStatus(id: number, status: TopicStatus) {
    this.commit({ topics: this.topics().map((t) => (t.id === id ? { ...t, status } : t)) });
  }

  togglePinned(id: number) {
    this.commit({
      topics: this.topics().map((t) =>
        t.id === id ? { ...t, status: t.status === 'fixado' ? 'aberto' : 'fixado' } : t
      ),
    });
  }

  toggleClosed(id: number) {
    this.commit({
      topics: this.topics().map((t) =>
        t.id === id ? { ...t, status: t.status === 'fechado' ? 'aberto' : 'fechado' } : t
      ),
    });
  }

  moveTopic(id: number, categoryId: number) {
    this.commit({ topics: this.topics().map((t) => (t.id === id ? { ...t, categoryId } : t)) });
  }

  registerView(id: number) {
    this.commit({ topics: this.topics().map((t) => (t.id === id ? { ...t, views: t.views + 1 } : t)) });
  }

  // ---- Respostas ---------------------------------------------------------

  addReply(topicId: number, authorId: number, body: string, parentId: number | null): Reply | null {
    const text = body.trim();
    if (!text) return null;
    // Limite de dois níveis: responder a uma sub-resposta cai no pai dela.
    let parent = parentId;
    if (parent !== null) {
      const target = this.replies().find((r) => r.id === parent);
      parent = target ? (target.parentId ?? target.id) : null;
    }
    const reply: Reply = {
      id: nextId(this.replies()),
      topicId,
      parentId: parent,
      authorId,
      body: text,
      at: new Date().toISOString(),
      upvotes: 0,
      downvotes: 0,
      best: false,
      hidden: false,
      edited: false,
    };
    this.commit({ replies: [...this.replies(), reply] });
    return reply;
  }

  updateReply(id: number, body: string) {
    this.commit({
      replies: this.replies().map((r) => (r.id === id ? { ...r, body, edited: true } : r)),
    });
  }

  removeReply(id: number) {
    this.commit({
      replies: this.replies().filter((r) => r.id !== id && r.parentId !== id),
      reports: this.reports().filter((r) => !(r.targetType === 'resposta' && r.targetId === id)),
    });
  }

  setReplyHidden(id: number, hidden: boolean) {
    this.commit({ replies: this.replies().map((r) => (r.id === id ? { ...r, hidden } : r)) });
  }

  markSpam(id: number, reporterId: number) {
    const report: Report = {
      id: nextId(this.reports()),
      targetType: 'resposta',
      targetId: id,
      reporterId,
      reason: 'spam',
      note: 'Marcada como spam pela equipe de moderação.',
      at: new Date().toISOString(),
      resolved: true,
    };
    this.commit({
      replies: this.replies().map((r) => (r.id === id ? { ...r, hidden: true } : r)),
      reports: [...this.reports(), report],
    });
  }

  markBest(topicId: number, replyId: number) {
    const already = this.replies().find((r) => r.id === replyId)?.best;
    this.commit({
      replies: this.replies().map((r) => {
        if (r.topicId !== topicId) return r;
        if (r.id === replyId) return { ...r, best: !already };
        return r.best ? { ...r, best: false } : r;
      }),
    });
  }

  // ---- Votos (tri-estado) ------------------------------------------------

  voteTopic(id: number, direction: VoteDirection) {
    const current = this.topicVotes()[id];
    const votes = { ...this.topicVotes() };
    const topics = this.topics().map((t) => {
      if (t.id !== id) return t;
      let { upvotes, downvotes } = t;
      if (current === direction) {
        if (direction === 'up') upvotes = Math.max(0, upvotes - 1);
        else downvotes = Math.max(0, downvotes - 1);
      } else if (current) {
        if (direction === 'up') {
          upvotes += 1;
          downvotes = Math.max(0, downvotes - 1);
        } else {
          downvotes += 1;
          upvotes = Math.max(0, upvotes - 1);
        }
      } else if (direction === 'up') upvotes += 1;
      else downvotes += 1;
      return { ...t, upvotes, downvotes };
    });
    if (current === direction) delete votes[id];
    else votes[id] = direction;
    this.topicVotes.set(votes);
    this.commit({ topics });
  }

  voteReply(id: number, direction: VoteDirection) {
    const current = this.replyVotes()[id];
    const votes = { ...this.replyVotes() };
    const replies = this.replies().map((r) => {
      if (r.id !== id) return r;
      let { upvotes, downvotes } = r;
      if (current === direction) {
        if (direction === 'up') upvotes = Math.max(0, upvotes - 1);
        else downvotes = Math.max(0, downvotes - 1);
      } else if (current) {
        if (direction === 'up') {
          upvotes += 1;
          downvotes = Math.max(0, downvotes - 1);
        } else {
          downvotes += 1;
          upvotes = Math.max(0, upvotes - 1);
        }
      } else if (direction === 'up') upvotes += 1;
      else downvotes += 1;
      return { ...r, upvotes, downvotes };
    });
    if (current === direction) delete votes[id];
    else votes[id] = direction;
    this.replyVotes.set(votes);
    this.commit({ replies });
  }

  topicVote(id: number): VoteDirection | null {
    return this.topicVotes()[id] ?? null;
  }

  replyVote(id: number): VoteDirection | null {
    return this.replyVotes()[id] ?? null;
  }

  // ---- Denúncias ---------------------------------------------------------

  addReport(
    targetType: Report['targetType'],
    targetId: number,
    reporterId: number,
    reason: ReportReason,
    note: string
  ): Report {
    const report: Report = {
      id: nextId(this.reports()),
      targetType,
      targetId,
      reporterId,
      reason,
      note,
      at: new Date().toISOString(),
      resolved: false,
    };
    this.commit({ reports: [...this.reports(), report] });
    return report;
  }

  /** Resolver aplica a moderação: o alvo sai do ar e a denúncia fecha. */
  resolveReport(id: number) {
    const report = this.reports().find((r) => r.id === id);
    if (!report) return;
    const reports = this.reports().map((r) => (r.id === id ? { ...r, resolved: true } : r));
    if (report.targetType === 'resposta') {
      this.commit({
        reports,
        replies: this.replies().map((r) => (r.id === report.targetId ? { ...r, hidden: true } : r)),
      });
    } else {
      this.commit({
        reports,
        topics: this.topics().map((t) =>
          t.id === report.targetId ? { ...t, status: 'oculto' as TopicStatus } : t
        ),
      });
    }
  }

  /** Descartar só fecha a denúncia: o conteúdo continua no ar. */
  dismissReport(id: number) {
    this.commit({ reports: this.reports().map((r) => (r.id === id ? { ...r, resolved: true } : r)) });
  }

  reopenReport(id: number) {
    this.commit({ reports: this.reports().map((r) => (r.id === id ? { ...r, resolved: false } : r)) });
  }

  // ---- Membros -----------------------------------------------------------

  setMemberRole(id: number, role: MemberRole) {
    this.commit({ members: this.members().map((m) => (m.id === id ? { ...m, role } : m)) });
  }

  muteMember(id: number, days: number) {
    const until = new Date();
    until.setDate(until.getDate() + days);
    this.commit({
      members: this.members().map((m) =>
        m.id === id ? { ...m, mutedUntil: until.toISOString() } : m
      ),
    });
  }

  unmuteMember(id: number) {
    this.commit({ members: this.members().map((m) => (m.id === id ? { ...m, mutedUntil: null } : m)) });
  }

  setMemberBanned(id: number, banned: boolean) {
    this.commit({ members: this.members().map((m) => (m.id === id ? { ...m, banned } : m)) });
  }

  reset() {
    const fresh = seed();
    this.topicVotes.set({});
    this.replyVotes.set({});
    this.categories.set(fresh.categories);
    this.topics.set(fresh.topics);
    this.replies.set(fresh.replies);
    this.members.set(fresh.members);
    this.reports.set(fresh.reports);
  }
}
