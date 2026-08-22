import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '../../core/page-title';
import { ForumService } from '../../core/services/forum.service';
import { UiService } from '../../core/services/ui.service';
import { memberById, slugify } from '../../core/data/query';
import type { Category, Member } from '../../core/data/types';
import { PageHeaderComponent } from '../../components/app/page-header.component';
import { IconComponent } from '../../components/ui/icon-base.component';
import { ModalComponent } from '../../components/ui/modal.component';
import { SwitchToggleComponent } from '../../components/ui/switch-toggle.component';
import { AvatarComponent } from '../../components/ui/avatar.component';
import { EmptyStateComponent } from '../../components/ui/empty-state.component';
import type { Crumb } from '../../components/ui/breadcrumb.component';

const ICONS = ['megaphone', 'help', 'code', 'palette', 'server', 'coffee', 'star', 'zap', 'folder', 'flag'];

interface FormState {
  name: string;
  description: string;
  icon: string;
  color: string;
  staffOnly: boolean;
  moderatorIds: number[];
}

const EMPTY: FormState = {
  name: '',
  description: '',
  icon: 'folder',
  color: '#465fff',
  staffOnly: false,
  moderatorIds: [],
};

const FIELD =
  'focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted';

@Component({
  selector: 'app-categories-page',
  standalone: true,
  imports: [
    TranslocoModule,
    PageHeaderComponent,
    IconComponent,
    ModalComponent,
    SwitchToggleComponent,
    AvatarComponent,
    EmptyStateComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header
        [title]="t('categoriesAdmin.title')"
        [subtitle]="t('categoriesAdmin.subtitle')"
        [crumbs]="crumbs()"
      >
        <button
          type="button"
          (click)="openCreate()"
          class="flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="plus" [size]="16" />
          {{ t('categoriesAdmin.new') }}
        </button>
      </app-page-header>

      @if (forum.categories().length === 0) {
        <app-empty-state
          icon="folder"
          [title]="t('categoriesAdmin.emptyTitle')"
          [description]="t('categoriesAdmin.emptyDesc')"
        />
      } @else {
        <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          @for (category of forum.categories(); track category.id; let index = $index) {
            <article class="surface-card flex flex-col rounded-2xl border p-5">
              <div class="flex items-start gap-3">
                <span
                  class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                  [style.backgroundColor]="category.color + '1a'"
                  [style.color]="category.color"
                >
                  <app-icon [name]="category.icon" [size]="22" />
                </span>
                <div class="min-w-0 flex-1">
                  <h2 class="truncate text-base font-semibold text-heading">{{ category.name }}</h2>
                  <p class="text-xs text-muted">
                    /{{ category.slug }} · {{ t('category.topicCount', { count: category.topicCount }) }}
                  </p>
                </div>
                <div class="flex shrink-0 flex-col gap-1">
                  <button
                    type="button"
                    (click)="forum.moveCategoryOrder(category.id, -1)"
                    [disabled]="index === 0"
                    class="flex h-6 w-6 items-center justify-center rounded border border-themed text-muted disabled:opacity-30"
                    [title]="t('categoriesAdmin.moveUp')"
                  >
                    <app-icon name="chevron-up" [size]="12" />
                  </button>
                  <button
                    type="button"
                    (click)="forum.moveCategoryOrder(category.id, 1)"
                    [disabled]="index === forum.categories().length - 1"
                    class="flex h-6 w-6 items-center justify-center rounded border border-themed text-muted disabled:opacity-30"
                    [title]="t('categoriesAdmin.moveDown')"
                  >
                    <app-icon name="chevron-down" [size]="12" />
                  </button>
                </div>
              </div>

              <p class="mt-3 line-clamp-3 min-w-0 text-sm text-muted">{{ category.description }}</p>

              <div class="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted">
                @for (m of moderatorsOf(category); track m.id) {
                  <span class="flex items-center gap-1.5 rounded-full border border-themed px-2 py-1">
                    <app-avatar [src]="m.avatar" [name]="m.name" size="xs" />
                    {{ m.name }}
                  </span>
                }
                @if (category.staffOnly) {
                  <span
                    class="flex items-center gap-1 rounded-full bg-warning-50 px-2 py-1 text-warning-700 dark:bg-warning-500/15 dark:text-warning-500"
                  >
                    <app-icon name="lock" [size]="11" />
                    {{ t('category.staffOnly') }}
                  </span>
                }
              </div>

              <div class="mt-auto flex items-center gap-2 border-t border-themed pt-4">
                <button
                  type="button"
                  (click)="openEdit(category)"
                  class="inline-flex items-center gap-1.5 rounded-lg border border-themed px-3 py-1.5 text-xs font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  <app-icon name="edit" [size]="13" />
                  {{ t('common.edit') }}
                </button>
                <button
                  type="button"
                  (click)="openRemove(category)"
                  class="inline-flex items-center gap-1.5 rounded-lg border border-themed px-3 py-1.5 text-xs font-medium text-error-600 transition hover:bg-error-50 dark:hover:bg-error-500/10"
                >
                  <app-icon name="trash" [size]="13" />
                  {{ t('common.remove') }}
                </button>
              </div>
            </article>
          }
        </div>
      }

      <app-modal
        [open]="formOpen()"
        (closed)="formOpen.set(false)"
        [title]="editing() ? t('categoriesAdmin.editTitle') : t('categoriesAdmin.newTitle')"
        [subtitle]="t('categoriesAdmin.formSubtitle')"
        size="lg"
        [hasFooter]="true"
      >
        <div class="space-y-4">
          <div>
            <label class="mb-2 block text-sm font-medium text-heading">{{ t('categoriesAdmin.fieldName') }}</label>
            <input [value]="form().name" (input)="patch('name', $any($event.target).value)" [class]="field" />
          </div>
          <div>
            <label class="mb-2 block text-sm font-medium text-heading">{{ t('categoriesAdmin.fieldDesc') }}</label>
            <textarea
              rows="3"
              [value]="form().description"
              (input)="patch('description', $any($event.target).value)"
              [class]="field + ' resize-y'"
            ></textarea>
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="mb-2 block text-sm font-medium text-heading">{{ t('categoriesAdmin.fieldIcon') }}</label>
              <div class="flex flex-wrap gap-2">
                @for (icon of icons; track icon) {
                  <button
                    type="button"
                    (click)="patch('icon', icon)"
                    [class]="
                      'flex h-10 w-10 items-center justify-center rounded-lg border transition ' +
                      (form().icon === icon ? 'border-brand-500 text-brand-500' : 'border-themed text-muted')
                    "
                  >
                    <app-icon [name]="icon" [size]="18" />
                  </button>
                }
              </div>
            </div>
            <div>
              <label class="mb-2 block text-sm font-medium text-heading">{{ t('categoriesAdmin.fieldColor') }}</label>
              <div class="flex items-center gap-3">
                <input
                  type="color"
                  [value]="form().color"
                  (input)="patch('color', $any($event.target).value)"
                  class="h-10 w-16"
                />
                <span class="text-sm text-muted">{{ form().color }}</span>
              </div>
            </div>
          </div>
          <div>
            <label class="mb-2 block text-sm font-medium text-heading">{{
              t('categoriesAdmin.fieldModerators')
            }}</label>
            <div class="flex flex-wrap gap-2">
              @for (m of staff(); track m.id) {
                <button
                  type="button"
                  (click)="toggleModerator(m.id)"
                  [class]="
                    'flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ' +
                    (form().moderatorIds.includes(m.id)
                      ? 'border-brand-500 text-brand-600 dark:text-brand-400'
                      : 'border-themed text-muted')
                  "
                >
                  <app-avatar [src]="m.avatar" [name]="m.name" size="xs" />
                  {{ m.name }}
                </button>
              }
            </div>
          </div>
          <label class="flex items-center justify-between gap-3 rounded-lg border border-themed p-3">
            <span class="min-w-0">
              <span class="block text-sm font-medium text-heading">{{ t('categoriesAdmin.fieldStaffOnly') }}</span>
              <span class="block text-xs text-muted">{{ t('categoriesAdmin.fieldStaffOnlyHint') }}</span>
            </span>
            <app-switch-toggle [checked]="form().staffOnly" (changed)="patch('staffOnly', $event)" />
          </label>
        </div>
        <div modalFooter>
          <button
            type="button"
            (click)="formOpen.set(false)"
            class="rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="button"
            (click)="save()"
            class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600"
          >
            {{ t('common.save') }}
          </button>
        </div>
      </app-modal>

      <app-modal
        [open]="removeTarget() !== null"
        (closed)="removeTarget.set(null)"
        [title]="t('categoriesAdmin.removeTitle')"
        [subtitle]="removeTarget()?.name"
        [hasFooter]="true"
      >
        <p class="text-sm text-muted">{{ t('categoriesAdmin.removeDesc') }}</p>
        <label class="mt-4 mb-2 block text-sm font-medium text-heading">{{
          t('categoriesAdmin.moveTopicsTo')
        }}</label>
        <select [value]="moveTo()" (change)="moveTo.set($any($event.target).value)" [class]="field">
          @for (c of otherCategories(); track c.id) {
            <option [value]="c.id" [selected]="moveTo() === c.id + ''">{{ c.name }}</option>
          }
        </select>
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
    </ng-container>
  `,
})
export class CategoriesPageComponent {
  forum = inject(ForumService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = signal(this.transloco.getActiveLang());

  protected icons = ICONS;
  protected field = FIELD;

  readonly editing = signal<Category | null>(null);
  readonly formOpen = signal(false);
  readonly form = signal<FormState>(EMPTY);
  readonly removeTarget = signal<Category | null>(null);
  readonly moveTo = signal('');

  constructor() {
    usePageTitle('appNav.categories');
    this.transloco.langChanges$.subscribe((l) => this.lang.set(l));
  }

  readonly staff = computed(() => this.forum.members().filter((m) => m.role !== 'membro'));

  readonly otherCategories = computed(() =>
    this.forum.categories().filter((c) => c.id !== this.removeTarget()?.id)
  );

  readonly crumbs = computed<Crumb[]>(() => {
    this.lang();
    return [
      { label: this.transloco.translate('appNav.dashboard'), href: '/app' },
      { label: this.transloco.translate('appNav.categories') },
    ];
  });

  moderatorsOf(category: Category): Member[] {
    return category.moderatorIds
      .map((id) => memberById(this.forum.members(), id))
      .filter((m): m is Member => Boolean(m));
  }

  patch(key: keyof FormState, value: string | boolean) {
    this.form.update((f) => ({ ...f, [key]: value }) as FormState);
  }

  openCreate() {
    this.editing.set(null);
    this.form.set(EMPTY);
    this.formOpen.set(true);
  }

  openEdit(category: Category) {
    this.editing.set(category);
    this.form.set({
      name: category.name,
      description: category.description,
      icon: category.icon,
      color: category.color,
      staffOnly: category.staffOnly,
      moderatorIds: [...category.moderatorIds],
    });
    this.formOpen.set(true);
  }

  openRemove(category: Category) {
    this.removeTarget.set(category);
    const other = this.forum.categories().find((c) => c.id !== category.id);
    this.moveTo.set(other ? String(other.id) : '');
  }

  toggleModerator(id: number) {
    this.form.update((prev) => ({
      ...prev,
      moderatorIds: prev.moderatorIds.includes(id)
        ? prev.moderatorIds.filter((x) => x !== id)
        : [...prev.moderatorIds, id],
    }));
  }

  save() {
    const form = this.form();
    if (!form.name.trim()) return;
    const editing = this.editing();
    if (editing) {
      this.forum.updateCategory(editing.id, { ...form, slug: slugify(form.name) });
      this.ui.notifySuccess(this.transloco.translate('categoriesAdmin.updated'));
    } else {
      this.forum.addCategory({
        ...form,
        slug: slugify(form.name) || `categoria-${this.forum.categories().length + 1}`,
        order: this.forum.categories().length + 1,
      });
      this.ui.notifySuccess(this.transloco.translate('categoriesAdmin.created'));
    }
    this.formOpen.set(false);
  }

  confirmRemove() {
    const target = this.removeTarget();
    const moveTo = this.moveTo();
    if (target) this.forum.removeCategory(target.id, moveTo ? Number(moveTo) : null);
    this.removeTarget.set(null);
    this.ui.notifySuccess(this.transloco.translate('categoriesAdmin.removed'));
  }
}
