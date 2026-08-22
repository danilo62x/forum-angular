import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { TranslocoModule } from '@jsverse/transloco';
import { usePageTitle } from '../../core/page-title';
import { ForumService } from '../../core/services/forum.service';
import { allTags, searchForum, visibleTopics } from '../../core/data/query';
import { EmptyStateComponent } from '../../components/ui/empty-state.component';
import { IconComponent } from '../../components/ui/icon-base.component';
import { SwitchToggleComponent } from '../../components/ui/switch-toggle.component';
import { SearchHitRowComponent } from '../../components/fo/search-hit-row.component';

@Component({
  selector: 'app-search-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoModule,
    EmptyStateComponent,
    IconComponent,
    SwitchToggleComponent,
    SearchHitRowComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8" *transloco="let t">
      <h1 class="text-2xl font-bold text-heading">{{ t('search.title') }}</h1>
      <p class="mt-1 text-sm text-muted">{{ t('search.subtitle') }}</p>

      <form class="mt-6 flex flex-col gap-2 sm:flex-row" (ngSubmit)="update('q', term().trim())">
        <div class="relative min-w-0 flex-1">
          <span class="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted">
            <app-icon name="search" [size]="18" />
          </span>
          <input
            [ngModel]="term()"
            (ngModelChange)="term.set($event)"
            name="q"
            [placeholder]="t('search.placeholder')"
            class="focus-ring surface-card h-12 w-full rounded-xl border pr-4 pl-11 text-sm text-body placeholder:text-muted"
          />
        </div>
        <button
          type="submit"
          class="flex h-12 shrink-0 items-center justify-center rounded-xl bg-brand-500 px-6 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          {{ t('common.search') }}
        </button>
      </form>

      <div class="surface-card mt-4 flex flex-col gap-3 rounded-xl border p-4 lg:flex-row lg:items-center">
        <label class="flex min-w-0 items-center gap-2 text-sm text-muted">
          <span class="whitespace-nowrap">{{ t('search.category') }}</span>
          <select
            [value]="categoryId()"
            (change)="update('categoria', $any($event.target).value)"
            class="focus-ring min-w-0 rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body"
          >
            <option value="all">{{ t('common.all') }}</option>
            @for (c of forum.categories(); track c.id) {
              <option [value]="c.id" [selected]="categoryId() === c.id + ''">{{ c.name }}</option>
            }
          </select>
        </label>

        <label class="flex min-w-0 items-center gap-2 text-sm text-muted">
          <span class="whitespace-nowrap">{{ t('search.tag') }}</span>
          <select
            [value]="tag()"
            (change)="update('tag', $any($event.target).value)"
            class="focus-ring min-w-0 rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body"
          >
            <option value="all">{{ t('common.all') }}</option>
            @for (item of tags(); track item) {
              <option [value]="item" [selected]="tag() === item">{{ item }}</option>
            }
          </select>
        </label>

        <label class="flex items-center gap-2 text-sm text-muted">
          <app-switch-toggle
            [checked]="unansweredOnly()"
            (changed)="update('sem-resposta', $event ? '1' : null)"
            size="sm"
          />
          {{ t('search.onlyUnanswered') }}
        </label>

        @if (hasFilters()) {
          <button
            type="button"
            (click)="clearFilters()"
            class="text-sm font-medium text-brand-500 hover:text-brand-600 lg:ml-auto"
          >
            {{ t('common.clearFilters') }}
          </button>
        }
      </div>

      <p class="mt-5 text-sm text-muted">{{ t('search.results', { count: hits().length }) }}</p>

      <div class="mt-4 space-y-3">
        @if (hits().length === 0) {
          <app-empty-state icon="search" [title]="t('search.emptyTitle')" [description]="t('search.emptyDesc')" />
        } @else {
          @for (hit of hits(); track hit.topic.id + '-' + (hit.reply?.id ?? 0)) {
            <app-search-hit-row [hit]="hit" />
          }
        }
      </div>
    </div>
  `,
})
export class SearchPageComponent {
  forum = inject(ForumService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  private params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  readonly term = signal(this.route.snapshot.queryParamMap.get('q') ?? '');

  readonly q = computed(() => this.params().get('q') ?? '');
  readonly categoryId = computed(() => this.params().get('categoria') ?? 'all');
  readonly tag = computed(() => this.params().get('tag') ?? 'all');
  readonly unansweredOnly = computed(() => this.params().get('sem-resposta') === '1');

  readonly tags = computed(() => allTags(visibleTopics(this.forum.topics())));

  readonly hits = computed(() =>
    searchForum(this.forum.topics(), this.forum.replies(), this.q(), {
      categoryId: this.categoryId() === 'all' ? 'all' : Number(this.categoryId()),
      tag: this.tag(),
      onlyUnanswered: this.unansweredOnly(),
    })
  );

  readonly hasFilters = computed(
    () => this.categoryId() !== 'all' || this.tag() !== 'all' || this.unansweredOnly()
  );

  constructor() {
    usePageTitle('search.title');
    // O campo acompanha o `?q=` da URL, como no React.
    effect(() => this.term.set(this.params().get('q') ?? ''));
  }

  private currentParams(): Record<string, string> {
    const map = this.params();
    const out: Record<string, string> = {};
    for (const key of map.keys) {
      const value = map.get(key);
      if (value !== null) out[key] = value;
    }
    return out;
  }

  update(key: string, value: string | null) {
    const next = this.currentParams();
    if (!value || value === 'all' || value === '') delete next[key];
    else next[key] = value;
    this.router.navigate([], { relativeTo: this.route, queryParams: next, replaceUrl: true });
  }

  clearFilters() {
    const q = this.params().get('q');
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: q ? { q } : {},
      replaceUrl: true,
    });
  }
}
