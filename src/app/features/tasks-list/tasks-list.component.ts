import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Task } from '../../core/models/task.model';
import { HistoryService } from '../../core/services/history.service';
import { SearchService } from '../../core/services/search.service';
import { TaskService } from '../../core/services/task.service';
import { ToastService } from '../../core/services/toast.service';
import { BannerComponent } from '../../shared/components/banner/banner.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { TaskCardComponent } from './task-card/task-card.component';

const PAGE_SIZE = 5;

type FilterKey = 'all' | 'open' | string;

@Component({
  selector: 'app-tasks-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TaskCardComponent, BannerComponent, IconComponent],
  templateUrl: './tasks-list.component.html',
  styleUrl: './tasks-list.component.scss',
})
export class TasksListComponent {
  readonly tasks = inject(TaskService);
  readonly search = inject(SearchService);
  private readonly toast = inject(ToastService);
  private readonly history = inject(HistoryService);

  readonly filter = signal<FilterKey>('all');
  readonly page = signal<number>(1);
  readonly skeletonRange = [0, 1, 2, 3, 4];

  readonly doneTotal = computed(() =>
    this.tasks
      .states()
      .filter((s) => s.tone === 'done')
      .reduce((sum, s) => sum + (this.tasks.counters()[s.id] || 0), 0)
  );

  readonly progressTotal = computed(() =>
    this.tasks
      .states()
      .filter((s) => s.tone === 'progress')
      .reduce((sum, s) => sum + (this.tasks.counters()[s.id] || 0), 0)
  );

  readonly filtered = computed<Task[]>(() => {
    const f = this.filter();
    const q = this.search.query().trim().toLowerCase();
    return this.tasks
      .orderedTasks()
      .filter((t) => {
        if (f === 'all') return true;
        if (f === 'open') return !this.tasks.isDoneState(t.state) && !t.completed;
        return t.state === f;
      })
      .filter((t) => {
        if (!q) return true;
        if (t.title.toLowerCase().includes(q)) return true;
        if (t.description.toLowerCase().includes(q)) return true;
        return t.notes.some((n) => n.text.toLowerCase().includes(q));
      });
  });

  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filtered().length / PAGE_SIZE))
  );

  readonly paged = computed<Task[]>(() => {
    const p = Math.min(this.page(), this.totalPages());
    return this.filtered().slice((p - 1) * PAGE_SIZE, p * PAGE_SIZE);
  });

  readonly pageNumbers = computed<number[]>(() => {
    const total = this.totalPages();
    return Array.from({ length: total }, (_, i) => i + 1);
  });

  readonly emptyTitle = computed(() => {
    if (this.search.query()) return 'No matches';
    if (this.filter() === 'all') return 'No tasks yet';
    return 'Nothing here';
  });

  readonly emptyHint = computed(() => {
    if (this.search.query())
      return 'Try a different word, or clear the search to see everything.';
    if (this.filter() === 'all') return 'Create your first task to get started.';
    return 'Switch filters or create a new task.';
  });

  constructor() {
    effect(() => {
      this.filter();
      this.search.query();
      this.page.set(1);
    });
  }

  setFilter(key: FilterKey): void {
    this.filter.set(key);
  }

  setPage(n: number): void {
    this.page.set(n);
  }

  nextPage(): void {
    this.page.update((p) => Math.min(p + 1, this.totalPages()));
  }

  prevPage(): void {
    this.page.update((p) => Math.max(1, p - 1));
  }

  onToggle(id: string): void {
    const before = this.tasks.taskById(id);
    if (!before) return;
    const snap = { completed: before.completed, state: before.state };
    this.tasks.toggleCompleted(id);
    const after = this.tasks.taskById(id);
    this.history.push({
      label: after?.completed ? 'Complete task' : 'Reopen task',
      undo: () =>
        this.tasks.updateTask(id, { completed: snap.completed, state: snap.state }),
      redo: () => this.tasks.toggleCompleted(id),
    });
    this.toast.ok(
      after?.completed ? 'Task completed' : 'Task reopened',
      { label: 'Undo', kbd: '⌘Z', onClick: () => this.history.undo() }
    );
  }

  onRemove(id: string): void {
    const task = this.tasks.removeTask(id);
    if (!task) return;
    this.history.push({
      label: 'Delete task',
      undo: () => this.tasks.restoreTask(task),
      redo: () => this.tasks.removeTask(task.id),
    });
    this.toast.ok(`Deleted "${task.title}"`, {
      label: 'Undo',
      kbd: '⌘Z',
      onClick: () => this.history.undo(),
    });
  }
}
