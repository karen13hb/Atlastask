# Atlas — Task Manager

A focused task management app built with Angular 21. Two views (list + kanban
board), per-task Pomodoro timer, drag-and-drop, undo/redo, light/dark theme,
and a glassy "spatial / glow" UI.

Built as a portfolio project to practice modern Angular patterns: standalone
components, signals, zoneless change detection, Reactive Forms, and Vitest.

## Stack

- **Angular 21** — standalone components, signals + computed + effect, zoneless
- **TypeScript** in strict mode
- **SCSS** with CSS variables for theming
- **@angular/cdk/drag-drop** for the board
- **Vitest** for unit tests
- No UI library — everything is custom

## Quick start

Requires **Node 22** (see `.nvmrc`).

```bash
nvm use            # picks Node 22
npm install
npm start          # http://localhost:4200
```

## Scripts

| Command           | What it does                                       |
| ----------------- | -------------------------------------------------- |
| `npm start`       | Dev server at `http://localhost:4200` with HMR     |
| `npm run build`   | Production build to `dist/atlas/browser`           |
| `npm run watch`   | Build in watch mode (dev configuration)            |
| `npm test`        | Run unit tests once (Vitest, jsdom)                |

## Features

### Core
- Create / read / update / delete tasks with persistence in `localStorage`
- Per-task notes (add inline + remove)
- Workflow states are configurable (rename, recolor, add, remove)
- Tasks moved to a `done`-toned state get auto-marked as completed
- Simulated 200 ms load delay so loading states are visible

### Views
- **List** (`/`) — paginated 5/page, filter chips (All / Open / per state),
  live search across title, description, and notes
- **Board** (`/board`) — one column per state, drag tasks between columns
  to change their state
- **Task detail** (`/task/:id`) — meta, notes, state pills, Pomodoro panel,
  state-change timeline
- **Task form** (`/new`, `/task/:id/edit`) — Reactive Forms with custom
  validators, segmented state picker, notes FormArray
- **States manager** (`/states`) — workflow editor

### Pomodoro
- 25 min focus → 5 min break, auto-switch
- Floating pill survives navigation between routes
- SVG progress ring with glow

### Quality of life
- **Undo / redo** for every mutation, kept in a 50-entry stack
  - `Cmd / Ctrl + Z` undo
  - `Cmd / Ctrl + Shift + Z` or `Cmd / Ctrl + Y` redo
- **Live search**
  - `Cmd / Ctrl + K` or `/` focus the input
  - `Esc` clears it
- **Theme toggle** between dark and light (sun / moon button)
- **Toasts** for every action, with an inline Undo button

### Error handling
- Global `ErrorHandler` catches uncaught exceptions and `HttpErrorResponse`
  and surfaces them as toasts with friendly copy per status code
- `db.json` fetch failure shows a banner with a **Retry** button on List and
  Board, and a "Couldn't load" page on the task detail route
- `localStorage` quota errors raise a one-shot toast warning the user that
  changes won't survive a reload
- Orphaned task states (e.g. after editing the workflow) are auto-repaired
  on load by reassigning to the first available state

### Testing
23 specs across three component test files:

- `task-card.component.spec.ts` (8) — inputs, outputs, menu, focus state
- `tasks-list.component.spec.ts` (8) — filters, search, pagination, history
- `task-form.component.spec.ts` (7) — validation, submit, done-tone logic

Run with `npm test`.

## Project structure

```
src/app/
├── core/
│   ├── models/         Task, Note, WorkflowState, Toast, Pomodoro types
│   ├── services/       Task, History, Toast, Theme, Pomodoro, Search,
│   │                   AppErrorHandler
│   └── utils/          date helpers, id generation
├── shared/
│   ├── components/     icon, state pill, banner, toaster, confirm dialog
│   └── directives/     click-outside
├── features/
│   ├── tasks-list/
│   │   ├── tasks-list.component.*
│   │   └── task-card/  task-card.component.*
│   ├── task-detail/
│   │   ├── task-detail.component.*
│   │   ├── pomodoro-panel/
│   │   └── timeline/
│   ├── task-form/
│   ├── board/
│   ├── states-manager/
│   └── not-found/
└── layout/
    ├── shell/
    ├── top-bar/
    └── pomodoro-floating/
```

## Seed data

The first time you load the app it fetches `public/db.json` and persists the
result to `localStorage` under `atlas.db.v2`. From there `db.json` is ignored
— the source of truth is local storage. To reset, clear that key in DevTools.

## Deployment

Deployed on **Netlify**. Configuration lives in [`netlify.toml`](./netlify.toml):

- Build command: `npm run build`
- Publish directory: `dist/atlas/browser`
- SPA fallback redirect: `/*` → `/index.html` (so direct hits on `/board`
  or `/task/1` don't 404)
- Node version is read from `.nvmrc` (22)

Any push to `main` triggers a fresh build.

## Trying the error states manually

| What           | How                                                              |
| -------------- | ---------------------------------------------------------------- |
| Banner + retry | DevTools → Network → block `db.json`. Clear `atlas.db.v2`. Reload. |
| Global toast   | Console: `setTimeout(() => { throw new Error('demo') }, 100)`    |
| Quota toast    | Console: fill `localStorage` with `'x'.repeat(1024*1024)` until it throws, then edit any task |
