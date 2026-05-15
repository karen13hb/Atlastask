export type StateTone =
  | 'todo'
  | 'progress'
  | 'review'
  | 'blocked'
  | 'done';

export interface WorkflowState {
  id: string;
  label: string;
  tone: StateTone;
}

export interface Note {
  id: string;
  text: string;
  createdAt: string;
}

export interface HistoryEntry {
  state: string;
  at: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  state: string;
  completed: boolean;
  notes: Note[];
  history: HistoryEntry[];
  createdAt: string;
  order?: number;
}

export interface DbSnapshot {
  states: WorkflowState[];
  tasks: Task[];
}

export type ToastKind = 'ok' | 'err' | 'info';

export interface ToastAction {
  label: string;
  kbd?: string;
  onClick: () => void;
}

export interface Toast {
  id: string;
  kind: ToastKind;
  message: string;
  action?: ToastAction;
  duration?: number;
}

export type ThemeMode = 'dark' | 'light';

export interface ThemeSettings {
  mode: ThemeMode;
}

export type PomodoroPhase = 'idle' | 'focus' | 'break' | 'paused';

export interface PomodoroState {
  phase: PomodoroPhase;
  taskId: string | null;
  startedAt: number | null;
  elapsed: number;
  durationMs: number;
}
