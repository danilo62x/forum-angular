import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IconComponent } from './icon-base.component';

/** Toolbar with a search input plus arbitrary filter controls (selects, etc.). */
@Component({
  selector: 'app-filter-bar',
  standalone: true,
  imports: [FormsModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="surface-card mb-5 flex flex-col gap-3 rounded-xl border p-4 lg:flex-row lg:items-center">
      @if (searchable) {
        <div class="relative w-full lg:max-w-xs">
          <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
            <app-icon name="search" [size]="16" />
          </span>
          <input
            [ngModel]="search"
            (ngModelChange)="searchChange.emit($event)"
            [placeholder]="searchPlaceholder"
            class="focus-ring w-full rounded-lg border border-themed bg-transparent py-2 pr-3 pl-9 text-sm text-body"
          />
        </div>
      }
      <div class="flex flex-wrap items-center gap-3"><ng-content /></div>
      <div class="lg:ml-auto"><ng-content select="[filterAction]" /></div>
    </div>
  `,
})
export class FilterBarComponent {
  @Input() search = '';
  @Input() searchable = true;
  @Input() searchPlaceholder = '';
  @Output() searchChange = new EventEmitter<string>();
}

/** Select rotulado usado dentro do FilterBar. */
@Component({
  selector: 'app-filter-select',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="flex items-center gap-2 text-sm text-muted">
      @if (label) {
        <span class="whitespace-nowrap">{{ label }}</span>
      }
      <select
        #sel
        [value]="value"
        (change)="valueChange.emit($any($event.target).value)"
        class="focus-ring rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body"
      >
        <ng-content />
      </select>
    </label>
  `,
})
export class FilterSelectComponent implements AfterViewInit, OnChanges {
  @Input() value = '';
  @Input() label?: string;
  @Output() valueChange = new EventEmitter<string>();

  @ViewChild('sel') private sel?: ElementRef<HTMLSelectElement>;

  // As <option> chegam por projeção de conteúdo, então já existem depois da
  // primeira renderização — reaplicar o valor evita o select cair na 1ª opção.
  ngAfterViewInit() {
    this.sync();
  }

  ngOnChanges() {
    queueMicrotask(() => this.sync());
  }

  private sync() {
    const el = this.sel?.nativeElement;
    if (el && el.value !== this.value) el.value = this.value;
  }
}
