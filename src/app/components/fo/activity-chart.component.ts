import { ChangeDetectionStrategy, Component, Input, computed, inject, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import type { ApexOptions } from 'apexcharts';
import { ApexChartComponent } from '../ui/apex-chart.component';
import type { SeriesPoint } from '../../core/data/types';

/** Atividade por dia: tópicos abertos e respostas publicadas. */
@Component({
  selector: 'app-activity-chart',
  standalone: true,
  imports: [ApexChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-apex-chart type="area" [series]="series()" [options]="options()" [height]="height" />`,
})
export class ActivityChartComponent {
  private transloco = inject(TranslocoService);
  private lang = signal(this.transloco.getActiveLang());

  @Input({ required: true }) set topics(v: SeriesPoint[]) {
    this._topics.set(v ?? []);
  }
  private _topics = signal<SeriesPoint[]>([]);

  @Input({ required: true }) set replies(v: SeriesPoint[]) {
    this._replies.set(v ?? []);
  }
  private _replies = signal<SeriesPoint[]>([]);

  @Input() height = 300;

  constructor() {
    this.transloco.langChanges$.subscribe((l) => this.lang.set(l));
  }

  readonly options = computed<ApexOptions>(() => ({
    chart: { stacked: false, toolbar: { show: false } },
    xaxis: {
      categories: this._topics().map((p) => p.label),
      axisBorder: { show: false },
      axisTicks: { show: false },
    },
    yaxis: { labels: { formatter: (v: number) => String(Math.round(v)) } },
    fill: { type: 'gradient', gradient: { opacityFrom: 0.35, opacityTo: 0.02, shadeIntensity: 1 } },
    stroke: { curve: 'smooth', width: 2 },
    legend: { position: 'top', horizontalAlign: 'right' },
    colors: ['#465fff', '#12b76a'],
  }));

  readonly series = computed(() => {
    this.lang();
    return [
      { name: this.transloco.translate('dashboard.chartTopics'), data: this._topics().map((p) => p.value) },
      { name: this.transloco.translate('dashboard.chartReplies'), data: this._replies().map((p) => p.value) },
    ];
  });
}

/** Atividade do membro por mês, no perfil público. */
@Component({
  selector: 'app-member-activity-chart',
  standalone: true,
  imports: [ApexChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-apex-chart type="bar" [series]="series()" [options]="options()" [height]="height" />`,
})
export class MemberActivityChartComponent {
  private transloco = inject(TranslocoService);
  private lang = signal(this.transloco.getActiveLang());

  @Input({ required: true }) set data(v: SeriesPoint[]) {
    this._data.set(v ?? []);
  }
  private _data = signal<SeriesPoint[]>([]);

  @Input() height = 220;

  constructor() {
    this.transloco.langChanges$.subscribe((l) => this.lang.set(l));
  }

  readonly options = computed<ApexOptions>(() => ({
    chart: { toolbar: { show: false } },
    xaxis: {
      categories: this._data().map((p) => p.label),
      axisBorder: { show: false },
      axisTicks: { show: false },
    },
    yaxis: { labels: { formatter: (v: number) => String(Math.round(v)) } },
    plotOptions: { bar: { borderRadius: 4, columnWidth: '45%' } },
    colors: ['#465fff'],
    legend: { show: false },
  }));

  readonly series = computed(() => {
    this.lang();
    return [{ name: this.transloco.translate('member.activity'), data: this._data().map((p) => p.value) }];
  });
}
