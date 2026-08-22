import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '../../core/page-title';
import { AuthService } from '../../core/services/auth.service';
import { UiService } from '../../core/services/ui.service';
import { ForumService } from '../../core/services/forum.service';
import { LANGUAGES } from '../../core/transloco-loader';
import { PageHeaderComponent } from '../../components/app/page-header.component';
import { TabsComponent, type TabItem } from '../../components/ui/tabs.component';
import { SwitchToggleComponent } from '../../components/ui/switch-toggle.component';
import { IconComponent } from '../../components/ui/icon-base.component';
import { AvatarComponent } from '../../components/ui/avatar.component';
import type { Crumb } from '../../components/ui/breadcrumb.component';

const FIELD =
  'focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted';

const ROW = 'flex items-center justify-between gap-4 border-b border-themed py-4 last:border-0';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [
    TranslocoModule,
    PageHeaderComponent,
    TabsComponent,
    SwitchToggleComponent,
    IconComponent,
    AvatarComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header
        [title]="t('settings.title')"
        [subtitle]="t('settings.subtitle')"
        [crumbs]="crumbs()"
        [hasAction]="false"
      />
      <app-tabs [tabs]="tabs()" [value]="tab()" (onChange)="tab.set($event)">
        @switch (tab()) {
          @case (0) {
            <div class="surface-card rounded-2xl border p-5">
              <div class="flex items-center gap-4">
                <app-avatar [name]="profile().name" size="lg" />
                <div class="min-w-0">
                  <p class="truncate text-sm font-semibold text-heading">{{ profile().name }}</p>
                  <p class="truncate text-xs text-muted">{{ profile().email }}</p>
                </div>
              </div>
              <div class="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <label class="mb-2 block text-sm font-medium text-heading">{{ t('settings.name') }}</label>
                  <input
                    [value]="profile().name"
                    (input)="patchProfile('name', $any($event.target).value)"
                    [class]="field"
                  />
                </div>
                <div>
                  <label class="mb-2 block text-sm font-medium text-heading">{{ t('auth.email') }}</label>
                  <input
                    [value]="profile().email"
                    (input)="patchProfile('email', $any($event.target).value)"
                    [class]="field"
                  />
                </div>
                <div>
                  <label class="mb-2 block text-sm font-medium text-heading">{{ t('settings.role') }}</label>
                  <input
                    [value]="profile().role"
                    (input)="patchProfile('role', $any($event.target).value)"
                    [class]="field"
                  />
                </div>
                <div class="sm:col-span-2">
                  <label class="mb-2 block text-sm font-medium text-heading">{{ t('settings.bio') }}</label>
                  <textarea
                    rows="3"
                    [value]="profile().bio"
                    (input)="patchProfile('bio', $any($event.target).value)"
                    [class]="field + ' resize-y'"
                  ></textarea>
                </div>
              </div>
              <div class="mt-5 flex justify-end">
                <button
                  type="button"
                  (click)="saveProfile()"
                  class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600"
                >
                  {{ t('common.save') }}
                </button>
              </div>
            </div>
          }
          @case (1) {
            <div class="surface-card rounded-2xl border p-5">
              <div class="grid gap-4 sm:grid-cols-2">
                <div>
                  <label class="mb-2 block text-sm font-medium text-heading">{{ t('settings.communityName') }}</label>
                  <input
                    [value]="community().name"
                    (input)="patchCommunity('name', $any($event.target).value)"
                    [class]="field"
                  />
                </div>
                <div>
                  <label class="mb-2 block text-sm font-medium text-heading">{{ t('settings.tagline') }}</label>
                  <input
                    [value]="community().tagline"
                    (input)="patchCommunity('tagline', $any($event.target).value)"
                    [class]="field"
                  />
                </div>
                <div class="sm:col-span-2">
                  <label class="mb-2 block text-sm font-medium text-heading">{{ t('settings.welcome') }}</label>
                  <textarea
                    rows="3"
                    [value]="community().welcome"
                    (input)="patchCommunity('welcome', $any($event.target).value)"
                    [class]="field + ' resize-y'"
                  ></textarea>
                </div>
              </div>
              <div class="mt-2">
                <label [class]="row">
                  <span class="min-w-0">
                    <span class="block text-sm font-medium text-heading">{{ t('settings.publicRead') }}</span>
                    <span class="block text-xs text-muted">{{ t('settings.publicReadDesc') }}</span>
                  </span>
                  <span class="shrink-0">
                    <app-switch-toggle
                      [checked]="community().publicRead"
                      (changed)="patchCommunity('publicRead', $event)"
                    />
                  </span>
                </label>
              </div>
              <div class="mt-5 flex justify-end">
                <button
                  type="button"
                  (click)="notifySaved()"
                  class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600"
                >
                  {{ t('common.save') }}
                </button>
              </div>
            </div>
          }
          @case (2) {
            <div class="surface-card rounded-2xl border p-5">
              <label [class]="row">
                <span class="min-w-0">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.autoClose') }}</span>
                  <span class="block text-xs text-muted">{{ t('settings.autoCloseDesc') }}</span>
                </span>
                <span class="shrink-0">
                  <app-switch-toggle
                    [checked]="moderation().autoClose"
                    (changed)="patchModeration('autoClose', $event)"
                  />
                </span>
              </label>
              @if (moderation().autoClose) {
                <div class="border-b border-themed py-4">
                  <label class="mb-2 block text-sm font-medium text-heading">{{ t('settings.autoCloseDays') }}</label>
                  <input
                    type="number"
                    min="7"
                    max="365"
                    [value]="moderation().autoCloseDays"
                    (input)="patchModeration('autoCloseDays', +$any($event.target).value)"
                    [class]="field + ' max-w-[160px]'"
                  />
                </div>
              }
              <label [class]="row">
                <span class="min-w-0">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.preApproval') }}</span>
                  <span class="block text-xs text-muted">{{ t('settings.preApprovalDesc') }}</span>
                </span>
                <span class="shrink-0">
                  <app-switch-toggle
                    [checked]="moderation().preApproval"
                    (changed)="patchModeration('preApproval', $event)"
                  />
                </span>
              </label>
              <label [class]="row">
                <span class="min-w-0">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.newMemberReview') }}</span>
                  <span class="block text-xs text-muted">{{ t('settings.newMemberReviewDesc') }}</span>
                </span>
                <span class="shrink-0">
                  <app-switch-toggle
                    [checked]="moderation().newMemberReview"
                    (changed)="patchModeration('newMemberReview', $event)"
                  />
                </span>
              </label>
              <div class="py-4">
                <label class="mb-2 block text-sm font-medium text-heading">{{ t('settings.minReputation') }}</label>
                <p class="mb-2 text-xs text-muted">{{ t('settings.minReputationDesc') }}</p>
                <input
                  type="number"
                  min="0"
                  max="500"
                  [value]="moderation().minReputationToLink"
                  (input)="patchModeration('minReputationToLink', +$any($event.target).value)"
                  [class]="field + ' max-w-[160px]'"
                />
              </div>
              <div class="mt-2 flex justify-end">
                <button
                  type="button"
                  (click)="notifySaved()"
                  class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600"
                >
                  {{ t('common.save') }}
                </button>
              </div>
            </div>
          }
          @case (3) {
            <div class="surface-card rounded-2xl border p-5">
              <label [class]="row">
                <span class="min-w-0">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.notifyReports') }}</span>
                  <span class="block text-xs text-muted">{{ t('settings.notifyReportsDesc') }}</span>
                </span>
                <span class="shrink-0">
                  <app-switch-toggle
                    [checked]="notifications().reportQueue"
                    (changed)="patchNotifications('reportQueue', $event)"
                  />
                </span>
              </label>
              <label [class]="row">
                <span class="min-w-0">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.notifyTopics') }}</span>
                  <span class="block text-xs text-muted">{{ t('settings.notifyTopicsDesc') }}</span>
                </span>
                <span class="shrink-0">
                  <app-switch-toggle
                    [checked]="notifications().newTopic"
                    (changed)="patchNotifications('newTopic', $event)"
                  />
                </span>
              </label>
              <label [class]="row">
                <span class="min-w-0">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.notifyUnanswered') }}</span>
                  <span class="block text-xs text-muted">{{ t('settings.notifyUnansweredDesc') }}</span>
                </span>
                <span class="shrink-0">
                  <app-switch-toggle
                    [checked]="notifications().unansweredDigest"
                    (changed)="patchNotifications('unansweredDigest', $event)"
                  />
                </span>
              </label>
              <label [class]="row">
                <span class="min-w-0">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.notifyWeekly') }}</span>
                  <span class="block text-xs text-muted">{{ t('settings.notifyWeeklyDesc') }}</span>
                </span>
                <span class="shrink-0">
                  <app-switch-toggle
                    [checked]="notifications().weeklyReport"
                    (changed)="patchNotifications('weeklyReport', $event)"
                  />
                </span>
              </label>
            </div>
          }
          @default {
            <div class="surface-card rounded-2xl border p-5">
              <label [class]="row">
                <span class="min-w-0">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.darkMode') }}</span>
                  <span class="block text-xs text-muted">{{ t('settings.darkModeDesc') }}</span>
                </span>
                <span class="shrink-0">
                  <app-switch-toggle [checked]="ui.darkMode()" (changed)="ui.setDarkMode($event)" />
                </span>
              </label>
              <div class="border-b border-themed py-4">
                <p class="text-sm font-medium text-heading">{{ t('settings.language') }}</p>
                <p class="text-xs text-muted">{{ t('settings.languageDesc') }}</p>
                <div class="mt-3 flex flex-wrap gap-2">
                  @for (lang of languages; track lang.code) {
                    <button
                      type="button"
                      (click)="changeLanguage(lang.code)"
                      [class]="
                        'flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition ' +
                        (activeLang() === lang.code
                          ? 'border-brand-500 text-brand-600 dark:text-brand-400'
                          : 'border-themed text-body')
                      "
                    >
                      <span aria-hidden="true">{{ lang.flag }}</span>
                      {{ lang.label }}
                    </button>
                  }
                </div>
              </div>
              <label [class]="row">
                <span class="min-w-0">
                  <span class="block text-sm font-medium text-heading">{{ t('settings.cookies') }}</span>
                  <span class="block text-xs text-muted">{{ t('settings.cookiesDesc') }}</span>
                </span>
                <span class="shrink-0">
                  <button
                    type="button"
                    (click)="ui.openCookieBanner()"
                    class="rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body"
                  >
                    {{ t('settings.cookiesButton') }}
                  </button>
                </span>
              </label>
              <div class="py-4">
                <p class="text-sm font-medium text-heading">{{ t('settings.resetTitle') }}</p>
                <p class="mt-0.5 text-xs text-muted">{{ t('settings.resetDesc') }}</p>
                <button
                  type="button"
                  (click)="resetData()"
                  class="mt-3 inline-flex items-center gap-2 rounded-lg border border-themed px-4 py-2 text-sm font-medium text-error-600 transition hover:bg-error-50 dark:hover:bg-error-500/10"
                >
                  <app-icon name="refresh-cw" [size]="15" />
                  {{ t('settings.resetButton') }}
                </button>
              </div>
            </div>
          }
        }
      </app-tabs>
    </ng-container>
  `,
})
export class SettingsPageComponent {
  private auth = inject(AuthService);
  ui = inject(UiService);
  private forum = inject(ForumService);
  private transloco = inject(TranslocoService);

  protected field = FIELD;
  protected row = ROW;
  protected languages = LANGUAGES;

  readonly activeLang = signal(this.transloco.getActiveLang());
  readonly tab = signal(0);

  readonly profile = signal({
    name: this.auth.user()?.name ?? '',
    email: this.auth.user()?.email ?? '',
    role: this.auth.user()?.role ?? '',
    bio: this.transloco.translate('settings.defaultBio'),
  });

  readonly community = signal({
    name: 'Ágora',
    tagline: this.transloco.translate('settings.defaultTagline'),
    welcome: this.transloco.translate('settings.defaultWelcome'),
    publicRead: true,
  });

  readonly moderation = signal({
    autoClose: true,
    autoCloseDays: 60,
    preApproval: false,
    newMemberReview: true,
    minReputationToLink: 25,
  });

  readonly notifications = signal({
    reportQueue: true,
    newTopic: true,
    unansweredDigest: true,
    weeklyReport: false,
  });

  constructor() {
    usePageTitle('appNav.settings');
    this.transloco.langChanges$.subscribe((l) => this.activeLang.set(l));
  }

  readonly crumbs = computed<Crumb[]>(() => {
    this.activeLang();
    return [
      { label: this.transloco.translate('appNav.dashboard'), href: '/app' },
      { label: this.transloco.translate('appNav.settings') },
    ];
  });

  readonly tabs = computed<TabItem[]>(() => {
    this.activeLang();
    return [
      { label: this.transloco.translate('settings.tabProfile'), icon: 'user' },
      { label: this.transloco.translate('settings.tabCommunity'), icon: 'users' },
      { label: this.transloco.translate('settings.tabModeration'), icon: 'shield-check' },
      { label: this.transloco.translate('settings.tabNotifications'), icon: 'bell' },
      { label: this.transloco.translate('settings.tabAppearance'), icon: 'palette' },
    ];
  });

  patchProfile(key: 'name' | 'email' | 'role' | 'bio', value: string) {
    this.profile.update((p) => ({ ...p, [key]: value }));
  }

  patchCommunity(key: 'name' | 'tagline' | 'welcome' | 'publicRead', value: string | boolean) {
    this.community.update((c) => ({ ...c, [key]: value }) as typeof c);
  }

  patchModeration(
    key: 'autoClose' | 'autoCloseDays' | 'preApproval' | 'newMemberReview' | 'minReputationToLink',
    value: boolean | number
  ) {
    this.moderation.update((m) => ({ ...m, [key]: value }) as typeof m);
  }

  patchNotifications(
    key: 'reportQueue' | 'newTopic' | 'unansweredDigest' | 'weeklyReport',
    value: boolean
  ) {
    this.notifications.update((n) => ({ ...n, [key]: value }));
  }

  saveProfile() {
    const profile = this.profile();
    this.auth.updateProfile({ name: profile.name, email: profile.email, role: profile.role });
    this.ui.notifySuccess(this.transloco.translate('settings.saved'));
  }

  notifySaved() {
    this.ui.notifySuccess(this.transloco.translate('settings.saved'));
  }

  changeLanguage(code: string) {
    this.transloco.setActiveLang(code);
    try {
      localStorage.setItem('lang', code);
    } catch {}
  }

  resetData() {
    this.forum.reset();
    this.ui.notifySuccess(this.transloco.translate('settings.resetDone'));
  }
}
