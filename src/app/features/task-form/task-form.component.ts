import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Note, Task } from '../../core/models/task.model';
import { HistoryService } from '../../core/services/history.service';
import { TaskService } from '../../core/services/task.service';
import { ToastService } from '../../core/services/toast.service';
import { newId, nowIso, todayIso } from '../../core/utils/date.utils';
import { IconComponent } from '../../shared/components/icon/icon.component';

interface NoteForm {
  id: FormControl<string>;
  text: FormControl<string>;
  createdAt: FormControl<string>;
}

interface TaskForm {
  title: FormControl<string>;
  description: FormControl<string>;
  dueDate: FormControl<string>;
  state: FormControl<string>;
  notes: FormArray<FormGroup<NoteForm>>;
}

function notesValidator(control: AbstractControl): ValidationErrors | null {
  const arr = control as FormArray<FormGroup<NoteForm>>;
  if (arr.length === 0) return null;
  const hasInvalid = arr.controls.some(
    (g) => !(g.controls.text.value?.trim())
  );
  return hasInvalid ? { emptyNote: true } : null;
}

@Component({
  selector: 'app-task-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, IconComponent],
  templateUrl: './task-form.component.html',
  styleUrl: './task-form.component.scss',
})
export class TaskFormComponent implements OnInit {
  readonly tasks = inject(TaskService);
  private readonly toast = inject(ToastService);
  private readonly history = inject(HistoryService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly id = input<string>();

  readonly form = new FormGroup<TaskForm>({
    title: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(120)],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    dueDate: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    state: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    notes: new FormArray<FormGroup<NoteForm>>([], notesValidator),
  });

  readonly submitting = signal(false);
  readonly submitted = signal(false);
  readonly isEdit = computed(() => !!this.id());

  get notesArr(): FormArray<FormGroup<NoteForm>> {
    return this.form.controls.notes;
  }

  ngOnInit(): void {
    const states = this.tasks.states();
    const fallbackState = states[0]?.id ?? 'todo';

    if (this.id()) {
      const t = this.tasks.taskById(this.id()!);
      if (t) {
        this.form.patchValue({
          title: t.title,
          description: t.description,
          dueDate: t.dueDate,
          state: t.state,
        });
        for (const n of t.notes) {
          this.notesArr.push(this.makeNoteGroup(n));
        }
      }
    } else {
      const preset = this.route.snapshot.queryParamMap.get('state');
      this.form.controls.state.setValue(
        preset && states.some((s) => s.id === preset) ? preset : fallbackState
      );
      this.form.controls.dueDate.setValue(todayIso());
    }
  }

  setState(id: string): void {
    this.form.controls.state.setValue(id);
    this.form.controls.state.markAsDirty();
  }

  addNote(): void {
    this.notesArr.push(
      this.makeNoteGroup({ id: newId('n'), text: '', createdAt: nowIso() })
    );
    this.notesArr.markAsDirty();
  }

  removeNote(idx: number): void {
    this.notesArr.removeAt(idx);
    this.notesArr.markAsDirty();
    this.notesArr.updateValueAndValidity();
  }

  hasError(field: keyof TaskForm): boolean {
    const ctl = this.form.controls[field];
    if (!ctl) return false;
    return !!ctl.invalid && (ctl.touched || this.submitted());
  }

  hasNotesError(): boolean {
    return (
      this.notesArr.hasError('emptyNote') &&
      (this.notesArr.touched || this.submitted())
    );
  }

  onSubmit(): void {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.toast.err('Fix the highlighted fields and try again.');
      return;
    }
    this.submitting.set(true);
    const value = this.form.getRawValue();
    const cleanNotes: Note[] = value.notes
      .filter((n) => n.text.trim().length > 0)
      .map((n) => ({
        id: n.id,
        text: n.text.trim(),
        createdAt: n.createdAt,
      }));

    if (this.isEdit()) {
      const t = this.tasks.taskById(this.id()!);
      if (!t) {
        this.submitting.set(false);
        return;
      }
      const before: Partial<Task> = {
        title: t.title,
        description: t.description,
        dueDate: t.dueDate,
        state: t.state,
        notes: t.notes,
        history: t.history,
      };
      this.tasks.updateTask(t.id, {
        title: value.title.trim(),
        description: value.description.trim(),
        dueDate: value.dueDate,
        state: value.state,
        notes: cleanNotes,
        completed: this.tasks.isDoneState(value.state) ? true : t.completed,
      });
      this.history.push({
        label: 'Edit task',
        undo: () => this.tasks.updateTask(t.id, before),
        redo: () =>
          this.tasks.updateTask(t.id, {
            title: value.title.trim(),
            description: value.description.trim(),
            dueDate: value.dueDate,
            state: value.state,
            notes: cleanNotes,
          }),
      });
      this.toast.ok('Task updated', {
        label: 'Undo',
        kbd: '⌘Z',
        onClick: () => this.history.undo(),
      });
      this.router.navigate(['/task', t.id]);
    } else {
      const created = this.tasks.addTask({
        title: value.title.trim(),
        description: value.description.trim(),
        dueDate: value.dueDate,
        state: value.state,
        completed: this.tasks.isDoneState(value.state),
        notes: cleanNotes,
      });
      this.history.push({
        label: 'Create task',
        undo: () => this.tasks.removeTask(created.id),
        redo: () => this.tasks.restoreTask(created),
      });
      this.toast.ok(`Created "${created.title}"`, {
        label: 'Undo',
        kbd: '⌘Z',
        onClick: () => this.history.undo(),
      });
      this.router.navigate(['/task', created.id]);
    }
  }

  private makeNoteGroup(n: Note): FormGroup<NoteForm> {
    return new FormGroup<NoteForm>({
      id: new FormControl(n.id, { nonNullable: true }),
      text: new FormControl(n.text, {
        nonNullable: true,
        validators: [Validators.required],
      }),
      createdAt: new FormControl(n.createdAt, { nonNullable: true }),
    });
  }
}
