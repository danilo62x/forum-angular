import { ChangeDetectionStrategy, Component, Input, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { ForumService } from '../../core/services/forum.service';
import { categoryById, memberById } from '../../core/data/query';
import { relativeParts } from '../../lib/format';
import type { SearchHit } from '../../core/data/types';
import { AvatarComponent } from '../ui/avatar.component';
import { IconComponent } from '../ui/icon-base.component';
import { SolvedPillComponent } from './status-pill.component';

/** Resultado da busca com o trecho destacado e âncora até a resposta. */
@Component({
  selector: 'app-search-hit-row',
  standalone: true,
  imports: [RouterLink, TranslocoModule, AvatarComponent, IconComponent, SolvedPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article
      *transloco="let t"
      class="surface-card rounded-xl border p-4 transition hover:border-brand-300 dark:hover:border-brand-500/40"
    >
      <div class="flex flex-wrap items-center gap-2">
        @if (category(); as category) {
          <span
            class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium"
            [style.backgroundColor]="category.color + '1a'"
            [style.color]="category.color"
          >
            <app-icon [name]="category.icon" [size]="12" [strokeWidth]="2.2" />
            {{ category.name }}
          </span>
        }
        @if (hit.topic.solved) {
          <app-solved-pill />
        }
        @if (hit.reply) {
          <span class="inline-flex items-center gap-1 text-xs text-muted">
            <app-icon name="corner-down-right" [size]="12" />
            {{ t('search.inReply') }}
          </span>
        }
      </div>

      <h3 class="mt-2 text-base font-semibold text-heading">
        <a [routerLink]="href()" [fragment]="fragment()" class="transition hover:text-brand-600 dark:hover:text-brand-400">
          {{ hit.topic.title }}
        </a>
      </h3>

      <p class="mt-2 min-w-0 text-sm break-words text-muted">
        {{ hit.snippet.before
        }}@if (hit.snippet.match) {<mark class="rounded bg-warning-100 px-0.5 text-heading dark:bg-warning-500/25">{{
          hit.snippet.match
        }}</mark>}{{ hit.snippet.after }}
      </p>

      <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
        @if (author(); as author) {
          <span class="flex items-center gap-2">
            <app-avatar [src]="author.avatar" [name]="author.name" size="xs" />
            {{ author.name }}
          </span>
        }
        <span class="flex items-center gap-1">
          <app-icon name="clock" [size]="13" />
          {{ t('time.' + when().unit, { count: when().count }) }}
        </span>
        <span class="flex items-center gap-1">
          <app-icon name="message-circle" [size]="13" />
          {{ t('topic.replies', { count: hit.topic.replyCount }) }}
        </span>
      </div>
    </article>
  `,
})
export class SearchHitRowComponent {
  private forum = inject(ForumService);

  @Input({ required: true }) set hit(v: SearchHit) {
    this._hit.set(v);
  }
  get hit() {
    return this._hit();
  }
  private _hit = signal<SearchHit>({} as SearchHit);

  readonly category = computed(() => categoryById(this.forum.categories(), this._hit().topic.categoryId));
  readonly author = computed(() => {
    const hit = this._hit();
    return memberById(this.forum.members(), hit.reply ? hit.reply.authorId : hit.topic.authorId);
  });
  readonly when = computed(() => {
    const hit = this._hit();
    return relativeParts(hit.reply ? hit.reply.at : hit.topic.at);
  });
  readonly href = computed(() => `/topico/${this._hit().topic.slug}`);
  readonly fragment = computed(() => {
    const reply = this._hit().reply;
    return reply ? `resposta-${reply.id}` : undefined;
  });
}
