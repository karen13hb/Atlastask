import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PomodoroService } from '../../core/services/pomodoro.service';
import { TaskService } from '../../core/services/task.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'app-pomodoro-floating',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, RouterLink],
  templateUrl: './pomodoro-floating.component.html',
  styleUrl: './pomodoro-floating.component.scss',
})
export class PomodoroFloatingComponent {
  readonly pomodoro = inject(PomodoroService);
  private readonly tasks = inject(TaskService);

  readonly circumference = 2 * Math.PI * 15;

  readonly taskTitle = computed(() => {
    const id = this.pomodoro.state().taskId;
    return (id && this.tasks.taskById(id)?.title) || 'Focus session';
  });

  readonly dashOffset = computed(
    () => this.circumference * (1 - this.pomodoro.progress())
  );

  readonly visible = computed(() => {
    const phase = this.pomodoro.state().phase;
    return phase !== 'idle';
  });
}
