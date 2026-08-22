import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { setLiteralTitle } from '../../core/page-title';
import { ForumService } from '../../core/services/forum.service';
import {
  allTags,
  categoryBySlug,
  memberById,
  sortTopics,
  topicsOfCategory,
  type TopicSort,
} from '../../core/data/query';
import { foImage } from '../../core/data/mock';
import type { Member } from '../../core/data/types';
import { BreadcrumbComponent, type Crumb } from '../../components/ui/breadcrumb.component';
import { EmptyStateComponent } from '../../components/ui/empty-state.component';
import { IconComponent } from '../../components/ui/icon-base.component';
import { PaginationComponent } from '../../components/ui/pagination.component';
import { AvatarComponent } from '../../components/ui/avatar.component';
import { TopicCardComponent } from '../../components/fo/topic-card.component';

const SORTS: { value: TopicSort; labelKey: string; icon: string }[] = [
  { value: 'recentes', labelKey: 'category.sortRecent', icon: 'clock' },
  { value: 'votados', labelKey: 'category.sortVoted', icon: 'trending-up' },
  { value: 'sem-resposta', labelKey: 'category.sortUnanswered', icon: 'help' },
];

const PAGE_SIZE = 8;

@Component({
  selector: 'app-category-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    BreadcrumbComponent,
    EmptyStateComponent,
    IconComponent,
    PaginationComponent,
    AvatarComponent,
    TopicCardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (category(); as category) {
        <header class="relative overflow-hidden border-b border-themed">
          <img
            [src]="cover()"
            alt=""
            aria-hidden="true"
            class="absolute inset-0 h-full w-full object-cover opacity-15"
          />
          <div class="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
            <app-breadcrumb [items]="crumbs()" />
            <div class="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
              <span
                class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl"
                [style.backgroundColor]="category.color + '1a'"
                [style.color]="category.color"
              >
                <app-icon [name]="category.icon" [size]="26" />
              </span>
              <div class="min-w-0 flex-1">
                <h1 class="text-2xl font-bold text-heading">{{ category.name }}</h1>
                <p class="mt-2 max-w-3xl text-sm text-muted">{{ category.description }}</p>
                <div class="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
                  <span class="flex items-center gap-1.5">
                    <app-icon name="message-square" [size]="13" />
                    {{ t('category.topicCount', { count: category.topicCount }) }}
                  </span>
                  @if (category.staffOnly) {
                    <span class="flex items-center gap-1.5">
                      <app-icon name="lock" [size]="13" />
                      {{ t('category.staffOnly') }}
                    </span>
                  }
                  <span class="flex flex-wrap items-center gap-2">
                    <span>{{ t('category.moderatedBy') }}:</span>
                    @for (m of moderators(); track m.id) {
                      <a
                        [routerLink]="'/membro/' + m.slug"
                        class="flex items-center gap-1.5 rounded-full border border-themed px-2 py-1 transition hover:text-brand-600"
                      >
                        <app-avatar [src]="m.avatar" [name]="m.name" size="xs" />
                        {{ m.name }}
                      </a>
                    }
                  </span>
                </div>
              </div>
            </div>
          </div>
        </header>

        <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div
            class="surface-card mb-5 flex flex-col gap-3 rounded-xl border p-3 lg:flex-row lg:items-center lg:justify-between"
          >
            <div class="flex flex-wrap gap-1">
              @for (option of sorts; track option.value) {
                <button
                  type="button"
                  (click)="setSort(option.value)"
                  [class]="
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ' +
                    (sort() === option.value
                      ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400'
                      : 'text-muted hover:text-heading')
                  "
                >
                  <app-icon [name]="option.icon" [size]="15" />
                  {{ t(option.labelKey) }}
                </button>
              }
            </div>
            <label class="flex items-center gap-2 text-sm text-muted">
              <app-icon name="hash" [size]="15" />
              <select
                [value]="tag()"
                (change)="setTag($any($event.target).value)"
                class="focus-ring min-w-0 rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body"
              >
                <option value="all">{{ t('category.allTags') }}</option>
                @for (item of tags(); track item) {
                  <option [value]="item" [selected]="tag() === item">{{ item }}</option>
                }
              </select>
            </label>
          </div>

          @if (paged().length === 0) {
            <app-empty-state
              icon="message-square"
              [title]="t('category.emptyTitle')"
              [description]="t('category.emptyDesc')"
            >
              <button
                type="button"
                (click)="clearFilters()"
                class="rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body"
              >
                {{ t('common.clearFilters') }}
              </button>
            </app-empty-state>
          } @else {
            <div class="space-y-3">
              @for (topic of paged(); track topic.id) {
                <app-topic-card [topic]="topic" [showCategory]="false" />
              }
            </div>
            <div class="mt-8">
              <app-pagination [page]="page()" [totalPages]="totalPages()" (onChange)="page.set($event)" />
            </div>
          }
        </div>
      } @else {
        <div class="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
          <app-empty-state
            icon="folder"
            [title]="t('category.notFoundTitle')"
            [description]="t('category.notFoundDesc')"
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
export class CategoryPageComponent {
  private route = inject(ActivatedRoute);
  private forum = inject(ForumService);
  private transloco = inject(TranslocoService);

  protected sorts = SORTS;

  readonly slug = toSignal(this.route.paramMap.pipe(map((p) => p.get('slug') ?? '')), { initialValue: '' });

  readonly sort = signal<TopicSort>('recentes');
  readonly tag = signal('all');
  readonly page = signal(1);

  readonly category = computed(() => categoryBySlug(this.forum.categories(), this.slug()));

  readonly cover = computed(() => foImage(`categoria-${this.category()?.slug ?? ''}`, 1600, 420));

  readonly moderators = computed<Member[]>(() =>
    (this.category()?.moderatorIds ?? [])
      .map((id) => memberById(this.forum.members(), id))
      .filter((m): m is Member => Boolean(m))
  );

  readonly scoped = computed(() => {
    const category = this.category();
    return category ? topicsOfCategory(this.forum.topics(), category.id) : [];
  });

  readonly tags = computed(() => allTags(this.scoped()));

  readonly rows = computed(() => {
    const tag = this.tag();
    const filtered = tag === 'all' ? this.scoped() : this.scoped().filter((topic) => topic.tags.includes(tag));
    return sortTopics(filtered, this.sort());
  });

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.rows().length / PAGE_SIZE)));

  readonly paged = computed(() => {
    const page = this.page();
    return this.rows().slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  });

  readonly crumbs = computed<Crumb[]>(() => [
    { label: this.transloco.translate('nav.home'), href: '/', icon: 'grid' },
    { label: this.category()?.name ?? '' },
  ]);

  // selectTranslate espera o JSON carregar — translate() puro devolveria a chave crua.
  private notFoundTitle = toSignal(this.transloco.selectTranslate('category.notFoundTitle'), {
    initialValue: '',
  });

  constructor() {
    // A troca de slug reinicia a paginação, como no React.
    effect(() => {
      this.slug();
      this.page.set(1);
    });
    effect(() => setLiteralTitle(this.category()?.name ?? this.notFoundTitle()));
  }

  setSort(value: TopicSort) {
    this.sort.set(value);
    this.page.set(1);
  }

  setTag(value: string) {
    this.tag.set(value);
    this.page.set(1);
  }

  clearFilters() {
    this.tag.set('all');
    this.sort.set('recentes');
    this.page.set(1);
  }
}
