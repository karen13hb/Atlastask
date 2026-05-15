import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  computed,
  inject,
  viewChild,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { HistoryService } from '../../core/services/history.service';
import { SearchService } from '../../core/services/search.service';
import { ThemeService } from '../../core/services/theme.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'app-top-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, IconComponent],
  templateUrl: './top-bar.component.html',
  styleUrl: './top-bar.component.scss',
})
export class TopBarComponent {
  readonly search = inject(SearchService);
  readonly theme = inject(ThemeService);
  readonly history = inject(HistoryService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  readonly isDark = computed(() => this.theme.settings().mode === 'dark');
  readonly initial = computed(() => 'A');

  onSearch(ev: Event): void {
    const value = (ev.target as HTMLInputElement).value;
    this.search.set(value);
  }

  onEsc(): void {
    if (this.search.query()) {
      this.search.clear();
    } else {
      this.searchInput()?.nativeElement.blur();
    }
  }

  onUndo(): void {
    const item = this.history.undo();
    if (item) this.toast.info(`Undid: ${item.label}`);
  }

  onRedo(): void {
    const item = this.history.redo();
    if (item) this.toast.info(`Redid: ${item.label}`);
  }

  @HostListener('window:keydown', ['$event'])
  onKey(ev: KeyboardEvent): void {
    const meta = ev.metaKey || ev.ctrlKey;
    const target = ev.target as HTMLElement | null;
    const inField =
      !!target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable);

    if (meta && ev.key.toLowerCase() === 'k') {
      ev.preventDefault();
      this.searchInput()?.nativeElement.focus();
      this.searchInput()?.nativeElement.select();
      return;
    }
    if (ev.key === '/' && !inField) {
      ev.preventDefault();
      this.searchInput()?.nativeElement.focus();
      return;
    }
    if (meta && ev.key.toLowerCase() === 'z' && !inField) {
      ev.preventDefault();
      if (ev.shiftKey) this.onRedo();
      else this.onUndo();
      return;
    }
    if (meta && ev.key.toLowerCase() === 'y' && !inField) {
      ev.preventDefault();
      this.onRedo();
      return;
    }
    if (ev.key === 'Escape' && this.search.query()) {
      this.search.clear();
    }
  }
}
