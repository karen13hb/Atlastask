import { Injectable, computed, signal } from '@angular/core';
import { PomodoroPhase, PomodoroState } from '../models/task.model';
import { ToastService } from './toast.service';

const FOCUS_MS = 25 * 60 * 1000;
const BREAK_MS = 5 * 60 * 1000;
const TICK_MS = 200;

@Injectable({ providedIn: 'root' })
export class PomodoroService {
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private lastTickAt = 0;

  readonly state = signal<PomodoroState>({
    phase: 'idle',
    taskId: null,
    startedAt: null,
    elapsed: 0,
    durationMs: FOCUS_MS,
  });

  readonly progress = computed(() => {
    const s = this.state();
    if (!s.durationMs) return 0;
    return Math.min(1, s.elapsed / s.durationMs);
  });

  readonly remainingMs = computed(() => {
    const s = this.state();
    return Math.max(0, s.durationMs - s.elapsed);
  });

  readonly remainingLabel = computed(() => {
    const ms = this.remainingMs();
    const total = Math.ceil(ms / 1000);
    const m = String(Math.floor(total / 60)).padStart(2, '0');
    const sec = String(total % 60).padStart(2, '0');
    return `${m}:${sec}`;
  });

  readonly isActive = computed(() => {
    const phase = this.state().phase;
    return phase === 'focus' || phase === 'break';
  });

  constructor(private toast: ToastService) {}

  start(taskId: string): void {
    const s = this.state();
    if (s.taskId === taskId && (s.phase === 'paused')) {
      this.resume();
      return;
    }
    this.state.set({
      phase: 'focus',
      taskId,
      startedAt: performance.now(),
      elapsed: 0,
      durationMs: FOCUS_MS,
    });
    this.startTicking();
  }

  pause(): void {
    if (!this.isActive()) return;
    this.stopTicking();
    this.state.update((s) => ({ ...s, phase: 'paused' }));
  }

  resume(): void {
    if (this.state().phase !== 'paused') return;
    this.state.update((s) => ({
      ...s,
      phase: s.elapsed > 0 && s.elapsed < FOCUS_MS ? 'focus' : 'break',
    }));
    this.startTicking();
  }

  reset(): void {
    this.stopTicking();
    this.state.update((s) => ({
      phase: 'idle',
      taskId: s.taskId,
      startedAt: null,
      elapsed: 0,
      durationMs: FOCUS_MS,
    }));
  }

  stop(): void {
    this.stopTicking();
    this.state.set({
      phase: 'idle',
      taskId: null,
      startedAt: null,
      elapsed: 0,
      durationMs: FOCUS_MS,
    });
  }

  private startTicking(): void {
    if (this.intervalId !== null) return;
    this.lastTickAt = performance.now();
    this.intervalId = setInterval(() => this.tick(), TICK_MS);
  }

  private stopTicking(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  private tick(): void {
    const now = performance.now();
    const delta = now - this.lastTickAt;
    this.lastTickAt = now;

    this.state.update((s) => {
      if (s.phase !== 'focus' && s.phase !== 'break') return s;
      const elapsed = s.elapsed + delta;
      if (elapsed >= s.durationMs) {
        const nextPhase: PomodoroPhase = s.phase === 'focus' ? 'break' : 'focus';
        const nextDuration = nextPhase === 'focus' ? FOCUS_MS : BREAK_MS;
        queueMicrotask(() => {
          if (nextPhase === 'break') {
            this.toast.ok('Focus complete — take a 5 min break.');
          } else {
            this.toast.info('Break over. Back to focus.');
          }
        });
        return {
          ...s,
          phase: nextPhase,
          elapsed: 0,
          durationMs: nextDuration,
          startedAt: now,
        };
      }
      return { ...s, elapsed };
    });
  }
}
