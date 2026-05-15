import { Injectable, signal } from '@angular/core';
import { Toast, ToastAction, ToastKind } from '../models/task.model';
import { newId } from '../utils/date.utils';

const DEFAULT_DURATION = 4500;

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);

  push(
    message: string,
    opts: {
      kind?: ToastKind;
      action?: ToastAction;
      duration?: number;
    } = {}
  ): string {
    const id = newId('toast');
    const toast: Toast = {
      id,
      kind: opts.kind ?? 'ok',
      message,
      action: opts.action,
      duration: opts.duration ?? DEFAULT_DURATION,
    };
    this.toasts.update((list) => [...list, toast]);
    if (toast.duration && toast.duration > 0) {
      setTimeout(() => this.dismiss(id), toast.duration);
    }
    return id;
  }

  ok(message: string, action?: ToastAction) {
    return this.push(message, { kind: 'ok', action });
  }

  err(message: string, action?: ToastAction) {
    return this.push(message, { kind: 'err', action });
  }

  info(message: string, action?: ToastAction) {
    return this.push(message, { kind: 'info', action });
  }

  dismiss(id: string): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  clear(): void {
    this.toasts.set([]);
  }
}
