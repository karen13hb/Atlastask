import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { PomodoroService } from '../../../core/services/pomodoro.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';

@Component({
  selector: 'app-pomodoro-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  templateUrl: './pomodoro-panel.component.html',
  styleUrl: './pomodoro-panel.component.scss',
})
export class PomodoroPanelComponent {
  readonly pomodoro = inject(PomodoroService);

  readonly taskId = input.required<string>();

  readonly phase = computed(() => {
    const s = this.pomodoro.state();
    if (this.isOtherTask()) return 'idle';
    return s.phase;
  });

  readonly isOtherTask = computed(() => {
    const s = this.pomodoro.state();
    return s.taskId !== null && s.taskId !== this.taskId() && s.phase !== 'idle';
  });

  readonly circumference = 2 * Math.PI * 44;

  readonly dashOffset = computed(() => {
    if (this.isOtherTask()) return this.circumference;
    return this.circumference * (1 - this.pomodoro.progress());
  });

  readonly phaseLabel = computed(() => {
    switch (this.phase()) {
      case 'focus':
        return 'Focusing';
      case 'break':
        return 'Break';
      case 'paused':
        return 'Paused';
      default:
        return 'Idle';
    }
  });

  onStart(): void {
    this.pomodoro.start(this.taskId());
  }
}
