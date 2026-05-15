import { ErrorHandler, Injectable, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ToastService } from './toast.service';

@Injectable()
export class AppErrorHandler implements ErrorHandler {
  private readonly toast = inject(ToastService);

  handleError(err: unknown): void {
    console.error(err);
    this.toast.err(this.extractMessage(err));
  }

  private extractMessage(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 0) {
        return 'Network unreachable. Check your connection.';
      }
      if (err.status >= 500) {
        return 'The server hit an error. Try again in a moment.';
      }
      if (err.status === 404) {
        return 'We could not find what you were looking for.';
      }
      return err.message || `Request failed (${err.status}).`;
    }
    if (err instanceof Error) {
      return err.message || 'Something went wrong.';
    }
    if (typeof err === 'string') return err;
    return 'Something went wrong.';
  }
}
