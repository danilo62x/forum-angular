import { ChangeDetectionStrategy, Component, Input, computed, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '../ui/icon-base.component';

const ICONS: Record<string, string> = {
  equipe: 'shield-check',
  veterano: 'clock',
  'primeiro-topico': 'message-square',
  'dez-respostas': 'message-circle',
  'cinquenta-respostas': 'layers',
  'melhor-resposta': 'check-circle',
  'cem-reputacao': 'star',
  'quinhentos-reputacao': 'award',
};

/** Distintivo do membro — a lista vem sempre calculada, nunca escrita à mão. */
@Component({
  selector: 'app-badge-pill',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      *transloco="let t"
      [class]="
        'inline-flex items-center gap-1.5 rounded-full bg-brand-50 font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-400 ' +
        pad()
      "
      [title]="t('badges.' + name + '.desc')"
    >
      <app-icon [name]="iconName()" [size]="iconSize()" [strokeWidth]="2.2" />
      {{ t('badges.' + name + '.label') }}
    </span>
  `,
})
export class BadgePillComponent {
  /** Chave derivada dos limiares, calculada no store. */
  @Input({ required: true }) name!: string;
  @Input() set size(v: 'sm' | 'md') {
    this._size.set(v);
  }
  private _size = signal<'sm' | 'md'>('md');

  readonly pad = computed(() =>
    this._size() === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
  );
  readonly iconSize = computed(() => (this._size() === 'sm' ? 11 : 13));
  readonly iconName = computed(() => ICONS[this.name] ?? 'award');
}
