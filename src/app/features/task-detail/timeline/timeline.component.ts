import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { HistoryEntry, WorkflowState } from '../../../core/models/task.model';
import { TaskService } from '../../../core/services/task.service';
import { fmtShort } from '../../../core/utils/date.utils';

interface TimelinePoint {
  state: WorkflowState | undefined;
  rawId: string;
  date: string;
  isLast: boolean;
}

@Component({
  selector: 'app-timeline',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './timeline.component.html',
  styleUrl: './timeline.component.scss',
})
export class TimelineComponent {
  private readonly tasks = inject(TaskService);

  readonly history = input.required<HistoryEntry[]>();

  readonly points = computed<TimelinePoint[]>(() => {
    const entries = this.history();
    return entries.map((entry, idx) => ({
      state: this.tasks.stateById(entry.state),
      rawId: entry.state,
      date: fmtShort(entry.at),
      isLast: idx === entries.length - 1,
    }));
  });
}
