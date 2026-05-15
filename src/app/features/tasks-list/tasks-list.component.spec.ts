import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TasksListComponent } from './tasks-list.component';
import { Task, WorkflowState } from '../../core/models/task.model';
import { HistoryService } from '../../core/services/history.service';
import { PomodoroService } from '../../core/services/pomodoro.service';
import { SearchService } from '../../core/services/search.service';
import { TaskService } from '../../core/services/task.service';
import { ToastService } from '../../core/services/toast.service';

const STATES: WorkflowState[] = [
  { id: 'new', label: 'New', tone: 'todo' },
  { id: 'active', label: 'Active', tone: 'progress' },
  { id: 'resolved', label: 'Resolved', tone: 'review' },
  { id: 'closed', label: 'Closed', tone: 'done' },
];

function makeTask(over: Partial<Task>): Task {
  return {
    id: '0',
    title: 'Task',
    description: 'desc',
    dueDate: '2030-01-01',
    state: 'new',
    completed: false,
    notes: [],
    history: [],
    createdAt: '2026-01-01T00:00:00Z',
    order: 0,
    ...over,
  };
}

const TASKS: Task[] = [
  makeTask({ id: '1', title: 'Alpha task', state: 'new', order: 0 }),
  makeTask({ id: '2', title: 'Bravo task', state: 'active', order: 1 }),
  makeTask({ id: '3', title: 'Charlie task', state: 'active', order: 2 }),
  makeTask({ id: '4', title: 'Delta task', state: 'closed', completed: true, order: 3 }),
  makeTask({ id: '5', title: 'Echo task', state: 'new', order: 4 }),
  makeTask({ id: '6', title: 'Foxtrot task', state: 'new', order: 5 }),
  makeTask({ id: '7', title: 'Golf task', state: 'active', order: 6 }),
];

function buildTaskService() {
  const tasks = signal<Task[]>([...TASKS]);
  const states = signal<WorkflowState[]>(STATES);
  return {
    tasks,
    states,
    loading: signal(false),
    error: signal<string | null>(null),
    orderedTasks: () => [...tasks()].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    counters: () => {
      const list = tasks();
      const done = new Set(states().filter((s) => s.tone === 'done').map((s) => s.id));
      const result: Record<string, number> = { all: list.length, open: 0 };
      for (const s of states()) result[s.id] = 0;
      for (const t of list) {
        result[t.state] = (result[t.state] ?? 0) + 1;
        if (!done.has(t.state) && !t.completed) result['open']++;
      }
      return result;
    },
    isDoneState: (id: string) =>
      states().some((s) => s.id === id && s.tone === 'done'),
    taskById: (id: string) => tasks().find((t) => t.id === id),
    stateById: (id: string) => states().find((s) => s.id === id),
    toggleCompleted: vi.fn(),
    removeTask: vi.fn((id: string) => {
      const removed = tasks().find((t) => t.id === id);
      tasks.update((list) => list.filter((t) => t.id !== id));
      return removed;
    }),
    restoreTask: vi.fn(),
    retry: vi.fn(),
  };
}

describe('TasksListComponent', () => {
  let taskService: ReturnType<typeof buildTaskService>;
  let searchService: { query: ReturnType<typeof signal>; set: ReturnType<typeof vi.fn>; clear: ReturnType<typeof vi.fn> };
  let toastService: { ok: ReturnType<typeof vi.fn>; err: ReturnType<typeof vi.fn>; info: ReturnType<typeof vi.fn> };
  let historyService: { push: ReturnType<typeof vi.fn>; undo: ReturnType<typeof vi.fn>; redo: ReturnType<typeof vi.fn>; canUndo: ReturnType<typeof signal>; canRedo: ReturnType<typeof signal> };

  beforeEach(() => {
    taskService = buildTaskService();
    searchService = {
      query: signal(''),
      set: vi.fn(),
      clear: vi.fn(),
    };
    toastService = { ok: vi.fn(), err: vi.fn(), info: vi.fn() };
    historyService = {
      push: vi.fn(),
      undo: vi.fn(),
      redo: vi.fn(),
      canUndo: signal(false),
      canRedo: signal(false),
    };

    TestBed.configureTestingModule({
      imports: [TasksListComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: TaskService, useValue: taskService },
        { provide: SearchService, useValue: searchService },
        { provide: ToastService, useValue: toastService },
        { provide: HistoryService, useValue: historyService },
        { provide: PomodoroService, useValue: { state: signal({ phase: 'idle', taskId: null, startedAt: null, elapsed: 0, durationMs: 0 }), start: vi.fn() } },
      ],
    });
  });

  function render() {
    const fixture = TestBed.createComponent(TasksListComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('returns all tasks when filter is "all"', () => {
    const fixture = render();
    expect(fixture.componentInstance.filtered().length).toBe(7);
  });

  it('returns only non-completed, non-done-tone tasks when filter is "open"', () => {
    const fixture = render();
    fixture.componentInstance.setFilter('open');
    expect(
      fixture.componentInstance.filtered().every((t) => !t.completed && t.state !== 'closed')
    ).toBe(true);
    expect(fixture.componentInstance.filtered().length).toBe(6);
  });

  it('returns only tasks of the chosen state when filter is a state id', () => {
    const fixture = render();
    fixture.componentInstance.setFilter('active');
    const ids = fixture.componentInstance.filtered().map((t) => t.id);
    expect(ids).toEqual(['2', '3', '7']);
  });

  it('search filters the visible tasks by title (case-insensitive)', () => {
    const fixture = render();
    searchService.query.set('CHARLIE');
    const ids = fixture.componentInstance.filtered().map((t) => t.id);
    expect(ids).toEqual(['3']);
  });

  it('paginates with 5 per page and computes total pages', () => {
    const fixture = render();
    expect(fixture.componentInstance.paged().length).toBe(5);
    expect(fixture.componentInstance.totalPages()).toBe(2);
    fixture.componentInstance.nextPage();
    expect(fixture.componentInstance.paged().length).toBe(2);
  });

  it('onRemove calls TaskService.removeTask and pushes a history entry', () => {
    const fixture = render();
    fixture.componentInstance.onRemove('1');
    expect(taskService.removeTask).toHaveBeenCalledWith('1');
    expect(historyService.push).toHaveBeenCalled();
    expect(toastService.ok).toHaveBeenCalled();
  });

  it('onToggle calls toggleCompleted and pushes a history entry', () => {
    const fixture = render();
    fixture.componentInstance.onToggle('1');
    expect(taskService.toggleCompleted).toHaveBeenCalledWith('1');
    expect(historyService.push).toHaveBeenCalled();
  });

  it('shows the empty state when there are no matches', () => {
    const fixture = render();
    searchService.query.set('zzznever-matches');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.empty')).toBeTruthy();
  });
});
