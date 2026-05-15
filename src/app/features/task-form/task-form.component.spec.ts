import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TaskFormComponent } from './task-form.component';
import { Task, WorkflowState } from '../../core/models/task.model';
import { HistoryService } from '../../core/services/history.service';
import { TaskService } from '../../core/services/task.service';
import { ToastService } from '../../core/services/toast.service';

const STATES: WorkflowState[] = [
  { id: 'new', label: 'New', tone: 'todo' },
  { id: 'active', label: 'Active', tone: 'progress' },
  { id: 'closed', label: 'Closed', tone: 'done' },
];

function buildTaskService() {
  const tasks = signal<Task[]>([]);
  const states = signal<WorkflowState[]>(STATES);
  return {
    tasks,
    states,
    addTask: vi.fn(
      (input: Omit<Task, 'id' | 'createdAt' | 'history' | 'order'>): Task => {
        const created: Task = {
          ...input,
          id: '42',
          createdAt: '2026-01-01T00:00:00Z',
          history: [{ state: input.state, at: '2026-01-01T00:00:00Z' }],
          order: 0,
        };
        tasks.update((list) => [...list, created]);
        return created;
      }
    ),
    updateTask: vi.fn(),
    removeTask: vi.fn(),
    restoreTask: vi.fn(),
    taskById: (id: string) => tasks().find((t) => t.id === id),
    stateById: (id: string) => states().find((s) => s.id === id),
    isDoneState: (id: string) => states().some((s) => s.id === id && s.tone === 'done'),
  };
}

describe('TaskFormComponent', () => {
  let taskService: ReturnType<typeof buildTaskService>;
  let toast: { ok: ReturnType<typeof vi.fn>; err: ReturnType<typeof vi.fn>; info: ReturnType<typeof vi.fn> };
  let history: { push: ReturnType<typeof vi.fn>; undo: ReturnType<typeof vi.fn>; redo: ReturnType<typeof vi.fn>; canUndo: ReturnType<typeof signal>; canRedo: ReturnType<typeof signal> };
  let routerNavigate: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    taskService = buildTaskService();
    toast = { ok: vi.fn(), err: vi.fn(), info: vi.fn() };
    history = {
      push: vi.fn(),
      undo: vi.fn(),
      redo: vi.fn(),
      canUndo: signal(false),
      canRedo: signal(false),
    };
    routerNavigate = vi.fn().mockResolvedValue(true);

    TestBed.configureTestingModule({
      imports: [TaskFormComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        { provide: TaskService, useValue: taskService },
        { provide: ToastService, useValue: toast },
        { provide: HistoryService, useValue: history },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: convertToParamMap({}) },
          },
        },
        { provide: Router, useValue: { navigate: routerNavigate, navigateByUrl: routerNavigate } },
      ],
    });
  });

  function render() {
    const fixture = TestBed.createComponent(TaskFormComponent);
    fixture.componentInstance.ngOnInit();
    fixture.detectChanges();
    return fixture;
  }

  it('defaults state to the first workflow state on /new', () => {
    const fixture = render();
    expect(fixture.componentInstance.form.controls.state.value).toBe('new');
  });

  it('flags the form invalid when required fields are empty', () => {
    const fixture = render();
    fixture.componentInstance.form.controls.title.setValue('');
    fixture.componentInstance.form.controls.description.setValue('');
    fixture.componentInstance.form.controls.dueDate.setValue('');
    expect(fixture.componentInstance.form.invalid).toBe(true);
  });

  it('reveals title errors after submit attempt', () => {
    const fixture = render();
    fixture.componentInstance.form.controls.title.setValue('');
    fixture.componentInstance.onSubmit();
    expect(fixture.componentInstance.hasError('title')).toBe(true);
    expect(toast.err).toHaveBeenCalled();
    expect(taskService.addTask).not.toHaveBeenCalled();
  });

  it('rejects titles longer than 120 characters', () => {
    const fixture = render();
    fixture.componentInstance.form.controls.title.setValue('a'.repeat(121));
    expect(
      fixture.componentInstance.form.controls.title.hasError('maxlength')
    ).toBe(true);
  });

  it('creates a task on submit when the form is valid', () => {
    const fixture = render();
    fixture.componentInstance.form.patchValue({
      title: 'New task',
      description: 'It does a thing',
      dueDate: '2030-06-01',
      state: 'active',
    });

    fixture.componentInstance.onSubmit();

    expect(taskService.addTask).toHaveBeenCalledTimes(1);
    const arg = taskService.addTask.mock.calls[0][0];
    expect(arg.title).toBe('New task');
    expect(arg.description).toBe('It does a thing');
    expect(arg.state).toBe('active');
    expect(arg.completed).toBe(false);

    expect(history.push).toHaveBeenCalled();
    expect(toast.ok).toHaveBeenCalled();
    expect(routerNavigate).toHaveBeenCalledWith(['/task', '42']);
  });

  it('flags empty notes as invalid via the custom validator', () => {
    const fixture = render();
    fixture.componentInstance.addNote();
    expect(
      fixture.componentInstance.form.controls.notes.hasError('emptyNote')
    ).toBe(true);
  });

  it('marks completed=true when submitting with a done-tone state', () => {
    const fixture = render();
    fixture.componentInstance.form.patchValue({
      title: 'Already finished',
      description: 'Was completed before being filed',
      dueDate: '2030-06-01',
      state: 'closed',
    });
    fixture.componentInstance.onSubmit();
    const arg = taskService.addTask.mock.calls[0][0];
    expect(arg.completed).toBe(true);
  });
});
