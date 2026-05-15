import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  DbSnapshot,
  HistoryEntry,
  Note,
  Task,
  WorkflowState,
} from '../models/task.model';
import { newId, nowIso } from '../utils/date.utils';
import { ToastService } from './toast.service';

const STORAGE_KEY = 'atlas.db.v2';
const SIMULATED_DELAY = 200;

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

@Injectable({ providedIn: 'root' })
export class TaskService {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private quotaWarned = false;

  readonly tasks = signal<Task[]>([]);
  readonly states = signal<WorkflowState[]>([]);
  readonly loading = signal<boolean>(true);
  readonly error = signal<string | null>(null);

  readonly orderedTasks = computed(() =>
    [...this.tasks()].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  );

  readonly tasksByState = computed(() => {
    const map = new Map<string, Task[]>();
    for (const state of this.states()) map.set(state.id, []);
    for (const task of this.orderedTasks()) {
      const arr = map.get(task.state) ?? [];
      arr.push(task);
      map.set(task.state, arr);
    }
    return map;
  });

  readonly doneStateIds = computed<Set<string>>(
    () => new Set(this.states().filter((s) => s.tone === 'done').map((s) => s.id))
  );

  readonly doneStateId = computed<string | null>(() => {
    const ids = this.doneStateIds();
    return ids.size ? ids.values().next().value ?? null : null;
  });

  readonly counters = computed(() => {
    const list = this.tasks();
    const done = this.doneStateIds();
    const result: Record<string, number> = { all: list.length, open: 0 };
    for (const state of this.states()) result[state.id] = 0;
    for (const t of list) {
      result[t.state] = (result[t.state] ?? 0) + 1;
      if (!done.has(t.state) && !t.completed) result['open']++;
    }
    return result;
  });

  isDoneState(stateId: string | undefined | null): boolean {
    if (!stateId) return false;
    return this.doneStateIds().has(stateId);
  }

  constructor() {
    this.load();
    effect(() => {
      const tasks = this.tasks();
      const states = this.states();
      if (this.loading()) return;
      this.persist(tasks, states);
    });
  }

  taskById(id: string): Task | undefined {
    return this.tasks().find((t) => t.id === id);
  }

  stateById(id: string): WorkflowState | undefined {
    return this.states().find((s) => s.id === id);
  }

  private async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      await sleep(SIMULATED_DELAY);
      const snap = this.readStorage();
      if (snap) {
        this.tasks.set(snap.tasks);
        this.states.set(snap.states);
      } else {
        const fresh = await firstValueFrom(
          this.http.get<DbSnapshot>('db.json')
        );
        this.tasks.set(fresh.tasks);
        this.states.set(fresh.states);
      }
      this.repairOrphanedStates();
    } catch (err) {
      console.error(err);
      this.error.set(
        'We could not load your tasks. Check your connection and retry.'
      );
    } finally {
      this.loading.set(false);
    }
  }

  async retry(): Promise<void> {
    await this.load();
  }

  resetSeed = async (): Promise<void> => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    await this.load();
  };

  setTasks(tasks: Task[]): void {
    this.tasks.set(tasks);
  }

  setStates(states: WorkflowState[]): void {
    this.states.set(states);
  }

  addTask(input: Omit<Task, 'id' | 'createdAt' | 'history' | 'order'>): Task {
    const id = String(this.nextTaskNumber());
    const now = nowIso();
    const order = this.tasks().length;
    const task: Task = {
      ...input,
      id,
      createdAt: now,
      order,
      history: [{ state: input.state, at: now }],
      notes: input.notes ?? [],
    };
    this.tasks.update((list) => [...list, task]);
    return task;
  }

  updateTask(id: string, patch: Partial<Task>): Task | undefined {
    let updated: Task | undefined;
    this.tasks.update((list) =>
      list.map((t) => {
        if (t.id !== id) return t;
        const next: Task = { ...t, ...patch };
        if (patch.state && patch.state !== t.state) {
          const entry: HistoryEntry = { state: patch.state, at: nowIso() };
          next.history = [...t.history, entry];
        }
        updated = next;
        return next;
      })
    );
    return updated;
  }

  removeTask(id: string): Task | undefined {
    const existing = this.taskById(id);
    if (!existing) return undefined;
    this.tasks.update((list) => list.filter((t) => t.id !== id));
    return existing;
  }

  restoreTask(task: Task): void {
    this.tasks.update((list) => {
      if (list.some((t) => t.id === task.id)) return list;
      return [...list, task].sort(
        (a, b) => (a.order ?? 0) - (b.order ?? 0)
      );
    });
  }

  toggleCompleted(id: string): Task | undefined {
    const task = this.taskById(id);
    if (!task) return undefined;
    const completed = !task.completed;
    const patch: Partial<Task> = { completed };
    const doneId = this.doneStateId();
    if (completed && doneId && !this.isDoneState(task.state)) {
      patch.state = doneId;
    }
    return this.updateTask(id, patch);
  }

  moveTask(id: string, newState: string): Task | undefined {
    const task = this.taskById(id);
    if (!task || task.state === newState) return task;
    return this.updateTask(id, {
      state: newState,
      completed: this.isDoneState(newState),
    });
  }

  reorder(orderedIds: string[]): void {
    const map = new Map(orderedIds.map((id, idx) => [id, idx]));
    this.tasks.update((list) =>
      list.map((t) =>
        map.has(t.id) ? { ...t, order: map.get(t.id)! } : t
      )
    );
  }

  addNote(taskId: string, text: string): Note | undefined {
    const trimmed = text.trim();
    if (!trimmed) return undefined;
    const note: Note = {
      id: String(this.nextNoteNumber()),
      text: trimmed,
      createdAt: nowIso(),
    };
    this.updateTask(taskId, {
      notes: [...(this.taskById(taskId)?.notes ?? []), note],
    });
    return note;
  }

  removeNote(taskId: string, noteId: string): Note | undefined {
    const task = this.taskById(taskId);
    if (!task) return undefined;
    const removed = task.notes.find((n) => n.id === noteId);
    if (!removed) return undefined;
    this.updateTask(taskId, {
      notes: task.notes.filter((n) => n.id !== noteId),
    });
    return removed;
  }

  addState(label: string, tone: WorkflowState['tone'] = 'todo'): WorkflowState {
    const state: WorkflowState = {
      id: newId('state'),
      label: label.trim(),
      tone,
    };
    this.states.update((list) => [...list, state]);
    return state;
  }

  updateState(id: string, patch: Partial<WorkflowState>): void {
    this.states.update((list) =>
      list.map((s) => (s.id === id ? { ...s, ...patch } : s))
    );
  }

  removeState(id: string): { state: WorkflowState; reassigned: Task[] } | undefined {
    const state = this.stateById(id);
    if (!state) return undefined;
    const fallback =
      this.states().find((s) => s.id !== id)?.id ?? 'todo';
    const reassigned: Task[] = [];
    this.tasks.update((list) =>
      list.map((t) => {
        if (t.state !== id) return t;
        reassigned.push(t);
        return { ...t, state: fallback };
      })
    );
    this.states.update((list) => list.filter((s) => s.id !== id));
    return { state, reassigned };
  }

  private repairOrphanedStates(): void {
    const known = new Set(this.states().map((s) => s.id));
    const fallback = this.doneStateId() ?? this.states()[0]?.id;
    if (!fallback) return;
    let changed = false;
    const repaired = this.tasks().map((t) => {
      if (known.has(t.state)) return t;
      changed = true;
      return { ...t, state: fallback };
    });
    if (changed) this.tasks.set(repaired);
  }

  private nextTaskNumber(): number {
    const nums = this.tasks()
      .map((t) => parseInt(t.id, 10))
      .filter((n) => Number.isFinite(n));
    return (nums.length ? Math.max(...nums) : 0) + 1;
  }

  private nextNoteNumber(): number {
    const nums = this.tasks()
      .flatMap((t) => t.notes.map((n) => parseInt(n.id, 10)))
      .filter((n) => Number.isFinite(n));
    return (nums.length ? Math.max(...nums) : 0) + 1;
  }

  private readStorage(): DbSnapshot | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as DbSnapshot;
      if (!parsed?.tasks || !parsed?.states) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  private persist(tasks: Task[], states: WorkflowState[]): void {
    try {
      const snap: DbSnapshot = { tasks, states };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snap));
    } catch (err) {
      const isQuota =
        err instanceof DOMException && err.name === 'QuotaExceededError';
      if (isQuota && !this.quotaWarned) {
        this.quotaWarned = true;
        queueMicrotask(() =>
          this.toast.err(
            'Storage is full — your changes won’t survive a reload.'
          )
        );
      }
      console.error('Persist failed', err);
    }
  }
}
