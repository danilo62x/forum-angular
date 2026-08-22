import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  computed,
  signal,
} from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '../ui/icon-base.component';
import type { VoteDirection } from '../../core/data/types';

/**
 * Voto tri-estado: clicar de novo desfaz, clicar no oposto troca. O contador
 * mostrado é sempre o score derivado, nunca um número que só sobe.
 */
@Component({
  selector: 'app-vote-control',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      *transloco="let t"
      [class]="'flex shrink-0 items-center gap-1.5 ' + (_orientation() === 'vertical' ? 'flex-col' : 'flex-row')"
    >
      <button
        type="button"
        [disabled]="disabled"
        (click)="voted.emit('up')"
        [attr.aria-pressed]="vote === 'up'"
        [attr.aria-label]="t('topic.upvote')"
        [title]="t('topic.upvote')"
        [class]="buttonClass('up')"
      >
        <app-icon name="chevron-up" [size]="iconSize()" [strokeWidth]="2.4" />
      </button>
      <span [class]="'text-sm font-semibold tabular-nums ' + scoreClass()">{{ score }}</span>
      <button
        type="button"
        [disabled]="disabled"
        (click)="voted.emit('down')"
        [attr.aria-pressed]="vote === 'down'"
        [attr.aria-label]="t('topic.downvote')"
        [title]="t('topic.downvote')"
        [class]="buttonClass('down')"
      >
        <app-icon name="chevron-down" [size]="iconSize()" [strokeWidth]="2.4" />
      </button>
    </div>
  `,
})
export class VoteControlComponent {
  /** Já vem calculado: `upvotes - downvotes`. */
  @Input({ required: true }) score = 0;
  @Input() vote: VoteDirection | null = null;
  @Input() set orientation(v: 'vertical' | 'horizontal') {
    this._orientation.set(v);
  }
  _orientation = signal<'vertical' | 'horizontal'>('vertical');
  @Input() set size(v: 'sm' | 'md') {
    this._size.set(v);
  }
  private _size = signal<'sm' | 'md'>('md');
  @Input() disabled = false;

  @Output() voted = new EventEmitter<VoteDirection>();

  readonly box = computed(() => (this._size() === 'sm' ? 'h-7 w-7' : 'h-8 w-8'));
  readonly iconSize = computed(() => (this._size() === 'sm' ? 14 : 16));

  buttonClass(direction: VoteDirection) {
    const active = this.vote === direction;
    const activeClass =
      direction === 'up'
        ? 'border-success-500 bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-500'
        : 'border-error-500 bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500';
    return (
      `flex ${this.box()} items-center justify-center rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-40 ` +
      (active ? activeClass : 'border-themed text-muted hover:text-brand-500')
    );
  }

  scoreClass() {
    if (this.vote === 'up') return 'text-success-600 dark:text-success-500';
    if (this.vote === 'down') return 'text-error-600 dark:text-error-500';
    return 'text-heading';
  }
}
