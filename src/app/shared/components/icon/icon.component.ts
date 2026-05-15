import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type IconName =
  | 'arrow-left'
  | 'search'
  | 'list'
  | 'board'
  | 'sun'
  | 'moon'
  | 'plus'
  | 'check'
  | 'x'
  | 'play'
  | 'pause'
  | 'stop'
  | 'skip'
  | 'trash'
  | 'edit'
  | 'note'
  | 'undo'
  | 'redo'
  | 'menu'
  | 'chevron-right'
  | 'chevron-down'
  | 'drag'
  | 'sliders'
  | 'sparkles'
  | 'clock'
  | 'flag';

@Component({
  selector: 'app-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './icon.component.html',
  styleUrl: './icon.component.scss',
})
export class IconComponent {
  readonly name = input.required<IconName>();
  readonly size = input<number>(16);
}
