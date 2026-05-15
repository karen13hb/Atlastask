import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { PomodoroService } from '../../../core/services/pomodoro.service';
import { TaskService } from '../../../core/services/task.service';
import { Task, WorkflowState } from '../../../core/models/task.model';
import { fmtShort, isOverdue, relativeDue } from '../../../core/utils/date.utils';
import { ClickOutsideDirective } from '../../../shared/directives/click-outside.directive';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { StatePillComponent } from '../../../shared/components/pill/state-pill.component';

@Component({
  selector: 'app-task-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    IconComponent,
    StatePillComponent,
    ClickOutsideDirective,
  ],
  host: {
    '[class.is-elevated]': 'menuOpen()',
  },
  templateUrl: './task-card.component.html',
  styleUrl: './task-card.component.scss',
})
export class TaskCardComponent {
  private readonly tasks = inject(TaskService);
  private readonly pomodoro = inject(PomodoroService);

  readonly task = input.required<Task>();
  readonly toggle = output<string>();
  readonly remove = output<string>();

  readonly menuOpen = signal(false);

  readonly state = computed<WorkflowState | undefined>(() =>
    this.tasks.stateById(this.task().state)
  );

  readonly overdue = computed(() =>
    isOverdue(this.task().dueDate, this.task().completed)
  );

  readonly dueLabel = computed(() => {
    const t = this.task();
    return t.completed ? fmtShort(t.dueDate) : relativeDue(t.dueDate);
  });

  readonly isFocused = computed(() => {
    const s = this.pomodoro.state();
    return (
      this.task().id === s.taskId &&
      (s.phase === 'focus' || s.phase === 'break' || s.phase === 'paused')
    );
  });

  onStartFocus(): void {
    this.pomodoro.start(this.task().id);
  }
}
