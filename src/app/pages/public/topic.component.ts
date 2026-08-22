import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { setLiteralTitle } from '../../core/page-title';
import { ForumService } from '../../core/services/forum.service';
import { AuthService } from '../../core/services/auth.service';
import { UiService } from '../../core/services/ui.service';
import { ComposerService } from '../../core/services/composer.service';
import { categoryById, memberById, relatedTopics, score, topicBySlug } from '../../core/data/query';
import { formatDateTime, formatNumber, relativeParts } from '../../lib/format';
import type { ReportReason, Topic, VoteDirection } from '../../core/data/types';
import { AvatarComponent } from '../../components/ui/avatar.component';
import { BreadcrumbComponent, type Crumb } from '../../components/ui/breadcrumb.component';
import { EmptyStateComponent } from '../../components/ui/empty-state.component';
import { IconComponent } from '../../components/ui/icon-base.component';
import { ModalComponent } from '../../components/ui/modal.component';
import { RichBodyComponent } from '../../components/fo/rich-body.component';
import { VoteControlComponent } from '../../components/fo/vote-control.component';
import { ReplyTreeComponent } from '../../components/fo/reply-tree.component';
import { ComposerBoxComponent } from '../../components/fo/composer-box.component';
import { SolvedPillComponent, TopicStatusPillComponent } from '../../components/fo/status-pill.component';

const REASONS: ReportReason[] = ['spam', 'ofensa', 'fora-do-tema', 'duplicado'];

@Component({
  selector: 'app-topic-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    AvatarComponent,
    BreadcrumbComponent,
    EmptyStateComponent,
    IconComponent,
    ModalComponent,
    RichBodyComponent,
    VoteControlComponent,
    ReplyTreeComponent,
    ComposerBoxComponent,
    SolvedPillComponent,
    TopicStatusPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (topic(); as topic) {
        <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <app-breadcrumb [items]="crumbs()" />

          <div class="mt-5 grid gap-8 lg:grid-cols-3">
            <div class="min-w-0 lg:col-span-2">
              <!-- Post de abertura -->
              <article class="surface-card rounded-2xl border p-5 md:p-6">
                <div class="flex flex-wrap items-center gap-2">
                  <app-topic-status-pill [status]="topic.status" />
                  @if (topic.solved) {
                    <app-solved-pill />
                  }
                  @if (category(); as category) {
                    <a
                      [routerLink]="'/categoria/' + category.slug"
                      class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium"
                      [style.backgroundColor]="category.color + '1a'"
                      [style.color]="category.color"
                    >
                      <app-icon [name]="category.icon" [size]="12" [strokeWidth]="2.2" />
                      {{ category.name }}
                    </a>
                  }
                </div>

                <h1 class="mt-3 text-2xl font-bold text-heading">{{ topic.title }}</h1>

                <div class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
                  @if (author(); as author) {
                    <a
                      [routerLink]="'/membro/' + author.slug"
                      class="flex items-center gap-2 transition hover:text-brand-600"
                    >
                      <app-avatar [src]="author.avatar" [name]="author.name" size="sm" />
                      <span class="font-semibold text-heading">{{ author.name }}</span>
                    </a>
                  }
                  <span [title]="dateTime(topic.at)">
                    {{ t('time.' + when().unit, { count: when().count }) }}
                  </span>
                  <span class="flex items-center gap-1">
                    <app-icon name="eye" [size]="13" />
                    {{ num(topic.views) }}
                  </span>
                </div>

                <div class="mt-4 flex gap-4">
                  <app-vote-control [score]="topicScore()" [vote]="vote()" (voted)="onVote(topic, $event)" />
                  <app-rich-body [text]="topic.body" class="min-w-0 flex-1" />
                </div>

                @if (topic.tags.length > 0) {
                  <div class="mt-4 flex flex-wrap gap-1.5">
                    @for (tag of topic.tags; track tag) {
                      <a
                        routerLink="/busca"
                        [queryParams]="{ tag: tag }"
                        class="inline-flex items-center gap-1 rounded-md bg-gray-100 px-2 py-1 text-[11px] text-gray-600 transition hover:text-brand-600 dark:bg-gray-800 dark:text-gray-300"
                      >
                        <app-icon name="hash" [size]="10" [strokeWidth]="2.4" />
                        {{ tag }}
                      </a>
                    }
                  </div>
                }

                <div class="mt-5 flex flex-wrap items-center gap-2 border-t border-themed pt-4">
                  <button
                    type="button"
                    (click)="openReport('topico', topic.id)"
                    class="inline-flex items-center gap-1.5 rounded-lg border border-themed px-3 py-1.5 text-xs font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
                  >
                    <app-icon name="flag" [size]="13" />
                    {{ t('topic.report') }}
                  </button>
                  <button
                    type="button"
                    (click)="copyLink()"
                    class="inline-flex items-center gap-1.5 rounded-lg border border-themed px-3 py-1.5 text-xs font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
                  >
                    <app-icon name="link" [size]="13" />
                    {{ t('topic.copyLink') }}
                  </button>
                </div>
              </article>

              <!-- Respostas -->
              <section class="mt-8">
                <h2 class="text-lg font-bold text-heading">{{ t('topic.replies', { count: topic.replyCount }) }}</h2>
                <div class="mt-4">
                  <app-reply-tree
                    [topic]="topic"
                    [canReply]="canReply()"
                    [reportable]="true"
                    [highlightId]="highlight()"
                    (replyTo)="onReply(topic, $event)"
                    (report)="openReport('resposta', $event)"
                  />
                </div>
              </section>

              <section id="caixa-de-resposta" class="mt-8 scroll-mt-24">
                <h2 class="mb-3 text-lg font-bold text-heading">{{ t('topic.yourReply') }}</h2>
                <app-composer-box [topic]="topic" [author]="me()" />
              </section>
            </div>

            <aside class="min-w-0 space-y-6">
              <section class="surface-card rounded-2xl border p-5">
                <h2 class="text-base font-semibold text-heading">{{ t('topic.aboutTitle') }}</h2>
                <dl class="mt-4 space-y-3 text-sm">
                  <div class="flex items-center justify-between gap-3">
                    <dt class="text-muted">{{ t('topic.score') }}</dt>
                    <dd class="font-semibold text-heading">{{ topicScore() }}</dd>
                  </div>
                  <div class="flex items-center justify-between gap-3">
                    <dt class="text-muted">{{ t('topic.replyTotal') }}</dt>
                    <dd class="font-semibold text-heading">{{ topic.replyCount }}</dd>
                  </div>
                  <div class="flex items-center justify-between gap-3">
                    <dt class="text-muted">{{ t('topic.views') }}</dt>
                    <dd class="font-semibold text-heading">{{ num(topic.views) }}</dd>
                  </div>
                  <div class="flex items-center justify-between gap-3">
                    <dt class="text-muted">{{ t('topic.created') }}</dt>
                    <dd class="font-semibold text-heading">{{ dateTime(topic.at) }}</dd>
                  </div>
                </dl>
              </section>

              @if (related().length > 0) {
                <section class="surface-card rounded-2xl border p-5">
                  <h2 class="text-base font-semibold text-heading">{{ t('topic.relatedTitle') }}</h2>
                  <ul class="mt-4 space-y-3">
                    @for (item of related(); track item.id) {
                      <li>
                        <a
                          [routerLink]="'/topico/' + item.slug"
                          class="block rounded-lg px-2 py-2 transition hover:bg-gray-50 dark:hover:bg-white/5"
                        >
                          <p class="line-clamp-2 text-sm font-medium text-heading">{{ item.title }}</p>
                          <p class="mt-1 text-xs text-muted">
                            {{ t('topic.replies', { count: item.replyCount }) }} · {{ t('topic.score') }}
                            {{ scoreOf(item) }}
                          </p>
                        </a>
                      </li>
                    }
                  </ul>
                </section>
              }
            </aside>
          </div>

          <app-modal
            [open]="reportOpen()"
            (closed)="reportOpen.set(false)"
            [title]="t('report.title')"
            [subtitle]="t('report.subtitle')"
            [hasFooter]="true"
          >
            <div class="space-y-4">
              <div>
                <label class="mb-2 block text-sm font-medium text-heading">{{ t('report.reason') }}</label>
                <select
                  [value]="reason()"
                  (change)="reason.set($any($event.target).value)"
                  class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body"
                >
                  @for (item of reasons; track item) {
                    <option [value]="item" [selected]="reason() === item">{{ t('reason.' + item) }}</option>
                  }
                </select>
              </div>
              <div>
                <label class="mb-2 block text-sm font-medium text-heading">{{ t('report.note') }}</label>
                <textarea
                  rows="4"
                  [value]="note()"
                  (input)="note.set($any($event.target).value)"
                  [placeholder]="t('report.notePlaceholder')"
                  class="focus-ring w-full resize-y rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted"
                ></textarea>
                <p class="mt-1 text-xs text-muted">{{ t('report.noteHint') }}</p>
              </div>
            </div>
            <div modalFooter>
              <button
                type="button"
                (click)="reportOpen.set(false)"
                class="rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body"
              >
                {{ t('common.cancel') }}
              </button>
              <button
                type="button"
                (click)="sendReport()"
                class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600"
              >
                {{ t('report.send') }}
              </button>
            </div>
          </app-modal>
        </div>
      } @else {
        <div class="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
          <app-empty-state
            icon="message-square"
            [title]="t('topic.notFoundTitle')"
            [description]="t('topic.notFoundDesc')"
          >
            <a routerLink="/" class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white">
              {{ t('notFound.home') }}
            </a>
          </app-empty-state>
        </div>
      }
    </ng-container>
  `,
})
export class TopicPageComponent {
  private route = inject(ActivatedRoute);
  private forum = inject(ForumService);
  private auth = inject(AuthService);
  private ui = inject(UiService);
  private composer = inject(ComposerService);
  private transloco = inject(TranslocoService);
  private lang = signal(this.transloco.getActiveLang());

  protected reasons = REASONS;

  readonly slug = toSignal(this.route.paramMap.pipe(map((p) => p.get('slug') ?? '')), { initialValue: '' });
  private fragment = toSignal(this.route.fragment, { initialValue: null });

  readonly reportOpen = signal(false);
  readonly reason = signal<ReportReason>('spam');
  readonly note = signal('');
  readonly highlight = signal<number | null>(null);
  private reportTarget = signal<{ type: 'topico' | 'resposta'; id: number } | null>(null);

  readonly topic = computed(() => topicBySlug(this.forum.topics(), this.slug()));
  readonly category = computed(() => {
    const topic = this.topic();
    return topic ? categoryById(this.forum.categories(), topic.categoryId) : undefined;
  });
  readonly author = computed(() => {
    const topic = this.topic();
    return topic ? memberById(this.forum.members(), topic.authorId) : undefined;
  });
  readonly me = computed(() => {
    const user = this.auth.user();
    return user ? memberById(this.forum.members(), user.memberId) : undefined;
  });
  readonly vote = computed(() => {
    const topic = this.topic();
    return topic ? (this.forum.topicVotes()[topic.id] ?? null) : null;
  });
  readonly topicScore = computed(() => {
    const topic = this.topic();
    return topic ? score(topic) : 0;
  });
  readonly when = computed(() => relativeParts(this.topic()?.at ?? new Date().toISOString()));
  readonly related = computed(() => {
    const topic = this.topic();
    return topic ? relatedTopics(this.forum.topics(), topic, 4) : [];
  });
  readonly canReply = computed(() => Boolean(this.me()) && this.topic()?.status !== 'fechado');

  readonly crumbs = computed<Crumb[]>(() => {
    const category = this.category();
    return [
      { label: this.transloco.translate('nav.home'), href: '/', icon: 'grid' },
      ...(category ? [{ label: category.name, href: `/categoria/${category.slug}` }] : []),
      { label: this.topic()?.title ?? '' },
    ];
  });

  // selectTranslate espera o JSON carregar — translate() puro devolveria a chave crua.
  private notFoundTitle = toSignal(this.transloco.selectTranslate('topic.notFoundTitle'), { initialValue: '' });

  private lastViewed = 0;

  constructor() {
    this.transloco.langChanges$.subscribe((l) => this.lang.set(l));

    effect(() => setLiteralTitle(this.topic()?.title ?? this.notFoundTitle()));

    // Uma visita por abertura do tópico.
    effect(() => {
      const topic = this.topic();
      if (topic && topic.id !== this.lastViewed) {
        this.lastViewed = topic.id;
        queueMicrotask(() => this.forum.registerView(topic.id));
      }
    });

    // Âncora #resposta-<id>: rola até a resposta e a destaca por um instante.
    effect(() => {
      const hash = this.fragment();
      this.topic();
      if (!hash || !hash.startsWith('resposta-')) {
        this.highlight.set(null);
        return;
      }
      const id = Number(hash.replace('resposta-', ''));
      if (!Number.isFinite(id)) return;
      this.highlight.set(id);
      setTimeout(() => {
        document.getElementById(`resposta-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
    });
  }

  scoreOf(topic: Topic): number {
    return score(topic);
  }

  num(value: number): string {
    return formatNumber(value, this.lang());
  }

  dateTime(iso: string): string {
    return formatDateTime(iso, this.lang());
  }

  onVote(topic: Topic, direction: VoteDirection) {
    this.forum.voteTopic(topic.id, direction);
  }

  openReport(type: 'topico' | 'resposta', id: number) {
    this.reportTarget.set({ type, id });
    this.reason.set('spam');
    this.note.set('');
    this.reportOpen.set(true);
  }

  sendReport() {
    const target = this.reportTarget();
    if (!target) return;
    this.forum.addReport(
      target.type,
      target.id,
      this.me()?.id ?? this.forum.currentMemberId(),
      this.reason(),
      this.note().trim() || this.transloco.translate('report.noNote')
    );
    this.reportOpen.set(false);
    this.ui.notifySuccess(this.transloco.translate('report.sent'));
  }

  onReply(topic: Topic, parentId: number) {
    this.composer.setParent(topic.id, parentId);
    document.getElementById('caixa-de-resposta')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  copyLink() {
    navigator.clipboard?.writeText(window.location.href);
    this.ui.notifySuccess(this.transloco.translate('topic.linkCopied'));
  }
}
