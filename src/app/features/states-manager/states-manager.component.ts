import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { StateTone, WorkflowState } from '../../core/models/task.model';
import { HistoryService } from '../../core/services/history.service';
import { TaskService } from '../../core/services/task.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { IconComponent } from '../../shared/components/icon/icon.component';

const TONES: StateTone[] = ['todo', 'progress', 'review', 'blocked', 'done'];

@Component({
  selector: 'app-states-manager',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, ConfirmDialogComponent],
  templateUrl: './states-manager.component.html',
  styleUrl: './states-manager.component.scss',
})
export class StatesManagerComponent {
  readonly tasks = inject(TaskService);
  private readonly toast = inject(ToastService);
  private readonly history = inject(HistoryService);

  readonly tones = TONES;
  readonly editingId = signal<string | null>(null);
  readonly editingLabel = signal<string>('');

  readonly newLabel = signal<string>('');
  readonly newTone = signal<StateTone>('todo');

  readonly toRemove = signal<WorkflowState | null>(null);
  readonly fallbackLabel = computed(() => {
    const target = this.toRemove();
    if (!target) return '';
    const next = this.tasks.states().find((s) => s.id !== target.id);
    return next?.label ?? 'To do';
  });

  startEdit(s: WorkflowState): void {
    this.editingId.set(s.id);
    this.editingLabel.set(s.label);
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.editingLabel.set('');
  }

  saveEdit(s: WorkflowState): void {
    const next = this.editingLabel().trim();
    if (!next) return;
    const previous = s.label;
    this.tasks.updateState(s.id, { label: next });
    this.history.push({
      label: 'Rename state',
      undo: () => this.tasks.updateState(s.id, { label: previous }),
      redo: () => this.tasks.updateState(s.id, { label: next }),
    });
    this.toast.ok('State renamed');
    this.cancelEdit();
  }

  updateTone(s: WorkflowState, tone: StateTone): void {
    if (s.tone === tone) return;
    const previous = s.tone;
    this.tasks.updateState(s.id, { tone });
    this.history.push({
      label: 'Change tone',
      undo: () => this.tasks.updateState(s.id, { tone: previous }),
      redo: () => this.tasks.updateState(s.id, { tone }),
    });
  }

  askRemove(s: WorkflowState): void {
    this.toRemove.set(s);
  }

  confirmRemove(): void {
    const s = this.toRemove();
    if (!s) return;
    const result = this.tasks.removeState(s.id);
    this.toRemove.set(null);
    if (!result) return;
    const fallback = this.tasks.states()[0]?.id ?? 'todo';
    this.history.push({
      label: 'Remove state',
      undo: () => {
        this.tasks.setStates([...this.tasks.states(), result.state]);
        for (const t of result.reassigned) {
          this.tasks.updateTask(t.id, { state: s.id });
        }
      },
      redo: () => {
        for (const t of result.reassigned) {
          this.tasks.updateTask(t.id, { state: fallback });
        }
        this.tasks.setStates(
          this.tasks.states().filter((x) => x.id !== s.id)
        );
      },
    });
    this.toast.ok(`Removed "${s.label}"`, {
      label: 'Undo',
      kbd: '⌘Z',
      onClick: () => this.history.undo(),
    });
  }

  onAdd(): void {
    const label = this.newLabel().trim();
    if (!label) return;
    const created = this.tasks.addState(label, this.newTone());
    this.history.push({
      label: 'Add state',
      undo: () => {
        this.tasks.setStates(
          this.tasks.states().filter((s) => s.id !== created.id)
        );
      },
      redo: () => {
        this.tasks.setStates([...this.tasks.states(), created]);
      },
    });
    this.toast.ok(`Added "${created.label}"`);
    this.newLabel.set('');
  }
}
