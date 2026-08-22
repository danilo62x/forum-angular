import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  computed,
  inject,
  signal,
} from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { ForumService } from '../../core/services/forum.service';
import { UiService } from '../../core/services/ui.service';
import { buildReplyTree } from '../../core/data/query';
import type { Topic } from '../../core/data/types';
import { IconComponent } from '../ui/icon-base.component';
import { EmptyStateComponent } from '../ui/empty-state.component';
import { ReplyItemComponent } from './reply-item.component';

/**
 * Respostas em dois níveis. A melhor resposta sobe para o topo e a sub-thread
 * pode ser recolhida — o estado de recolhida fica na store de UI.
 */
@Component({
  selector: 'app-reply-tree',
  standalone: true,
  imports: [TranslocoModule, IconComponent, EmptyStateComponent, ReplyItemComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (nodes().length === 0) {
        <app-empty-state
          icon="message-circle"
          [title]="t('topic.noRepliesTitle')"
          [description]="t('topic.noRepliesDesc')"
        />
      } @else {
        <div class="space-y-4">
          @for (node of nodes(); track node.reply.id) {
            <div class="space-y-3">
              <app-reply-item
                [reply]="node.reply"
                [topic]="topic"
                [depth]="0"
                [canModerate]="canModerate"
                [canReply]="canReply"
                [reportable]="reportable"
                [highlighted]="highlightId === node.reply.id"
                (replyTo)="replyTo.emit($event)"
                (report)="report.emit($event)"
              />

              @if (node.children.length > 0) {
                <div class="ml-3 border-l-2 border-themed pl-3 sm:ml-6 sm:pl-5">
                  <button
                    type="button"
                    (click)="ui.toggleThread(node.reply.id)"
                    class="mb-3 inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-muted transition hover:text-brand-600"
                  >
                    <app-icon
                      [name]="ui.collapsedThreads().includes(node.reply.id) ? 'chevron-right' : 'chevron-down'"
                      [size]="13"
                    />
                    {{
                      ui.collapsedThreads().includes(node.reply.id)
                        ? t('topic.showThread', { count: node.children.length })
                        : t('topic.hideThread', { count: node.children.length })
                    }}
                  </button>

                  @if (!ui.collapsedThreads().includes(node.reply.id)) {
                    <div class="space-y-3">
                      @for (child of node.children; track child.id) {
                        <app-reply-item
                          [reply]="child"
                          [topic]="topic"
                          [depth]="1"
                          [canModerate]="canModerate"
                          [canReply]="canReply"
                          [reportable]="reportable"
                          [highlighted]="highlightId === child.id"
                          (replyTo)="replyTo.emit($event)"
                          (report)="report.emit($event)"
                        />
                      }
                    </div>
                  }
                </div>
              }
            </div>
          }
        </div>
      }
    </ng-container>
  `,
})
export class ReplyTreeComponent {
  private forum = inject(ForumService);
  ui = inject(UiService);

  @Input({ required: true }) set topic(v: Topic) {
    this._topic.set(v);
  }
  get topic() {
    return this._topic();
  }
  private _topic = signal<Topic>({} as Topic);

  @Input() set canModerate(v: boolean) {
    this._canModerate.set(v);
  }
  get canModerate() {
    return this._canModerate();
  }
  private _canModerate = signal(false);

  @Input() canReply = false;
  @Input() reportable = false;
  /** Âncora vinda da busca ou da fila de denúncias. */
  @Input() highlightId: number | null = null;

  @Output() replyTo = new EventEmitter<number>();
  @Output() report = new EventEmitter<number>();

  readonly nodes = computed(() =>
    buildReplyTree(this.forum.replies(), this._topic().id, this._canModerate())
  );
}
