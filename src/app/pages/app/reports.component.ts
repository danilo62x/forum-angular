import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '../../core/page-title';
import { ForumService } from '../../core/services/forum.service';
import { UiService } from '../../core/services/ui.service';
import { reportRows, reportsByReason } from '../../core/data/query';
import type { ReportReason } from '../../core/data/types';
import { PageHeaderComponent } from '../../components/app/page-header.component';
import { EmptyStateComponent } from '../../components/ui/empty-state.component';
import { IconComponent } from '../../components/ui/icon-base.component';
import { ReportRowComponent } from '../../components/fo/report-row.component';
import type { Crumb } from '../../components/ui/breadcrumb.component';

const REASONS: ReportReason[] = ['spam', 'ofensa', 'fora-do-tema', 'duplicado'];

@Component({
  selector: 'app-reports-page',
  standalone: true,
  imports: [TranslocoModule, PageHeaderComponent, EmptyStateComponent, IconComponent, ReportRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header
        [title]="t('reports.title')"
        [subtitle]="t('reports.subtitle')"
        [crumbs]="crumbs()"
        [hasAction]="false"
      />

      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        @for (counter of counters(); track counter.reason) {
          <button
            type="button"
            (click)="toggleReason(counter.reason)"
            [class]="
              'surface-card rounded-2xl border p-5 text-left transition ' +
              (reason() === counter.reason ? 'border-brand-400 ring-1 ring-brand-300' : 'hover:border-brand-300')
            "
          >
            <p class="text-xs text-muted">{{ t('reason.' + counter.reason) }}</p>
            <p class="mt-2 text-2xl font-bold text-heading">{{ counter.value }}</p>
          </button>
        }
      </div>

      <div class="surface-card mt-6 flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center">
        <div class="flex flex-wrap gap-1">
          <button
            type="button"
            (click)="showHistory.set(false)"
            [class]="
              'rounded-lg px-3 py-2 text-sm font-medium transition ' +
              (!showHistory() ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400' : 'text-muted')
            "
          >
            {{ t('reports.tabQueue', { count: openCount() }) }}
          </button>
          <button
            type="button"
            (click)="showHistory.set(true)"
            [class]="
              'rounded-lg px-3 py-2 text-sm font-medium transition ' +
              (showHistory() ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400' : 'text-muted')
            "
          >
            {{ t('reports.tabHistory') }}
          </button>
        </div>

        <label class="flex min-w-0 items-center gap-2 text-sm text-muted sm:ml-auto">
          <app-icon name="filter" [size]="15" />
          <select
            [value]="reason()"
            (change)="reason.set($any($event.target).value)"
            class="focus-ring min-w-0 rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body"
          >
            <option value="all">{{ t('reports.allReasons') }}</option>
            @for (item of reasons; track item) {
              <option [value]="item" [selected]="reason() === item">{{ t('reason.' + item) }}</option>
            }
          </select>
        </label>
      </div>

      <div class="mt-5 space-y-3">
        @if (rows().length === 0) {
          <app-empty-state
            icon="shield-check"
            [title]="showHistory() ? t('reports.emptyHistoryTitle') : t('reports.emptyQueueTitle')"
            [description]="showHistory() ? t('reports.emptyHistoryDesc') : t('reports.emptyQueueDesc')"
          />
        } @else {
          @for (row of rows(); track row.report.id) {
            <app-report-row
              [row]="row"
              (resolve)="onResolve($event)"
              (dismiss)="onDismiss($event)"
              (reopen)="onReopen($event)"
            />
          }
        }
      </div>
    </ng-container>
  `,
})
export class ReportsPageComponent {
  private forum = inject(ForumService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);

  protected reasons = REASONS;

  readonly reason = signal<ReportReason | 'all'>('all');
  readonly showHistory = signal(false);

  constructor() {
    usePageTitle('appNav.reports');
  }

  readonly counters = computed(() => reportsByReason(this.forum.reports()));

  readonly rows = computed(() => {
    const scoped = this.forum.reports().filter((r) => r.resolved === this.showHistory());
    const reason = this.reason();
    const filtered = reason === 'all' ? scoped : scoped.filter((r) => r.reason === reason);
    return reportRows(filtered, this.forum.topics(), this.forum.replies(), this.forum.members());
  });

  readonly openCount = computed(() => this.forum.reports().filter((r) => !r.resolved).length);

  readonly crumbs = computed<Crumb[]>(() => [
    { label: this.transloco.translate('appNav.dashboard'), href: '/app' },
    { label: this.transloco.translate('appNav.reports') },
  ]);

  toggleReason(reason: string) {
    this.reason.set(this.reason() === reason ? 'all' : (reason as ReportReason));
  }

  onResolve(id: number) {
    this.forum.resolveReport(id);
    this.ui.notifySuccess(this.transloco.translate('reports.resolvedToast'));
  }

  onDismiss(id: number) {
    this.forum.dismissReport(id);
    this.ui.notifySuccess(this.transloco.translate('reports.dismissedToast'));
  }

  onReopen(id: number) {
    this.forum.reopenReport(id);
    this.ui.notifySuccess(this.transloco.translate('reports.reopenedToast'));
  }
}
