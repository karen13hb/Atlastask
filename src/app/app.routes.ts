import { Routes } from '@angular/router';
import { ShellComponent } from './layout/shell/shell.component';

export const routes: Routes = [
  {
    path: '',
    component: ShellComponent,
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/tasks-list/tasks-list.component').then(
            (m) => m.TasksListComponent
          ),
        title: 'Atlas — Tasks',
      },
      {
        path: 'board',
        loadComponent: () =>
          import('./features/board/board.component').then(
            (m) => m.BoardComponent
          ),
        title: 'Atlas — Board',
      },
      {
        path: 'new',
        loadComponent: () =>
          import('./features/task-form/task-form.component').then(
            (m) => m.TaskFormComponent
          ),
        title: 'Atlas — New task',
      },
      {
        path: 'task/:id',
        loadComponent: () =>
          import('./features/task-detail/task-detail.component').then(
            (m) => m.TaskDetailComponent
          ),
      },
      {
        path: 'task/:id/edit',
        loadComponent: () =>
          import('./features/task-form/task-form.component').then(
            (m) => m.TaskFormComponent
          ),
      },
      {
        path: 'states',
        loadComponent: () =>
          import('./features/states-manager/states-manager.component').then(
            (m) => m.StatesManagerComponent
          ),
        title: 'Atlas — States',
      },
      {
        path: '**',
        loadComponent: () =>
          import('./features/not-found/not-found.component').then(
            (m) => m.NotFoundComponent
          ),
        title: 'Atlas — Not found',
      },
    ],
  },
];
