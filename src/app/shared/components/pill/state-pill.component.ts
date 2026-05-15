import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { WorkflowState } from '../../../core/models/task.model';

@Component({
  selector: 'app-state-pill',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './state-pill.component.html',
  styleUrl: './state-pill.component.scss',
})
export class StatePillComponent {
  readonly state = input.required<WorkflowState | undefined>();
  readonly active = input<boolean>(false);
}
