import { ChangeDetectionStrategy, Component, Input, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { ForumService } from '../../core/services/forum.service';
import { memberById } from '../../core/data/query';
import type { Category, Member } from '../../core/data/types';
import { IconComponent } from '../ui/icon-base.component';
import { AvatarComponent, AvatarGroupComponent } from '../ui/avatar.component';

@Component({
  selector: 'app-category-card',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent, AvatarComponent, AvatarGroupComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a
      *transloco="let t"
      [routerLink]="'/categoria/' + category.slug"
      class="surface-card group flex h-full flex-col rounded-2xl border p-5 transition hover:-translate-y-0.5 hover:shadow-theme-md"
    >
      <div class="flex items-start gap-3">
        <span
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
          [style.backgroundColor]="category.color + '1a'"
          [style.color]="category.color"
        >
          <app-icon [name]="category.icon" [size]="22" />
        </span>
        <div class="min-w-0 flex-1">
          <h3
            class="truncate text-base font-semibold text-heading transition group-hover:text-brand-600 dark:group-hover:text-brand-400"
          >
            {{ category.name }}
          </h3>
          <p class="text-xs text-muted">
            {{ t('category.topicCount', { count: category.topicCount }) }} ·
            {{ t('category.replyCount', { count: replyCount }) }}
          </p>
        </div>
      </div>

      <p class="mt-3 line-clamp-3 min-w-0 text-sm text-muted">{{ category.description }}</p>

      <div class="mt-4 flex items-center justify-between gap-3 border-t border-themed pt-4">
        <div class="flex min-w-0 items-center gap-2">
          <app-avatar-group size="xs">
            @for (m of moderators(); track m.id) {
              <app-avatar [src]="m.avatar" [name]="m.name" size="xs" />
            }
          </app-avatar-group>
          <span class="truncate text-[11px] text-muted">{{ t('category.moderatedBy') }}</span>
        </div>
        @if (category.staffOnly) {
          <span class="flex shrink-0 items-center gap-1 text-[11px] text-muted">
            <app-icon name="lock" [size]="12" />
            {{ t('category.staffOnly') }}
          </span>
        }
      </div>
    </a>
  `,
})
export class CategoryCardComponent {
  private forum = inject(ForumService);

  @Input({ required: true }) set category(v: Category) {
    this._category.set(v);
  }
  get category() {
    return this._category();
  }
  private _category = signal<Category>({} as Category);

  /** Contagem de respostas da categoria — derivada por quem chama. */
  @Input() replyCount = 0;

  readonly moderators = computed<Member[]>(() =>
    (this._category().moderatorIds ?? [])
      .map((id) => memberById(this.forum.members(), id))
      .filter((m): m is Member => Boolean(m))
      .slice(0, 3)
  );
}
