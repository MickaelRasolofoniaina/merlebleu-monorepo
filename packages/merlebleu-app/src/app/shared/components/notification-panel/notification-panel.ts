import { Component, EventEmitter, Output, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TagModule } from 'primeng/tag';
import { NotificationDto, NotificationType } from '@merlebleu/shared';
import { NotificationService } from '../../services/notification.service';
import { formatNotificationDate } from '../../utils/date';
import {
  getNotificationTypeMeta,
  NotificationTypeMeta,
} from '../../utils/notification-type';

@Component({
  selector: 'app-notification-panel',
  imports: [RouterLink, TagModule],
  templateUrl: './notification-panel.html',
})
export class NotificationPanelComponent {
  protected readonly notificationService = inject(NotificationService);
  private readonly router = inject(Router);
  protected readonly formatNotificationDate = formatNotificationDate;
  protected readonly getNotificationTypeMeta = getNotificationTypeMeta;

  protected readonly accentClasses: Record<
    NotificationTypeMeta['severity'],
    string
  > = {
    success: 'border-l-green-500',
    warn: 'border-l-amber-500',
    danger: 'border-l-red-500',
    info: 'border-l-sky-500',
  };

  @Output() readonly notificationOpened = new EventEmitter<void>();

  protected onMarkAsRead(event: Event, notification: NotificationDto): void {
    event.stopPropagation();
    this.notificationService.markAsRead(notification.id).subscribe();
  }

  protected onNotificationClick(notification: NotificationDto): void {
    if (!notification.isRead) {
      this.notificationService.markAsRead(notification.id).subscribe();
    }

    this.notificationOpened.emit();

    if (notification.type === NotificationType.ORDER_DELETED) {
      return;
    }

    void this.router.navigate(['/sale/order/list'], {
      queryParams: { orderId: notification.orderId },
    });
  }
}
