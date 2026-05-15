import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';
import { ThemeMode, ThemeSettings } from '../models/task.model';

const STORAGE_KEY = 'atlas.theme.v1';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly doc = inject(DOCUMENT);

  readonly settings = signal<ThemeSettings>(this.load());

  constructor() {
    effect(() => {
      const { mode } = this.settings();
      const el = this.doc.documentElement;
      el.setAttribute('data-mode', mode);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings()));
      } catch {
        /* localStorage unavailable */
      }
    });
  }

  setMode(mode: ThemeMode): void {
    this.settings.set({ mode });
  }

  toggleMode(): void {
    this.settings.update((s) => ({
      mode: s.mode === 'dark' ? 'light' : 'dark',
    }));
  }

  private load(): ThemeSettings {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ThemeSettings;
        if (parsed.mode === 'dark' || parsed.mode === 'light') {
          return parsed;
        }
      }
    } catch {
      /* ignore */
    }
    return { mode: 'dark' };
  }
}
