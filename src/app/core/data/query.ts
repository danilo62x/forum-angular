import type {
  Category,
  Member,
  Reply,
  ReplyNode,
  Report,
  ReportRowData,
  SearchHit,
  SeriesPoint,
  Snippet,
  Topic,
  TopicStatus,
} from './types'

// ---- Lookups ------------------------------------------------------------

export function categoryById(list: Category[], id: number): Category | undefined {
  return list.find((c) => c.id === id)
}
export function categoryBySlug(list: Category[], slug: string): Category | undefined {
  return list.find((c) => c.slug === slug)
}
export function topicById(list: Topic[], id: number): Topic | undefined {
  return list.find((t) => t.id === id)
}
export function topicBySlug(list: Topic[], slug: string): Topic | undefined {
  return list.find((t) => t.slug === slug)
}
export function memberById(list: Member[], id: number): Member | undefined {
  return list.find((m) => m.id === id)
}
export function memberBySlug(list: Member[], slug: string): Member | undefined {
  return list.find((m) => m.slug === slug)
}
export function replyById(list: Reply[], id: number): Reply | undefined {
  return list.find((r) => r.id === id)
}

/** Slug simples, usado ao criar tópico e categoria. */
export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

// ---- Métricas derivadas -------------------------------------------------

/** Score = votos a favor menos votos contra. Nunca é um campo gravado. */
export function score(entity: { upvotes: number; downvotes: number }): number {
  return entity.upvotes - entity.downvotes
}

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

export function hoursSince(iso: string, now = Date.now()): number {
  return Math.max(0, (now - new Date(iso).getTime()) / HOUR_MS)
}

export function daysSince(iso: string, now = Date.now()): number {
  return Math.max(0, (now - new Date(iso).getTime()) / DAY_MS)
}

/**
 * "Em alta": `(score * 2 + replyCount) / horas desde a última resposta`.
 * O piso de uma hora evita explodir o valor de quem acabou de responder.
 */
export function trendingScore(topic: Topic, now = Date.now()): number {
  const hours = Math.max(1, hoursSince(topic.lastReplyAt, now))
  return (score(topic) * 2 + topic.replyCount) / hours
}

/** Um membro só está silenciado enquanto o prazo não expira. */
export function isMuted(member: Member | undefined, now = Date.now()): boolean {
  if (!member || !member.mutedUntil) return false
  return new Date(member.mutedUntil).getTime() > now
}

/** Pode escrever no fórum: existe, não está banido e não está silenciado. */
export function canPost(member: Member | undefined, now = Date.now()): boolean {
  return Boolean(member) && !member!.banned && !isMuted(member, now)
}

// ---- Listas do fórum público -------------------------------------------

/** O que o visitante enxerga: tudo menos o que a moderação ocultou. */
export function visibleTopics(list: Topic[]): Topic[] {
  return list.filter((t) => t.status !== 'oculto')
}

export function topicsOfCategory(list: Topic[], categoryId: number): Topic[] {
  return visibleTopics(list).filter((t) => t.categoryId === categoryId)
}

export function topicsOfAuthor(list: Topic[], authorId: number): Topic[] {
  return visibleTopics(list).filter((t) => t.authorId === authorId)
}

export type TopicSort = 'recentes' | 'votados' | 'sem-resposta' | 'em-alta'

const pinnedFirst = (a: Topic, b: Topic) =>
  Number(b.status === 'fixado') - Number(a.status === 'fixado')

export function sortTopics(list: Topic[], sort: TopicSort, now = Date.now()): Topic[] {
  const rows = [...list]
  switch (sort) {
    case 'votados':
      return rows.sort((a, b) => pinnedFirst(a, b) || score(b) - score(a) || b.views - a.views)
    case 'sem-resposta':
      return rows
        .filter((t) => t.replyCount === 0)
        .sort((a, b) => pinnedFirst(a, b) || b.at.localeCompare(a.at))
    case 'em-alta':
      return rows.sort(
        (a, b) => pinnedFirst(a, b) || trendingScore(b, now) - trendingScore(a, now)
      )
    default:
      return rows.sort((a, b) => pinnedFirst(a, b) || b.lastReplyAt.localeCompare(a.lastReplyAt))
  }
}

/** Em alta na home — sem privilegiar tópico fixado. */
export function trendingTopics(list: Topic[], limit = 5, now = Date.now()): Topic[] {
  return visibleTopics(list)
    .filter((t) => t.status !== 'fixado')
    .sort((a, b) => trendingScore(b, now) - trendingScore(a, now))
    .slice(0, limit)
}

export function latestTopics(list: Topic[], limit = 6): Topic[] {
  return visibleTopics(list)
    .sort((a, b) => pinnedFirst(a, b) || b.lastReplyAt.localeCompare(a.lastReplyAt))
    .slice(0, limit)
}

export function unansweredTopics(list: Topic[], limit?: number): Topic[] {
  const rows = visibleTopics(list)
    .filter((t) => t.replyCount === 0 && t.status !== 'fechado')
    .sort((a, b) => b.at.localeCompare(a.at))
  return limit ? rows.slice(0, limit) : rows
}

/** Tópicos parecidos: mesma categoria vale mais, tags em comum somam. */
export function relatedTopics(list: Topic[], current: Topic, limit = 4): Topic[] {
  const others = visibleTopics(list).filter((t) => t.id !== current.id)
  const weight = (t: Topic) => {
    let s = 0
    if (t.categoryId === current.categoryId) s += 3
    s += t.tags.filter((tag) => current.tags.includes(tag)).length * 2
    return s
  }
  return others
    .map((t) => ({ t, s: weight(t) }))
    .filter((row) => row.s > 0)
    .sort((a, b) => b.s - a.s || score(b.t) - score(a.t))
    .slice(0, limit)
    .map((row) => row.t)
}

export function allTags(list: Topic[]): string[] {
  const seen: string[] = []
  for (const topic of list) for (const tag of topic.tags) if (!seen.includes(tag)) seen.push(tag)
  return seen.sort((a, b) => a.localeCompare(b))
}

// ---- Filtros ------------------------------------------------------------

export interface TopicFilters {
  search?: string
  categoryId?: number | 'all'
  status?: TopicStatus | 'all'
  authorId?: number | 'all'
  tag?: string | 'all'
  onlyUnanswered?: boolean
  /** Site público: esconde o que a moderação ocultou. */
  publicOnly?: boolean
}

export function topicText(topic: Topic): string {
  return [topic.title, topic.body, topic.tags.join(' ')].join(' ')
}

export function filterTopics(list: Topic[], f: TopicFilters = {}): Topic[] {
  const term = (f.search ?? '').trim().toLowerCase()
  return list.filter((t) => {
    if (f.publicOnly && t.status === 'oculto') return false
    if (f.categoryId && f.categoryId !== 'all' && t.categoryId !== f.categoryId) return false
    if (f.status && f.status !== 'all' && t.status !== f.status) return false
    if (f.authorId && f.authorId !== 'all' && t.authorId !== f.authorId) return false
    if (f.tag && f.tag !== 'all' && !t.tags.includes(f.tag)) return false
    if (f.onlyUnanswered && t.replyCount > 0) return false
    if (!term) return true
    return topicText(t).toLowerCase().includes(term)
  })
}

// ---- Respostas ----------------------------------------------------------

export function repliesOfTopic(list: Reply[], topicId: number, includeHidden = false): Reply[] {
  return list
    .filter((r) => r.topicId === topicId && (includeHidden || !r.hidden))
    .sort((a, b) => a.at.localeCompare(b.at))
}

/**
 * Árvore de dois níveis. A melhor resposta sobe para o topo levando junto a
 * sub-thread dela; o resto segue a ordem cronológica.
 */
export function buildReplyTree(list: Reply[], topicId: number, includeHidden = false): ReplyNode[] {
  const rows = repliesOfTopic(list, topicId, includeHidden)
  const roots = rows.filter((r) => r.parentId === null)
  const nodes = roots.map<ReplyNode>((reply) => ({
    reply,
    children: rows.filter((r) => r.parentId === reply.id),
  }))
  return nodes.sort((a, b) => Number(b.reply.best) - Number(a.reply.best))
}

/** Respostas do dia — usado no KPI da moderação. */
export function repliesToday(list: Reply[], now = new Date()): Reply[] {
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  return list.filter((r) => new Date(r.at).getTime() >= start.getTime())
}

export function repliesOfAuthor(list: Reply[], authorId: number, includeHidden = false): Reply[] {
  return list
    .filter((r) => r.authorId === authorId && (includeHidden || !r.hidden))
    .sort((a, b) => b.at.localeCompare(a.at))
}

// ---- Busca --------------------------------------------------------------

/** Trecho com o termo isolado no meio, para destacar no resultado. */
export function makeSnippet(text: string, term: string, radius = 90): Snippet {
  const clean = text.replace(/\s+/g, ' ').trim()
  const needle = term.trim().toLowerCase()
  if (!needle) return { before: clean.slice(0, radius * 2), match: '', after: '' }
  const at = clean.toLowerCase().indexOf(needle)
  if (at === -1) return { before: clean.slice(0, radius * 2), match: '', after: '' }
  const start = Math.max(0, at - radius)
  const end = Math.min(clean.length, at + needle.length + radius)
  return {
    before: (start > 0 ? '… ' : '') + clean.slice(start, at),
    match: clean.slice(at, at + needle.length),
    after: clean.slice(at + needle.length, end) + (end < clean.length ? ' …' : ''),
  }
}

export interface SearchFilters {
  categoryId?: number | 'all'
  tag?: string | 'all'
  onlyUnanswered?: boolean
}

/**
 * Busca do fórum: título vale mais que corpo, e uma resposta que casa devolve
 * o tópico com a âncora da resposta para a página rolar até ela.
 */
export function searchForum(
  topics: Topic[],
  replies: Reply[],
  term: string,
  f: SearchFilters = {}
): SearchHit[] {
  const needle = term.trim().toLowerCase()
  const scoped = filterTopics(topics, { ...f, publicOnly: true, onlyUnanswered: f.onlyUnanswered })

  if (!needle) {
    return scoped
      .sort((a, b) => b.lastReplyAt.localeCompare(a.lastReplyAt))
      .map((topic) => ({ topic, reply: null, snippet: makeSnippet(topic.body, ''), score: 0 }))
  }

  return scoped
    .map<SearchHit>((topic) => {
      const title = topic.title.toLowerCase()
      const body = topic.body.toLowerCase()
      const hitReply = repliesOfTopic(replies, topic.id).find((r) =>
        r.body.toLowerCase().includes(needle)
      )

      let hitScore = 0
      if (title.includes(needle)) hitScore += 10
      if (topic.tags.some((tag) => tag.toLowerCase().includes(needle))) hitScore += 4
      if (body.includes(needle)) hitScore += 3
      if (hitReply) hitScore += 2

      const source = body.includes(needle)
        ? topic.body
        : hitReply
          ? hitReply.body
          : topic.body

      return {
        topic,
        reply: body.includes(needle) ? null : (hitReply ?? null),
        snippet: makeSnippet(source, needle),
        score: hitScore,
      }
    })
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score || b.topic.views - a.topic.views)
}

// ---- Reputação e distintivos -------------------------------------------

/** Limiares dos distintivos — derivados, nunca gravados. */
export const BADGE_RULES = {
  equipe: 'equipe',
  veterano: 'veterano',
  primeiroTopico: 'primeiro-topico',
  dezRespostas: 'dez-respostas',
  cinquentaRespostas: 'cinquenta-respostas',
  melhorResposta: 'melhor-resposta',
  cemReputacao: 'cem-reputacao',
  quinhentosReputacao: 'quinhentos-reputacao',
} as const

export interface MemberActivity {
  topicCount: number
  replyCount: number
  bestCount: number
  reputation: number
}

/**
 * Reputação derivada do que a pessoa produziu: votos recebidos pesam mais que
 * volume, e melhor resposta é o que mais conta.
 */
export function memberActivity(member: Member, topics: Topic[], replies: Reply[]): MemberActivity {
  const own = topics.filter((t) => t.authorId === member.id && t.status !== 'oculto')
  const answers = replies.filter((r) => r.authorId === member.id && !r.hidden)
  const bestCount = answers.filter((r) => r.best).length
  const topicScore = own.reduce((sum, t) => sum + score(t), 0)
  const replyScore = answers.reduce((sum, r) => sum + score(r), 0)
  const reputation = Math.max(
    0,
    Math.round(topicScore + replyScore + bestCount * 15 + own.length * 2 + answers.length)
  )
  return { topicCount: own.length, replyCount: answers.length, bestCount, reputation }
}

export function badgesFor(member: Member, activity: MemberActivity, now = Date.now()): string[] {
  const out: string[] = []
  if (member.role !== 'membro') out.push(BADGE_RULES.equipe)
  if (daysSince(member.joinedAt, now) >= 365) out.push(BADGE_RULES.veterano)
  if (activity.topicCount >= 1) out.push(BADGE_RULES.primeiroTopico)
  if (activity.replyCount >= 10) out.push(BADGE_RULES.dezRespostas)
  if (activity.replyCount >= 50) out.push(BADGE_RULES.cinquentaRespostas)
  if (activity.bestCount >= 1) out.push(BADGE_RULES.melhorResposta)
  if (activity.reputation >= 100) out.push(BADGE_RULES.cemReputacao)
  if (activity.reputation >= 500) out.push(BADGE_RULES.quinhentosReputacao)
  return out
}

export function topMembers(list: Member[], limit = 6): Member[] {
  return [...list]
    .filter((m) => !m.banned)
    .sort((a, b) => b.reputation - a.reputation)
    .slice(0, limit)
}

export function newMembers(list: Member[], days = 30, now = Date.now()): Member[] {
  return list.filter((m) => daysSince(m.joinedAt, now) <= days)
}

// ---- Séries para os gráficos -------------------------------------------

function dayLabel(d: Date): string {
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Tópicos + respostas por dia nos últimos N dias (moderação). */
export function activityByDay(
  topics: Topic[],
  replies: Reply[],
  days = 14,
  now = new Date()
): { topics: SeriesPoint[]; replies: SeriesPoint[] } {
  const topicSeries: SeriesPoint[] = []
  const replySeries: SeriesPoint[] = []
  for (let i = days - 1; i >= 0; i--) {
    const start = new Date(now)
    start.setHours(0, 0, 0, 0)
    start.setDate(start.getDate() - i)
    const end = new Date(start)
    end.setDate(end.getDate() + 1)
    const inRange = (iso: string) => {
      const ts = new Date(iso).getTime()
      return ts >= start.getTime() && ts < end.getTime()
    }
    const label = dayLabel(start)
    topicSeries.push({ label, value: topics.filter((t) => inRange(t.at)).length })
    replySeries.push({ label, value: replies.filter((r) => inRange(r.at)).length })
  }
  return { topics: topicSeries, replies: replySeries }
}

/** Atividade do membro por mês (perfil público). */
export function activityByMonth(
  member: Member,
  topics: Topic[],
  replies: Reply[],
  months = 6,
  now = new Date()
): SeriesPoint[] {
  const out: SeriesPoint[] = []
  for (let i = months - 1; i >= 0; i--) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1)
    const inRange = (iso: string) => {
      const ts = new Date(iso).getTime()
      return ts >= start.getTime() && ts < end.getTime()
    }
    const value =
      topics.filter((t) => t.authorId === member.id && inRange(t.at)).length +
      replies.filter((r) => r.authorId === member.id && inRange(r.at)).length
    out.push({
      label: `${String(start.getMonth() + 1).padStart(2, '0')}/${String(start.getFullYear()).slice(2)}`,
      value,
    })
  }
  return out
}

// ---- Denúncias ----------------------------------------------------------

export function reportRows(
  reports: Report[],
  topics: Topic[],
  replies: Reply[],
  members: Member[]
): ReportRowData[] {
  return [...reports]
    .sort((a, b) => Number(a.resolved) - Number(b.resolved) || b.at.localeCompare(a.at))
    .map((report) => {
      const reply = report.targetType === 'resposta' ? replyById(replies, report.targetId) : undefined
      const topic =
        report.targetType === 'topico'
          ? topicById(topics, report.targetId)
          : reply
            ? topicById(topics, reply.topicId)
            : undefined
      return { report, topic, reply, reporter: memberById(members, report.reporterId) }
    })
}

export function openReports(reports: Report[]): Report[] {
  return reports.filter((r) => !r.resolved)
}

export function reportsByReason(reports: Report[]): { reason: string; value: number }[] {
  const reasons = ['spam', 'ofensa', 'fora-do-tema', 'duplicado']
  return reasons.map((reason) => ({
    reason,
    value: reports.filter((r) => !r.resolved && r.reason === reason).length,
  }))
}
