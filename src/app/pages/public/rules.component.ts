import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '../../core/page-title';
import { BreadcrumbComponent, type Crumb } from '../../components/ui/breadcrumb.component';
import { IconComponent } from '../../components/ui/icon-base.component';

const SECTIONS = [
  { key: 's1', icon: 'users' },
  { key: 's2', icon: 'message-square' },
  { key: 's3', icon: 'flag' },
  { key: 's4', icon: 'shield-check' },
  { key: 's5', icon: 'award' },
];

const FAQ = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'];

@Component({
  selector: 'app-rules-page',
  standalone: true,
  imports: [RouterLink, TranslocoModule, BreadcrumbComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8" *transloco="let t">
      <app-breadcrumb [items]="crumbs()" />

      <header class="mt-5">
        <h1 class="text-2xl font-bold text-heading sm:text-title-sm">{{ t('rules.title') }}</h1>
        <p class="mt-3 text-sm text-muted">{{ t('rules.subtitle') }}</p>
        <p class="mt-2 text-xs text-muted">{{ t('rules.updated') }}</p>
      </header>

      <div class="mt-8 space-y-5">
        @for (section of sections; track section.key; let index = $index) {
          <section class="surface-card rounded-2xl border p-5 md:p-6">
            <div class="flex items-start gap-4">
              <span
                class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15"
              >
                <app-icon [name]="section.icon" [size]="20" />
              </span>
              <div class="min-w-0">
                <h2 class="text-lg font-semibold text-heading">
                  {{ index + 1 }}. {{ t('rules.sections.' + section.key + '.title') }}
                </h2>
                <p class="mt-2 text-sm leading-relaxed text-body">{{ t('rules.sections.' + section.key + '.p1') }}</p>
                <p class="mt-2 text-sm leading-relaxed text-body">{{ t('rules.sections.' + section.key + '.p2') }}</p>
                <p class="mt-2 text-sm leading-relaxed text-body">{{ t('rules.sections.' + section.key + '.p3') }}</p>
              </div>
            </div>
          </section>
        }
      </div>

      <section class="mt-10">
        <h2 class="text-xl font-bold text-heading">{{ t('rules.faqTitle') }}</h2>
        <p class="mt-1 text-sm text-muted">{{ t('rules.faqSubtitle') }}</p>

        <div class="mt-5 space-y-2">
          @for (key of faq; track key) {
            <div class="surface-card overflow-hidden rounded-xl border">
              <button
                type="button"
                (click)="toggle(key)"
                [attr.aria-expanded]="open() === key"
                class="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
              >
                <span class="min-w-0 text-sm font-medium text-heading">{{ t('rules.faq.' + key + '.q') }}</span>
                <app-icon
                  name="chevron-down"
                  [size]="18"
                  [class]="'shrink-0 text-muted transition-transform ' + (open() === key ? 'rotate-180' : '')"
                />
              </button>
              @if (open() === key) {
                <div class="border-t border-themed px-5 py-4 text-sm leading-relaxed text-body">
                  {{ t('rules.faq.' + key + '.a') }}
                </div>
              }
            </div>
          }
        </div>
      </section>

      <section class="mt-10 rounded-2xl bg-brand-500 p-6 text-white sm:p-8">
        <h2 class="text-lg font-semibold">{{ t('rules.ctaTitle') }}</h2>
        <p class="mt-1 text-sm text-white/80">{{ t('rules.ctaDesc') }}</p>
        <a
          routerLink="/busca"
          class="mt-4 inline-flex h-10 items-center rounded-lg bg-white px-4 text-sm font-medium text-brand-600 transition hover:bg-brand-50"
        >
          {{ t('rules.ctaButton') }}
        </a>
      </section>
    </div>
  `,
})
export class RulesPageComponent {
  private transloco = inject(TranslocoService);

  protected sections = SECTIONS;
  protected faq = FAQ;

  readonly open = signal<string | null>('q1');

  readonly crumbs = computed<Crumb[]>(() => [
    { label: this.transloco.translate('nav.home'), href: '/', icon: 'grid' },
    { label: this.transloco.translate('rules.title') },
  ]);

  constructor() {
    usePageTitle('rules.title');
  }

  toggle(key: string) {
    this.open.set(this.open() === key ? null : key);
  }
}
