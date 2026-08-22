import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { BadgeComponent } from '../ui/badge.component';
import type { MemberRole, ReportReason, TopicStatus } from '../../core/data/types';

const STATUS_COLOR: Record<TopicStatus, 'brand' | 'success' | 'warning' | 'error' | 'gray'> = {
  aberto: 'success',
  fechado: 'gray',
  fixado: 'brand',
  oculto: 'error',
};

const STATUS_ICON: Record<TopicStatus, string> = {
  aberto: 'message-circle',
  fechado: 'lock',
  fixado: 'pin',
  oculto: 'eye-off',
};

@Component({
  selector: 'app-topic-status-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge *transloco="let t" [color]="color" [icon]="icon">{{ t('status.' + status) }}</app-badge>
  `,
})
export class TopicStatusPillComponent {
  @Input({ required: true }) set status(v: TopicStatus) {
    this._status = v;
  }
  get status() {
    return this._status;
  }
  private _status: TopicStatus = 'aberto';

  get color() {
    return STATUS_COLOR[this._status];
  }
  get icon() {
    return STATUS_ICON[this._status];
  }
}

@Component({
  selector: 'app-solved-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-badge *transloco="let t" color="success" icon="check-circle">{{ t('status.solved') }}</app-badge>`,
})
export class SolvedPillComponent {}

const ROLE_COLOR: Record<MemberRole, 'brand' | 'warning' | 'gray'> = {
  membro: 'gray',
  moderador: 'brand',
  admin: 'warning',
};

@Component({
  selector: 'app-role-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge *transloco="let t" [color]="color" [icon]="role === 'membro' ? 'user' : 'shield'">
      {{ t('role.' + role) }}
    </app-badge>
  `,
})
export class RolePillComponent {
  @Input({ required: true }) role: MemberRole = 'membro';

  get color() {
    return ROLE_COLOR[this.role];
  }
}

const REASON_COLOR: Record<ReportReason, 'error' | 'warning' | 'gray' | 'brand'> = {
  spam: 'error',
  ofensa: 'warning',
  'fora-do-tema': 'gray',
  duplicado: 'brand',
};

@Component({
  selector: 'app-reason-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-badge *transloco="let t" [color]="color">{{ t('reason.' + reason) }}</app-badge>`,
})
export class ReasonPillComponent {
  @Input({ required: true }) reason: ReportReason = 'spam';

  get color() {
    return REASON_COLOR[this.reason];
  }
}

@Component({
  selector: 'app-muted-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge *transloco="let t" color="warning" icon="volume-x">
      {{ t('members.mutedFor', { count: days }) }}
    </app-badge>
  `,
})
export class MutedPillComponent {
  @Input({ required: true }) until = '';

  get days() {
    return Math.max(1, Math.ceil((new Date(this.until).getTime() - Date.now()) / 86400000));
  }
}

@Component({
  selector: 'app-banned-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-badge *transloco="let t" color="error" icon="user-x">{{ t('members.banned') }}</app-badge>`,
})
export class BannedPillComponent {}
