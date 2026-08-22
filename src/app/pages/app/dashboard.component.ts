import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { usePageTitle } from '../../core/page-title';
import { ForumService } from '../../core/services/forum.service';
import {
  activityByDay,
  categoryById,
  memberById,
  newMembers,
  openReports,
  reportRows,
  repliesToday,
  score,
  trendingTopics,
  unansweredTopics,
  visibleTopics,
} from '../../core/data/query';
import { relativeParts } from '../../lib/format';
import type { Report, ReportRowData, Topic } from '../../core/data/types';
import { PageHeaderComponent } from '../../components/app/page-header.component';
import { StatsCardComponent } from '../../components/ui/stats-card.component';
import { EmptyStateComponent } from '../../components/ui/empty-state.component';
import { IconComponent } from '../../components/ui/icon-base.component';
import { AvatarComponent } from '../../components/ui/avatar.component';
import { ActivityChartComponent } from '../../components/fo/activity-chart.component';
import { ReasonPillComponent } from '../../components/fo/status-pill.component';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    StatsCardComponent,
    EmptyStateComponent,
    IconComponent,
    AvatarComponent,
    ActivityChartComponent,
    ReasonPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header [title]="t('dashboard.title')" [subtitle]="t('dashboard.subtitle')">
        <a
          routerLink="/app/denuncias"
          class="flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="flag" [size]="16" />
          {{ t('dashboard.openQueue') }}
        </a>
      </app-page-header>

      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        @for (kpi of kpis(); track kpi.titleKey) {
          <app-stats-card [title]="t(kpi.titleKey)" [value]="kpi.value" [icon]="kpi.icon" [accent]="kpi.accent" />
        }
      </div>

      <div class="mt-6 grid gap-6 xl:grid-cols-3">
        <section class="surface-card min-w-0 rounded-2xl border p-5 xl:col-span-2">
          <h2 class="text-base font-semibold text-heading">{{ t('dashboard.chartTitle') }}</h2>
          <p class="mt-1 text-xs text-muted">{{ t('dashboard.chartDesc') }}</p>
          <div class="mt-4 -mx-2 overflow-x-auto">
            <div class="min-w-[420px] px-2">
              <app-activity-chart [topics]="series().topics" [replies]="series().replies" />
            </div>
          </div>
        </section>

        <section class="surface-card min-w-0 rounded-2xl border p-5">
          <div class="flex items-center gap-2">
            <app-icon name="flame" [size]="16" class="text-error-500" />
            <h2 class="text-base font-semibold text-heading">{{ t('dashboard.trendingTitle') }}</h2>
          </div>
          <ul class="mt-4 space-y-3">
            @for (topic of trending(); track topic.id) {
              <li>
                <a
                  [routerLink]="'/app/topicos/' + topic.id"
                  class="block rounded-lg px-2 py-2 transition hover:bg-gray-50 dark:hover:bg-white/5"
                >
                  <p class="line-clamp-2 text-sm font-medium text-heading">{{ topic.title }}</p>
                  <p class="mt-1 text-xs text-muted">
                    {{ categoryNameOf(topic) }} · {{ t('topic.score') }} {{ scoreOf(topic) }} ·
                    {{ t('topic.replies', { count: topic.replyCount }) }}
                  </p>
                </a>
              </li>
            }
          </ul>
        </section>
      </div>

      <div class="mt-6 grid gap-6 xl:grid-cols-2">
        <section class="surface-card min-w-0 rounded-2xl border p-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-base font-semibold text-heading">{{ t('dashboard.unansweredTitle') }}</h2>
            <a routerLink="/app/topicos" class="text-sm font-medium text-brand-500 hover:text-brand-600">
              {{ t('common.viewAll') }}
            </a>
          </div>
          @if (unanswered().length === 0) {
            <app-empty-state icon="check-circle" [title]="t('dashboard.noUnanswered')" />
          } @else {
            <ul class="mt-4 divide-y divide-themed">
              @for (topic of unanswered(); track topic.id) {
                <li class="py-3 first:pt-0 last:pb-0">
                  <a [routerLink]="'/app/topicos/' + topic.id" class="flex items-start gap-3">
                    @if (authorOf(topic); as author) {
                      <app-avatar [src]="author.avatar" [name]="author.name" size="xs" />
                    }
                    <div class="min-w-0 flex-1">
                      <p class="line-clamp-2 text-sm font-medium text-heading">{{ topic.title }}</p>
                      <p class="mt-0.5 text-xs text-muted">
                        {{ authorOf(topic)?.name }} ·
                        {{ t('time.' + whenOf(topic.at).unit, { count: whenOf(topic.at).count }) }}
                      </p>
                    </div>
                    <app-icon name="chevron-right" [size]="16" class="mt-1 shrink-0 text-gray-400" />
                  </a>
                </li>
              }
            </ul>
          }
        </section>

        <section class="surface-card min-w-0 rounded-2xl border p-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-base font-semibold text-heading">{{ t('dashboard.reportsTitle') }}</h2>
            <a routerLink="/app/denuncias" class="text-sm font-medium text-brand-500 hover:text-brand-600">
              {{ t('common.viewAll') }}
            </a>
          </div>
          @if (recentReports().length === 0) {
            <app-empty-state icon="shield-check" [title]="t('dashboard.noReports')" />
          } @else {
            <ul class="mt-4 divide-y divide-themed">
              @for (row of recentReports(); track row.report.id) {
                <li class="py-3 first:pt-0 last:pb-0">
                  <a [routerLink]="hrefOf(row)" [fragment]="fragmentOf(row)" class="flex items-start gap-3">
                    <div class="min-w-0 flex-1">
                      <div class="flex flex-wrap items-center gap-2">
                        <app-reason-pill [reason]="row.report.reason" />
                        <span class="text-xs text-muted">
                          {{ t('time.' + whenOf(row.report.at).unit, { count: whenOf(row.report.at).count }) }}
                        </span>
                      </div>
                      <p class="mt-1 line-clamp-1 text-sm font-medium text-heading">
                        {{ row.topic ? row.topic.title : t('reports.targetGone') }}
                      </p>
                      <p class="mt-0.5 line-clamp-1 text-xs text-muted">
                        {{ t('reports.reportedBy', { name: row.reporter?.name ?? '—' }) }}
                      </p>
                    </div>
                    <app-icon name="chevron-right" [size]="16" class="mt-1 shrink-0 text-gray-400" />
                  </a>
                </li>
              }
            </ul>
          }
        </section>
      </div>
    </ng-container>
  `,
})
export class DashboardPageComponent {
  private forum = inject(ForumService);

  constructor() {
    usePageTitle('appNav.dashboard');
  }

  readonly open = computed(() => visibleTopics(this.forum.topics()).filter((x) => x.status !== 'fechado'));
  readonly today = computed(() => repliesToday(this.forum.replies().filter((r) => !r.hidden)));
  readonly queue = computed<Report[]>(() => openReports(this.forum.reports()));
  readonly fresh = computed(() => newMembers(this.forum.members(), 30));
  readonly series = computed(() => activityByDay(this.forum.topics(), this.forum.replies(), 14));
  readonly unanswered = computed(() => unansweredTopics(this.forum.topics(), 6));
  readonly trending = computed(() => trendingTopics(this.forum.topics(), 5));
  readonly recentReports = computed(() =>
    reportRows(this.queue(), this.forum.topics(), this.forum.replies(), this.forum.members()).slice(0, 5)
  );

  readonly kpis = computed(() => [
    { titleKey: 'dashboard.kpiOpen', value: this.open().length, icon: 'message-square', accent: 'brand' as const },
    {
      titleKey: 'dashboard.kpiReplies',
      value: this.today().length,
      icon: 'message-circle',
      accent: 'success' as const,
    },
    { titleKey: 'dashboard.kpiReports', value: this.queue().length, icon: 'flag', accent: 'error' as const },
    { titleKey: 'dashboard.kpiMembers', value: this.fresh().length, icon: 'users', accent: 'info' as const },
  ]);

  categoryNameOf(topic: Topic): string {
    return categoryById(this.forum.categories(), topic.categoryId)?.name ?? '';
  }

  authorOf(topic: Topic) {
    return memberById(this.forum.members(), topic.authorId);
  }

  scoreOf(topic: Topic): number {
    return score(topic);
  }

  whenOf(iso: string) {
    return relativeParts(iso);
  }

  hrefOf(row: ReportRowData): string {
    return row.topic ? `/app/topicos/${row.topic.id}` : '/app/denuncias';
  }

  fragmentOf(row: ReportRowData): string | undefined {
    return row.topic && row.reply ? `resposta-${row.reply.id}` : undefined;
  }
}
