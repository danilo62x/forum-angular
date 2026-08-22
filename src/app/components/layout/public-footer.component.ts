import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { ForumService } from '../../core/services/forum.service';
import { IconComponent } from '../ui/icon-base.component';

@Component({
  selector: 'app-public-footer',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="surface-card border-t border-themed" *transloco="let t">
      <div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div class="flex flex-col items-start justify-between gap-8 lg:flex-row">
          <div class="max-w-sm">
            <a routerLink="/" class="flex items-center gap-2.5">
              <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-white">
                <app-icon name="message-square" [size]="18" />
              </span>
              <span class="text-lg font-bold text-heading">{{ t('brand') }}</span>
            </a>
            <p class="mt-4 text-sm text-muted">{{ t('landing.footer.tagline') }}</p>
          </div>
          <div class="grid min-w-0 grid-cols-2 gap-x-10 gap-y-2 text-sm sm:grid-cols-3">
            @for (category of forum.categories(); track category.id) {
              <a
                [routerLink]="'/categoria/' + category.slug"
                class="truncate text-muted transition hover:text-brand-600"
              >
                {{ category.name }}
              </a>
            }
            <a routerLink="/busca" class="text-muted transition hover:text-brand-600">{{ t('nav.search') }}</a>
            <a routerLink="/regras" class="text-muted transition hover:text-brand-600">{{ t('nav.rules') }}</a>
          </div>
        </div>
        <div class="mt-10 flex flex-col items-center justify-between gap-4 border-t border-themed pt-6 sm:flex-row">
          <p class="text-xs text-muted">© {{ year }} {{ t('brand') }}. {{ t('landing.footer.rights') }}</p>
          <div class="flex items-center gap-3">
            @for (icon of socials; track icon) {
              <a
                href="#"
                [attr.aria-label]="icon"
                class="flex h-9 w-9 items-center justify-center rounded-full border border-themed text-muted transition hover:text-brand-500"
              >
                <app-icon [name]="icon" [size]="16" />
              </a>
            }
          </div>
        </div>
      </div>
    </footer>
  `,
})
export class PublicFooterComponent {
  forum = inject(ForumService);
  protected year = new Date().getFullYear();
  protected socials = ['github', 'slack', 'globe'];
}
