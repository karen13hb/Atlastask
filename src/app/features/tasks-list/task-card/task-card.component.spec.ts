import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi, beforeEach } from 'vitest';

import { TaskCardComponent } from './task-card.component';
import { Task, WorkflowState } from '../../../core/models/task.model';
import { PomodoroService } from '../../../core/services/pomodoro.service';
import { TaskService } from '../../../core/services/task.service';

const STATE: WorkflowState = { id: 'active', label: 'Active', tone: 'progress' };
const DONE_STATE: WorkflowState = { id: 'closed', label: 'Closed', tone: 'done' };

const baseTask: Task = {
  id: '1',
  title: 'Refactor authentication',
  description: 'Move to JWT and rotate sessions.',
  dueDate: '2030-01-15',
  state: 'active',
  completed: false,
  notes: [
    { id: '1', text: 'Backend handoff scheduled', createdAt: '2026-05-01T09:00:00Z' },
  ],
  history: [{ state: 'active', at: '2026-05-01T09:00:00Z' }],
  createdAt: '2026-05-01T09:00:00Z',
  order: 0,
};

function setupTaskService() {
  return {
    states: signal<WorkflowState[]>([STATE, DONE_STATE]),
    stateById: (id: string) => [STATE, DONE_STATE].find((s) => s.id === id),
  };
}

function setupPomodoroService() {
  return {
    state: signal({
      phase: 'idle' as const,
      taskId: null,
      startedAt: null,
      elapsed: 0,
      durationMs: 0,
    }),
    start: vi.fn(),
  };
}

describe('TaskCardComponent', () => {
  let taskServiceMock: ReturnType<typeof setupTaskService>;
  let pomodoroServiceMock: ReturnType<typeof setupPomodoroService>;

  beforeEach(() => {
    taskServiceMock = setupTaskService();
    pomodoroServiceMock = setupPomodoroService();

    TestBed.configureTestingModule({
      imports: [TaskCardComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: TaskService, useValue: taskServiceMock },
        { provide: PomodoroService, useValue: pomodoroServiceMock },
      ],
    });
  });

  function render(task: Task = baseTask) {
    const fixture = TestBed.createComponent(TaskCardComponent);
    fixture.componentRef.setInput('task', task);
    fixture.detectChanges();
    return fixture;
  }

  it('renders title and description from the input', () => {
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.title')!.textContent).toContain(
      'Refactor authentication'
    );
    expect(el.querySelector('.desc')!.textContent).toContain(
      'Move to JWT and rotate sessions.'
    );
  });

  it('shows a notes-count chip when the task has notes', () => {
    const fixture = render();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.meta__chip')!.textContent).toContain('1');
  });

  it('omits the notes chip when the task has none', () => {
    const fixture = render({ ...baseTask, notes: [] });
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.meta__chip')).toBeNull();
  });

  it('applies the done modifier when the task is completed', () => {
    const fixture = render({ ...baseTask, completed: true });
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.card')!.classList.contains('card--done')).toBe(
      true
    );
  });

  it('emits `toggle` with the task id when the checkbox is clicked', () => {
    const fixture = render();
    const handler = vi.fn();
    fixture.componentInstance.toggle.subscribe(handler);

    const checkbox = fixture.nativeElement.querySelector(
      '.checkbox'
    ) as HTMLButtonElement;
    checkbox.click();

    expect(handler).toHaveBeenCalledWith('1');
  });

  it('toggles the action menu open on ⋮ click', () => {
    const fixture = render();
    const menuBtn = fixture.nativeElement.querySelector(
      '.menu-btn'
    ) as HTMLButtonElement;

    expect(fixture.nativeElement.querySelector('.menu')).toBeNull();

    menuBtn.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.menu')).toBeTruthy();
    expect(fixture.componentInstance.menuOpen()).toBe(true);
  });

  it('emits `remove` when the Delete menu item is clicked', () => {
    const fixture = render();
    const handler = vi.fn();
    fixture.componentInstance.remove.subscribe(handler);

    fixture.componentInstance.menuOpen.set(true);
    fixture.detectChanges();

    const deleteBtn = fixture.nativeElement.querySelector(
      '.menu .danger'
    ) as HTMLButtonElement;
    deleteBtn.click();

    expect(handler).toHaveBeenCalledWith('1');
  });

  it('calls pomodoro.start when the Start focus menu item is clicked', () => {
    const fixture = render();
    fixture.componentInstance.menuOpen.set(true);
    fixture.detectChanges();

    const startBtn = Array.from(
      fixture.nativeElement.querySelectorAll('.menu button') as NodeListOf<HTMLButtonElement>
    ).find((b) => b.textContent?.includes('Start focus'))!;
    startBtn.click();

    expect(pomodoroServiceMock.start).toHaveBeenCalledWith('1');
  });
});
