import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { setLiteralTitle } from '../../core/page-title';
import { ForumService } from '../../core/services/forum.service';
import {
  activityByMonth,
  isMuted,
  memberBySlug,
  repliesOfAuthor,
  score,
  topicById,
  topicsOfAuthor,
} from '../../core/data/query';
import { formatDate, formatNumber, relativeParts } from '../../lib/format';
import type { Reply } from '../../core/data/types';
import { AvatarComponent } from '../../components/ui/avatar.component';
import { BreadcrumbComponent, type Crumb } from '../../components/ui/breadcrumb.component';
import { EmptyStateComponent } from '../../components/ui/empty-state.component';
import { IconComponent } from '../../components/ui/icon-base.component';
import { TabsComponent, type TabItem } from '../../components/ui/tabs.component';
import { BadgePillComponent } from '../../components/fo/badge-pill.component';
import { TopicCardComponent } from '../../components/fo/topic-card.component';
import { RichBodyComponent } from '../../components/fo/rich-body.component';
import {
  BannedPillComponent,
  MutedPillComponent,
  RolePillComponent,
} from '../../components/fo/status-pill.component';
import { MemberActivityChartComponent } from '../../components/fo/activity-chart.component';

@Component({
  selector: 'app-member-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    AvatarComponent,
    BreadcrumbComponent,
    EmptyStateComponent,
    IconComponent,
    TabsComponent,
    BadgePillComponent,
    TopicCardComponent,
    RichBodyComponent,
    BannedPillComponent,
    MutedPillComponent,
    RolePillComponent,
    MemberActivityChartComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (member(); as member) {
        <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <app-breadcrumb [items]="crumbs()" />

          <div class="mt-5 grid gap-8 lg:grid-cols-3">
            <aside class="min-w-0 space-y-6">
              <section class="surface-card rounded-2xl border p-6 text-center">
                <div class="flex justify-center">
                  <app-avatar [src]="member.avatar" [name]="member.name" size="xl" />
                </div>
                <h1 class="mt-4 text-xl font-bold text-heading">{{ member.name }}</h1>
                <div class="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                  <app-role-pill [role]="member.role" />
                  @if (member.banned) {
                    <app-banned-pill />
                  } @else if (muted() && member.mutedUntil) {
                    <app-muted-pill [until]="member.mutedUntil" />
                  }
                </div>
                <p class="mt-4 text-sm text-muted">{{ member.bio }}</p>
                <p class="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted">
                  <app-icon name="calendar" [size]="13" />
                  {{ t('member.joined', { date: date(member.joinedAt) }) }}
                </p>
              </section>

              <section class="surface-card rounded-2xl border p-5">
                <h2 class="text-base font-semibold text-heading">{{ t('member.badgesTitle') }}</h2>
                @if (member.badges.length === 0) {
                  <p class="mt-3 text-sm text-muted">{{ t('member.noBadges') }}</p>
                } @else {
                  <div class="mt-3 flex flex-wrap gap-2">
                    @for (badge of member.badges; track badge) {
                      <app-badge-pill [name]="badge" />
                    }
                  </div>
                }
                <p class="mt-3 text-xs text-muted">{{ t('member.badgesHint') }}</p>
              </section>
            </aside>

            <div class="min-w-0 lg:col-span-2">
              <section class="grid grid-cols-2 gap-3 sm:grid-cols-4">
                @for (s of stats(); track s.labelKey) {
                  <div class="surface-card rounded-xl border p-4">
                    <app-icon [name]="s.icon" [size]="18" class="text-brand-500" />
                    <p class="mt-2 text-lg font-bold text-heading">{{ s.value }}</p>
                    <p class="text-[11px] text-muted">{{ t(s.labelKey) }}</p>
                  </div>
                }
              </section>

              <section class="surface-card mt-6 rounded-2xl border p-5">
                <h2 class="text-base font-semibold text-heading">{{ t('member.activityTitle') }}</h2>
                <p class="mt-1 text-xs text-muted">{{ t('member.activityDesc') }}</p>
                <div class="mt-3 -mx-2 overflow-x-auto">
                  <div class="min-w-[320px] px-2">
                    <app-member-activity-chart [data]="activity()" />
                  </div>
                </div>
              </section>

              <section class="mt-6">
                <app-tabs [tabs]="tabs()" [value]="tab()" (onChange)="tab.set($event)">
                  @if (tab() === 0) {
                    @if (ownTopics().length === 0) {
                      <app-empty-state icon="message-square" [title]="t('member.emptyTopics')" />
                    } @else {
                      <div class="space-y-3">
                        @for (topic of ownTopics(); track topic.id) {
                          <app-topic-card [topic]="topic" />
                        }
                      </div>
                    }
                  } @else {
                    @if (ownReplies().length === 0) {
                      <app-empty-state icon="message-circle" [title]="t('member.emptyReplies')" />
                    } @else {
                      <div class="space-y-3">
                        @for (reply of ownReplies(); track reply.id) {
                          <article class="surface-card rounded-xl border p-4">
                            <div class="flex flex-wrap items-center gap-2 text-xs text-muted">
                              @if (reply.best) {
                                <span
                                  class="inline-flex items-center gap-1 rounded-full bg-success-50 px-2 py-0.5 font-semibold text-success-700 dark:bg-success-500/15 dark:text-success-500"
                                >
                                  <app-icon name="check-circle" [size]="11" [strokeWidth]="2.4" />
                                  {{ t('topic.bestReply') }}
                                </span>
                              }
                              <span>{{ t('time.' + whenOf(reply).unit, { count: whenOf(reply).count }) }}</span>
                              <span>· {{ t('member.replyScore', { value: scoreOf(reply) }) }}</span>
                            </div>
                            @if (topicOf(reply); as parent) {
                              <h3 class="mt-1.5 text-sm font-semibold text-heading">
                                <a
                                  [routerLink]="'/topico/' + parent.slug"
                                  [fragment]="'resposta-' + reply.id"
                                  class="transition hover:text-brand-600 dark:hover:text-brand-400"
                                >
                                  {{ parent.title }}
                                </a>
                              </h3>
                            }
                            <app-rich-body [text]="reply.body" [clamp]="220" class="mt-1.5" />
                          </article>
                        }
                      </div>
                    }
                  }
                </app-tabs>
              </section>
            </div>
          </div>
        </div>
      } @else {
        <div class="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
          <app-empty-state icon="user" [title]="t('member.notFoundTitle')" [description]="t('member.notFoundDesc')">
            <a routerLink="/" class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white">
              {{ t('notFound.home') }}
            </a>
          </app-empty-state>
        </div>
      }
    </ng-container>
  `,
})
export class MemberPageComponent {
  private route = inject(ActivatedRoute);
  private forum = inject(ForumService);
  private transloco = inject(TranslocoService);
  private lang = signal(this.transloco.getActiveLang());

  readonly slug = toSignal(this.route.paramMap.pipe(map((p) => p.get('slug') ?? '')), { initialValue: '' });
  readonly tab = signal(0);

  readonly member = computed(() => memberBySlug(this.forum.members(), this.slug()));
  readonly muted = computed(() => isMuted(this.member()));

  readonly ownTopics = computed(() => {
    const member = this.member();
    return member ? topicsOfAuthor(this.forum.topics(), member.id) : [];
  });

  readonly ownReplies = computed(() => {
    const member = this.member();
    return member ? repliesOfAuthor(this.forum.replies(), member.id) : [];
  });

  readonly activity = computed(() => {
    const member = this.member();
    return member ? activityByMonth(member, this.forum.topics(), this.forum.replies(), 6) : [];
  });

  readonly stats = computed(() => {
    const member = this.member();
    return [
      {
        labelKey: 'member.statReputation',
        value: formatNumber(member?.reputation ?? 0, this.lang()),
        icon: 'star',
      },
      { labelKey: 'member.statTopics', value: member?.topicCount ?? 0, icon: 'message-square' },
      { labelKey: 'member.statReplies', value: member?.replyCount ?? 0, icon: 'message-circle' },
      {
        labelKey: 'member.statBest',
        value: this.ownReplies().filter((r) => r.best).length,
        icon: 'check-circle',
      },
    ];
  });

  readonly tabs = computed<TabItem[]>(() => {
    this.lang();
    return [
      { label: this.transloco.translate('member.tabTopics'), icon: 'message-square' },
      { label: this.transloco.translate('member.tabReplies'), icon: 'message-circle' },
    ];
  });

  readonly crumbs = computed<Crumb[]>(() => [
    { label: this.transloco.translate('nav.home'), href: '/', icon: 'grid' },
    { label: this.transloco.translate('member.breadcrumb') },
    { label: this.member()?.name ?? '' },
  ]);

  // selectTranslate espera o JSON carregar — translate() puro devolveria a chave crua.
  private notFoundTitle = toSignal(this.transloco.selectTranslate('member.notFoundTitle'), { initialValue: '' });

  constructor() {
    this.transloco.langChanges$.subscribe((l) => this.lang.set(l));
    effect(() => setLiteralTitle(this.member()?.name ?? this.notFoundTitle()));
  }

  topicOf(reply: Reply) {
    return topicById(this.forum.topics(), reply.topicId);
  }

  whenOf(reply: Reply) {
    return relativeParts(reply.at);
  }

  scoreOf(reply: Reply): number {
    return score(reply);
  }

  date(iso: string): string {
    return formatDate(iso, this.lang());
  }
}
