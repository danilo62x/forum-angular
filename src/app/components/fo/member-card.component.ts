import { ChangeDetectionStrategy, Component, Input, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { isMuted } from '../../core/data/query';
import { formatNumber } from '../../lib/format';
import type { Member } from '../../core/data/types';
import { AvatarComponent } from '../ui/avatar.component';
import { IconComponent } from '../ui/icon-base.component';
import { BadgePillComponent } from './badge-pill.component';
import { BannedPillComponent, MutedPillComponent, RolePillComponent } from './status-pill.component';

@Component({
  selector: 'app-member-card',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    AvatarComponent,
    IconComponent,
    BadgePillComponent,
    BannedPillComponent,
    MutedPillComponent,
    RolePillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (compact) {
        <a
          [routerLink]="'/membro/' + member.slug"
          class="flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-gray-50 dark:hover:bg-white/5"
        >
          <app-avatar [src]="member.avatar" [name]="member.name" size="sm" />
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-medium text-heading">{{ member.name }}</p>
            <p class="truncate text-xs text-muted">
              {{ t('member.reputation', { value: reputationText() }) }}
            </p>
          </div>
          <app-icon name="chevron-right" [size]="16" class="text-gray-400" />
        </a>
      } @else {
        <a
          [routerLink]="'/membro/' + member.slug"
          class="surface-card flex h-full flex-col items-center rounded-2xl border p-5 text-center transition hover:-translate-y-0.5 hover:shadow-theme-md"
        >
          <app-avatar [src]="member.avatar" [name]="member.name" size="lg" />
          <p class="mt-3 w-full truncate text-sm font-semibold text-heading">{{ member.name }}</p>
          <div class="mt-2 flex flex-wrap items-center justify-center gap-1.5">
            <app-role-pill [role]="member.role" />
            @if (member.banned) {
              <app-banned-pill />
            } @else if (muted() && member.mutedUntil) {
              <app-muted-pill [until]="member.mutedUntil" />
            }
          </div>
          <p class="mt-3 text-lg font-bold text-brand-500">{{ reputationText() }}</p>
          <p class="text-[11px] tracking-wide text-muted uppercase">{{ t('member.reputationLabel') }}</p>
          <div class="mt-3 flex flex-wrap justify-center gap-1.5">
            @for (badge of topBadges(); track badge) {
              <app-badge-pill [name]="badge" size="sm" />
            }
          </div>
          <div
            class="mt-auto flex w-full items-center justify-center gap-4 border-t border-themed pt-4 text-xs text-muted"
          >
            <span class="flex items-center gap-1">
              <app-icon name="message-square" [size]="13" />
              {{ member.topicCount }}
            </span>
            <span class="flex items-center gap-1">
              <app-icon name="message-circle" [size]="13" />
              {{ member.replyCount }}
            </span>
          </div>
        </a>
      }
    </ng-container>
  `,
})
export class MemberCardComponent {
  private transloco = inject(TranslocoService);
  private lang = signal(this.transloco.getActiveLang());

  @Input({ required: true }) set member(v: Member) {
    this._member.set(v);
  }
  get member() {
    return this._member();
  }
  private _member = signal<Member>({} as Member);

  @Input() compact = false;

  constructor() {
    this.transloco.langChanges$.subscribe((l) => this.lang.set(l));
  }

  readonly muted = computed(() => isMuted(this._member()));
  readonly topBadges = computed(() => (this._member().badges ?? []).slice(0, 3));
  readonly reputationText = computed(() => formatNumber(this._member().reputation ?? 0, this.lang()));
}
