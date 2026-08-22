// ===== Ágora — Comunidade & Fórum — domínio =====

/** Situação de um tópico na listagem e na moderação. */
export type TopicStatus = 'aberto' | 'fechado' | 'fixado' | 'oculto'

/** Motivo de uma denúncia na fila de moderação. */
export type ReportReason = 'spam' | 'ofensa' | 'fora-do-tema' | 'duplicado'

/** Papel do membro na comunidade. */
export type MemberRole = 'membro' | 'moderador' | 'admin'

export interface Category {
  id: number
  slug: string
  name: string
  description: string
  /** Nome de um ícone do IconBase. */
  icon: string
  /** Cor de destaque em hexadecimal. */
  color: string
  /** Ordem de exibição na home e no menu. */
  order: number
  /** Derivado no store a partir dos tópicos visíveis. */
  topicCount: number
  /** Moderadores responsáveis pela categoria. */
  moderatorIds: number[]
  /** Só membros da equipe podem abrir tópico aqui. */
  staffOnly: boolean
}

export interface Member {
  id: number
  slug: string
  name: string
  avatar: string
  role: MemberRole
  joinedAt: string
  bio: string
  /** Derivada no store a partir de votos, tópicos e melhores respostas. */
  reputation: number
  /** Derivados no store a partir de limiares. */
  badges: string[]
  /** Derivado no store. */
  topicCount: number
  /** Derivado no store. */
  replyCount: number
  /** ISO da data em que o silêncio expira, ou null. */
  mutedUntil: string | null
  banned: boolean
}

export interface Reply {
  id: number
  topicId: number
  /** null quando é uma resposta de primeiro nível. */
  parentId: number | null
  authorId: number
  body: string
  at: string
  upvotes: number
  downvotes: number
  best: boolean
  hidden: boolean
  edited: boolean
}

export interface Topic {
  id: number
  slug: string
  title: string
  categoryId: number
  authorId: number
  body: string
  at: string
  tags: string[]
  status: TopicStatus
  views: number
  upvotes: number
  downvotes: number
  /** Derivado no store a partir das respostas visíveis. */
  replyCount: number
  /** Derivado no store: data da última resposta visível (ou `at`). */
  lastReplyAt: string
  /** Derivado no store a partir da resposta marcada como melhor. */
  bestReplyId: number | null
  /** Derivado no store: `bestReplyId !== null`. */
  solved: boolean
}

export interface Report {
  id: number
  targetType: 'topico' | 'resposta'
  targetId: number
  reporterId: number
  reason: ReportReason
  note: string
  at: string
  resolved: boolean
}

// ---- Derivados usados nas telas ----------------------------------------

/** Direção do voto do usuário no store — `null` quando não votou. */
export type VoteDirection = 'up' | 'down'

/** Nó da árvore de respostas (2 níveis). */
export interface ReplyNode {
  reply: Reply
  children: Reply[]
}

/** Trecho de texto com o termo da busca isolado no meio. */
export interface Snippet {
  before: string
  match: string
  after: string
}

/** Resultado da busca pública — aponta para o tópico ou para uma resposta. */
export interface SearchHit {
  topic: Topic
  /** Preenchido quando o casamento veio de uma resposta (âncora #resposta-id). */
  reply: Reply | null
  snippet: Snippet
  score: number
}

export interface SeriesPoint {
  label: string
  value: number
}

/** Linha da fila de denúncias, já resolvida para o alvo. */
export interface ReportRowData {
  report: Report
  topic: Topic | undefined
  reply: Reply | undefined
  reporter: Member | undefined
}
