import { Injectable, computed, signal } from '@angular/core';

export interface HistoryItem {
  label: string;
  undo: () => void;
  redo: () => void;
}

const MAX_STACK = 50;

@Injectable({ providedIn: 'root' })
export class HistoryService {
  private readonly past = signal<HistoryItem[]>([]);
  private readonly future = signal<HistoryItem[]>([]);

  readonly canUndo = computed(() => this.past().length > 0);
  readonly canRedo = computed(() => this.future().length > 0);

  push(item: HistoryItem): void {
    this.past.update((s) => {
      const next = [...s, item];
      return next.length > MAX_STACK ? next.slice(next.length - MAX_STACK) : next;
    });
    this.future.set([]);
  }

  undo(): HistoryItem | undefined {
    const stack = this.past();
    if (!stack.length) return undefined;
    const item = stack[stack.length - 1];
    this.past.set(stack.slice(0, -1));
    item.undo();
    this.future.update((s) => [...s, item]);
    return item;
  }

  redo(): HistoryItem | undefined {
    const stack = this.future();
    if (!stack.length) return undefined;
    const item = stack[stack.length - 1];
    this.future.set(stack.slice(0, -1));
    item.redo();
    this.past.update((s) => [...s, item]);
    return item;
  }

  clear(): void {
    this.past.set([]);
    this.future.set([]);
  }
}
