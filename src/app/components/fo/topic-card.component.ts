import { ChangeDetectionStrategy, Component, Input, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ForumService } from '../../core/services/forum.service';
import { categoryById, memberById, score } from '../../core/data/query';
import { formatNumber, relativeParts } from '../../lib/format';
import type { Topic, VoteDirection } from '../../core/data/types';
import { AvatarComponent } from '../ui/avatar.component';
import { IconComponent } from '../ui/icon-base.component';
import { VoteControlComponent } from './vote-control.component';
import { SolvedPillComponent, TopicStatusPillComponent } from './status-pill.component';

/** Linha de tópico usada na home, na categoria e nos blocos de destaque. */
@Component({
  selector: 'app-topic-card',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    AvatarComponent,
    IconComponent,
    VoteControlComponent,
    SolvedPillComponent,
    TopicStatusPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article
      *transloco="let t"
      class="surface-card flex gap-4 rounded-xl border p-4 transition hover:border-brand-300 dark:hover:border-brand-500/40"
    >
      @if (!compact) {
        <app-vote-control
          [score]="topicScore()"
          [vote]="vote()"
          size="sm"
          (voted)="onVote($event)"
        />
      }

      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-2">
          @if (topic.status !== 'aberto') {
            <app-topic-status-pill [status]="topic.status" />
          }
          @if (topic.solved) {
            <app-solved-pill />
          }
          @if (showCategory && category(); as category) {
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

        <h3 class="mt-2 text-base font-semibold text-heading">
          <a
            [routerLink]="'/topico/' + topic.slug"
            class="transition hover:text-brand-600 dark:hover:text-brand-400"
          >
            {{ topic.title }}
          </a>
        </h3>

        @if (topic.tags.length > 0) {
          <div class="mt-2 flex flex-wrap gap-1.5">
            @for (tag of topic.tags; track tag) {
              <a
                routerLink="/busca"
                [queryParams]="{ tag: tag }"
                class="inline-flex items-center gap-1 rounded-md bg-gray-100 px-2 py-0.5 text-[11px] text-gray-600 transition hover:text-brand-600 dark:bg-gray-800 dark:text-gray-300"
              >
                <app-icon name="hash" [size]="10" [strokeWidth]="2.4" />
                {{ tag }}
              </a>
            }
          </div>
        }

        <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
          @if (author(); as author) {
            <a
              [routerLink]="'/membro/' + author.slug"
              class="flex items-center gap-2 transition hover:text-brand-600"
            >
              <app-avatar [src]="author.avatar" [name]="author.name" size="xs" />
              <span class="font-medium">{{ author.name }}</span>
            </a>
          }
          <span class="flex items-center gap-1">
            <app-icon name="message-circle" [size]="13" />
            {{ t('topic.replies', { count: topic.replyCount }) }}
          </span>
          <span class="flex items-center gap-1">
            <app-icon name="eye" [size]="13" />
            {{ views() }}
          </span>
          <span class="flex items-center gap-1">
            <app-icon name="clock" [size]="13" />
            {{ t('topic.lastReply', { time: t('time.' + last().unit, { count: last().count }) }) }}
          </span>
        </div>
      </div>
    </article>
  `,
})
export class TopicCardComponent {
  private forum = inject(ForumService);
  private transloco = inject(TranslocoService);
  private lang = signal(this.transloco.getActiveLang());

  @Input({ required: true }) set topic(v: Topic) {
    this._topic.set(v);
  }
  get topic() {
    return this._topic();
  }
  private _topic = signal<Topic>({} as Topic);

  @Input() showCategory = true;
  @Input() compact = false;

  constructor() {
    this.transloco.langChanges$.subscribe((l) => this.lang.set(l));
  }

  readonly category = computed(() => categoryById(this.forum.categories(), this._topic().categoryId));
  readonly author = computed(() => memberById(this.forum.members(), this._topic().authorId));
  readonly topicScore = computed(() => score(this._topic()));
  readonly vote = computed(() => this.forum.topicVotes()[this._topic().id] ?? null);
  readonly last = computed(() => relativeParts(this._topic().lastReplyAt));
  readonly views = computed(() => formatNumber(this._topic().views ?? 0, this.lang()));

  onVote(direction: VoteDirection) {
    this.forum.voteTopic(this._topic().id, direction);
  }
}
