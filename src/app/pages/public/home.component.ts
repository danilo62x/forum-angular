import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '../../core/page-title';
import { ForumService } from '../../core/services/forum.service';
import {
  latestTopics,
  repliesOfTopic,
  topMembers,
  trendingTopics,
  unansweredTopics,
  visibleTopics,
} from '../../core/data/query';
import { formatNumber } from '../../lib/format';
import { IconComponent } from '../../components/ui/icon-base.component';
import { EmptyStateComponent } from '../../components/ui/empty-state.component';
import { CategoryCardComponent } from '../../components/fo/category-card.component';
import { TopicCardComponent } from '../../components/fo/topic-card.component';
import { MemberCardComponent } from '../../components/fo/member-card.component';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [
    RouterLink,
    FormsModule,
    TranslocoModule,
    IconComponent,
    EmptyStateComponent,
    CategoryCardComponent,
    TopicCardComponent,
    MemberCardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <!-- Hero com a busca em destaque -->
      <section
        class="relative overflow-hidden border-b border-themed bg-gradient-to-br from-brand-50 via-white to-brand-100 dark:from-gray-900 dark:via-gray-dark dark:to-gray-900"
      >
        <div class="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-brand-200/40 blur-3xl dark:bg-brand-500/10"></div>
        <div class="relative mx-auto max-w-4xl px-4 py-14 text-center sm:px-6 md:py-20 lg:px-8">
          <span
            class="inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1 text-xs font-medium text-brand-600 shadow-theme-xs dark:bg-white/10 dark:text-brand-400"
          >
            <app-icon name="sparkles" [size]="13" />
            {{ t('home.badge') }}
          </span>
          <h1 class="mt-5 text-3xl font-bold text-heading sm:text-title-md">{{ t('home.title') }}</h1>
          <p class="mx-auto mt-4 max-w-2xl text-sm text-muted sm:text-base">{{ t('home.subtitle') }}</p>

          <form (ngSubmit)="submit()" class="mx-auto mt-8 flex w-full max-w-2xl flex-col gap-2 sm:flex-row">
            <div class="relative min-w-0 flex-1">
              <span class="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted">
                <app-icon name="search" [size]="18" />
              </span>
              <input
                [ngModel]="term()"
                (ngModelChange)="term.set($event)"
                name="q"
                [placeholder]="t('home.searchPlaceholder')"
                class="focus-ring surface-card h-12 w-full rounded-xl border pr-4 pl-11 text-sm text-body shadow-theme-xs placeholder:text-muted"
              />
            </div>
            <button
              type="submit"
              class="flex h-12 shrink-0 items-center justify-center rounded-xl bg-brand-500 px-6 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              {{ t('common.search') }}
            </button>
          </form>

          <div class="mt-8 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
            @for (s of stats(); track s.labelKey) {
              <div class="flex items-center gap-2 text-sm text-muted">
                <app-icon [name]="s.icon" [size]="16" class="text-brand-500" />
                <span class="font-semibold text-heading">{{ num(s.value) }}</span>
                {{ t(s.labelKey) }}
              </div>
            }
          </div>
        </div>
      </section>

      <div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <!-- Categorias -->
        <section>
          <div class="flex flex-wrap items-end justify-between gap-3">
            <div class="min-w-0">
              <h2 class="text-xl font-bold text-heading">{{ t('home.categoriesTitle') }}</h2>
              <p class="mt-1 text-sm text-muted">{{ t('home.categoriesDesc') }}</p>
            </div>
          </div>
          <div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            @for (category of forum.categories(); track category.id) {
              <app-category-card [category]="category" [replyCount]="replyCountOf(category.id)" />
            }
          </div>
        </section>

        <div class="mt-12 grid gap-8 lg:grid-cols-3">
          <div class="min-w-0 lg:col-span-2">
            <!-- Em alta -->
            <section>
              <div class="flex items-center gap-2">
                <app-icon name="flame" [size]="18" class="text-error-500" />
                <h2 class="text-xl font-bold text-heading">{{ t('home.trendingTitle') }}</h2>
              </div>
              <p class="mt-1 text-sm text-muted">{{ t('home.trendingDesc') }}</p>
              <div class="mt-5 space-y-3">
                @if (trending().length === 0) {
                  <app-empty-state icon="flame" [title]="t('home.emptyTrending')" />
                } @else {
                  @for (topic of trending(); track topic.id) {
                    <app-topic-card [topic]="topic" />
                  }
                }
              </div>
            </section>

            <!-- Últimos tópicos -->
            <section class="mt-10">
              <div class="flex flex-wrap items-end justify-between gap-3">
                <h2 class="text-xl font-bold text-heading">{{ t('home.latestTitle') }}</h2>
                <a routerLink="/busca" class="text-sm font-medium text-brand-500 hover:text-brand-600">
                  {{ t('common.viewAll') }} →
                </a>
              </div>
              <div class="mt-5 space-y-3">
                @for (topic of latest(); track topic.id) {
                  <app-topic-card [topic]="topic" />
                }
              </div>
            </section>
          </div>

          <aside class="min-w-0 space-y-8">
            <section class="surface-card rounded-2xl border p-5">
              <h2 class="text-base font-semibold text-heading">{{ t('home.unansweredTitle') }}</h2>
              <p class="mt-1 text-xs text-muted">{{ t('home.unansweredDesc') }}</p>
              <div class="mt-4 space-y-3">
                @if (unanswered().length === 0) {
                  <p class="text-sm text-muted">{{ t('home.emptyUnanswered') }}</p>
                } @else {
                  @for (topic of unanswered(); track topic.id) {
                    <a
                      [routerLink]="'/topico/' + topic.slug"
                      class="block rounded-lg px-2 py-2 transition hover:bg-gray-50 dark:hover:bg-white/5"
                    >
                      <p class="line-clamp-2 text-sm font-medium text-heading">{{ topic.title }}</p>
                      <p class="mt-1 text-xs text-muted">{{ tagsOf(topic.tags) }}</p>
                    </a>
                  }
                }
              </div>
            </section>

            <section>
              <h2 class="text-base font-semibold text-heading">{{ t('home.membersTitle') }}</h2>
              <p class="mt-1 text-xs text-muted">{{ t('home.membersDesc') }}</p>
              <div class="mt-4 grid grid-cols-2 gap-3">
                @for (member of featured(); track member.id) {
                  <app-member-card [member]="member" />
                }
              </div>
            </section>

            <section class="rounded-2xl bg-brand-500 p-6 text-white">
              <app-icon name="megaphone" [size]="24" />
              <h2 class="mt-3 text-lg font-semibold">{{ t('home.ctaTitle') }}</h2>
              <p class="mt-1 text-sm text-white/80">{{ t('home.ctaDesc') }}</p>
              <a
                routerLink="/regras"
                class="mt-4 inline-flex h-10 items-center rounded-lg bg-white px-4 text-sm font-medium text-brand-600 transition hover:bg-brand-50"
              >
                {{ t('home.ctaButton') }}
              </a>
            </section>
          </aside>
        </div>
      </div>
    </ng-container>
  `,
})
export class HomePageComponent {
  forum = inject(ForumService);
  private router = inject(Router);
  private transloco = inject(TranslocoService);
  private lang = signal(this.transloco.getActiveLang());

  readonly term = signal('');

  constructor() {
    usePageTitle();
    this.transloco.langChanges$.subscribe((l) => this.lang.set(l));
  }

  readonly open = computed(() => visibleTopics(this.forum.topics()));
  readonly trending = computed(() => trendingTopics(this.forum.topics(), 5));
  readonly latest = computed(() => latestTopics(this.forum.topics(), 6));
  readonly unanswered = computed(() => unansweredTopics(this.forum.topics(), 4));
  readonly featured = computed(() => topMembers(this.forum.members(), 4));

  readonly stats = computed(() => [
    { icon: 'message-square', labelKey: 'home.statTopics', value: this.open().length },
    {
      icon: 'message-circle',
      labelKey: 'home.statReplies',
      value: this.forum.replies().filter((r) => !r.hidden).length,
    },
    { icon: 'users', labelKey: 'home.statMembers', value: this.forum.members().filter((m) => !m.banned).length },
  ]);

  replyCountOf(categoryId: number): number {
    return this.open()
      .filter((topic) => topic.categoryId === categoryId)
      .reduce((sum, topic) => sum + repliesOfTopic(this.forum.replies(), topic.id).length, 0);
  }

  tagsOf(tags: string[]): string {
    return tags.map((tag) => `#${tag}`).join(' ');
  }

  num(value: number): string {
    return formatNumber(value, this.lang());
  }

  submit() {
    const term = this.term().trim();
    if (term) this.router.navigate(['/busca'], { queryParams: { q: term } });
    else this.router.navigate(['/busca']);
  }
}
