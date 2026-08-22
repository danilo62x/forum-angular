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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '../../core/page-title';
import { ForumService } from '../../core/services/forum.service';
import { UiService } from '../../core/services/ui.service';
import { categoryById, filterTopics, memberById, score } from '../../core/data/query';
import { relativeParts } from '../../lib/format';
import type { Topic, TopicStatus } from '../../core/data/types';
import { PageHeaderComponent } from '../../components/app/page-header.component';
import { DataTableComponent, type DataColumn } from '../../components/ui/data-table.component';
import { FilterBarComponent, FilterSelectComponent } from '../../components/ui/filter-bar.component';
import { IconComponent } from '../../components/ui/icon-base.component';
import { ModalComponent } from '../../components/ui/modal.component';
import { AvatarComponent } from '../../components/ui/avatar.component';
import { TopicStatusPillComponent } from '../../components/fo/status-pill.component';
import type { Crumb } from '../../components/ui/breadcrumb.component';

const STATUSES: TopicStatus[] = ['aberto', 'fixado', 'fechado', 'oculto'];

const ICON_BTN =
  'flex h-8 w-8 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-brand-500';

const FIELD =
  'focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted';

@Component({
  selector: 'app-topics-page',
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
    TopicStatusPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Células ricas da tabela: ficam fora de qualquer diretiva estrutural para
         que os TemplateRef existam antes da primeira renderização da tabela. -->
    <ng-template #topicTpl let-topic>
      <div class="min-w-0 max-w-md">
        <a
          [routerLink]="'/app/topicos/' + topic.id"
          class="line-clamp-2 text-sm font-medium text-heading transition hover:text-brand-600"
        >
          {{ topic.title }}
        </a>
        <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
          <app-topic-status-pill [status]="topic.status" />
          @if (categoryOf(topic); as category) {
            <span class="text-xs text-muted">{{ category.name }}</span>
          }
        </div>
      </div>
    </ng-template>

    <ng-template #authorTpl let-topic>
      @if (authorOf(topic); as author) {
        <div class="flex items-center gap-2">
          <app-avatar [src]="author.avatar" [name]="author.name" size="xs" />
          <span class="truncate text-sm">{{ author.name }}</span>
        </div>
      } @else {
        <span class="text-xs text-muted">—</span>
      }
    </ng-template>

    <ng-template #repliesTpl let-topic>
      <span class="tabular-nums">{{ topic.replyCount }}</span>
    </ng-template>

    <ng-template #scoreTpl let-topic>
      <span class="tabular-nums">{{ scoreOf(topic) }}</span>
    </ng-template>

    <ng-template #lastReplyTpl let-topic>
      <span class="text-xs text-muted">{{
        'time.' + whenOf(topic.lastReplyAt).unit | transloco: { count: whenOf(topic.lastReplyAt).count }
      }}</span>
    </ng-template>

    <ng-template #actionsTpl let-topic>
      <div class="flex items-center gap-1">
        <button
          type="button"
          [class]="iconBtn"
          [title]="(topic.status === 'fixado' ? 'moderation.unpin' : 'moderation.pin') | transloco"
          (click)="onTogglePinned(topic)"
        >
          <app-icon name="pin" [size]="15" />
        </button>
        <button
          type="button"
          [class]="iconBtn"
          [title]="(topic.status === 'fechado' ? 'moderation.reopen' : 'moderation.close') | transloco"
          (click)="onToggleClosed(topic)"
        >
          <app-icon [name]="topic.status === 'fechado' ? 'unlock' : 'lock'" [size]="15" />
        </button>
        <button type="button" [class]="iconBtn" [title]="'moderation.move' | transloco" (click)="openMove(topic)">
          <app-icon name="move" [size]="15" />
        </button>
        <button
          type="button"
          [class]="iconBtn + ' hover:text-error-500'"
          [title]="'common.remove' | transloco"
          (click)="removeTarget.set(topic)"
        >
          <app-icon name="trash" [size]="15" />
        </button>
      </div>
    </ng-template>

    <ng-container *transloco="let t">
      <app-page-header
        [title]="t('topicsAdmin.title')"
        [subtitle]="t('topicsAdmin.subtitle')"
        [crumbs]="crumbs()"
      >
        <button
          type="button"
          (click)="createOpen.set(true)"
          class="flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="plus" [size]="16" />
          {{ t('topicsAdmin.new') }}
        </button>
      </app-page-header>

      <app-filter-bar
        [search]="search()"
        (searchChange)="search.set($event)"
        [searchPlaceholder]="t('topicsAdmin.searchPlaceholder')"
      >
        <app-filter-select
          [value]="categoryFilter()"
          (valueChange)="categoryFilter.set($event)"
          [label]="t('search.category')"
        >
          <option value="all">{{ t('common.all') }}</option>
          @for (c of forum.categories(); track c.id) {
            <option [value]="c.id">{{ c.name }}</option>
          }
        </app-filter-select>
        <app-filter-select
          [value]="statusFilter()"
          (valueChange)="statusFilter.set($event)"
          [label]="t('common.status')"
        >
          <option value="all">{{ t('common.all') }}</option>
          @for (s of statuses; track s) {
            <option [value]="s">{{ t('status.' + s) }}</option>
          }
        </app-filter-select>
        <app-filter-select
          [value]="authorFilter()"
          (valueChange)="authorFilter.set($event)"
          [label]="t('topicsAdmin.colAuthor')"
        >
          <option value="all">{{ t('common.all') }}</option>
          @for (m of forum.members(); track m.id) {
            <option [value]="m.id">{{ m.name }}</option>
          }
        </app-filter-select>
      </app-filter-bar>

      <app-data-table [columns]="columns()" [data]="rows()" [searchable]="false" [pageSize]="8" />

      <!-- Mover de categoria -->
      <app-modal
        [open]="moveTarget() !== null"
        (closed)="moveTarget.set(null)"
        [title]="t('moderation.moveTitle')"
        [subtitle]="moveTarget()?.title"
        [hasFooter]="true"
      >
        <label class="mb-2 block text-sm font-medium text-heading">{{ t('search.category') }}</label>
        <select [value]="moveTo()" (change)="moveTo.set($any($event.target).value)" [class]="field">
          @for (c of forum.categories(); track c.id) {
            <option [value]="c.id" [selected]="moveTo() === c.id + ''">{{ c.name }}</option>
          }
        </select>
        <div modalFooter>
          <button
            type="button"
            (click)="moveTarget.set(null)"
            class="rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="button"
            (click)="confirmMove()"
            class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600"
          >
            {{ t('common.save') }}
          </button>
        </div>
      </app-modal>

      <!-- Excluir -->
      <app-modal
        [open]="removeTarget() !== null"
        (closed)="removeTarget.set(null)"
        [title]="t('moderation.removeTitle')"
        [subtitle]="removeTarget()?.title"
        size="sm"
        [hasFooter]="true"
      >
        <p class="text-sm text-muted">{{ t('moderation.removeDesc') }}</p>
        <div modalFooter>
          <button
            type="button"
            (click)="removeTarget.set(null)"
            class="rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="button"
            (click)="confirmRemove()"
            class="rounded-lg bg-error-500 px-4 py-2 text-sm font-medium text-white hover:bg-error-600"
          >
            {{ t('common.remove') }}
          </button>
        </div>
      </app-modal>

      <!-- Novo tópico -->
      <app-modal
        [open]="createOpen()"
        (closed)="createOpen.set(false)"
        [title]="t('topicsAdmin.newTitle')"
        [subtitle]="t('topicsAdmin.newSubtitle')"
        size="lg"
        [hasFooter]="true"
      >
        <div class="space-y-4">
          <div>
            <label class="mb-2 block text-sm font-medium text-heading">{{ t('topicsAdmin.fieldTitle') }}</label>
            <input
              [value]="form().title"
              (input)="patchForm('title', $any($event.target).value)"
              [class]="field"
              [placeholder]="t('topicsAdmin.fieldTitlePlaceholder')"
            />
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="mb-2 block text-sm font-medium text-heading">{{ t('search.category') }}</label>
              <select
                [value]="form().categoryId"
                (change)="patchForm('categoryId', $any($event.target).value)"
                [class]="field"
              >
                <option value="">{{ t('topicsAdmin.pickCategory') }}</option>
                @for (c of forum.categories(); track c.id) {
                  <option [value]="c.id" [selected]="form().categoryId === c.id + ''">{{ c.name }}</option>
                }
              </select>
            </div>
            <div>
              <label class="mb-2 block text-sm font-medium text-heading">{{ t('topicsAdmin.fieldTags') }}</label>
              <input
                [value]="form().tags"
                (input)="patchForm('tags', $any($event.target).value)"
                [class]="field"
                [placeholder]="t('topicsAdmin.fieldTagsPlaceholder')"
              />
            </div>
          </div>
          <div>
            <label class="mb-2 block text-sm font-medium text-heading">{{ t('topicsAdmin.fieldBody') }}</label>
            <textarea
              rows="6"
              [value]="form().body"
              (input)="patchForm('body', $any($event.target).value)"
              [class]="field + ' resize-y'"
              [placeholder]="t('topicsAdmin.fieldBodyPlaceholder')"
            ></textarea>
          </div>
        </div>
        <div modalFooter>
          <button
            type="button"
            (click)="createOpen.set(false)"
            class="rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="button"
            (click)="createTopic()"
            class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600"
          >
            {{ t('common.save') }}
          </button>
        </div>
      </app-modal>
    </ng-container>
  `,
})
export class TopicsPageComponent implements OnInit {
  forum = inject(ForumService);
  private ui = inject(UiService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private transloco = inject(TranslocoService);
  private lang = signal(this.transloco.getActiveLang());

  @ViewChild('topicTpl', { static: true }) topicTpl!: TemplateRef<{ $implicit: Topic }>;
  @ViewChild('authorTpl', { static: true }) authorTpl!: TemplateRef<{ $implicit: Topic }>;
  @ViewChild('repliesTpl', { static: true }) repliesTpl!: TemplateRef<{ $implicit: Topic }>;
  @ViewChild('scoreTpl', { static: true }) scoreTpl!: TemplateRef<{ $implicit: Topic }>;
  @ViewChild('lastReplyTpl', { static: true }) lastReplyTpl!: TemplateRef<{ $implicit: Topic }>;
  @ViewChild('actionsTpl', { static: true }) actionsTpl!: TemplateRef<{ $implicit: Topic }>;

  protected statuses = STATUSES;
  protected iconBtn = ICON_BTN;
  protected field = FIELD;

  readonly search = signal('');
  readonly categoryFilter = signal('all');
  readonly statusFilter = signal('all');
  readonly authorFilter = signal('all');

  readonly moveTarget = signal<Topic | null>(null);
  readonly moveTo = signal('');
  readonly removeTarget = signal<Topic | null>(null);
  readonly createOpen = signal(false);
  readonly form = signal({ title: '', categoryId: '', tags: '', body: '' });

  private ready = signal(false);
  private queryParams = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

  constructor() {
    usePageTitle('appNav.topics');
    this.transloco.langChanges$.subscribe((l) => this.lang.set(l));
  }

  ngOnInit() {
    this.ready.set(true);
    // O botão "novo tópico" do cabeçalho chega por ?novo=1.
    if (this.queryParams().get('novo') === '1') {
      this.createOpen.set(true);
      this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
    }
  }

  readonly crumbs = computed<Crumb[]>(() => {
    this.lang();
    return [
      { label: this.transloco.translate('appNav.dashboard'), href: '/app' },
      { label: this.transloco.translate('appNav.topics') },
    ];
  });

  readonly rows = computed(() =>
    filterTopics(this.forum.topics(), {
      search: this.search(),
      categoryId: this.categoryFilter() === 'all' ? 'all' : Number(this.categoryFilter()),
      status: this.statusFilter() === 'all' ? 'all' : (this.statusFilter() as TopicStatus),
      authorId: this.authorFilter() === 'all' ? 'all' : Number(this.authorFilter()),
    }).sort((a, b) => b.lastReplyAt.localeCompare(a.lastReplyAt))
  );

  readonly columns = computed<DataColumn<Topic>[]>(() => {
    this.ready();
    this.lang();
    const t = (key: string) => this.transloco.translate(key);
    return [
      { key: 'title', header: t('topicsAdmin.colTopic'), cell: this.topicTpl },
      {
        key: 'author',
        header: t('topicsAdmin.colAuthor'),
        accessor: (topic) => memberById(this.forum.members(), topic.authorId)?.name ?? '',
        cell: this.authorTpl,
      },
      { key: 'replyCount', header: t('topicsAdmin.colReplies'), cell: this.repliesTpl },
      {
        key: 'score',
        header: t('topicsAdmin.colScore'),
        accessor: (topic) => score(topic),
        cell: this.scoreTpl,
      },
      { key: 'lastReplyAt', header: t('topicsAdmin.colLastReply'), cell: this.lastReplyTpl },
      { key: 'actions', header: t('common.actions'), sortable: false, accessor: () => '', cell: this.actionsTpl },
    ];
  });

  categoryOf(topic: Topic) {
    return categoryById(this.forum.categories(), topic.categoryId);
  }

  authorOf(topic: Topic) {
    return memberById(this.forum.members(), topic.authorId);
  }

  scoreOf(topic: Topic): number {
    return score(topic);
  }

  whenOf(iso: string) {
    return relativeParts(iso);
  }

  patchForm(key: 'title' | 'categoryId' | 'tags' | 'body', value: string) {
    this.form.update((f) => ({ ...f, [key]: value }));
  }

  onTogglePinned(topic: Topic) {
    this.forum.togglePinned(topic.id);
    this.ui.notifySuccess(this.transloco.translate('moderation.done'));
  }

  onToggleClosed(topic: Topic) {
    this.forum.toggleClosed(topic.id);
    this.ui.notifySuccess(this.transloco.translate('moderation.done'));
  }

  openMove(topic: Topic) {
    this.moveTarget.set(topic);
    this.moveTo.set(String(topic.categoryId));
  }

  confirmMove() {
    const target = this.moveTarget();
    if (target) this.forum.moveTopic(target.id, Number(this.moveTo()));
    this.moveTarget.set(null);
    this.ui.notifySuccess(this.transloco.translate('moderation.moved'));
  }

  confirmRemove() {
    const target = this.removeTarget();
    if (target) this.forum.removeTopic(target.id);
    this.removeTarget.set(null);
    this.ui.notifySuccess(this.transloco.translate('moderation.removed'));
  }

  createTopic() {
    const form = this.form();
    if (!form.title.trim() || !form.categoryId) return;
    this.forum.addTopic({
      title: form.title.trim(),
      categoryId: Number(form.categoryId),
      authorId: this.forum.currentMemberId(),
      body: form.body.trim() || this.transloco.translate('topicsAdmin.emptyBody'),
      tags: form.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
    });
    this.form.set({ title: '', categoryId: '', tags: '', body: '' });
    this.createOpen.set(false);
    this.ui.notifySuccess(this.transloco.translate('topicsAdmin.created'));
  }
}
