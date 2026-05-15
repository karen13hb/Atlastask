import {
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  output,
} from '@angular/core';

@Directive({
  selector: '[appClickOutside]',
  standalone: true,
})
export class ClickOutsideDirective {
  private readonly host = inject(ElementRef<HTMLElement>);
  readonly appClickOutside = output<MouseEvent>();

  constructor() {
    const handler = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (target && !this.host.nativeElement.contains(target)) {
        this.appClickOutside.emit(event);
      }
    };
    setTimeout(() => document.addEventListener('mousedown', handler, true));
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('mousedown', handler, true);
    });
  }
}
