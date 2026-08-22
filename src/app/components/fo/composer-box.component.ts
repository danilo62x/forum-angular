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
import { NgTemplateOutlet } from '@angular/common';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ForumService } from '../../core/services/forum.service';
import { ComposerService } from '../../core/services/composer.service';
import { UiService } from '../../core/services/ui.service';
import { isMuted, memberById, replyById } from '../../core/data/query';
import type { Member, Reply, Topic } from '../../core/data/types';
import { AvatarComponent } from '../ui/avatar.component';
import { IconComponent } from '../ui/icon-base.component';

/**
 * Caixa de resposta com rascunho por tópico. Some para quem está silenciado,
 * banido ou quando o tópico está fechado — a regra é do fórum, não da tela.
 */
@Component({
  selector: 'app-composer-box',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet, TranslocoModule, AvatarComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (topic.status === 'fechado') {
        <ng-container
          [ngTemplateOutlet]="noticeTpl"
          [ngTemplateOutletContext]="{ icon: 'lock', text: t('topic.closedNotice') }"
        />
      } @else if (!author) {
        <div
          class="surface-card flex flex-col gap-3 rounded-xl border border-dashed p-4 text-sm text-muted sm:flex-row sm:items-center"
        >
          <p class="min-w-0 flex-1">{{ t('topic.loginNotice') }}</p>
          <a
            routerLink="/login"
            class="flex h-10 shrink-0 items-center justify-center rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            {{ t('nav.login') }}
          </a>
        </div>
      } @else if (author.banned) {
        <ng-container
          [ngTemplateOutlet]="noticeTpl"
          [ngTemplateOutletContext]="{ icon: 'user-x', text: t('topic.bannedNotice') }"
        />
      } @else if (muted() && author.mutedUntil) {
        <ng-container
          [ngTemplateOutlet]="noticeTpl"
          [ngTemplateOutletContext]="{
            icon: 'volume-x',
            text: t('topic.mutedNotice', { time: t('duration.days', { count: mutedDays() }) }),
          }"
        />
      } @else {
        <div class="surface-card rounded-xl border p-4">
          <div class="flex items-center gap-3">
            <app-avatar [src]="author.avatar" [name]="author.name" size="sm" />
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-semibold text-heading">{{ author.name }}</p>
              <p class="text-xs text-muted">{{ t('topic.composerHint') }}</p>
            </div>
          </div>

          @if (parent(); as parent) {
            <div
              class="mt-3 flex items-center gap-2 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700 dark:bg-brand-500/15 dark:text-brand-400"
            >
              <app-icon name="corner-down-right" [size]="13" />
              <span class="min-w-0 flex-1 truncate">
                {{ t('topic.replyingTo', { name: parentAuthor()?.name ?? '' }) }}
              </span>
              <button
                type="button"
                (click)="composer.setParent(topic.id, null)"
                class="shrink-0 rounded-md p-1 hover:bg-white/40 dark:hover:bg-white/10"
                [attr.aria-label]="t('common.cancel')"
              >
                <app-icon name="x" [size]="13" />
              </button>
            </div>
          }

          <textarea
            [value]="draft().body"
            (input)="composer.setBody(topic.id, $any($event.target).value)"
            rows="5"
            [placeholder]="t('topic.composerPlaceholder')"
            class="focus-ring mt-3 w-full resize-y rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted"
          ></textarea>

          <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p class="text-xs text-muted">
              {{ hasText() ? t('topic.draftSaved') : t('topic.markdownHint') }}
            </p>
            <div class="flex items-center gap-2">
              @if (hasText()) {
                <button
                  type="button"
                  (click)="composer.clearDraft(topic.id)"
                  class="rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  {{ t('topic.discardDraft') }}
                </button>
              }
              <button
                type="button"
                [disabled]="!hasText()"
                (click)="submit()"
                class="flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <app-icon name="send" [size]="15" />
                {{ t('topic.sendReply') }}
              </button>
            </div>
          </div>
        </div>
      }
    </ng-container>

    <ng-template #noticeTpl let-icon="icon" let-text="text">
      <div class="surface-card flex items-start gap-3 rounded-xl border border-dashed p-4 text-sm text-muted">
        <app-icon [name]="icon" [size]="18" class="mt-0.5 shrink-0" />
        <p class="min-w-0">{{ text }}</p>
      </div>
    </ng-template>
  `,
})
export class ComposerBoxComponent {
  private forum = inject(ForumService);
  composer = inject(ComposerService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);

  @Input({ required: true }) set topic(v: Topic) {
    this._topic.set(v);
  }
  get topic() {
    return this._topic();
  }
  private _topic = signal<Topic>({} as Topic);

  /** Quem está escrevendo. `undefined` = visitante não identificado. */
  @Input() set author(v: Member | undefined) {
    this._author.set(v);
  }
  get author() {
    return this._author();
  }
  private _author = signal<Member | undefined>(undefined);

  @Output() submitted = new EventEmitter<Reply>();

  readonly draft = computed(() => this.composer.drafts()[this._topic().id] ?? { body: '', parentId: null, at: '' });
  readonly hasText = computed(() => Boolean(this.draft().body.trim()));
  readonly muted = computed(() => isMuted(this._author()));
  readonly mutedDays = computed(() => {
    const until = this._author()?.mutedUntil;
    if (!until) return 0;
    return Math.max(1, Math.ceil((new Date(until).getTime() - Date.now()) / 86400000));
  });

  readonly parent = computed(() => {
    const draft = this.draft();
    return draft.parentId !== null ? replyById(this.forum.replies(), draft.parentId) : undefined;
  });

  readonly parentAuthor = computed(() => {
    const parent = this.parent();
    return parent ? memberById(this.forum.members(), parent.authorId) : undefined;
  });

  submit() {
    const author = this._author();
    if (!author) return;
    const draft = this.draft();
    const reply = this.forum.addReply(this._topic().id, author.id, draft.body, draft.parentId);
    if (!reply) return;
    this.composer.clearDraft(this._topic().id);
    this.ui.notifySuccess(this.transloco.translate('topic.replySent'));
    this.submitted.emit(reply);
  }
}
