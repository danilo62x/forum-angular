import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ForumService } from '../../core/services/forum.service';
import { memberById, score } from '../../core/data/query';
import { formatDateTime, relativeParts } from '../../lib/format';
import type { Reply, Topic, VoteDirection } from '../../core/data/types';
import { AvatarComponent } from '../ui/avatar.component';
import { IconComponent } from '../ui/icon-base.component';
import { RichBodyComponent } from './rich-body.component';
import { VoteControlComponent } from './vote-control.component';
import { RolePillComponent } from './status-pill.component';

const ACTION =
  'inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted transition hover:bg-gray-100 hover:text-heading dark:hover:bg-white/5';

@Component({
  selector: 'app-reply-item',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    AvatarComponent,
    IconComponent,
    RichBodyComponent,
    VoteControlComponent,
    RolePillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (reply.hidden && !canModerate) {
        <div
          [id]="'resposta-' + reply.id"
          class="rounded-xl border border-dashed border-themed px-4 py-3 text-xs text-muted"
        >
          {{ t('topic.hiddenReply') }}
        </div>
      } @else {
        <div [id]="'resposta-' + reply.id" [class]="rootClass()">
          @if (reply.best) {
            <p
              class="mb-3 inline-flex items-center gap-1.5 rounded-full bg-success-50 px-2.5 py-1 text-xs font-semibold text-success-700 dark:bg-success-500/15 dark:text-success-500"
            >
              <app-icon name="check-circle" [size]="13" [strokeWidth]="2.2" />
              {{ t('topic.bestReply') }}
            </p>
          }
          @if (reply.hidden && canModerate) {
            <p
              class="mb-3 inline-flex items-center gap-1.5 rounded-full bg-error-50 px-2.5 py-1 text-xs font-semibold text-error-600 dark:bg-error-500/15 dark:text-error-500"
            >
              <app-icon name="eye-off" [size]="13" [strokeWidth]="2.2" />
              {{ t('topic.hiddenBadge') }}
            </p>
          }

          <div class="flex flex-wrap items-center gap-2">
            @if (author(); as author) {
              <a [routerLink]="'/membro/' + author.slug" class="flex min-w-0 items-center gap-2">
                <app-avatar [src]="author.avatar" [name]="author.name" [size]="depth === 0 ? 'sm' : 'xs'" />
                <span class="truncate text-sm font-semibold text-heading">{{ author.name }}</span>
              </a>
              @if (author.role !== 'membro') {
                <app-role-pill [role]="author.role" />
              }
            }
            <span class="text-xs text-muted" [title]="fullDate()">
              {{ t('time.' + when().unit, { count: when().count }) }}
            </span>
            @if (reply.edited) {
              <span class="text-xs text-muted">· {{ t('topic.edited') }}</span>
            }
          </div>

          <app-rich-body [text]="reply.body" class="mt-2" />

          <div class="mt-3 flex flex-wrap items-center gap-2 border-t border-themed pt-3">
            <app-vote-control
              [score]="replyScore()"
              [vote]="vote()"
              orientation="horizontal"
              size="sm"
              (voted)="onVote($event)"
            />

            @if (canReply && depth === 0) {
              <button type="button" [class]="action" (click)="replyTo.emit(reply.id)">
                <app-icon name="corner-down-right" [size]="13" />
                {{ t('topic.reply') }}
              </button>
            }
            @if (canReply && depth === 1) {
              <button type="button" [class]="action" (click)="replyTo.emit(reply.parentId ?? reply.id)">
                <app-icon name="corner-down-right" [size]="13" />
                {{ t('topic.replyInThread') }}
              </button>
            }

            @if (reportable && !canModerate) {
              <button type="button" [class]="action" (click)="report.emit(reply.id)">
                <app-icon name="flag" [size]="13" />
                {{ t('topic.report') }}
              </button>
            }

            @if (canModerate) {
              <div class="ml-auto flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  [class]="action"
                  (click)="forum.markBest(topic.id, reply.id)"
                  [title]="t('moderation.markBest')"
                >
                  <app-icon name="check-circle" [size]="13" />
                  <span class="hidden sm:inline">{{ t('moderation.markBest') }}</span>
                </button>
                <button
                  type="button"
                  [class]="action"
                  (click)="forum.setReplyHidden(reply.id, !reply.hidden)"
                  [title]="reply.hidden ? t('moderation.approve') : t('moderation.hide')"
                >
                  <app-icon [name]="reply.hidden ? 'eye' : 'eye-off'" [size]="13" />
                  <span class="hidden sm:inline">{{
                    reply.hidden ? t('moderation.approve') : t('moderation.hide')
                  }}</span>
                </button>
                <button
                  type="button"
                  [class]="action"
                  (click)="forum.markSpam(reply.id, forum.currentMemberId())"
                  [title]="t('moderation.markSpam')"
                >
                  <app-icon name="alert-triangle" [size]="13" />
                  <span class="hidden sm:inline">{{ t('moderation.markSpam') }}</span>
                </button>
                <button
                  type="button"
                  [class]="action + ' text-error-500 hover:text-error-600'"
                  (click)="forum.removeReply(reply.id)"
                  [title]="t('common.remove')"
                >
                  <app-icon name="trash" [size]="13" />
                </button>
              </div>
            }
          </div>
        </div>
      }
    </ng-container>
  `,
})
export class ReplyItemComponent {
  forum = inject(ForumService);
  private transloco = inject(TranslocoService);
  private lang = signal(this.transloco.getActiveLang());

  @Input({ required: true }) set reply(v: Reply) {
    this._reply.set(v);
  }
  get reply() {
    return this._reply();
  }
  private _reply = signal<Reply>({} as Reply);

  @Input({ required: true }) topic!: Topic;
  /** 0 = primeiro nível, 1 = sub-thread. */
  @Input() depth: 0 | 1 = 0;
  @Input() canModerate = false;
  @Input() canReply = false;
  @Input() highlighted = false;
  /** Mostra o botão de denunciar (equivalente ao `onReport` do React). */
  @Input() reportable = false;

  @Output() replyTo = new EventEmitter<number>();
  @Output() report = new EventEmitter<number>();

  protected action = ACTION;

  constructor() {
    this.transloco.langChanges$.subscribe((l) => this.lang.set(l));
  }

  readonly author = computed(() => memberById(this.forum.members(), this._reply().authorId));
  readonly when = computed(() => relativeParts(this._reply().at));
  readonly replyScore = computed(() => score(this._reply()));
  readonly vote = computed(() => this.forum.replyVotes()[this._reply().id] ?? null);

  fullDate() {
    return formatDateTime(this._reply().at, this.lang());
  }

  rootClass() {
    const reply = this._reply();
    return (
      'surface-card scroll-mt-24 rounded-xl border p-4 transition ' +
      (this.highlighted ? 'ring-2 ring-brand-400 ' : '') +
      (reply.best ? 'border-success-300 dark:border-success-500/40 ' : '') +
      (reply.hidden ? 'opacity-60' : '')
    );
  }

  onVote(direction: VoteDirection) {
    this.forum.voteReply(this._reply().id, direction);
  }
}
