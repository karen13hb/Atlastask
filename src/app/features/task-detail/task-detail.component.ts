import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Task } from '../../core/models/task.model';
import { HistoryService } from '../../core/services/history.service';
import { TaskService } from '../../core/services/task.service';
import { ToastService } from '../../core/services/toast.service';
import { fmtDate } from '../../core/utils/date.utils';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { PomodoroPanelComponent } from './pomodoro-panel/pomodoro-panel.component';
import { TimelineComponent } from './timeline/timeline.component';

@Component({
  selector: 'app-task-detail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    IconComponent,
    PomodoroPanelComponent,
    TimelineComponent,
    ConfirmDialogComponent,
  ],
  templateUrl: './task-detail.component.html',
  styleUrl: './task-detail.component.scss',
})
export class TaskDetailComponent {
  readonly tasks = inject(TaskService);
  private readonly toast = inject(ToastService);
  private readonly history = inject(HistoryService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  readonly task = computed<Task | undefined>(() => this.tasks.taskById(this.id()));

  readonly currentState = computed(() =>
    this.tasks.stateById(this.task()?.state ?? '')
  );

  readonly draftNote = signal<string>('');
  readonly confirmDelete = signal<boolean>(false);

  readonly fmtDateLong = (iso: string) => fmtDate(iso, { year: true });

  onNoteInput(ev: Event): void {
    this.draftNote.set((ev.target as HTMLTextAreaElement).value);
  }

  onNoteKeydown(ev: KeyboardEvent): void {
    if ((ev.metaKey || ev.ctrlKey) && ev.key === 'Enter') {
      ev.preventDefault();
      this.onAddNote();
    }
  }

  onAddNote(): void {
    const text = this.draftNote().trim();
    if (!text) return;
    const t = this.task();
    if (!t) return;
    const note = this.tasks.addNote(t.id, text);
    if (!note) return;
    this.draftNote.set('');
    this.history.push({
      label: 'Add note',
      undo: () => this.tasks.removeNote(t.id, note.id),
      redo: () => {
        this.tasks.updateTask(t.id, {
          notes: [...(this.tasks.taskById(t.id)?.notes ?? []), note],
        });
      },
    });
    this.toast.ok('Note added', {
      label: 'Undo',
      kbd: '⌘Z',
      onClick: () => this.history.undo(),
    });
  }

  onRemoveNote(noteId: string): void {
    const t = this.task();
    if (!t) return;
    const removed = this.tasks.removeNote(t.id, noteId);
    if (!removed) return;
    this.history.push({
      label: 'Remove note',
      undo: () =>
        this.tasks.updateTask(t.id, {
          notes: [...(this.tasks.taskById(t.id)?.notes ?? []), removed],
        }),
      redo: () => this.tasks.removeNote(t.id, removed.id),
    });
    this.toast.ok('Note removed', {
      label: 'Undo',
      kbd: '⌘Z',
      onClick: () => this.history.undo(),
    });
  }

  onChangeState(stateId: string): void {
    const t = this.task();
    if (!t || t.state === stateId) return;
    const previousState = t.state;
    const previousCompleted = t.completed;
    const previousHistory = t.history;
    this.tasks.moveTask(t.id, stateId);
    const label = this.tasks.stateById(stateId)?.label ?? stateId;
    this.history.push({
      label: `Move to ${label}`,
      undo: () =>
        this.tasks.updateTask(t.id, {
          state: previousState,
          completed: previousCompleted,
          history: previousHistory,
        }),
      redo: () => this.tasks.moveTask(t.id, stateId),
    });
    this.toast.ok(`Moved to ${label}`, {
      label: 'Undo',
      kbd: '⌘Z',
      onClick: () => this.history.undo(),
    });
  }

  onDelete(): void {
    const t = this.task();
    if (!t) return;
    this.tasks.removeTask(t.id);
    this.history.push({
      label: 'Delete task',
      undo: () => this.tasks.restoreTask(t),
      redo: () => this.tasks.removeTask(t.id),
    });
    this.toast.ok(`Deleted "${t.title}"`, {
      label: 'Undo',
      kbd: '⌘Z',
      onClick: () => this.history.undo(),
    });
    this.confirmDelete.set(false);
    this.router.navigateByUrl('/');
  }
}
