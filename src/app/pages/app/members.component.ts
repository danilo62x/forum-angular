import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  TemplateRef,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '../../core/page-title';
import { ForumService } from '../../core/services/forum.service';
import { UiService } from '../../core/services/ui.service';
import { isMuted } from '../../core/data/query';
import { formatDate, formatNumber } from '../../lib/format';
import type { Member, MemberRole } from '../../core/data/types';
import { PageHeaderComponent } from '../../components/app/page-header.component';
import { DataTableComponent, type DataColumn } from '../../components/ui/data-table.component';
import { FilterBarComponent, FilterSelectComponent } from '../../components/ui/filter-bar.component';
import { IconComponent } from '../../components/ui/icon-base.component';
import { ModalComponent } from '../../components/ui/modal.component';
import { AvatarComponent } from '../../components/ui/avatar.component';
import { BadgePillComponent } from '../../components/fo/badge-pill.component';
import { BannedPillComponent, MutedPillComponent } from '../../components/fo/status-pill.component';
import type { Crumb } from '../../components/ui/breadcrumb.component';

const ROLES: MemberRole[] = ['membro', 'moderador', 'admin'];
const MUTE_OPTIONS = [1, 3, 7, 30];

const ICON_BTN =
  'flex h-8 w-8 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-brand-500';

@Component({
  selector: 'app-members-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    DataTableComponent,
    FilterBarComponent,
    FilterSelectComponent,
    IconComponent,
    ModalComponent,
    AvatarComponent,
    BadgePillComponent,
    BannedPillComponent,
    MutedPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Células ricas da tabela — fora de diretiva estrutural para que os
         TemplateRef existam já no primeiro ciclo. -->
    <ng-template #memberTpl let-member>
      <div class="flex min-w-0 items-center gap-3">
        <app-avatar [src]="member.avatar" [name]="member.name" size="sm" />
        <div class="min-w-0">
          <a
            [routerLink]="'/membro/' + member.slug"
            class="block truncate text-sm font-medium text-heading transition hover:text-brand-600"
          >
            {{ member.name }}
          </a>
          <p class="truncate text-xs text-muted">
            {{ 'membersAdmin.joined' | transloco: { date: date(member.joinedAt) } }}
          </p>
        </div>
      </div>
    </ng-template>

    <ng-template #roleTpl let-member>
      <select
        [value]="member.role"
        (change)="onRoleChange(member, $any($event.target).value)"
        class="focus-ring rounded-lg border border-themed bg-transparent px-2 py-1.5 text-xs text-body"
      >
        @for (role of roles; track role) {
          <option [value]="role" [selected]="member.role === role">{{ 'role.' + role | transloco }}</option>
        }
      </select>
    </ng-template>

    <ng-template #reputationTpl let-member>
      <span class="font-semibold tabular-nums text-heading">{{ num(member.reputation) }}</span>
    </ng-template>

    <ng-template #activityTpl let-member>
      <span class="text-xs text-muted">{{
        'membersAdmin.activity' | transloco: { topics: member.topicCount, replies: member.replyCount }
      }}</span>
    </ng-template>

    <ng-template #badgesTpl let-member>
      <div class="flex max-w-[220px] flex-wrap gap-1">
        @for (badge of member.badges.slice(0, 2); track badge) {
          <app-badge-pill [name]="badge" size="sm" />
        }
        @if (member.badges.length > 2) {
          <span class="text-[11px] text-muted">+{{ member.badges.length - 2 }}</span>
        }
      </div>
    </ng-template>

    <ng-template #stateTpl let-member>
      @if (member.banned) {
        <app-banned-pill />
      } @else if (mutedOf(member) && member.mutedUntil) {
        <app-muted-pill [until]="member.mutedUntil" />
      } @else {
        <span class="text-xs text-success-600 dark:text-success-500">{{ 'membersAdmin.active' | transloco }}</span>
      }
    </ng-template>

    <ng-template #actionsTpl let-member>
      <div class="flex items-center gap-1">
        @if (mutedOf(member)) {
          <button
            type="button"
            [class]="iconBtn"
            [title]="'membersAdmin.unmute' | transloco"
            (click)="onUnmute(member)"
          >
            <app-icon name="volume-x" [size]="15" />
          </button>
        } @else {
          <button
            type="button"
            [class]="iconBtn"
            [title]="'membersAdmin.mute' | transloco"
            (click)="openMute(member)"
          >
            <app-icon name="volume-x" [size]="15" />
          </button>
        }
        <button
          type="button"
          [class]="iconBtn + (member.banned ? ' text-error-500' : '') + ' hover:text-error-500'"
          [title]="(member.banned ? 'membersAdmin.unban' : 'membersAdmin.ban') | transloco"
          (click)="onBanClick(member)"
        >
          <app-icon name="user-x" [size]="15" />
        </button>
      </div>
    </ng-template>

    <ng-container *transloco="let t">
      <app-page-header
        [title]="t('membersAdmin.title')"
        [subtitle]="t('membersAdmin.subtitle')"
        [crumbs]="crumbs()"
        [hasAction]="false"
      />

      <app-filter-bar
        [search]="search()"
        (searchChange)="search.set($event)"
        [searchPlaceholder]="t('membersAdmin.searchPlaceholder')"
      >
        <app-filter-select
          [value]="roleFilter()"
          (valueChange)="roleFilter.set($event)"
          [label]="t('membersAdmin.colRole')"
        >
          <option value="all">{{ t('common.all') }}</option>
          @for (role of roles; track role) {
            <option [value]="role">{{ t('role.' + role) }}</option>
          }
        </app-filter-select>
        <app-filter-select
          [value]="stateFilter()"
          (valueChange)="stateFilter.set($event)"
          [label]="t('common.status')"
        >
          <option value="all">{{ t('common.all') }}</option>
          <option value="ativos">{{ t('membersAdmin.active') }}</option>
          <option value="silenciados">{{ t('membersAdmin.mutedFilter') }}</option>
          <option value="banidos">{{ t('members.banned') }}</option>
        </app-filter-select>
      </app-filter-bar>

      <app-data-table [columns]="columns()" [data]="rows()" [searchable]="false" [pageSize]="10" />

      <app-modal
        [open]="muteTarget() !== null"
        (closed)="muteTarget.set(null)"
        [title]="t('membersAdmin.muteTitle')"
        [subtitle]="muteTarget()?.name"
        [hasFooter]="true"
      >
        <p class="text-sm text-muted">{{ t('membersAdmin.muteDesc') }}</p>
        <div class="mt-4 flex flex-wrap gap-2">
          @for (days of muteOptions; track days) {
            <button
              type="button"
              (click)="muteDays.set(days)"
              [class]="
                'rounded-lg border px-4 py-2 text-sm font-medium transition ' +
                (muteDays() === days ? 'border-brand-500 text-brand-600 dark:text-brand-400' : 'border-themed text-body')
              "
            >
              {{ t('duration.days', { count: days }) }}
            </button>
          }
        </div>
        <div modalFooter>
          <button
            type="button"
            (click)="muteTarget.set(null)"
            class="rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="button"
            (click)="confirmMute()"
            class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600"
          >
            {{ t('common.confirm') }}
          </button>
        </div>
      </app-modal>

      <app-modal
        [open]="banTarget() !== null"
        (closed)="banTarget.set(null)"
        [title]="t('membersAdmin.banTitle')"
        [subtitle]="banTarget()?.name"
        size="sm"
        [hasFooter]="true"
      >
        <p class="text-sm text-muted">{{ t('membersAdmin.banDesc') }}</p>
        <div modalFooter>
          <button
            type="button"
            (click)="banTarget.set(null)"
            class="rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="button"
            (click)="confirmBan()"
            class="rounded-lg bg-error-500 px-4 py-2 text-sm font-medium text-white hover:bg-error-600"
          >
            {{ t('membersAdmin.ban') }}
          </button>
        </div>
      </app-modal>
    </ng-container>
  `,
})
export class MembersPageComponent implements OnInit {
  private forum = inject(ForumService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = signal(this.transloco.getActiveLang());

  @ViewChild('memberTpl', { static: true }) memberTpl!: TemplateRef<{ $implicit: Member }>;
  @ViewChild('roleTpl', { static: true }) roleTpl!: TemplateRef<{ $implicit: Member }>;
  @ViewChild('reputationTpl', { static: true }) reputationTpl!: TemplateRef<{ $implicit: Member }>;
  @ViewChild('activityTpl', { static: true }) activityTpl!: TemplateRef<{ $implicit: Member }>;
  @ViewChild('badgesTpl', { static: true }) badgesTpl!: TemplateRef<{ $implicit: Member }>;
  @ViewChild('stateTpl', { static: true }) stateTpl!: TemplateRef<{ $implicit: Member }>;
  @ViewChild('actionsTpl', { static: true }) actionsTpl!: TemplateRef<{ $implicit: Member }>;

  protected roles = ROLES;
  protected muteOptions = MUTE_OPTIONS;
  protected iconBtn = ICON_BTN;

  readonly search = signal('');
  readonly roleFilter = signal('all');
  readonly stateFilter = signal('all');
  readonly muteTarget = signal<Member | null>(null);
  readonly muteDays = signal(7);
  readonly banTarget = signal<Member | null>(null);

  private ready = signal(false);

  constructor() {
    usePageTitle('appNav.members');
    this.transloco.langChanges$.subscribe((l) => this.lang.set(l));
  }

  ngOnInit() {
    this.ready.set(true);
  }

  readonly crumbs = computed<Crumb[]>(() => {
    this.lang();
    return [
      { label: this.transloco.translate('appNav.dashboard'), href: '/app' },
      { label: this.transloco.translate('appNav.members') },
    ];
  });

  readonly rows = computed(() => {
    const term = this.search().trim().toLowerCase();
    const roleFilter = this.roleFilter();
    const stateFilter = this.stateFilter();
    return this.forum
      .members()
      .filter((m) => {
        if (roleFilter !== 'all' && m.role !== roleFilter) return false;
        if (stateFilter === 'ativos' && (m.banned || isMuted(m))) return false;
        if (stateFilter === 'silenciados' && !isMuted(m)) return false;
        if (stateFilter === 'banidos' && !m.banned) return false;
        if (!term) return true;
        return `${m.name} ${m.slug} ${m.bio}`.toLowerCase().includes(term);
      })
      .sort((a, b) => b.reputation - a.reputation);
  });

  readonly columns = computed<DataColumn<Member>[]>(() => {
    this.ready();
    this.lang();
    const t = (key: string) => this.transloco.translate(key);
    return [
      { key: 'name', header: t('membersAdmin.colMember'), cell: this.memberTpl },
      { key: 'role', header: t('membersAdmin.colRole'), cell: this.roleTpl },
      { key: 'reputation', header: t('membersAdmin.colReputation'), cell: this.reputationTpl },
      {
        key: 'activity',
        header: t('membersAdmin.colActivity'),
        accessor: (member) => member.topicCount + member.replyCount,
        cell: this.activityTpl,
      },
      {
        key: 'badges',
        header: t('membersAdmin.colBadges'),
        sortable: false,
        accessor: () => '',
        cell: this.badgesTpl,
      },
      { key: 'state', header: t('common.status'), sortable: false, accessor: () => '', cell: this.stateTpl },
      { key: 'actions', header: t('common.actions'), sortable: false, accessor: () => '', cell: this.actionsTpl },
    ];
  });

  mutedOf(member: Member): boolean {
    return isMuted(member);
  }

  num(value: number): string {
    return formatNumber(value, this.lang());
  }

  date(iso: string): string {
    return formatDate(iso, this.lang());
  }

  onRoleChange(member: Member, role: MemberRole) {
    this.forum.setMemberRole(member.id, role);
    this.ui.notifySuccess(this.transloco.translate('membersAdmin.roleChanged'));
  }

  onUnmute(member: Member) {
    this.forum.unmuteMember(member.id);
    this.ui.notifySuccess(this.transloco.translate('membersAdmin.unmuted'));
  }

  openMute(member: Member) {
    this.muteTarget.set(member);
    this.muteDays.set(7);
  }

  confirmMute() {
    const target = this.muteTarget();
    if (target) this.forum.muteMember(target.id, this.muteDays());
    this.muteTarget.set(null);
    this.ui.notifySuccess(this.transloco.translate('membersAdmin.muted'));
  }

  onBanClick(member: Member) {
    if (member.banned) {
      this.forum.setMemberBanned(member.id, false);
      this.ui.notifySuccess(this.transloco.translate('membersAdmin.unbanned'));
    } else {
      this.banTarget.set(member);
    }
  }

  confirmBan() {
    const target = this.banTarget();
    if (target) this.forum.setMemberBanned(target.id, true);
    this.banTarget.set(null);
    this.ui.notifySuccess(this.transloco.translate('membersAdmin.banned'));
  }
}
