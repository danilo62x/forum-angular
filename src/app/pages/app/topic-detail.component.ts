import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { setLiteralTitle } from '../../core/page-title';
import { ForumService } from '../../core/services/forum.service';
import { UiService } from '../../core/services/ui.service';
import { categoryById, memberById, score, topicById } from '../../core/data/query';
import { formatDateTime, formatNumber } from '../../lib/format';
import type { Topic } from '../../core/data/types';
import { PageHeaderComponent } from '../../components/app/page-header.component';
import { EmptyStateComponent } from '../../components/ui/empty-state.component';
import { IconComponent } from '../../components/ui/icon-base.component';
import { ModalComponent } from '../../components/ui/modal.component';
import { AvatarComponent } from '../../components/ui/avatar.component';
import { RichBodyComponent } from '../../components/fo/rich-body.component';
import { ReplyTreeComponent } from '../../components/fo/reply-tree.component';
import { SolvedPillComponent, TopicStatusPillComponent } from '../../components/fo/status-pill.component';
import type { Crumb } from '../../components/ui/breadcrumb.component';

const ACTION_BTN =
  'inline-flex items-center gap-1.5 rounded-lg border border-themed px-3 py-2 text-xs font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800';

@Component({
  selector: 'app-topic-detail-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    EmptyStateComponent,
    IconComponent,
    ModalComponent,
    AvatarComponent,
    RichBodyComponent,
    ReplyTreeComponent,
    SolvedPillComponent,
    TopicStatusPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (topic(); as topic) {
        <app-page-header
          [title]="t('topicDetail.title')"
          [subtitle]="t('topicDetail.subtitle')"
          [crumbs]="crumbs()"
        >
          <a
            [routerLink]="'/topico/' + topic.slug"
            class="flex h-10 items-center gap-2 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            <app-icon name="globe" [size]="16" />
            {{ t('topicDetail.viewPublic') }}
          </a>
        </app-page-header>

        <div class="grid gap-6 xl:grid-cols-3">
          <div class="min-w-0 xl:col-span-2">
            <article class="surface-card rounded-2xl border p-5 md:p-6">
              <div class="flex flex-wrap items-center gap-2">
                <app-topic-status-pill [status]="topic.status" />
                @if (topic.solved) {
                  <app-solved-pill />
                }
                @if (category(); as category) {
                  <span class="text-xs text-muted">{{ category.name }}</span>
                }
              </div>
              <h2 class="mt-3 text-xl font-bold text-heading">{{ topic.title }}</h2>
              <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
                @if (author(); as author) {
                  <span class="flex items-center gap-2">
                    <app-avatar [src]="author.avatar" [name]="author.name" size="xs" />
                    <a [routerLink]="'/membro/' + author.slug" class="font-medium text-heading hover:text-brand-600">
                      {{ author.name }}
                    </a>
                  </span>
                }
                <span>{{ dateTime(topic.at) }}</span>
                <span class="flex items-center gap-1">
                  <app-icon name="eye" [size]="13" />
                  {{ num(topic.views) }}
                </span>
                <span class="flex items-center gap-1">
                  <app-icon name="trending-up" [size]="13" />
                  {{ t('topic.score') }} {{ topicScore() }}
                </span>
              </div>
              <app-rich-body [text]="topic.body" class="mt-4" />
            </article>

            <section class="mt-6">
              <h3 class="text-base font-semibold text-heading">
                {{ t('topic.replies', { count: topic.replyCount }) }}
              </h3>
              <p class="mt-1 text-xs text-muted">{{ t('topicDetail.repliesHint') }}</p>
              <div class="mt-4">
                <app-reply-tree
                  [topic]="topic"
                  [canModerate]="true"
                  [canReply]="true"
                  [highlightId]="highlight()"
                  (replyTo)="onReply($event)"
                />
              </div>
            </section>

            <section id="resposta-da-equipe" class="surface-card mt-6 scroll-mt-24 rounded-2xl border p-5">
              <h3 class="text-base font-semibold text-heading">{{ t('moderation.staffReplyTitle') }}</h3>
              <p class="mt-1 text-xs text-muted">{{ t('moderation.staffReplyDesc') }}</p>
              @if (parentId() !== null) {
                <div
                  class="mt-3 flex items-center gap-2 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700 dark:bg-brand-500/15 dark:text-brand-400"
                >
                  <app-icon name="corner-down-right" [size]="13" />
                  <span class="min-w-0 flex-1 truncate">
                    {{ t('topic.replyingTo', { name: parentAuthorName() }) }}
                  </span>
                  <button type="button" (click)="parentId.set(null)" class="shrink-0 rounded-md p-1">
                    <app-icon name="x" [size]="13" />
                  </button>
                </div>
              }
              <textarea
                rows="4"
                [value]="staffReply()"
                (input)="staffReply.set($any($event.target).value)"
                [placeholder]="t('moderation.staffReplyPlaceholder')"
                class="focus-ring mt-3 w-full resize-y rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted"
              ></textarea>
              <div class="mt-3 flex justify-end">
                <button
                  type="button"
                  [disabled]="!staffReply().trim()"
                  (click)="sendStaffReply(topic)"
                  class="flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600 disabled:opacity-50"
                >
                  <app-icon name="send" [size]="15" />
                  {{ t('moderation.staffReplySend') }}
                </button>
              </div>
            </section>
          </div>

          <aside class="min-w-0 space-y-6">
            <section class="surface-card rounded-2xl border p-5">
              <h3 class="text-base font-semibold text-heading">{{ t('topicDetail.actionsTitle') }}</h3>
              <div class="mt-4 flex flex-wrap gap-2">
                <button type="button" [class]="actionBtn" (click)="forum.togglePinned(topic.id)">
                  <app-icon name="pin" [size]="14" />
                  {{ topic.status === 'fixado' ? t('moderation.unpin') : t('moderation.pin') }}
                </button>
                <button type="button" [class]="actionBtn" (click)="forum.toggleClosed(topic.id)">
                  <app-icon [name]="topic.status === 'fechado' ? 'unlock' : 'lock'" [size]="14" />
                  {{ topic.status === 'fechado' ? t('moderation.reopen') : t('moderation.close') }}
                </button>
                <button
                  type="button"
                  [class]="actionBtn"
                  (click)="forum.setTopicStatus(topic.id, topic.status === 'oculto' ? 'aberto' : 'oculto')"
                >
                  <app-icon [name]="topic.status === 'oculto' ? 'eye' : 'eye-off'" [size]="14" />
                  {{ topic.status === 'oculto' ? t('moderation.approve') : t('moderation.hide') }}
                </button>
                <button type="button" [class]="actionBtn" (click)="openMove(topic)">
                  <app-icon name="move" [size]="14" />
                  {{ t('moderation.move') }}
                </button>
                <button
                  type="button"
                  [class]="actionBtn + ' text-error-600 hover:text-error-700'"
                  (click)="removeOpen.set(true)"
                >
                  <app-icon name="trash" [size]="14" />
                  {{ t('common.remove') }}
                </button>
              </div>
            </section>

            <section class="surface-card rounded-2xl border p-5">
              <h3 class="text-base font-semibold text-heading">{{ t('topic.aboutTitle') }}</h3>
              <dl class="mt-4 space-y-3 text-sm">
                <div class="flex items-center justify-between gap-3">
                  <dt class="text-muted">{{ t('common.status') }}</dt>
                  <dd><app-topic-status-pill [status]="topic.status" /></dd>
                </div>
                <div class="flex items-center justify-between gap-3">
                  <dt class="text-muted">{{ t('topic.score') }}</dt>
                  <dd class="font-semibold text-heading">{{ topicScore() }}</dd>
                </div>
                <div class="flex items-center justify-between gap-3">
                  <dt class="text-muted">{{ t('topic.replyTotal') }}</dt>
                  <dd class="font-semibold text-heading">{{ topic.replyCount }}</dd>
                </div>
                <div class="flex items-center justify-between gap-3">
                  <dt class="text-muted">{{ t('topicDetail.solved') }}</dt>
                  <dd class="font-semibold text-heading">{{ topic.solved ? t('common.yes') : t('common.no') }}</dd>
                </div>
              </dl>
            </section>
          </aside>
        </div>

        <app-modal
          [open]="moveOpen()"
          (closed)="moveOpen.set(false)"
          [title]="t('moderation.moveTitle')"
          [subtitle]="topic.title"
          [hasFooter]="true"
        >
          <label class="mb-2 block text-sm font-medium text-heading">{{ t('search.category') }}</label>
          <select
            [value]="moveTo()"
            (change)="moveTo.set($any($event.target).value)"
            class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body"
          >
            @for (c of forum.categories(); track c.id) {
              <option [value]="c.id" [selected]="moveTo() === c.id + ''">{{ c.name }}</option>
            }
          </select>
          <div modalFooter>
            <button
              type="button"
              (click)="moveOpen.set(false)"
              class="rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body"
            >
              {{ t('common.cancel') }}
            </button>
            <button
              type="button"
              (click)="confirmMove(topic)"
              class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600"
            >
              {{ t('common.save') }}
            </button>
          </div>
        </app-modal>

        <app-modal
          [open]="removeOpen()"
          (closed)="removeOpen.set(false)"
          [title]="t('moderation.removeTitle')"
          [subtitle]="topic.title"
          size="sm"
          [hasFooter]="true"
        >
          <p class="text-sm text-muted">{{ t('moderation.removeDesc') }}</p>
          <div modalFooter>
            <button
              type="button"
              (click)="removeOpen.set(false)"
              class="rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body"
            >
              {{ t('common.cancel') }}
            </button>
            <button
              type="button"
              (click)="confirmRemove(topic)"
              class="rounded-lg bg-error-500 px-4 py-2 text-sm font-medium text-white hover:bg-error-600"
            >
              {{ t('common.remove') }}
            </button>
          </div>
        </app-modal>
      } @else {
        <app-empty-state
          icon="message-square"
          [title]="t('topic.notFoundTitle')"
          [description]="t('topic.notFoundDesc')"
        >
          <a routerLink="/app/topicos" class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white">
            {{ t('appNav.topics') }}
          </a>
        </app-empty-state>
      }
    </ng-container>
  `,
})
export class TopicDetailPageComponent {
  forum = inject(ForumService);
  private ui = inject(UiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private transloco = inject(TranslocoService);
  private lang = signal(this.transloco.getActiveLang());

  protected actionBtn = ACTION_BTN;

  readonly id = toSignal(this.route.paramMap.pipe(map((p) => p.get('id') ?? '')), { initialValue: '' });
  private fragment = toSignal(this.route.fragment, { initialValue: null });

  readonly highlight = signal<number | null>(null);
  readonly staffReply = signal('');
  readonly parentId = signal<number | null>(null);
  readonly moveOpen = signal(false);
  readonly moveTo = signal('');
  readonly removeOpen = signal(false);

  readonly topic = computed(() => topicById(this.forum.topics(), Number(this.id())));
  readonly category = computed(() => {
    const topic = this.topic();
    return topic ? categoryById(this.forum.categories(), topic.categoryId) : undefined;
  });
  readonly author = computed(() => {
    const topic = this.topic();
    return topic ? memberById(this.forum.members(), topic.authorId) : undefined;
  });
  readonly topicScore = computed(() => {
    const topic = this.topic();
    return topic ? score(topic) : 0;
  });

  readonly parentAuthorName = computed(() => {
    const parentId = this.parentId();
    if (parentId === null) return '';
    const parent = this.forum.replies().find((r) => r.id === parentId);
    return memberById(this.forum.members(), parent?.authorId ?? 0)?.name ?? '';
  });

  readonly crumbs = computed<Crumb[]>(() => {
    this.lang();
    return [
      { label: this.transloco.translate('appNav.dashboard'), href: '/app' },
      { label: this.transloco.translate('appNav.topics'), href: '/app/topicos' },
      { label: this.topic()?.title ?? '' },
    ];
  });

  // selectTranslate espera o JSON carregar — translate() puro devolveria a chave crua.
  private notFoundTitle = toSignal(this.transloco.selectTranslate('topic.notFoundTitle'), { initialValue: '' });

  constructor() {
    this.transloco.langChanges$.subscribe((l) => this.lang.set(l));
    effect(() => setLiteralTitle(this.topic()?.title ?? this.notFoundTitle()));

    // A fila de denúncias linka com #resposta-<id>: rola até lá e destaca.
    effect(() => {
      const hash = this.fragment();
      this.id();
      if (!hash || !hash.startsWith('resposta-')) {
        this.highlight.set(null);
        return;
      }
      const replyId = Number(hash.replace('resposta-', ''));
      if (!Number.isFinite(replyId)) return;
      this.highlight.set(replyId);
      setTimeout(() => {
        document.getElementById(`resposta-${replyId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
    });
  }

  num(value: number): string {
    return formatNumber(value, this.lang());
  }

  dateTime(iso: string): string {
    return formatDateTime(iso, this.lang());
  }

  onReply(parentId: number) {
    this.parentId.set(parentId);
    document.getElementById('resposta-da-equipe')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  sendStaffReply(topic: Topic) {
    const reply = this.forum.addReply(topic.id, this.forum.currentMemberId(), this.staffReply(), this.parentId());
    if (!reply) return;
    this.staffReply.set('');
    this.parentId.set(null);
    this.ui.notifySuccess(this.transloco.translate('moderation.staffReplySent'));
  }

  openMove(topic: Topic) {
    this.moveTo.set(String(topic.categoryId));
    this.moveOpen.set(true);
  }

  confirmMove(topic: Topic) {
    this.forum.moveTopic(topic.id, Number(this.moveTo()));
    this.moveOpen.set(false);
    this.ui.notifySuccess(this.transloco.translate('moderation.moved'));
  }

  confirmRemove(topic: Topic) {
    this.forum.removeTopic(topic.id);
    this.ui.notifySuccess(this.transloco.translate('moderation.removed'));
    this.router.navigate(['/app/topicos']);
  }
}
