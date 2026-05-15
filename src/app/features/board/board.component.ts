import {
  CdkDragDrop,
  DragDropModule,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Task, WorkflowState } from '../../core/models/task.model';
import { HistoryService } from '../../core/services/history.service';
import { SearchService } from '../../core/services/search.service';
import { TaskService } from '../../core/services/task.service';
import { ToastService } from '../../core/services/toast.service';
import { fmtShort, isOverdue } from '../../core/utils/date.utils';
import { BannerComponent } from '../../shared/components/banner/banner.component';
import { IconComponent } from '../../shared/components/icon/icon.component';

type FilterKey = 'all' | 'open' | string;

@Component({
  selector: 'app-board',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DragDropModule, IconComponent, BannerComponent],
  templateUrl: './board.component.html',
  styleUrl: './board.component.scss',
})
export class BoardComponent {
  readonly tasks = inject(TaskService);
  readonly search = inject(SearchService);
  private readonly toast = inject(ToastService);
  private readonly history = inject(HistoryService);

  readonly filter = signal<FilterKey>('all');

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

  readonly visibleStates = computed<WorkflowState[]>(() => this.tasks.states());

  readonly activeStates = computed<WorkflowState[]>(() => {
    const f = this.filter();
    if (f === 'all' || f === 'open') return this.tasks.states();
    return this.tasks.states().filter((s) => s.id === f);
  });

  readonly tasksByState = (stateId: string): Task[] => {
    const q = this.search.query().trim().toLowerCase();
    const f = this.filter();
    return this.tasks
      .orderedTasks()
      .filter((t) => t.state === stateId)
      .filter((t) => {
        if (f === 'all') return true;
        if (f === 'open') return !t.completed && !this.tasks.isDoneState(t.state);
        return true;
      })
      .filter((t) => {
        if (!q) return true;
        if (t.title.toLowerCase().includes(q)) return true;
        if (t.description.toLowerCase().includes(q)) return true;
        return t.notes.some((n) => n.text.toLowerCase().includes(q));
      });
  };

  readonly fmtShort = fmtShort;
  readonly isOverdue = isOverdue;

  onDrop(event: CdkDragDrop<string>): void {
    const sourceState = event.previousContainer.data;
    const targetState = event.container.data;
    const taskId = event.item.data as string;

    if (sourceState === targetState && event.previousIndex === event.currentIndex) {
      return;
    }

    if (sourceState === targetState) {
      const fullList = [...this.tasks.orderedTasks()];
      const itemsInCol = this.tasksByState(sourceState);
      const moved = itemsInCol[event.previousIndex];
      const target = itemsInCol[event.currentIndex];
      const fromIdx = fullList.findIndex((t) => t.id === moved.id);
      const toIdx = fullList.findIndex((t) => t.id === target.id);
      if (fromIdx < 0 || toIdx < 0) return;
      moveItemInArray(fullList, fromIdx, toIdx);
      const previousIds = this.tasks.orderedTasks().map((t) => t.id);
      const nextIds = fullList.map((t) => t.id);
      this.tasks.reorder(nextIds);
      this.history.push({
        label: 'Reorder',
        undo: () => this.tasks.reorder(previousIds),
        redo: () => this.tasks.reorder(nextIds),
      });
      return;
    }

    const before = this.tasks.taskById(taskId);
    if (!before) return;
    const previousState = before.state;
    const previousCompleted = before.completed;
    const previousHistory = before.history;
    this.tasks.moveTask(taskId, targetState);
    const label = this.tasks.stateById(targetState)?.label ?? targetState;
    this.history.push({
      label: `Move to ${label}`,
      undo: () =>
        this.tasks.updateTask(taskId, {
          state: previousState,
          completed: previousCompleted,
          history: previousHistory,
        }),
      redo: () => this.tasks.moveTask(taskId, targetState),
    });
    this.toast.ok(`Moved to ${label}`, {
      label: 'Undo',
      kbd: '⌘Z',
      onClick: () => this.history.undo(),
    });
    // suppress unused
    void event;
  }

  constructor() {
    effect(() => {
      // re-run when search/filter changes — signal touch
      this.search.query();
      this.filter();
    });
  }
}
