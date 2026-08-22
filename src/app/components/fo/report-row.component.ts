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
import { formatDateTime } from '../../lib/format';
import type { ReportRowData } from '../../core/data/types';
import { AvatarComponent } from '../ui/avatar.component';
import { IconComponent } from '../ui/icon-base.component';
import { ReasonPillComponent } from './status-pill.component';

/**
 * Linha da fila de denúncias. O link leva ao alvo — quando a denúncia é de uma
 * resposta, a página abre já rolada até a âncora dela.
 */
@Component({
  selector: 'app-report-row',
  standalone: true,
  imports: [RouterLink, TranslocoModule, AvatarComponent, IconComponent, ReasonPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t" [class]="'surface-card rounded-xl border p-4 ' + (row.report.resolved ? 'opacity-70' : '')">
      <div class="flex flex-wrap items-center gap-2">
        <app-reason-pill [reason]="row.report.reason" />
        <span
          class="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-300"
        >
          <app-icon
            [name]="row.report.targetType === 'topico' ? 'message-square' : 'corner-down-right'"
            [size]="12"
          />
          {{ t('reports.target.' + row.report.targetType) }}
        </span>
        @if (row.report.resolved) {
          <span class="inline-flex items-center gap-1 text-xs text-success-600 dark:text-success-500">
            <app-icon name="check" [size]="12" [strokeWidth]="2.4" />
            {{ t('reports.resolved') }}
          </span>
        }
        <span class="ml-auto text-xs text-muted">{{ at() }}</span>
      </div>

      <h3 class="mt-3 text-sm font-semibold text-heading">
        <a
          [routerLink]="href()"
          [fragment]="fragment()"
          class="transition hover:text-brand-600 dark:hover:text-brand-400"
        >
          {{ row.topic ? row.topic.title : t('reports.targetGone') }}
        </a>
      </h3>

      @if (excerpt()) {
        <p class="mt-1 min-w-0 text-xs break-words text-muted">{{ excerpt() }}…</p>
      }

      <div class="mt-3 flex flex-wrap items-start gap-2 rounded-lg bg-gray-50 p-3 dark:bg-white/5">
        @if (row.reporter; as reporter) {
          <app-avatar [src]="reporter.avatar" [name]="reporter.name" size="xs" />
        }
        <div class="min-w-0 flex-1">
          <p class="text-xs font-medium text-heading">
            {{ t('reports.reportedBy', { name: row.reporter?.name ?? '—' }) }}
          </p>
          <p class="mt-0.5 text-xs break-words text-muted">{{ row.report.note }}</p>
        </div>
      </div>

      <div class="mt-3 flex flex-wrap items-center gap-2">
        <a
          [routerLink]="href()"
          [fragment]="fragment()"
          class="inline-flex items-center gap-1.5 rounded-lg border border-themed px-3 py-1.5 text-xs font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
        >
          <app-icon name="eye" [size]="13" />
          {{ t('reports.openTarget') }}
        </a>
        @if (row.report.resolved) {
          <button
            type="button"
            (click)="reopen.emit(row.report.id)"
            class="inline-flex items-center gap-1.5 rounded-lg border border-themed px-3 py-1.5 text-xs font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            <app-icon name="refresh-cw" [size]="13" />
            {{ t('reports.reopen') }}
          </button>
        } @else {
          <button
            type="button"
            (click)="resolve.emit(row.report.id)"
            class="inline-flex items-center gap-1.5 rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-brand-600"
          >
            <app-icon name="shield-check" [size]="13" />
            {{ t('reports.resolve') }}
          </button>
          <button
            type="button"
            (click)="dismiss.emit(row.report.id)"
            class="inline-flex items-center gap-1.5 rounded-lg border border-themed px-3 py-1.5 text-xs font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            <app-icon name="x" [size]="13" />
            {{ t('reports.dismiss') }}
          </button>
        }
      </div>
    </div>
  `,
})
export class ReportRowComponent {
  private transloco = inject(TranslocoService);
  private lang = signal(this.transloco.getActiveLang());

  @Input({ required: true }) set row(v: ReportRowData) {
    this._row.set(v);
  }
  get row() {
    return this._row();
  }
  private _row = signal<ReportRowData>({} as ReportRowData);

  @Output() resolve = new EventEmitter<number>();
  @Output() dismiss = new EventEmitter<number>();
  @Output() reopen = new EventEmitter<number>();

  constructor() {
    this.transloco.langChanges$.subscribe((l) => this.lang.set(l));
  }

  readonly href = computed(() => {
    const row = this._row();
    return row.topic ? `/app/topicos/${row.topic.id}` : '/app/denuncias';
  });

  readonly fragment = computed(() => {
    const row = this._row();
    return row.topic && row.reply ? `resposta-${row.reply.id}` : undefined;
  });

  readonly excerpt = computed(() => {
    const row = this._row();
    return (row.reply ? row.reply.body : (row.topic?.body ?? '')).replace(/\s+/g, ' ').slice(0, 160);
  });

  at() {
    return formatDateTime(this._row().report.at, this.lang());
  }
}
