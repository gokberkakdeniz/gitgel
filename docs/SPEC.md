# Gitgel — spec

This is the single source of truth for Gitgel: what the product does, how it looks and behaves,
the architecture, the shared types and the git rules. It describes the app as it is now, plus
parts marked `(planned, Tn.m)` that an open task in `docs/TASKS.md` will add.
`design/screens/*.dc.html` hold the visual reference for each screen (§11).

---

## 0. How to work on this project

### Sources

1. This file. It describes the current behaviour; where the reference screens differ from it,
   this file wins.
2. `design/screens/*.dc.html`: colours, sizes, spacing and copy of each screen. They are in a
   design-tool format (HTML with `{{holes}}`, `<sc-for>`, `<sc-if>` and a `renderVals()` script)
   and do not render standalone. Read them for values only; never copy the template syntax.
   Much of the styling lives in the strings inside `renderVals()`. Sample data and code in them
   are fake.

### Rules

- **Reads through git2, writes through the git CLI.** Everything Gitgel reads comes from git2
  (libgit2); the git binary is never run to read, except for Blame (§5), whose `git blame` is far
  faster than libgit2's. Everything that changes a repository (the stash,
  sync, commit, discard and ignore actions, §15) is a **git action**: the user's `git`, started only by a click, with a fixed
  command line built in `src-tauri/src/scripts/git.rs` and run like a script (§14: login shell,
  pty, toast, output panel, rescan when it ends). Values (a message, folders) go in `GITGEL_*`
  environment variables, never into the command text. `std::process::Command` is banned in app
  code; the exceptions are `src-tauri/src/apps.rs`, which starts the terminal the user set in
  Settings (WezTerm, or an Other command), `src-tauri/src/updates.rs`, which relaunches
  Gitgel with `open -n` after an update, `src-tauri/src/ssh.rs`, which saves an SSH key's
  passphrase in the Keychain with `ssh-add`, and `src-tauri/src/git/blame.rs`, which runs `git blame`.
  The one write outside git: before a discard,
  `src-tauri/src/trash.rs` puts a copy of each file in the Trash (NSFileManager; §15 "Discard").
  Scripts and git actions run in a pty (`portable-pty`,
  `src-tauri/src/scripts/run.rs`). git2 is used only under `src-tauri/src/git/`; other modules
  use the functions there and the types in §8.
- **git2 never writes.** The app never calls a git2 API that writes to a repository: no checkout,
  set_head, commit, stash, reset, merge, cherry-pick, revert, branch/reference/tag
  create/delete/rename, worktree add/prune/lock, index writes, blob/odb writes, fetch/push or
  config writes. `update_index` is never enabled on diff or status options. `src-tauri/clippy.toml`
  enforces this at compile time (§10). A new write is a new git action, never a git2 call.
- **pnpm only.** Never npm, npx or yarn; no `package-lock.json` or `yarn.lock`. Add packages
  with `pnpm add -E <pkg>` (`pnpm add -D -E` for dev); one-off CLIs with `pnpm dlx`.
- Versions are exact: no `^`/`~` in `package.json`, `=X.Y.Z` in `Cargo.toml`. Before adding a
  package, check it is really needed; if so install the current stable version and pin it.
- **Tauri 2**, not Tauri 1: `invoke` comes from `@tauri-apps/api/core`, the window from
  `getCurrentWindow()` (`@tauri-apps/api/window`), permissions live in
  `src-tauri/capabilities/*.json`, plugins are `tauri-plugin-*` crates and `@tauri-apps/plugin-*`
  packages. A Rust command parameter `repo_id` is sent as `repoId` from JS.
- UI copy is English and matches the reference screens exactly (singular/plural included). It
  follows the macOS HIG: buttons, menu items and list actions use title case with a verb
  first ("Copy Branch Name", "Review Changes"); an item that needs more input before it can
  finish ends in "…" ("Add Repository…", "Change Base…", "Stash Changes…", "Delete Project…",
  "Import…", "Export…", "Locate…"); inline actions that finish at once, and items that open a
  submenu, do not ("Rename", "Copy", "Fetch", "Push", "Rebase on <base>", "Apply to"). Turkish
  menu items use title case too ("Dal Adını Kopyala"). Progress text keeps its "…" ("Scanning
  repositories…"). Descriptions, hints, tooltips and empty-state body copy use sentence
  case. The exception is copy taken word for word from a
  reference app the user names: Discard's menu items and dialog are GitHub Desktop's ("Discard
  Changes…"). Code,
  identifiers and comments are English. Turkish (`src/i18n/tr.json`) translates the English
  source (`en.json`) through MF2 (`src/i18n`, `pnpm i18n:check`); the app language is Settings
  › General › Language.
- Do not invent features the spec does not describe. If something is undefined, pick the
  simplest behaviour and mention it at the next checkpoint.
- After every task these must pass:
  - `pnpm build` (tsc + vite)
  - `pnpm lint` (Biome's linter and formatter check over JS, TS, CSS, JSON and HTML; rules in
    `biome.json`; `pnpm format` rewrites)
  - `pnpm test` (vitest)
  - `cargo test --manifest-path src-tauri/Cargo.toml`
  - `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings`
  - `cargo fmt --manifest-path src-tauri/Cargo.toml --check`

  `.githooks/pre-commit` runs the quick ones on every commit (`pnpm install` sets
  `core.hooksPath`): lint, `tsc --noEmit` and `pnpm i18n:check` when anything outside
  `src-tauri/`, `docs/`, `design/` and `*.md` is staged; `cargo fmt --check` and clippy when
  `src-tauri/` is. `.githooks/commit-msg` refuses a subject that is not a Conventional Commit
  (`type(scope): subject`; feat, fix, docs, style, refactor, perf, test, build, ci, chore, revert).

  For UI work, also open the screen with `pnpm tauri dev` and compare it with its `.dc.html`.

### Tasks

Tasks and their status are in `docs/TASKS.md`. Its top section says how a task is written and
how it is completed.

### Keeping this file current

This file describes the app as it is, plus what open tasks will add:

- A design change updates the sections it affects **before** it is built, and marks each new or
  changed part with `(planned, Tn.m)` where the reader would otherwise take it as built. The task
  in `docs/TASKS.md` then points at those sections instead of repeating them.
- The agent that builds the task removes those markers and changes nothing else here, unless
  what was built differs from the text (then the text is corrected to match, and the difference
  is mentioned at the checkpoint).
- Edit in place: change the lines that changed, keep the section order and headings, do not
  rewrap untouched paragraphs. Numbered section references (§4, §10 …) are used from code
  comments and `CLAUDE.md`, so sections are never renumbered; new top-level sections go at the
  end of this file.

---

## 1. Product

**Goal:** a macOS desktop app for reviewing branches and worktrees across several git
repositories from one place, without checking anything out. It reads without writing; it changes
a repository only when asked to (the stash, sync and commit actions, §15), through the git CLI. Built for looking at what coding
agents (Cursor, Codex, Claude Code) leave in their worktrees. Not for the App Store: releases
are Developer ID signed and notarized, no sandbox.

**Concepts**

- **Repo:** a git repository the user added once (global list in Settings).
- **Branch:** the basic unit. Worktree information is never stored; it is recomputed on each scan.
- **Worktree:** a folder where a branch (or a detached HEAD) is checked out. Agent worktrees can
  live anywhere under home, outside the repo.
- **Project:** a piece of work that spans several repos. It has a stable `id` and a unique name
  (case-insensitive, trimmed); the name is display-only. It holds **entries**: repo + branch, or
  repo + worktree path for a detached HEAD.
- **Base:** the ref a branch is diffed against. Found from the default order
  (`origin/HEAD → main → master`, editable in Settings). The user can change it; the choice is
  stored **per branch** and applies wherever that branch appears. Without a stored choice, when
  the default name exists both locally and as a remote-tracking branch (`master` and
  `origin/master`), the branch uses whichever of the two shares the most history with it — the
  **nearest default** (§10 "Nearest default"). The UI always names the ref
  actually used, e.g. `origin/master`.
- **Script:** a shell command the user defines in Settings › Scripts and runs from a branch's
  menu, with the branch as context (§14). It runs as the user's own process.
- **Stash:** an entry of the repository's stash stack (`stash@{n}`), one stack per repository
  shared by all its worktrees. Gitgel lists and reviews them, and stashes, applies, pops and
  drops through git actions (§15).
- **Active branch:** checked out in a worktree, or committed in the last N days (Settings,
  default 14) and ahead of its base (or with a base picked by hand, even when not ahead of it:
  otherwise picking a base at its own tip would hide it; user decision 2026-09-28). While a full
  scan has not yet counted a recent branch's commits it stays under older and joins the active
  ones once counted (§10 "Two-phase full scan").
- **Base branch:** the branch whose name matches the repo's default base (e.g. `main`). It is
  compared with its upstream (the configured one, else `origin/<name>`) and is always listed, as
  the first row of its repo. Without a usable upstream (none, or one with no
  common ancestor, e.g. after a force-push) only its working tree is shown; that is not "base
  missing".
- **Review's log:** a branch's commits, newest first, each one reviewable on its own (§5, §16).

**Screens:** Branches (including the first-run empty state), Project, Review (with a branch's log, §16), Add palette (⌘K), Settings.

**Out of scope:** writing to repositories beyond the git actions (§15; a user's script may do
anything), review comments, GitHub/PR integration, fetching on its own (only the Fetch button fetches), launching agents, multiple
windows, LSP, the git CLI for reading (even as a fallback; Blame is the one exception, §0), agent labels, a light theme,
configurable refresh.

---

## 2. Architecture decisions

| Topic | Decision |
|---|---|
| Git access | **git2** (libgit2 bindings), `vendored-libgit2` (static, no system libgit2 or OpenSSL), default features (ssh/https) off, for every read. Writes are git actions (§0): the user's `git` through their login shell, as scripts run. Reading never needs git (only Blame shows nothing without it), so the app works on a Mac without it; there is no "git not found" screen: a git action then fails and its toast shows the shell's message. |
| Repository objects | One `git2::Repository` per repo or worktree path, kept in a pool, never reopened per request. `Repository` is not `Sync`, so each sits in its own `Mutex`. |
| Refresh | **File watching** (`notify-debouncer-full`, FSEvents, 300 ms debounce). **No polling, no timers.** An event recomputes only the affected repo or worktree; the backend pushes the result to the frontend as an event. A full rescan runs when the window gains focus and on the refresh button (which also rereads every working tree). Refresh is not configurable and no UI text mentions it. Details in §10. |
| Performance | Results are cached so that a branch whose tip and base did not move is never recomputed, and a working tree is reread only after the watcher reports a change in it (§10 "Caches"). A full scan runs repos in parallel and emits each repo as soon as it is done, only if its result changed. A repo's worktrees are read in parallel too, and a full scan with work left after the caches emits each repo twice, so rows show up before their counts (§10 "Two-phase full scan"). Every scan, review, file read and watch round logs one line with its step timings (`src-tauri/src/timing.rs`). |
| Base | Stored per branch: `branchBases["<repoId>:<branch>"]`. |
| Deleted branches | Entries keep `lastKnownTip` (SHA + when it was last seen), so a deleted branch can still show its last diff while the commit exists. |
| Review | One screen for a whole project, files grouped per entry, one mode toggle. Single-branch review is the same screen with one group. |
| Settings | Sections in a list: General (language, terminal, update checks), Appearance (theme, formatting, diff), Repositories (repos, default base order, active threshold), Scripts (the user's scripts), AI (commit message generation), Prompts (which confirmations are shown) and Shortcuts (read-only). Diff layout, context (changes only / whole file, lines around changes) and ignore-whitespace live in Review's view menu, font size in View › Font Size; all are stored in the config. |
| Scripts | User shell commands run from branch menus (§14): `$SHELL -l -c`, context in `GITGEL_*` env vars; every run in a pty (`portable-pty`) with a toast that opens its output panel (drawn with `@xterm/xterm`); Show when conditions in CEL, evaluated in the frontend. |
| Config owner | Only Rust reads and writes the config. The frontend never writes files; every change is a Tauri command. |
| Config path | `~/Library/Application Support/com.gitgel.desktop/config.json` (Tauri `app_data_dir()`). |
| Logs | `tauri-plugin-log` → `~/Library/Logs/com.gitgel.desktop/Gitgel.log`, up to 3 × 2 MB. Git errors are logged with `log::warn!`. Debug level (watch rounds) only in dev builds. Every line ends with the process's memory footprint. |
| Package manager | pnpm, version pinned in `package.json` `packageManager`. |
| Frontend | React + TypeScript + Vite, state in zustand. Backend data arrives two ways: **push** (config and scan result live in a store, updated by backend events) and **request/response** (review, project view, file contents, base options, commit changes) through a small `useInvoke` hook that refetches when a related repo event arrives. No React Query. Styling: CSS Modules + CSS variables. Fuzzy search: fuse.js. |
| Diff | `@monaco-editor/react` + `monaco-editor`, bundled locally (`loader.config({ monaco })`), never from a CDN. Loaded from `src/monaco/monaco.ts`: the editor API, the Monarch grammars, JSON's tokenizer and the read-only contributions, without the TypeScript, CSS, HTML and JSON language services; the editor worker is the only worker. |
| Fonts | Instrument Sans, Source Serif 4, JetBrains Mono via `@fontsource/*`, bundled. The app works offline. |
| Bundle id | `com.gitgel.desktop` (must not end in `.app`). |
| Distribution | `pnpm release` builds, zips and uploads to this repository's GitHub release, with the update feed; the Homebrew cask is fixed and follows the newest release (§12). Release notes come from `CHANGELOG.md`. |
| Updates | `tauri-plugin-updater`, driven from Rust (`updates.rs`): the only network access. Checks the newest release's `latest.json` at launch, on window focus and every 5 minutes of awake time, at most every hour (a failed check is retried at the next one); installs a signed build on request and restarts through LaunchServices (`open -n`), so the new version comes to the front focused; the window also takes focus when it is first shown (§12 "Updates"). |

---

## 3. Project structure

```
gitgel/
├─ CLAUDE.md
├─ CHANGELOG.md                   # release notes, newest first; written at release (§12)
├─ design/screens/*.dc.html       # visual reference (read-only)
├─ docs/PROGRESS.md               # this file
├─ .githooks/pre-commit           # lint, tsc, i18n, cargo fmt and clippy before a commit (§0)
├─ .githooks/commit-msg           # Conventional Commits only (§0)
├─ scripts/make-fixtures.sh       # test repositories (§12)
├─ scripts/make-demo.sh           # the README screenshots' demo repositories (§12)
├─ scripts/make-perf.mjs          # large repositories that reproduce slow scans (§12)
├─ scripts/i18n-check.mjs         # `pnpm i18n:check`: en/tr key parity, MF2 validity, the code's keys and variables
├─ scripts/release.sh             # `pnpm release` (§12)
├─ index.html  package.json  pnpm-lock.yaml  .nvmrc  vite.config.ts  tsconfig*.json  biome.json
├─ src/
│  ├─ main.tsx                    # font imports, Monaco setup
│  ├─ App.tsx                     # layout, route switch, global shortcuts, drop overlay
│  ├─ styles/   tokens.css  global.css
│  ├─ themes/   # §4 "Themes": a JSON file per theme (gitgel.json, ayu.json, ayumirage.json, dracula.json, github.json, monokai.json), theme.schema.json, types.ts, index.ts
│  ├─ lib/      types.ts  ipc.ts  events.ts  useInvoke.ts  format.ts  paths.ts  entryKey.ts
│  │            shortcuts.ts  addRepos.ts  draft.ts  projects.ts  projectSort.ts  useFolderDrop.ts  theme.ts  zoom.ts
│  │            useCopy.ts  changelog.ts (CHANGELOG.md parsed, version compare)  whatsNew.ts
│  │            prompts.ts (Settings › Prompts: "Do not show this message again")
│  │            notes.ts (notes on diff lines: finding them again, sorting, copying; §5 "Notes")
│  │            ai.ts (generate-finished hub, provider list; §15 "Generate message")
│  ├─ i18n/     index.ts (`t()` wrapper over MF2, locale resolution, en fallback), en.json, tr.json, TRANSLATE.md
│  ├─ windows/  # §7 the small windows: AuxApp (entry, theme, sizing), AboutWindow,
│  │            # UpdateWindow, WhatsNewWindow
│  ├─ state/    nav.ts  ui.ts  data.ts
│  ├─ commands/ # §5 command palette: registry.ts (useCommandSource), global.ts, branch.ts,
│  │            # search.ts (fuse, Recently Used), CommandPalette.tsx
│  ├─ components/                 # Button, IconButton, Pill, Checkbox, Switch, Input, Kbd,
│  │                              # Popover, Menu, Modal, Toast, Segmented, Select, SettingsNav,
│  │                              # KindBadge, Banner, ResizeHandle (+ useStoredWidth), ReleaseNotes, List (+ List.story.tsx: dev-only /#list), icons.tsx (Icon by name),
│  │                              # ConfirmModal, Stepper, IconTile,
│  │                              # Sidebar/, BaseMenu/, ProjectPicker/, PageHeader/, ...
│  ├─ screens/  Branches/  Project/  Review/  Settings/  Palette/  AddRepos/
│  │            # Review/stashes.ts: which stashes a review lists (§15)
│  │            # Review/notes.tsx: the Notes button and popover, List Options, Clear (§5 "Notes")
│  │            # Review/rail.tsx: the hidden list column's rail, ⌥⌘B (§5 "Hidden list column")
│  │            # Review/parts.tsx (+ parts.module.css): file bar (view menu, change navigation),
│  │            #   file row, stash section, diff view settings, page layout
│  │            # Review/Review.tsx: the screen (BranchReview, ProjectReview, StashReview around BranchView),
│  │            #   header.tsx (title, rename), banners.ts, rows.ts (its list rows), the commit form,
│  │            #   Switch Branch, AmendModal, CherryPickMenu, SquashModal, TagModal, DeleteTagModal and
│  │            #   ResetModal (§5, §16);
│  │            #   GenerateButton + generate.ts: Generate message's ✦ and its run (§15)
│  │            #   reorder.ts: dragging a commit row to another place (§16 "Reorder")
│  │            #   stage.ts: Stage / Unstage's queue and the rows moved before git confirms (§15 "Stage")
│  ├─ stash/    # §15 writing stashes: actions.ts (git actions), StashDialog (P4), StashRowMenu, StashTargetMenu
│  │            # (Apply to / Pop to, P5), DropStashModal (P6)
│  ├─ discard/  # §15 discard: discard.ts (asks or runs, Settings › Prompts), DiscardModal (Confirm
│  │            # Discard Changes), picks.ts (⌘ / ⇧-click picking of Uncommitted's files)
│  ├─ sync/     # §15 sync (W4a): sync.ts (what Fetch / Pull / Push can do, labels), SyncButtons
│  │            # (Review header buttons, SyncItems: the branch menus' group); operation.ts +
│  │            # OperationUi (operations in progress: pill, banner, Continue / Abort, T3 dialog);
│  │            # DeleteBranch (the branch menus' Delete Branch… and its confirmation);
│  │            # CheckoutBranch (the Sync group's Checkout Branch… and its dialog, flow V4);
│  │            # NewBranch + branchDefaults.ts (a repo band's New Branch…, flow V)
│  │            # DeleteOrphans (a repo band's Delete Orphan Branches…, flow X)
│  ├─ scripts/  # §14: when.ts (CEL), runs.ts (running scripts store, toasts), ScriptsMenu,
│  │            # ScriptEditor, ImportScripts, RunDialog, OutputPanel, ScriptIcon, DragHandle,
│  │            # useReorder, describe.ts
│  └─ monaco/   monaco.ts  setup.ts  theme.ts  language.ts  DiffView.tsx  ImageDiff.tsx  position.ts  changeNav.ts  blame.ts
│               # NoteZone.tsx (a note's card and form in the diff, §5 "Notes")
│               # FoldNotes.tsx (a fold's count of the notes it hides, §5 "Notes")
│               # ChangePeek.tsx (the editor layout's change peek, §5 "Diff")
│               # lineStage.ts (the diff's Stage / Unstage of picked lines, §15 "Stage")
└─ src-tauri/
   ├─ Cargo.toml  Cargo.lock  rust-toolchain.toml  clippy.toml  tauri.conf.json  build.rs
   ├─ Info.plist                  # merged into the bundle's: LSEnvironment (MallocLargeCache=0)
   ├─ capabilities/default.json
   └─ src/
      ├─ main.rs  lib.rs          # lib.rs: run(), plugins, command registration
      ├─ ai.rs                    # commit message generation (§15 "Generate message")
      ├─ menu.rs                  # app menu: Settings…, Check for Updates…, View › Font Size, Help items, dev Window items
      ├─ logs.rs                  # Help › Show Logs in Finder
      ├─ appearance.rs            # main window theme and background; shown by the page (`reveal_window`)
      ├─ apps.rs                  # open items: the chosen editor/terminal, open a folder
      ├─ nearest.rs               # nearest default: local vs remote default base
      ├─ memory.rs                # frees libgit2 memory after full scans
      ├─ updates.rs               # in-app updates: check, install, restart
      ├─ windows.rs               # About, Software Update, What's New windows (§7)
      ├─ ssh.rs                   # SSH passphrase into the Keychain; askpass mode (§15)
      ├─ scripts/   mod.rs  run.rs # the user's scripts: config, import/export; running, output, stop
      │             git.rs        # git actions: stash push / apply / pop / drop, fetch / pull / push, commit, discard, continue / abort (§0, §15)
      ├─ trash.rs                 # Discard's copies into the Trash (§15)
      ├─ error.rs  state.rs  model.rs  config.rs  cache.rs  timing.rs
      ├─ commands.rs              # every #[tauri::command] (thin wrappers)
      ├─ git/                     # the ONLY place git2 is used
      │  ├─ mod.rs                # submodules + From<git2::Error>
      │  ├─ pool.rs               # Repository pool
      │  ├─ inspect.rs            # folder resolution (flow A2)
      │  ├─ refs.rs               # branches, default base, ref checks, tags, last fetch time
      │  ├─ worktrees.rs          # main + linked worktrees, ignore check, staged / tracked paths
      │  ├─ blame.rs              # who last changed each line of a file: `git blame`, cached (§5 "Blame")
      │  ├─ diff.rs               # tree/workdir/commit diffs, FileChange conversion, blobs
      │  ├─ history.rs            # merge-base, ahead, revwalk, merged state, stack candidates,
      │  │                        # history pages and search (§16)
      │  ├─ stash.rs              # stash stack from the refs/stash reflog, a stash's changes
      │  ├─ operation.rs          # a rebase / merge / cherry-pick / revert stopped in a worktree (§15)
      │  └─ testutil.rs           # #[cfg(test)] only: throwaway repos in a TempDir
      ├─ notes.rs                 # notes on diff lines: notes.json, the noted files now (§5 "Notes")
      ├─ scan.rs                  # branch/worktree discovery, entry summaries, stored scan
      ├─ watch.rs                 # file watching, event classification, targeted recompute
      ├─ review.rs  files.rs  base.rs  projects.rs  repos.rs
      ├─ history.rs               # a branch's history page, search, refs (§16)
```

---

## 4. Visual system

A theme has a light and a dark variant, or one of them; Settings › Appearance › Theme (§5) picks
the theme (`settings.theme`) and its mode (`settings.appearance`): System (default, follows
macOS), Light or Dark. A theme with one variant is offered in that mode only (no System), and a
saved mode it does not have reads as the one it has. Gitgel's
own theme, described here: warm neutrals, one cool accent. Tokens are CSS variables (`bg.sidebar` →
`--bg-sidebar`, `text.muted` → `--text-muted`, …). The reference screens use the same tokens: each
file defines `.theme-dark` / `.theme-light` in its `<style>` and uses `var(--…)`.

### Themes

`src/themes/` is the one place a theme's colours live: a JSON file per theme (`gitgel.json`,
`ayu.json`, `ayumirage.json`, `dracula.json`, `github.json`, `monokai.json`) written to `theme.schema.json` (each names it in `$schema`, so an editor completes
and checks it; `index.test.ts` checks every file against it too): `id`, `name`, and `light` /
`dark` (at least one), each with `colors` (the tokens below, camelCase) and `editor` (Monaco's syntax and diff
colours). `types.ts` is the same shape for the code. `index.ts` reads every `*.json` there into
`THEMES` (Gitgel first, then by name) and builds everything else from that list:

- **CSS**: `installThemes()` (called in `main.tsx`) adds one `<style>` with a rule per theme and
  mode, `:root[data-theme="<id>-<mode>"]` (`gitgel-dark`, `github-light`, …), and Gitgel dark on
  bare `:root`. Besides the tokens it sets `color-scheme` and the mixed values: `--accent-rgb`,
  `--warning-rgb`, `--danger-rgb`, `--diff-filler` (stripes of `bg.band` on `bg.main`) and
  `--focus-ring` (from `accent`). `src/styles/tokens.css` holds only fonts and radii.
- **Monaco**: `src/monaco/theme.ts` defines a theme per rule above, with the same name.
- **Launch**: `applyTheme` caches the effective theme and its `bg.main` / `bg.elevated` in
  `localStorage`; `index.html` applies them before the bundle loads (with nothing cached,
  Gitgel's by the macOS appearance).

- **Custom themes**: `*.json` files in the `themes` folder beside `config.json`
  (`~/Library/Application Support/com.gitgel.desktop/themes/`), in the same format. The backend
  (`themes.rs`, `get_custom_themes`) creates the folder, keeps a copy of `theme.schema.json` in
  it (so a file can name `./theme.schema.json` in `$schema`) and returns the files unparsed;
  `validate.ts` checks each against the schema, and `setCustomThemes` adds the valid ones to
  `THEMES` after the built-in ones, by name, and rewrites the CSS and the Monaco themes. A file
  that is not JSON, does not follow the schema or uses a taken `id` is left out and named in the
  console. They are read at launch and again when Settings opens the theme list; the files as
  last read are cached in `localStorage`, so a window starts with them and the other windows
  follow a change. A saved theme whose file is gone reads as Gitgel.

Adding a built-in theme: a new `<id>.json` in `src/themes/`; nothing else changes.
`index.test.ts` also holds every built-in theme to a contrast floor (text, accent and status
colours 4.5:1 on their ground, syntax colours 3.5:1).

### Colour tokens

| Token | Value | Use |
|---|---|---|
| `bg.sidebar` | `#0e0d0c` | Sidebar, review file list (the left side is always darker than the right) |
| `bg.main` | `#141311` | Main content, review header, diff panes |
| `bg.sunken` | `#1a1917` | Inputs, sub-headers (file bar), modal footers, cards |
| `bg.band` | `#1c1b18` | Repo band on Branches |
| `bg.elevated` | `#211f1c` | Popovers, menus, modals, secondary buttons |
| `bg.track` | `#211f1c` | Segmented-control track (same as `bg.elevated` in dark, grey in light) |
| `bg.hover` | `#2a2825` | Hovered / selected rows in popovers and lists |
| `bg.sidebarActive` | `#24221f` | Active sidebar item |
| `bg.pressed` | `#383631` | Active segmented button, open menu trigger |
| `bg.avatar` | `#383631` | Author avatars (Review's log) |
| `border` | `#302e2a` | Default 1px borders |
| `border.row` | `#262420` | Row dividers |
| `border.strong` | `#383631` | Band top edge, elevated button borders |
| `text.strong` | `#faf9f5` | Titles, branch names, primary text |
| `text.code` | `#e0ddd6` | Diff code |
| `text.body` | `#d8d4cc` | Body text |
| `text.muted` | `#a09d96` | Secondary text, labels, counts |
| `text.faint` | `#75726b` | Line numbers, "—" placeholders, dimmed folders only |
| `accent` | `#4f8fa3` | Primary button fill, focus ring, checkboxes, key icons. Text on it: `#141311` (`--on-accent`) |
| `accent.text` | `#7fb3c4` | Links, SHAs, "● N changed", text actions |
| `accent.hover` | `#a3cad6` | Link hover |
| `focus.ring` | `0 0 0 1px #4f8fa3, 0 0 0 3px rgba(79,143,163,0.25)` | Focused inputs |
| `success` | text `#8fcf9c` on `rgba(93,184,114,0.14)` | merged |
| `warning` | text `#e8c071` on `rgba(212,160,23,0.14)` | detached HEAD, base missing, commits from another branch |
| `danger` | text `#ee9a90` on `rgba(198,69,69,0.16)` | deleted, repo missing, destructive menu items |
| `danger.fill` | `#c64545`, white text | Delete confirm button |

### Diff colours

- Added line `rgba(93,184,114,0.15)`, marker `+` in `#8fcf9c`.
- Removed line `rgba(198,69,69,0.17)`, marker `−` in `#ee9a90`.
- Filler on the opposite side: `repeating-linear-gradient(135deg, #1c1b18 0 4px, #141311 4px 8px)`
  (overrides Monaco's `.diagonal-fill`).
- Folded unchanged region: `#1a1917`, text in `text.faint`. Monaco's own fold text is used
  (accepted deviation from the reference's "⋯ N unchanged lines").
- Current change (§5 Review): its line numbers bold (700) in `text.muted`, in both panes.

Monaco theme `gitgel-dark` (base `vs-dark`): background `#141311`, foreground
`#e0ddd6`, line numbers `#75726b` (active `#a09d96`), inserted line `#5db87226`, removed line
`#c645452b`, inserted text `#5db87240`, removed text `#c6454548`, diagonal fill `#1c1b18`,
unchanged region `#1a1917` / `#75726b`, border `#302e2a`, scrollbars `#383631`. Syntax colours:
keyword `#7fb3c4`, string `#e8c071`, number `#c5b2f2`, type `#93b8ee`, comment `#75726b` italic,
everything else `#e0ddd6`.

### File-kind badges

18px square, radius 5, mono 10px/500: A `#8fcf9c` on green tint, M `#e8c071` on amber tint,
R `#93b8ee` on `rgba(90,140,220,0.16)`, D `#ee9a90` on red tint, U (untracked) `#c5b2f2` on
`rgba(160,130,230,0.16)`, C (merge conflict, unmerged in the index) D's colours with a 1px inset
ring in its text colour; its folder label ends in ` · conflict`. `KindBadge` (`KindBadge.dc.html`,
`KindBadgeSpec.dc.html`).

### Light theme

Same tokens, light values (`gitgel-light`). The left side stays darker than the
right: the sidebar and the review file list are the darkest surfaces, content the lightest,
popovers and menus white. Everything not listed (traffic lights, fonts, sizes, radii, which token
each component uses) is the same as dark.

| Token | Dark | Light |
|---|---|---|
| `bg.sidebar` | `#0e0d0c` | `#f1efea` |
| `bg.main` | `#141311` | `#fbfaf7` |
| `bg.sunken` | `#1a1917` | `#f4f2ee` |
| `bg.band` | `#1c1b18` | `#eeebe5` |
| `bg.elevated` | `#211f1c` | `#ffffff` |
| `bg.track` | `#211f1c` | `#e9e6e0` |
| `bg.hover` | `#2a2825` | `#ebe8e1` |
| `bg.sidebarActive` | `#24221f` | `#e4e0d8` |
| `bg.pressed` | `#383631` | `#ffffff` (active segment, white on the grey track) |
| `bg.avatar` | `#383631` | `#d5d0c7` |
| `border` | `#302e2a` | `#e2ded6` |
| `border.row` | `#262420` | `#ebe8e2` |
| `border.strong` | `#383631` | `#d5d0c7` |
| `text.strong` | `#faf9f5` | `#1d1c19` |
| `text.code` | `#e0ddd6` | `#2b2925` |
| `text.body` | `#d8d4cc` | `#3b3934` |
| `text.muted` | `#a09d96` | `#6e6a62` |
| `text.faint` | `#75726b` | `#99958c` |
| `text.disabled` | `#5c5a55` | `#b7b2a9` (disabled Forward, unchecked checkbox border) |
| `icon.disabled` | `#4a4843` | `#cbc6bd` (disabled ↑ ↓ step buttons) |
| `accent` | `#4f8fa3` | `#3a7b8f` |
| `accent.text` | `#7fb3c4` | `#2c6a7d` |
| `accent.hover` | `#a3cad6` | `#1f5566` |
| `on-accent` | `#141311` | `#ffffff` |
| accent tints (`selected-bg`, chips, rings) | `rgba(79,143,163,a)` | `rgba(58,123,143,a)`, same alphas |
| `success` | `#8fcf9c` on `rgba(93,184,114,0.14)` | `#2e7a45` on `rgba(46,140,78,0.14)` |
| `warning` | `#e8c071` on `rgba(212,160,23,0.14)` | `#8a6212` on `rgba(196,146,20,0.14)` |
| `danger` | `#ee9a90` on `rgba(198,69,69,0.16)` | `#b3463b` on `rgba(200,72,60,0.16)` |
| `danger.fill` | `#c64545`, white text | same |
| diff added / removed line | `rgba(93,184,114,0.15)` / `rgba(198,69,69,0.17)` | `rgba(46,140,78,0.15)` / `rgba(200,72,60,0.17)` |
| diff filler | `#1c1b18` / `#141311` stripes | `repeating-linear-gradient(135deg, #eeebe5 0 4px, #fbfaf7 4px 8px)` |
| folded region | `#1a1917` | `#f4f2ee` |
| kind badges A / M / D | success / warning / danger text on their 0.15 / 0.15 / 0.18 tint | same rule, light values |
| kind R | `#93b8ee` on `rgba(90,140,220,0.16)` | `#2f63a8` on `rgba(60,110,200,0.16)` |
| kind U | `#c5b2f2` on `rgba(160,130,230,0.16)` | `#6a4fb5` on `rgba(140,100,220,0.16)` |
| popover shadow | `0 16px 40px rgba(0,0,0,0.45)` | `0 16px 40px rgba(40,32,20,0.14)` |
| modal shadow / scrim | `rgba(0,0,0,0.5)` | `rgba(30,26,20,0.28)` |
| focus ring | `0 0 0 1px #4f8fa3, 0 0 0 3px rgba(79,143,163,0.25)` | `0 0 0 1px #3a7b8f, 0 0 0 3px rgba(58,123,143,0.25)` |

Contrast on `bg.main`: `text.muted` 5.2:1, `accent.text` 5.8:1, white on `accent` 4.8:1.
`text.faint` is only for line numbers and placeholders.

Monaco `gitgel-light` (base `vs`), switched with `monaco.editor.setTheme`: background `#fbfaf7`,
foreground `#2b2925`, line numbers `#99958c` (active `#6e6a62`), inserted line `#2e8c4e26`,
removed line `#c8483c2b`, inserted text `#2e8c4e40`, removed text `#c8483c40`, diagonal fill
`#eeebe5`, unchanged region `#f4f2ee` / `#99958c`, border `#e2ded6`, scrollbars `#d5d0c7`.
Syntax: keyword `#2c6a7d`, string `#8a6212`, number `#6a4fb5`, type `#2f63a8`, comment `#99958c`
italic, everything else `#2b2925`.

### Type

| Role | Font | Size |
|---|---|---|
| UI text | Instrument Sans (400/500/600) | 13px default, 14px sidebar and empty-state body |
| Page titles | Source Serif 4, 400, letter-spacing −0.3px | 22px; review header 18px; settings sections 18px; empty-state titles 28px |
| Code, branch names, paths, SHAs, counts, shortcuts | JetBrains Mono | 11–13px; diff 12px / 20px line height |
| Section labels | Instrument Sans 11px, 500, uppercase, letter-spacing 0.06em | `text.muted` |

### Shape and size

- Radius: 8 buttons, inputs, rows · 10 segmented control · 12 popovers, menus, cards · 16 modals
  and palette · 9999 pills.
- Sidebar 260px, resizable 200–400px (drag its right border, ←/→ by 16px when focused,
  double-click resets; remembered on this machine). Page headers (Branches, Project, Review, Settings) 64px: title serif 22px + 12px
  muted subtitle (2px apart), 28px left and 16px right padding (the space above the 32px
  controls), actions 10px apart in one order: refresh first, the screen's own controls in the
  middle, edit (pencil or ⋯) last.
- Buttons 32px (modal 36px, empty-state primary 40px). Sidebar rows 40px. Review file rows 30px.
- Popover shadow `0 16px 40px rgba(0,0,0,0.45)`; modal shadow `0 24px 60px rgba(0,0,0,0.5)`;
  modal scrim `rgba(0,0,0,0.5)`.
- Icons: 1.6–1.8px stroke outline SVGs in `src/components/icons.tsx`, copied from the reference
  screens (§11). No emoji. The full set is `Icon.dc.html` (Icons page of the canvas,
  `IconsSpec.dc.html`); components take an icon by its name there, and the names match
  `icons.tsx` (`SidebarIcon` → `sidebar`, `MoreVerticalIcon` → `more-vertical`).

### Shared components

Each has its own artboard in `design/screens/` (`Button.dc.html`, `Menu.dc.html`, …) that the
screens mount, and a variants board beside it (`ButtonSpec.dc.html`, `MenuSpec.dc.html`, …, as
`InputSpec.dc.html`), so a screen never draws its own copy.

- `Button`: `primary` (accent fill, `--on-accent` text, 600), `secondary` (`bg.elevated`, 1px
  border, `text.strong`), `ghost`, `danger` (`danger.fill`), `link` (`accent.text`); optional
  `kbd` hint on the right in mono 11px. Also 28px (Locate), `chevron` for a dropdown trigger and
  `active` for its open state (`bg.pressed`, `border.strong`); a modal's Cancel is a plain
  `secondary`. Icon-only buttons are `IconButton` (28 plain, 24 in compact list rows, 32 boxed).
  A copy button (the output panel's Copy, Review's commit header's copy SHA) says it worked: for 1.5 s its icon becomes `check` and
  it turns `success.text`, a labelled one reading "Copied" (`useCopy`, `src/lib/useCopy.ts`). Rendered
  texts (a commit's subject, body, short SHAs, the file bar's path and compare label) are selectable and copy through the system menu or
  shortcut; the webview menu is left alone on them (`App.tsx`).
- `PageMenu`: the ⋮ (`more-vertical`) 32px boxed `IconButton` (`aria-label` "More actions") that
  ends Review's header; a 240px `Menu`, right-aligned under it, with the page's
  less used actions.
- `Pill`: `success | warning | danger | neutral`, 11px/500, padding 3px 10px. Neutral: `#d8d4cc`
  on `#302e2a`. Also `accent` (`accent.text` on `rgba(accent,0.14)`), `size="sm"` (16px tall,
  padding 0 7px: Branches line 2, a badge next to a name), `mono` (exit codes, SHAs) and a
  clickable form (Review's "Whitespace ignored"). Also `outline`: `text.faint` in
  a 1px dashed `border.strong` ring, transparent, for a thing that is gone (a stash's deleted
  branch).
- `List`: a card of rows (`List.dc.html`, `ListRow.dc.html`,
  `ListSpec.dc.html`): `bg.sunken`, 1px border, radius 12 (10 for a narrow list), 1px
  `border.row` rules between rows and none after the last. `density` regular (min 48px, padding
  8px 10px 8px 12px, gap 10) or compact (34px, padding 0 6px 0 12px, gap 8). A row, left to right,
  every part optional: a drag `handle`; a `lead` (mono 11 faint `index` · 16px slot with a 14px
  line `icon` · 28px boxed `tile`, the `IconTile` scripts use too); line 1: mono 12 muted `prefix`, `title` (13px, or mono 12
  `text.code`; weight 400 or 500; a fixed `titleWidth` so a `detail` column lines up), sm `Pill`
  `badges`, a mono 12 muted `detail` that takes the rest (ellipsis); line 2: a mono 11 muted `sub`
  line of sm mono Pills and texts with `·` between; a 12px `aside` (muted, faint, warning,
  danger); `actions` (`Button`s, 24px compact / 28px regular, a `Switch`, a md `Pill`), which
  `actionsOnHover` hides until the row is hovered or holds focus. `active` (hovered, or its menu
  is open): `bg.hover`; `off` dims the tile (0.45) and the title (`text.muted`). Around the card:
  an optional disclosure `heading` above it (12px chevron, 12px/500 label, mono 11 muted count;
  4px above the card; collapsing hides the card and that gap), one muted row when it is empty, and a last row with a link button
  ("+ Add …") that becomes a 28px mono `Input` while adding. Used by Settings › Repositories,
  Default base and Scripts; no screen draws its own card list.
- `Checkbox`: a drawn 16px box, radius 4: accent fill with an 11px check when on, 1.5px
  `border.strong` when off; optional `label` (13px `text.strong`), a 12px muted `sub` line, and
  `card` (a `bg.sunken` box, radius 12, padding 12px 14px). The box always comes before its
  text: an option in a form, dialog or list, or a row to act on.
- `Switch`: turns a thing on or off at once, with no Save (a `Checkbox` picks
  options in a form or rows to act on). A 28×16 track, radius 8, 12px knob: `accent` with the knob
  right when on, `bg.track` with a 1px `border.strong` outline and the knob left when off. No
  label of its own: an aria-label and a tooltip (`Switch.dc.html`, `SwitchSpec.dc.html`). It
  always sits on the right of its row, after the setting's name: a setting row that applies at
  once never takes a `Checkbox` (`CheckboxSpec.dc.html`).
- `Select`: `bg.elevated`, 1px border, radius 8, 32 or 36px, a 12px chevron 12px from the right;
  a native `<select>` (Settings › Terminal) with an optional 14px leading icon; focused: accent
  border + 2px ring. The listbox trigger with a faint placeholder (`Select.dc.html` without
  options: the script inputs) comes with the Scripts work.
- `Input`: every text field (filters, Settings, New project name). `bg.sunken`, 1px border,
  radius 8, `size` 28 / 30 (default) / 32 / 36; focused: accent border + 2px `rgba(accent,0.2)`
  ring; `invalid`: the same in danger. `leftIcon` / `rightIcon` slots (muted, 11px: a 13px search
  icon, a `⌘K` hint, a match count); either slot takes any icon of the set, and the hint text
  becomes its own `rightText` (and a control before the text its `leftText`); `mono` for branches, files, paths and commands;
  `clearable` (filters): while it has text it keeps the accent border and ends with an 18px round
  ✕, and Esc clears it before anything else. In-place editors (page titles, the sidebar rename)
  are not `Input`s.
- `Popover`: positioned under an anchor rect, kept inside the viewport (flips above; when it fits
  on neither side it takes the roomier one and scrolls, since the webview cannot draw outside the
  window; one beside its anchor, a submenu, starts 2px past the edge of the menu its item is in, is at most 320px tall and scrolls past that), `bg.elevated`,
  radius 12, popover shadow; outside click and Esc close it.
- `Menu`: padding 6, items 8px 10px, radius 8, active item `bg.hover`; `danger`, `hint`, `sub`
  lines and dividers; ↑/↓ move between the enabled items. Items may carry an icon on the left:
  a 16px slot, gap 10; line icons are 14px, stroke 1.8, `text.muted` (danger
  items: `danger.text`); an item with a `sub` line keeps the icon beside its first line.
  Also section labels (11px uppercase muted), radio items with a check slot, checkbox items, a
  12px `desc` line, a mono 11px `kbd` hint, faint captions and a segmented row: Review's View
  menu is built from these. A project item has a 7px hollow `dot` (`text.faint` ring; its label
  stays on one line) and an `arrow` (→, muted) on the right; an `accent` item is `accent.text`/500
  ("+ Add to another project"). Branches' projects menu is built from these.
- `Modal`: scrim, `bg.elevated`, radius 16, positioned from the top; Esc closes it. The top
  52px of the scrim is a drag region, so the window still moves while a modal is open. A modal
  with a footer has a way out there too (Cancel, or Close when there is nothing to cancel), even
  when its header has a ✕.
  `ModalHeader`: serif 22px title, a 13px muted sub line (mono 11px for repo / branch or a path),
  padding 20px 24px 14px, optional ✕; `ModalFooter`: `bg.sunken`, padding 14px 24px, a 12px
  muted note (or a lead link button) on the left, optionally after a `lead` button at the far
  left, buttons on the right, primary last.
- `ConfirmModal`: a short confirmation in a `Modal` (180px from the top, no `ModalHeader` /
  `ModalFooter`; `ConfirmModal.dc.html`, `ConfirmModalSpec.dc.html`): padding 22px 24px 18px, a
  serif 22px title, then a 14px `text.body` text (Reload; gap 10, the
  buttons 10px under it) or a `bg.sunken` box naming what it acts on (padding 12px 14px, radius
  10, mono 12 `text.code`, one row per thing with a 14px muted icon) and a 13px muted note (Drop
  stash P6, Run O3, Delete branch, Delete project, Remove repository; gap 14, the buttons 4px under it); with `options`, a `Checkbox`
  each that changes the action (Delete branch: stash the changes, also on the remote); with `dontAsk`, a `Checkbox` "Do not show
  this message again" above the buttons (Delete project, Remove repository, Drop stash; §5
  Settings "Prompts"); 36px buttons on the right, the action last.
- Modal texts: a confirmation's title is `Confirm <Action>` (Confirm Delete Branch, Confirm
  Discard Changes), never a name; what it acts on is in its box. Other modals have a fixed title
  (Add Repositories, Edit Provider, Run Script); a name or path goes in the sub line. The action
  button names the action in Title Case, without "…" or a count (a count is the footer note);
  Cancel is focused when the action is danger. The aria-label is the title.
- `Stepper`: ↑ ↓ in one framed group (`bg.elevated`, 1px border, radius 8, padding 2, gap 2;
  buttons 26×24, radius 6, 14px chevrons; `Stepper.dc.html`, `StepperSpec.dc.html`): Review's and
  Review's change navigation. A button that cannot step is
  `icon.disabled`; one that leaves the file for the next is tinted (`rgba(accent,0.18)`,
  `accent.hover`).
- `Toast`: bottom centre, `#2a2825` on `#383631` border, radius 12; one at a time. Optional
  status icon (spinner, success, failed), a mono part before the message and a mono sub line.
  At most 560px wide; a longer line (a run's last output line) ends in an ellipsis.
  A toast with a status (a script run) ends with a 24px ✕ (12px icon, `text.muted`, `bg.pressed`
  on hover) that dismisses it.
- `Segmented`: padding 3, gap 2, `bg.elevated`, radius 10; buttons 26–28px, 12px/500; active
  `bg.pressed` + `text.strong`; a mono 11px count after the label. Also `bordered` (on
  `bg.elevated` surfaces), `xs` (22px mono buttons inside a menu) and radio semantics in forms.
- `SettingsNav`: Settings' 200px section list (§5 Settings).
- `Banner`: `warning | neutral`, padding 9px 20px, 12px, bottom border.
- `Kbd` keycaps: see Settings (§5).

### Window

1280 × 800 (min 1100 × 680), overlay title bar with hidden title; the native traffic lights sit
top-left (≈70px kept free). Title rows (sidebar top row, page headers) carry
`data-tauri-drag-region` on the element itself, never on buttons or inputs, and not on the
Project title's text (a click renames it; the space around it still drags). The default webview context menu is disabled except in
inputs and textareas (the diff has its own menu, §5 Review).

---

## 5. Screens

### Sidebar (`Sidebar.dc.html`)

- 260px, `bg.sidebar`, right border `border.row`. Its right border is a drag handle (8px
  hit area, `col-resize`; a 2px accent line on hover, focus and drag); 200–400px, ←/→ by
  16px when focused, double-click resets. The width is remembered on this machine
  (`localStorage`); whether the sidebar is shown is remembered in the config
  (`settings.sidebarVisible`, also cached in `localStorage` so a launch draws it right before
  the config loads). Review leaves it as it is; with it hidden the header shows a
  show-sidebar button next to the traffic lights; while a newer version is known (the Update
  row below, then out of sight) it carries a 7px `accent` dot at its top right (a 2px `bg.main`
  ring) and its label reads "Show sidebar · Update to <version>". Resting the pointer on that button (120ms)
  shows the sidebar over the page (the page does not move; `shadow.pop`), its toggle on the
  button's spot: it goes when the pointer leaves it (a menu it opened counts as inside), and a
  click on the toggle keeps it shown.
- **Top row** (52px, drag region): traffic-light space, 28px icon buttons: sidebar toggle, Back,
  Forward (disabled colour `#5c5a55` when history does not allow it).
- **Nav** (40px rows, radius 10, 14px; active `bg.sidebarActive` + `text.strong`):
  **New project** (24px round `#302e2a` "+"; starts flow C) and **Branches** (branch icon, mono
  12px count of all active branches on the right).
- **Projects** label (14px `text.muted`) with two icon buttons:
  - Search turns the label row into a 32px "Search" input (name contains; Esc closes).
  - Sort/filter opens a menu: "Sort by Name" / "Sort by Date Created", the current one checked on
    the left (default: creation order),
    remembered in `localStorage` (`gitgel.projectSort`).
- **Project list:** 40px rows, 7px hollow circle (1.5px border; `#e0ddd6` when active, else
  `#75726b`) + name with ellipsis, no counts. Click opens the project's review (project scope,
  Back aria-label "Back"), or its page while it has no entries; the review's
  pencil opens the page. The active one (on its page or its project review) gets
  `bg.sidebarActive`. Right-click opens the project menu (Rename / Delete project); Rename or a
  double-click turns the whole row into the field in place (`bg.sunken`, inset 1px accent
  outline, the name where it was and selected, no navigation): ↵ saves, Esc or leaving the field
  cancels, a name conflict turns the outline danger with the message as its tooltip. A draft
  project (flow C) shows as an active row at the end.
- **Update row** (only while a newer version is known, above the footer): 36px button, margin
  8px 10px 10px, radius 10, `rgba(accent, 0.12)` with a 1px `rgba(accent, 0.3)` border,
  `accent.text` 13px: 16px arrow-up-in-circle icon + "Update to <version>" (title "You have
  <current>"). A click downloads, checks and
  installs it, then the app restarts; meanwhile "Updating… N%" (disabled). A failure turns it
  danger: "Update failed · Retry", the error as its title.
- **Footer** (56px, top border `#2a2825`): a 36px link row (folder icon + "N repositories",
  "1 repository") → Settings. On footer hover the row gets `bg.sunken` and a 32px "+" button
  appears (aria-label "Add repository", title "Add repository"; hidden but space kept
  otherwise) that opens the folder picker and the add-repositories sheet. When the sidebar is too
  narrow for the row's text, the row is hidden and the "+" always shows. The gear → Settings is
  on the far right (`bg.sidebarActive` while on Settings).

### Branches (`Main.dc.html`)

Every active branch, whether or not it is in a project, and each repo's base branch.

- **Header** (64px, drag region): title "Branches"; subtitle `N repos · M branches · K stashes`
  ("1 repo", "1 branch", "1 stash"): what is listed now (scope and filter applied; base rows
  not counted; the stash part only above 0); refresh button; **All / Not in a project** segmented control with counts; filter
  field.
  - "All" (default) lists every active branch. "Not in a project" hides rows that are in any
    project and repo bands left empty. Counts ignore the text filter. The choice is remembered in
    `localStorage` (`gitgel.branches.scope`). If nothing is left: centred serif 22px "Every active
    branch is in a project". The sidebar count always shows all active branches. Base branch rows
    are left out of every count except the band's, and "Not in a project" still
    lists them.
  - Filter field: 200 × 32px, `bg.sunken`, search icon, placeholder "Search",
    `Kbd` "⌘K" (⌘K focuses it). It is a real filter, word-based: `-`, `/`, `_`, `.` count as
    spaces, and every typed word must appear in the branch name or SHA, the worktree path or the
    repo name, in any order, case-insensitive ("to be" finds `to-be-deleted`, "feat queue" finds
    `feat/job-queue`). The list follows 150 ms after the last keystroke; clearing it applies at
    once. Esc clears it.
- **Columns:** grid `16px minmax(0,1fr) 104px 24px`, column-gap 8, padding 10px 16px 10px 28px
  (the list keeps a 10px scrollbar gutter; the header row adds it to its right padding so the
  headings line up), section-label style: [checkbox] Branch · Projects (right-aligned) · [⋮].
  The branch name gets all the room the other columns leave.
- **Repo band** per repo: `bg.band`, top border `border.strong`, bottom border `border`, padding
  10px 16px 10px 6px; a 12px muted collapse chevron (in the left padding, so the folder icon
  stays over the checkbox column), folder icon in accent, 15px/600 repo name, mono 11px muted
  path, then on the right its row count (12px muted, tooltip "N branches") and the ⋮ (in the ⋮ column); 14px between
  bands. Repos with no rows are hidden, except when focused from a repo link
  (then "0 branches"). A missing repo shows a danger pill "path not found" (→ Settings); a repo
  git2 cannot open shows a danger "git error" pill.
  - Chevron, icon, name and path are one button that collapses the band: its rows and stashes
    hide, the band and its count stay. ⌥-click collapses every band when the clicked
    one is open, and opens them all otherwise. Collapsed bands are remembered per repo in
    `localStorage` (`gitgel.branches.collapsedRepos`), and a band focused from a repo link opens.
    While filtering every band starts open and can still be collapsed; that state is not
    remembered and is dropped when the filter is cleared.
  - **Pin**: the band menu's "Pin to Top" / "Unpin". Pins are kept in the config
    (`pinnedRepos`); removing a repo drops its pin.
  - **Band menu**: last, in the ⋮ column, a 24px vertical "⋮" button (`aria-label` "Repository
    options"), always shown. While its menu or
    New Branch is open it is `bg.pressed`. Right-clicking the band opens the menu at the pointer. A
    230px menu, right-aligned under the button, icons as §4 `Menu`:
    "New Branch…" (`plus`; opens New Branch under the ⋮, §15 "New branch", flow V; only for a
    repo that opens; disabled while a git action runs in the repo), "Fetch" (`download`; fetches
    the repository, §15 "Sync"; only for a repo with a remote; disabled while a sync runs in the
    repo), a divider, "Pin to Top" / "Unpin" (`pin`; Pin above), a divider and danger "Delete
    Orphan Branches…" (`trash`; §15 "Delete orphan branches", flow X; only for a repo that opens;
    disabled while a git action runs in the repo). A repo that does not open has only Pin to Top /
    Unpin. ↑/↓/↵/Esc work.
- **Row** (same grid, bottom border `border.row`):
  - Checkbox: visible only on the hovered row; once anything is selected, all are visible.
  - **Branch** cell, three lines (gap 3), so every row has the same height:
    1. The mono 13 `text.strong` name (short SHA for a detached HEAD), the only link (opens
       single-branch review; tooltip the full name). Too long for the cell, it is cut in the
       middle: the start shrinks with "…" and the end (at most the last 16 characters, from after
       a `-`, `/`, `_` or `.`) always shows, so names that differ only at the end stay apart.
    2. A 15px mono 11 muted line: `base <base> · <diff> · <age>` (faint `·`; only the base is cut
       with "…" when the line runs out of room), then the state pill, then a warning sm pill for
       an operation in progress (`rebasing 2/4`, `merging`, …; §15 "Operations in progress",
       T1), then a danger sm pill `N conflicts` (`1 conflict`; tooltip "Merge conflicts in the
       working tree") when its working tree has unmerged files.
       - Diff: ahead · files · uncommitted as `↑4 / 9 / 3`, the ` / ` separators `text.faint`.
         Ahead carries ` ↓N` when the base has N commits the branch does not (it needs a
         rebase): `↑4 ↓2 / 9 / 3`. Uncommitted is 500 `accent.text` when above 0, faint
         otherwise, and "—" when the branch is not checked out; ahead or files unknown show "—".
         Tooltip: `4 ahead · 2 behind · 9 files · 3 uncommitted` (no "behind" part at 0; `· not
         checked out` instead of the uncommitted part). While the entry is `pending`, each of
         the three not yet known (uncommitted only when checked out) is a 6px `text.faint` dot
         that pulses (opacity 0.35–1, 1.2 s; still under reduced motion) in its place, tooltip
         "Counting…"; no state or conflicts pill until then.
       - Age: the tip commit's age, or, when the branch has uncommitted changes (staged,
         unstaged or untracked) edited after it, the newest modification time of those files
         (tooltip "Last change to uncommitted files").
       - State pill (compact: 11px/500 UI font, padding 0 7px): "merged" (success, tooltip
         `merged into <base>`), "detached HEAD" (warning), "base missing" (warning, opens the base
         menu), "git error" (danger, tooltip = error); nothing otherwise.
    3. A 15px mono 11 line: a 12px terminal icon (`accent.text`) and the `~` path where the
       branch is checked out (tooltip `Checked out in <~path>`), or, not checked out, the same
       icon and a "—" in `text.faint` (tooltip "The branch is not checked out anywhere.").
  - **Projects cell** (26px, radius 8, padding 0 9px, 12px, right-aligned in its column):
    - In no project: faint "—". On the hovered or focused row it becomes an outlined "+ Add" in
      `accent.text`, which opens the project picker (flow B) under the cell, right-aligned.
      While the picker is open the cell is accent-filled and the row `bg.elevated`.
    - In 1+ projects: a chip "1 project" / "N projects" (`bg.elevated`, 1px border, 10px
      chevron; tooltip lists the names). Click opens a 270px menu: label "In N projects", one row
      per project (hollow dot + name + muted "→", opens it), divider, `accent.text` "+ Add to
      another project" (opens the picker without the projects the branch is already in). While
      open the chip is `bg.pressed` with a `#4a4741` border and the row `bg.elevated`. ↑/↓/↵/Esc
      work.
    - Right after an add the cell shows the new count with an accent outline and
      `rgba(79,143,163,0.12)` fill for ~2 s. In "Not in a project" the row leaves the list.
  - **Row menu**: a 24px vertical "⋮" button (`aria-label` "Branch options"), shown on
    the hovered or focused row and while its menu is open (then `bg.pressed`, row
    `bg.elevated`). It opens a 260px menu, right-aligned under the button (right-clicking
    anywhere on the row opens it at the pointer): "Copy branch name"
    (hidden for a detached HEAD), then the open items as in the Project entry menu (with a divider
    between the two groups); icons as there; then the Sync group (§15 "Sync"); then the Scripts
    group (§14, flow N1–N2); then "Delete Branch…" (§15 "Delete branch"). ↑/↓/↵/Esc
    work.
  - Hover `bg.sunken`; selected `rgba(79,143,163,0.10)`.
- **Base branch row**: the repo's base branch (§1) is always
  the first row of its band, whatever its age or work, so every repo that can be read has a band.
  It differs from other rows:
  - Same background as other rows (the pill and Review button set it apart); no checkbox (the
    column is left empty). It cannot be selected.
  - After the name, a compact `outline` pill "base". The name opens Review (§5, branch scope) on
    it, tooltip `Review <name>`.
  - Line 2 as other rows, against its upstream: `base origin/main · ↑0 ↓3 / 0 / 2 · 4m` (↓ as of
    the last fetch); without a usable upstream the base part is left out and ahead / files are
    "—". Never the "merged" pill.
  - Projects cell: a 26px "Review" button (12px split icon, 12px `accent.text`, `bg.elevated`,
    1px `border`, radius 8; tooltip `Review <name>`) that opens Review.
  - The row menu is the same as other rows': "Open review" is Review of the branch against its
    upstream.
- **Open review**: every other row menu has "Open review" (split icon) right under "Copy branch
  name" too (first for a detached HEAD, which opens its SHA), in place of "Open history"
  It opens Review (§5, branch scope) on the row's branch.
- **Stashes** of the repo under its rows (flow P1, §15).
- **Remote branches** (K2), only while filtering: under the band's rows (and stashes), a `List`
  with the heading "Remote branches" and the repo's remote-tracking branches that match the
  filter (their name or the repo name), newest first. Only those with no local twin: not the
  upstream of a local branch and not `<remote>/<local name>`; never `*/HEAD`. Row: `branch` icon,
  mono name, sub line the tip's age; the row opens Review (§5, branch scope) on it (tooltip
  `Review <name>`), its ⋮ menu has "Open review" (↵), "Copy branch name", a divider and "Checkout
  Branch…" (§15 "Checkout branch"). A repo with only remote
  matches still gets its band. The subtitle counts its repo but not the remote branches; the band
  count leaves them out too.
- Pinned repos first, in the order they were pinned (a missing one too), then the rest by name
  (case-insensitive), so a repo keeps its place while scans come in; rows newest first (by the
  age shown).
- While the first scan runs: muted "Scanning repositories…" (the list fills in repo by repo;
  a repo's rows can come before their counts, which show pulsing dots until then).
  With repos but no rows: serif 22px "No active branches" and "Branches checked out in a worktree
  or committed in the last D days show up here."
- Esc clears the selection, otherwise the filter.
- **Empty state** (no repos): subtitle "Nothing to review yet", no refresh or filter; centred 40px
  accent branch icon, serif 28px "No repositories yet", 14px copy, 40px primary
  "Add repository" (multi-folder picker), 12px muted "or drop folders onto this window".
- **Selection bar** (flow H), bottom centre when 1+ rows are selected: "N branches selected"
  (13px/500) + 12px muted "across M repos", divider, secondary "Add to project ▾" (the project
  picker, opening above the bar), primary "New project", ✕ clears.
- **Project picker** (300px popover): "Search" input, projects (name + 12px muted
  "N entries"), and a `#2a2825` footer "+ New project" in `accent.text`. "+ New project"
  turns it in place into a 320px form: serif 18px "New project", "Name" input (focused), "First
  entry" + mono 11 `<repo> / <branch> · base <base>`, Cancel / primary "Create & add ↵". A name
  conflict marks the input invalid with a 12px danger message and disables the button.
- **Toast** after an add: `<branch> added to <Project>` (or `N branches added to <Project>`),
  "Undo" (28px, `#383631`; removes the entries, and deletes the project if the add created it)
  and "Open project →". Disappears after 6 s.

### Review (`ReviewFocus.dc.html`)

Review and History are one screen (user decision 2026-10-18): one branch
is open at a time, with its whole log, and the screen is reached for a project, a branch or a
repository's stash stack. Canvas page "Review": R1 the prototype (`ReviewFocus.dc.html`, Play
works; tweaks `scope`, `focus`, `op`, `open`, `embedded`, `picked`, `layout`, `list`, `commitRows`, `branches`,
`baseCommits`, `hooks`, `stageGit`, `theme`), R2–R6 its states (`ReviewBranch`, `ReviewBase`,
`ReviewRebase`, `ReviewConflicts`, `ReviewStashes.dc.html`, each mounting the prototype), R7 the list
column hidden (`ReviewRail.dc.html`, tweak `list`).

- **Scopes** (route `review`; there is no `history` route any more):
  - **Project** (a sidebar project, Project → "Review changes" or ⌘R, a project row's branch
    link): title = project name (renames it in place, as the Project page's), subtitle
    `N repos · M branches`, Back "Back to Project". One entry is **open**: the one a project row
    asked for, else the first; the others wait in the Branches section.
  - **Branch** (a Branches row and its "Open review", the base row's name and button, a remote
    branch while filtering, a deleted branch's last known state): title "Review", subtitle
    `<repo> · <rev>` (short SHA if detached), plus ` · <~worktree>` when checked out, or
    ` · last known state`. `rev` is a local branch, a remote-tracking branch or a SHA, as
    History's was. The repo, rev and worktree are selectable (right-click copies, pressing them
    does not drag the window); a double click selects the whole one, not a word of it.
  - **Stashes** (a Branches band's stash list): title "Stashes", subtitle
    `<repo> · N stashes`; no branch is open: the list column is the stash section, no search, and
    Apply | Pop | Drop (§15 "Stash pane") where Fetch / Pull / Push are.
- **Layout** as before: Review leaves the sidebar as it is; beside it (`ReviewSidebar.dc.html`,
  L2) the header drops the traffic lights, show-sidebar, Back and Forward and starts at 28px.
- **Header** right side, gap 10 (the old History header's; `PageHeader` page `review`):
  - Notes button (only while the listed branches have notes; "Notes" below): 32px, padding
    0 10px, `bg.elevated`, `border`, radius 8; `note` icon 14 and the count (mono 12, tabular)
    of the notes listed; open: `bg.hover`, `text.strong`, accent border.
  - Search field: `Input` 32px, 200px, placeholder "Search commits", label "Search commit
    messages, SHAs and paths", `Kbd` "⌘K" while empty; ⌘K focuses it. Typing searches the open
    branch's log (§16 "Reading", debounced 200 ms); Esc clears it. Not in the stash scope.
  - Fetch | Pull | Push (§15 "Sync") of the open branch (only when it is a local branch with a
    remote); in project scope Fetch fetches every repository of the project. Not in the stash
    scope. A push count makes Push primary. While a stash is shown or picked, the stash actions
    (Apply | Pop | Drop, §15 "Stash pane") take the group's place.
  - The page menu (⋮, `PageMenu`):
    - Project scope, in two labelled parts (`MenuLabel`): **Project**: "Refresh" (full rescan),
      "Edit Project" (`pencil`; the project page, going back to it when Review came from
      there); divider; **Branch** (the open entry): "Change Base…" (`branch`, sub `base <ref>`;
      opens the Base menu at the ⋮), "Rebase on <base>" (§15 "Sync"; mid-operation "Continue
      <op>" (when no file has markers) and "Abort <op>…" in its place, §15 "Operations in
      progress"), "Copy Branch Name", divider, the open items, the Scripts group (menu
      `project`), "Delete Branch…", the closing note.
    - Branch scope, no labels: "Switch Branch…" (⇧⌘B, §16), then the Branch part as above with
      "Refresh" after "Rebase on <base>" (Scripts group menu `branches`).
    - Stash scope: "Refresh".
    - No "Open history" / "Open review", no ⌥H.
- **Banners** under the header, in this order: operations in progress (one per entry with one;
  names only in project scope, §15), conflicts without an operation (a stash apply, P7), the
  open branch's diverged banner (§15 "Sync"), `Base set to <base>` (neutral; goes away when
  leaving).
- **List column** (360px; 280px beside the sidebar; `bg.sidebar`; right border a drag handle,
  280–640px, remembered on this machine; with "Layout: Columns" 300px and the files column
  beside it, §16). Top to bottom:
  - **Branch head** (project scope only; fixed above the scrolling list, full width,
    `bg.main`, bottom border `border`, padding 8px 16px 7px, gap 4): line 1 14px/600 repo
    (ellipsis), right mono 11 `+add` / `−del` (the branch against its base, as the old group
    totals); line 2 mono 12 branch (short SHA if detached), the operation pill (`rebasing`) and
    the conflicts pill; line 3, when checked out, mono 11 muted `<~worktree>`, a long path cut at
    its start (`…/Projects/gitgel`), selectable as the branch subtitle's. No menu and no upstream
    text (the header's Pull / Push carry the counts); tooltip `<repo> · <branch>`.
  - **Stacked warning** (margin 2px 0 6px, padding 7px 10px, radius 8, warning tone) when commits
    come from another branch: `N of M commits come from <branch>. A different base may fit
    better.`; those commits carry a warning sm mono pill with the branch's name.
  - The rows of the open branch, as §16 describes (Changes, Commits, commits, base log), without
    day labels, and two lines among them:
    - **Origin line**, when some commits of the branch are not on its upstream yet: above the
      newest commit the remote has, a dashed `border.strong` rule on both sides of mono 11
      muted `origin/<branch>`, plus ` · ↑N` (the branch's commits on the remote) when there are
      some. Not when it would sit on the base line (none of the branch's commits on the remote,
      e.g. `master` based on `origin/master`): the base line says it.
    - **Base line** after the branch's own commits: a solid rule on both sides of
      `base <base> · <merge-base short SHA>`; the base's log goes on under it.
    - Both are buttons (padding 6px 8px, radius 8; `bg.hover` while their selection is the
      picked one). The origin line picks Uncommitted (when there is one) and the commits not on
      the remote; the base line picks Uncommitted and every commit of the branch: the whole
      review (All). They are §16's "Several rows": tinted rows, files under the oldest, the
      pane's range header. ⌘-click Uncommitted then takes it out (Committed, or only the
      unpushed commits). A line with nothing above it is not a button.
  - **Picking on open**: Uncommitted when there is one, else the newest commit; a branch that is
    not checked out opens on its base line (the whole branch). Each open branch keeps its picked
    row while the screen is open.
  - **Stashes** (pinned under the list, as §16's): project scope "Stashes of this project"
    (every entry's), branch scope "Stashes of this branch"; the header is a button that folds
    the section.
  - **Branches** (project scope): pinned under the stashes, top border
    `border`, padding 0 8px 8px. Header button "Branches · N" (section label style, chevron;
    folded by default, remembered while the app runs). Rows (padding 7px 8px, radius 8, hover
    `bg.hover`): line 1 14px/600 repo, right `+add −del`; line 2 mono 12 branch, a 6px
    `accent.text` dot when it has uncommitted files, right mono 11 muted upstream state
    (`origin ↑2 ↓1`, `origin`). A click opens that entry (its head, rows, form and stashes
    take over; the one open before joins the list).
  - "N entries not reviewable · Open project" (project scope, under a top border), as before.
  - The **commit form** at the bottom while Uncommitted is picked (§16 "Commit form").
- **Hidden list column** (`ReviewRail.dc.html`, R7): ⌥⌘B, the palette's Hide Commits / Show
  Commits or the column's edge let go under 200px hide it, the files column of "Layout: Columns" with it;
  remembered on this machine (`localStorage` `gitgel.reviewListHidden`), every scope. In its place
  a 36px rail (`bg.sidebar`, right border): on top a 28px `sidebar` button "Show Commits (⌥⌘B)",
  under it one 28×22 button per row, top to bottom as the list: Changes (an 8px `accent.text` dot)
  and each of the branch's own commits (not in the base; 8px `text.muted`, `warning` when it comes
  from another branch); none in the stash scope or for folded Commits. The picked one has a 1.5px
  ring of its own colour 2px off the dot (no background; `bg.hover` only while it has the keyboard
  focus); under the pointer a dot grows 1.3× (0.12s), ring and all; rows picked together tinted as
  in the list. A click picks as in
  the list (⌘ / ⇧-click too); the rail scrolls and loads more commits as the list does.
  **Files on hover**: resting 300ms on a dot (at once while one is open) opens a popover beside it
  (340px, at most 320px tall, its files scrolling; the pointer can move into it, it closes 150ms after
  leaving both): the subject (or "Changes"), `<short SHA> · <author> · <age>` (or the file count)
  and the totals, then the row's file rows (Changes: Staged and Unstaged under their labels when
  both have files). A file picks its row and opens that file.
  The rail's right edge is the column's drag handle. While either edge is dragged the column follows
  the pointer at any width, its content kept 280px wide and cut off on the right (nothing reflows;
  the icons on the left stay to the end), the rail under 36px); let go, the
  column hides when under 200px (dragged from the column) or stays hidden when under 24px out
  (dragged from the rail), else it takes 280–640px. A double-click or → on the rail's edge shows it
  too. The stashes,
  Branches and commit form are not shown; ⌘K shows the column again.
- **Pane**: §16's headers (commit, Uncommitted, several rows, a stash's StashBar), the file bar
  and the diff below. The file bar starts with the file's place among the row's files (mono 11
  `text.muted`, tabular, `3/13`; Uncommitted counts its Staged and Unstaged rows, as ⌥↓ steps), then
  the path.
- **Uncommitted sections** (VS Code's Changes list): each section's header row
  (28px, margin-top 2, padding 0 4px 0 8px) is a chevron button with the uppercase label that
  folds the section (per branch while the app runs); on its hover a 20×22 icon button (`plus`
  "Stage All" / a plain minus "Unstage All"), then the count in a pill (min 18px, height 18,
  radius 9, `bg.hover`, mono 11 `text.body`). File rows start at 8px like the commit rows.
  On a file row's hover or focus two 20×22 icon buttons (gap 0, radius 5, `text.muted`; hover
  `bg.pressed` and `text.strong`) open to the left of its counts, which stay last: `undo`
  "Discard Changes…" (§15 "Discard", this file) and `plus` "Stage <file>" / minus "Unstage
  <file>". A count that is 0 is left out, so `+N` alone sits at the right edge too.
- **Diff:** Monaco diff editor, read-only, **Split** (side by side, default), **Unified**
  (removed lines shown as view zones above the added ones; line-number columns may differ from
  the reference, accepted) or **Editor** (the new side alone, as an editor shows the file: no
  removed lines and no line colours; VS Code's gutter marks instead, a 3px bar between the line
  numbers and the code beside added lines in `success.text` and changed lines in `warning.text`,
  and a red (`danger.text`) 4px triangle on the edge where lines were removed, under the line
  before them; Monaco's unified view with its removed-line zones left out, so everything else is
  as in Unified, and right-clicking the line with a removed mark acts on that change). A
  click on a mark opens VS Code's change peek under the change (`monaco/ChangePeek.tsx`; again on
  it, Esc or its ×: closed): a view zone from the editor's left edge to the scrollbar, 1px top and
  bottom edges in the mark's colour with a 6px arrow up to the mark; a 28px `bg.elevated` header
  with the file name (13 `text.strong`), `<compare label> - i of n changes` (12 muted) and 24×22
  icon buttons: Stage Change / Unstage Change (`plus` / `remove`, as the menu offers them),
  Discard Change (`undo`, an Unstaged row), Next Change / Previous Change (↓ ↑, wrapping in the
  file, disabled with one change) and Close (Esc); under it the change as a unified diff in the
  editor's colours with 3 unchanged lines either side, both line numbers, `−` / `+` and
  `diff.del.bg` / `diff.add.bg` rows, at most 300px tall (then it scrolls). A change that goes
  away (staged, discarded), another file or another layout closes it. Unchanged regions fold according to the view menu's **Context**
  (default: changes only, 3 lines around each change; Whole file shows everything). No minimap, overview ruler or sticky scroll;
  `useInlineViewWhenSpaceIsLimited: false`. **Right-click** (Monaco's own menu is off) opens a
  230px menu on the lines selected (when the click is inside the selection, else the clicked line;
  line numbers of the side clicked). On an Uncommitted file it starts with the stage items of §15
  "Stage" (picked lines), then a divider: "Stage Selected Lines" (`plus`; a Staged row's diff
  "Unstage Selected Lines", `remove`) when the click is inside a selection that touches a change,
  and "Stage Change" / "Unstage Change" for the change at the clicked line (unified: also on its
  removed lines) when no lines are selected; on an Unstaged row's diff,
  "Stash Selected Lines…" / "Stash Change…" (`package`; not for an untracked or deleted file, nor
  where Stash Changes… is left out; §15 "Writing stashes", picked lines) and danger "Discard
  Selected Lines" / "Discard Change" (`undo`; §15 "Discard", picked lines) after them, on the same
  lines. Then, not in a stash, "Show Commit <sha>"
  (`history`; with Blame on, on the new side, for a line last changed by another commit than the
  one shown: it searches that SHA, so the list is that commit, open on this file) and "File
  History" (`history`; §16 "File history"), and a divider. Then "Add Note" (`note`, ⌥N; "Notes"
  below: on the new side always, on the old side for a removed line; the lines selected, else the
  clicked one; not in a stash), "Copy relative reference" (`@<path>:<line>` or
  `@<path>:<from>-<to>`, the path relative to the repository), "Copy absolute reference" (the
  same with the file's path in its worktree, else the repository folder; with a commit shown it is
  the folder's current file, not that commit's) and "Copy permalink" / "Open permalink" in the browser (only for a commit the branch's upstream has; the remote's
  file page at the commit: GitHub-style `/blob/<sha>/<path>#L12-L13`, GitLab `/-/blob/…`, Bitbucket `/src/…#lines-…`;
  only for a file shown at a commit, with a remote, `origin` first: the new side links the commit, the old side its first parent (under the old name; none for an added file or a root commit); `get_remote_url`, `open_remote_link`, `src/monaco/reference.ts`), then after a divider the file row menu's open items (Open in Finder, Open in the chosen editor; not for a deleted file), an editor opening the file at the clicked line of the new side (the old side: the cursor's line; canvas R1, `menu: diff`). The editor is created once; changing
  file, layout or whitespace updates it in place. Binary files show muted "Binary file not
  shown"; files over 1 MiB "File is too large to show (over 1 MB)". A binary image the webview
  draws (by extension: png, apng, jpg, jpeg, gif, webp, avif, bmp, ico, svg; up to 10 MiB a
  side) shows in the editor's place instead (`monaco/ImageDiff.tsx`): the pane in two halves as a
  split diff (a 1px `border` between them, padding 24 each; that border is a drag handle as the
  list's: the left half takes 15–85% of the pane, ← / → by 16px when focused, double-click back
  to half, remembered on this machine), the old one centred in the left
  half and the new one in the right, each under an 11px/500 uppercase label "Before"
  (`danger.text`) / "After" (`success`) in a 1px `border` frame of radius 8 over a 16px
  checkerboard (`bg.sunken` / `bg.hover`), scaled down to fit (at most 60vh high), with mono 11
  muted `<width> × <height> · <file size>` under it; an added or deleted image leaves the other
  half empty. The view button then reads "Split" whatever the layout and is disabled (opacity
  0.5). A side the webview cannot decode says "Binary file not shown". An SVG that is text
  keeps its text diff.
- **Diff view menu:** the view button (split, unified or editor icon + "Split" / "Unified" /
  "Editor" + chevron;
  28px, `#211f1c`, open state `#2a2825` with accent border) opens a 300px menu (`role="menu"`,
  right-aligned under the button): "Layout" label, `menuitemradio`
  Split / Unified / Editor (⌥V cycles them in that order), divider, **Context** ("Context" label, `menuitemradio`
  "Changes only" (⌥C), then an indented row "Lines around changes" (12px muted, starts at the
  label column) with a small segmented 3 / 5 / 10 on the right (track `bg.track`, padding 2,
  radius 7; buttons min 28 × 22, mono 11, active `bg.pressed` + `text.strong`), then
  `menuitemradio` "Whole file" (⌥C); while Whole file is picked the lines row is at 45% opacity
  and inert; picking a number also selects Changes only), divider, `menuitemcheckbox` "Ignore whitespace" with "Hide lines where only indentation or trailing
  spaces changed" (⌥W), `menuitemcheckbox` "Blame" with "Show who last changed the line under the cursor" (⌥B). Every row
  has a 16px indicator column (accent check for the picked layout, a checkbox for whitespace),
  the label, and the shortcut right-aligned; no icons inside the menu. Picking a layout closes
  the menu; the checkbox leaves it open. All of them are global and saved in the config.
- **Context** (flow D9): Changes only passes Monaco `hideUnchangedRegions:
  { enabled: true, contextLineCount: N, minimumLineCount: 3, revealLineCount: 20 }` with N = 3, 5
  or 10; Whole file passes `enabled: false`. A folded region is expanded by clicking it (Monaco's
  own control); a changed setting re-folds the current file. ⌥C toggles Changes only ↔ Whole
  file, keeping N. It does not affect the file list, counts or change navigation.
- **Ignore whitespace** only changes which lines Monaco marks (`ignoreTrimWhitespace`, always
  passed explicitly because Monaco's default is on) and the change counter. It never hides a
  file and never changes the list's `+/−`. While on, a "Whitespace ignored" chip (20px pill,
  `rgba(79,143,163,0.16)`, `#a3cad6`, tooltip "Show whitespace changes (⌥W)") sits after the
  compare label; clicking it turns the option off. Toggling it returns to the first change.
- **Blame** (GitLens' current-line blame; off by default, `diffBlame`): while on, the line the
  cursor is on in the new side ends in `<author>, <age> ago · <subject>` (1ch after the text, none
  on an empty line; italic `text.faint`; the subject at most 72 characters), the commit that last changed it. It
  moves with the cursor (a click, a jump between changes). A commit, or several rows, is blamed
  at the newest commit shown; Uncommitted (and several rows with it) at the worktree's HEAD with
  the text on screen, whose own lines read "Not committed yet". Not for a stash, a deleted,
  binary or too large file. `get_blame` (§9) reads it once per file shown, and the text comes in
  when it is there (`src/monaco/blame.ts`). It reads `git blame --incremental` of the file at that commit (the git found
  through the login shell, once per launch), and keeps the result per repository, commit and file
  while the app runs (the last 64 files), so it runs once per commit and file. The text on screen is mapped
  onto that by a line diff (a changed or added line reads "Not committed yet"); editing or saving
  the file never runs it again. One runs at a time: a request for another file kills the one
  running, and a second request for the same file waits for it. Past 60 s it is killed and that
  commit and file show no blame until the app restarts; its memory is not limited. The user's git config cannot change it (`--ignore-revs-file ""`), and it never fetches
  (`GIT_NO_LAZY_FETCH=1`).
- **Jump between changes** (flow D4): counter "Change i of n" (`aria-live="polite"`, tabular
  numbers) and a ↑ ↓ pair. The current change has its line numbers in bold in both panes; jumping
  scrolls it to the top third of the view. At the last change of a file, ↓ turns accent
  (`rgba(79,143,163,0.18)`, `#a3cad6` icon), its tooltip becomes "Next (⌥↓)", and pressing it
  opens the next file in list order (expanding a collapsed group) at its first change. ↑ at the first change does the same
  backwards and lands on the previous file's last change. Disabled only at the very first / last
  change of the whole list ("First change" / "Last change"). Scrolling by hand moves "current" to
  the first change in view once it is out of view (a layout switch keeps it). Picking a file lands on its first change. A file with no line
  changes (binary, too large, rename only) shows "No line changes" ("Only whitespace changed"
  when whitespace is ignored), and ↑ ↓ go straight to the neighbouring file.
- **Notes** (canvas page "Review", W1–W12; `screens/Review/notes.tsx`, `monaco/NoteZone.tsx`,
  `lib/notes.ts`, `notes.rs`): local notes on diff lines, to hand to an agent.
  - **Kept** on this machine in `notes.json` beside `config.json`, one list per branch (its entry
    key), never in git. A note holds its file (the new path), side (`old` / `new`), the lines it was
    written on, their text, its text, when it was added and `resolved`. Commit, push, merge, amend
    and rebase leave notes alone (a merge does not carry them to the base); Delete Branch drops the
    branch's notes, removing a repository its branches'.
  - **Where it shows**: a note is tied to its file and its lines' text, not to a commit: every diff
    of the branch whose side has those lines shows it under the last of them (the occurrence
    nearest to where it was written), in a Monaco view zone (split: Monaco
    keeps the other side aligned; unified: a note on removed lines sits under the new line its
    change ends on). The lines it covers have `accent.text` line numbers (500). A note in a
    folded region (Changes only) puts a count on the right of the fold's bar, as far from the right
    edge as its unfold icon is from the left (`note` 12 + the number, mono 11 `accent.text`, 18px,
    hover `bg.pressed`, tooltip "N notes"); clicking it opens the region's first note.
  - **Outdated**: the branch's file as it is now (the worktree when checked out, else the branch
    tip; `get_note_files`) no longer has the lines. A diff side without them shows it (with Show
    Resolved) under the line it was written on (the file's last when shorter), no line numbers
    marked: the card at 70% opacity with a warning sm "outdated" pill and, above its text, the
    lines it was written on (mono 12/18 muted, `bg.sunken`, radius 6, padding 4px 8px, at most
    120px tall; long lines scroll sideways, the scrollbar under the text). Notes on removed lines never turn outdated. **Resolved**: by hand (Resolve on the
    card). Resolved and outdated notes count as closed.
  - **Writing**: select lines (any selection takes the lines it touches; one ending at the start
    of a line leaves that line out; Monaco's line numbers pick whole lines) and, once the mouse
    button is up (at once for a keyboard selection), a toolbar shows on the right of that side
    under the last one (`bg.elevated`, `border.strong`, radius 8, a shadow; 26×24 icon buttons): Add Note
    (`note`, tooltip "Add Note (⌥N)"; new side: any lines; old side: removed lines only) and, on an
    Uncommitted file when the lines touch a change, "Stage Selected Lines" (`plus`; a Staged row's
    diff: "Unstage Selected Lines", `remove`; §15 "Stage"). No selection, no toolbar. ⌥N writes a note on the selected lines (else the cursor's line), as does the diff
    menu's "Add Note". There is no `+` in the gutter: in Gitgel `+` stages. The form opens under
    the lines: their numbers, a
    textarea (placeholder "Note", 60px, accent border, focused), Cancel (ghost 28) and Save
    (primary 28, disabled while empty, tooltip "Save (⌘↵)"); ⌘↵ saves, Esc cancels; the lines
    are tinted `rgba(accent, 0.2)` meanwhile. A new note with nothing written closes when the focus
    leaves it (not when the window does). The editor's own keys stay out of the card, which is an
    overlay widget over a view zone that keeps its room (Monaco takes clicks in a view zone for
    itself), from the code column to the scrollbar.
  - **Card** (`bg.elevated`, `border`, radius 8, margin 6px 16px 6px 0, padding 6px 8px 9px 12px):
    `note` icon 13 `accent.text`, `Line 2` / `Lines 22–23` (mono 11 muted), a neutral sm
    "resolved" pill when resolved (card at 70% opacity); on hover or focus 22px icon buttons
    Resolve (`check`; Unresolve, `undo`, when resolved), Edit Note (`pencil`: the form with its
    text) and Delete Note (`trash`); the text 13px/19px, selectable. While the card is hovered or
    focused (a click on it; `border.strong` border), its lines are tinted as while writing. Resolving while resolved
    notes are hidden toasts "Note resolved", deleting "Note deleted", both with Undo.
  - **File rows**: a note count (`note` icon 12 + number, mono 11 `accent.text`) after the folder:
    the notes the file's diff shows.
  - **Popover** (400px, right-aligned under the button, at most 560px tall): header "Notes"
    (13px/600) + count pill, List Options (`tune`, 26px) on the right; the notes listed; footer
    (top border, padding 10px 12px): "Clear Resolved" (ghost 28; only while some are closed),
    "Clear All" (ghost 28), primary "Copy All" (`copy`) on the right. "No notes" when the options
    hide them all. A note opens the whole review (the base line) on its file, scrolled to it (a
    project review opens its branch first); a folded region it is in opens from the closer change.
    When the whole review does not change the file (no base line, as `master` once pushed, or its
    commits leave the file alone): Uncommitted when it changes the file, else the file's history
    (§16), newest commit first.
    - **By date added** (default): one list; a row (padding 7px 8px, radius 8, hover `bg.hover`)
      is `file:range` (mono 11 `accent.text`; the repo name first, 12px/600, when the list has
      several branches), an "outdated" (warning) or "resolved" (neutral) sm pill, the age on the
      right (mono 11 faint), the text under it (13px, two lines at most).
    - **Grouped by file**: per branch (repo 13/600 + branch mono 12, when every branch is
      listed), file name (mono 12) and folder (mono 11 faint), its notes by line (`L22–23`).
  - **List Options** (220px menu): a project review first has **Branches**: "Open Branch"
    (default) / "All Branches"; then **List**: "Sort by Date Added" (default) / "Group by File";
    by date **Order**: "Newest First" (default) / "Oldest First"; then the checkbox "Show
    Resolved" (off by default: closed notes are neither listed nor copied, resolved ones not in the
    diff). A choice closes the menu, the checkbox leaves it open; global (`settings.notesList`).
    The button's count, Copy All and Clear All follow what is listed.
  - **Copy All** puts the listed notes on the clipboard in list order, each as its reference
    (Copy Relative Reference's `@<path>:<line>` / `@<path>:<from>-<to>`, at the lines' place now)
    and its text on the next line, a blank line between notes; toast "Copied N notes". With All
    Branches and notes of several branches, each path starts where the branches' folders part
    (the worktree, else the repository folder): `@token-refresh/src/auth/refresh.ts:22-23`.
  - **Clear All** removes the listed notes, **Clear Resolved** every closed one; both ask first
    while Settings › Prompts › "Clearing notes" is on: "Confirm Clear Notes" / "Confirm Clear
    Resolved Notes", a `branch` row `<repo> / <branch>` (one branch), `Are you sure you want to
    clear all N notes?` / `… N resolved notes?`, "Do not show this message again", Cancel and
    danger "Clear Notes" / "Clear Resolved Notes"; then a toast `Cleared N notes` with Undo.
- **Base menu** (340px popover, from Review's ⋮ › "Change Base…", the Project table's Base button or a
  "base missing" pill): "Search" input; **Suggested** (mono 13 name +
  `Contains N of the M commits shown`); **Default** (see "Default and remote rows" below);
  **Other branches**; **Remote branches**; **Tags** when the filter
  matches some; a "Use <shortSha>" row when the filter is a 7–40 hex SHA that resolves. Empty
  sections are hidden; ↑/↓/↵/Esc work. After a choice only that group recomputes (the others keep
  their data) and a neutral banner says `Base set to <base>` (the uncommitted banner takes precedence; the banner goes
  away when leaving the screen).
- **Default and remote rows** (flows E4–E6):
  - **Selection** (user decision 2026-09-28, replacing the `auto` / `current` pills and the "Use
    automatic default" button): every row has a 16px leading check column, as in the diff view
    menu; the base in use gets an `accent.text` check (`aria-selected`), in every section — the
    stored custom base, else the Automatic row. No pills and no "current" notes. The row
    highlight (`bg.hover`) is only the keyboard / hover row; the menu opens with it on the
    checked row.
  - Default header: `Default` + 11px `text.faint` `from <source>` (e.g. `from origin/HEAD`).
  - First row **Automatic** (13px sans): second line 12px muted `uses <ref>` (the ref the
    nearest-default rule picks now), on the right `N commits` against it; tooltip "Uses whichever
    of the two shares the most history with this branch". Picking it clears the stored base
    (`set_branch_base(key, null)`), so it is also the way back from any stored base, even when a
    candidate row is disabled.
  - Then one row per default candidate, only when there are two (the local branch and its
    remote-tracking twin, `master`, `origin/master`, local first), to pin one by hand: mono 13
    name; on the right 12px muted `N commits` (the entry's commits on top of that candidate), or
    `same as <other>` when both point at the same commit. A candidate with no common ancestor is
    disabled (45% opacity, skipped by ↑/↓, tooltip "No common ancestor with this branch") and its
    note reads `no common ancestor`. With a single candidate the section is the Automatic row
    only.
  - Picking a candidate row stores it as the custom base, like any other row.
  - **Remote branches** (after Other branches, before Tags): remote-tracking branches
    (`refs/remotes/*`, without `*/HEAD` and without the Default candidates), same row style as
    Other branches. The one whose short name equals the entry's branch comes first, with a muted
    `same name` note. Filtered by the menu input like the other sections; hidden when empty.
  - The entry menu's "Change base" and the entry bar always show the ref in use
    (`base origin/master`, `ahead of origin/master`); the Base menu's "custom" still means
    "stored custom base" only.
- Empty states: "No commits"; a branch that cannot be reviewed: "This branch no longer exists",
  "Repository not found", "Base missing: …"; the stash scope with no stashes: "No stashes".
- The review refreshes in place when a related repo changes (the picked row and file stay when
  they are still listed).

### Project (`Projects.dc.html`)

- **Header** (a page header): the title (a click or F2 renames; on hover it shows its field box,
  `bg.sunken` with a 1px border, tooltip "Rename project"); subtitle
  `N entries across M repos` / `1 entry · <repo>` / `Empty`; right: refresh, secondary "Add
  entries ⌘K", primary "Review changes" (disabled when empty; ⌘R), "⋯" (32px; open `bg.pressed`
  + `#4a4741` border).
- **Table:** grid `104px minmax(0,1fr) 160px 56px 56px 116px 160px 32px`, padding 12px 28px, row
  border `border.row`: Repo · Branch · Base · Ahead · Files · Uncommitted · State · ⋯.
  - Repo: serif 15px; click goes to Branches and highlights that repo's band.
  - Branch: mono 13 link → project review focused on that entry.
  - Base: button (mono 12, `bg.elevated`, radius 8, ellipsis + chevron) → base menu.
  - Ahead `↑N` or "—"; Files or "—"; Uncommitted and State as on Branches, plus danger pills
    "branch deleted" (opens the entry menu) and "repo path not found" (→ Settings).
  - Broken entries (deleted branch, missing repo) stay in the list at 60% opacity. States are
    labels, never error screens, modals or toasts.
- **Entry menu** (260px; the row is `bg.elevated` and the button `bg.pressed` while open):
  - Every item has an icon: history (View last known state), branch (Point to
    another branch…), copy (Copy branch name), minus-in-circle (Remove from project); open items
    as below.
  - "View last known state" (deleted branches only), with mono 11 muted
    `tip <shortSha> · seen <age> ago`; disabled with `tip <shortSha> · no longer in the repository`
    when the commit is gone. Opens single-branch review on that tip.
  - "Point to another branch": a branch picker (local branches of the entry's repo); repoints
    the entry and refreshes its last known tip.
  - "Copy branch name" (hidden for detached entries).
  - After the open items, the Sync group (§15 "Sync"), then the Scripts group for scripts shown
    in the Project entry menu (§14);
    there `branch.project` and `GITGEL_PROJECT` are the project's name (none in a draft).
  - **Open items**: divider, "Open in Finder" (the worktree folder, or the repository folder
    when the branch is not checked out), then one item for the editor chosen in Settings ›
    General ("Open in Cursor", "Open in VS Code", …; none when Automatic finds no editor), then
    one item for the terminal chosen there ("Open in Terminal", "Open in iTerm2",
    "Open in WezTerm", or the Other app's or command's name). Each item's icon is the app's own macOS icon, 16px, drawn grayscale
    (`filter: grayscale(1)`), Finder's too; without one, a terminal line icon.
    A pick closes the menu; a failure is logged (`log::warn!`), nothing is shown.
    - Items that cannot be used are left out, not shown disabled. A branch that is not checked
      out still opens its repository folder, and the menu's closing note says "Not checked out"
      (it covers the worktree scripts too,
      §14). A missing repo or a deleted branch has nothing to open: no open items, and the note
      says "Repository not found" / "Branch deleted" (a gone detached worktree counts as deleted). A chosen editor or terminal
      that is not installed is left out and the note says "<Name> not installed". The note is 12px `warning.text`, line-height 1.45, padding
      6px 10px 4px, with a 14px circle-i icon.
    - One note at most per menu, at its very end after a divider (below Remove from project and
      Delete Branch… in the Project entry menu), never inside a group. A group left empty takes its divider with
      it (no divider at either end of a menu or twice in a row).
  - Divider, danger "Remove from project", then "Delete Branch…" (§15 "Delete branch").
- **Project menu** (230px; also on the sidebar's right-click): "Rename" (hint "F2"), divider,
  danger "Delete project".
- **Rename:** the title becomes an in-place input in the title's own box (at least 340px wide,
  30px, padding 0 6px, 1px border, serif 22px, `bg.sunken`), so the name does not move; only the
  border turns accent, no ring; text selected; the subtitle stays. A name conflict
  (case-insensitive, itself excluded) turns the border and subtitle danger: `A project named "X" already exists`; ↵
  then does nothing, as with an empty name. Esc or a click elsewhere cancels.
- **Delete confirm** (440px modal): serif 22px "Confirm Delete Project", a `folder` row with the
  name, "Removes the project and its N entries. Nothing on disk is touched." ("its 1 entry"),
  Cancel (focused) / danger "Delete Project". Afterwards Branches.
  With Settings › Prompts › "Deleting projects" off it deletes without asking.
- **Empty project:** centred serif 28px "No entries yet", "A project groups branches that belong
  to one piece of work, across any of your repositories.", 40px primary "Add branches ⌘K".
- A project that no longer exists (deleted elsewhere) sends the screen back to Branches.
- **Draft project** (flows C and H): not saved until named. Title in rename mode with the text
  selected; subtitle "Name your project" (from a selection:
  `N entries across M repos · name your project`); the sidebar shows it as an active
  row; rows come from the scan. ↵ with a valid name creates it; Esc, or going to another screen,
  discards it.

### Add palette (`Palette.dc.html`)

- Opens over the project it adds to (⌘K, "Add entries", "Add branches", the "add related" card);
  there is **no project picker**. Works for a draft project too.
- 620px dialog, centred, top 96px, radius 16, over the scrim. Search row 56px: search icon, 16px
  input (focused), 12px muted "fuzzy · all repos". List max 470px. Footer (`bg.sunken`):
  "N selected" … Cancel, primary "Add ↵" (`kbd`).
- Groups: **Worktrees** (active entries checked out somewhere), **Active branches** (the rest of
  the active ones), **Older · found by search** (all other local branches; only while searching,
  at most 50).
- Row: checkbox, mono 13 branch, 12px muted meta (`api-server · ↑2 · 4 files · ● 1 uncommitted`,
  `mobile · ↑5 · 8 files · 3d ago`, `web-app · merged into main · 41d ago` with a success pill
  "merged"). Entries already in the project are disabled at 55% opacity with
  `<repo> · already in <Project>` and a neutral pill "in project".
- Search: fuse.js on `branch` (weight 2), `repoName`, `worktreePath`; threshold 0.35,
  `ignoreLocation`. Group order is kept.
- Keyboard: ↑/↓ move the active row (skipping disabled ones; active row `bg.hover`). Space marks
  the active row when the query is empty or while navigating with the arrows (otherwise it types
  a space, for searches like "feat queue"). ↵ adds the marked rows, or, if none are marked, the
  row reached with the arrow keys (a row under the mouse is not added). The "Add ↵" button adds
  only marked rows and is disabled when none are. Esc or a click outside closes the palette.

### Command palette (`CommandPalette.dc.html`)

VS Code's model: one palette, two modes. ⌘P goes to a place, ⇧⌘P runs a command; the query
decides the mode (a leading `>` is commands), so deleting the `>` goes back to places and ⌘P /
⇧⌘P while it is open switch it. Opens from anywhere unless another modal is open; Esc, a click
outside or leaving the page closes it (`src/commands/`).

- Same box as the Add palette: 620px, top 96px, radius 16, over the scrim. Search row 56px:
  search icon, 16px input (focused), placeholder "Go to a branch or project". List max 470px,
  padding 6. No footer.
- Rows: 36px min, padding 7px 12px, radius `control`, the active one `bg.hover` (↑/↓ move it and
  wrap, the pointer moves it too); ↵ or a click runs it and closes the palette.
  - Place: one line after a 14px muted kind icon (its name as the tooltip): a project (`project` icon:
    stacked layers) and its name (13px); a worktree (`worktree` icon) or a branch
    checked out nowhere (`branch` icon) is mono 13 `<repo>/<branch>` with `<repo>/` muted (a
    detached worktree: its short SHA). No meta line, and no group titles except the project on
    show's name above its entries, with a 1px `border` line (margin 6px 12px) after them. The one
    on show has a 14px `accent.text` check on the right.
  - Command: 13px title, the shortcut that does the same as a `Kbd` on the right, under group
    titles as the Add palette's (11px uppercase muted).
- Search: fuse.js (threshold 0.35, `ignoreLocation`), places on name (weight 2), repo and
  worktree path; commands on title (weight 2) and group. A query of several words matches each
  word on its own, all of them needed ("hide sha" finds "Hide Commit SHA"). While searching, groups stay together,
  the group of the best match first (the project on show's entries always first). "No Matches"
  when nothing is left.
- **Prefixes** (the query's first character; the rest is searched as usual): `>` commands, `#`
  projects, `~` worktrees, `/` branches (worktrees too, older ones included). With `#`, `~` or
  `/` only places of that kind are listed, all of them even without more text (older branches at
  most 50), in one flat list: no project heading, no line. `?` lists the prefixes instead (mono
  13 `accent.text` prefix in a 14px slot, then its name: Commands, Projects, Worktrees,
  Branches); picking one puts it in the search box and the palette stays. Git refuses `~` and
  `?` in a branch name and `/` at its start (`parseQuery`, `src/commands/search.ts`).
- **Places (⌘P).**
  - In a project (its page or its review): its entries first, under its name, the open one
    checked. Picking one opens it in the project's review (in place when there). Then, after the
    line, the list below without that project and its entries.
  - Projects (sidebar order; open as the sidebar opens them), then the Add palette's worktrees
    and active branches, and older branches found by search (at most 50). A branch opens its
    review (branch scope, Back "Back").
- **Commands (⇧⌘P).** Only commands that can run now are listed (as menus leave out what cannot
  be used, §7); a git action running in the repository hides the open branch's git actions.
  Without a query, **Recently Used** first (the last 5 run, on this machine:
  `localStorage` `gitgel.recentCommands`), then by group in this order:
  - **Review** (Review): Switch Branch… ⇧⌘B (branch scope), Search Commits ⌘K, Hide Commits or
    Show Commits ⌥⌘B, Next / Previous
    Change ⌥↓ / ⌥↑, Newer / Older Commit ⌥⇧↑ / ⌥⇧↓, and the view: Unified View, Editor View or Split View ⌥V (the next layout),
    Whole File or Changes Only ⌥C, Ignore Whitespace or Show Whitespace ⌥W, Show Blame or Hide Blame ⌥B (each names the other
    state; the view ones in a stash stack too).
  - **Branch** (Review's open branch, as its ⋮ menu has them): Change Base… (opens the Base menu
    at the ⋮), Continue <op> / Abort <op> while one is stopped, else Checkout Branch…, Fetch (not
    in project scope), Pull, Pull (Rebase), Push, Force Push, Rebase on <base>, each when its menu
    item would be usable; Copy Branch Name, Open in <App>, the scripts of that menu, Delete
    Branch….
  - **Project**: Review Changes ⌘R, Add Branches… ⌘K, Rename Project F2 (project page; the draft
    only Add Branches…), Edit Project, Fetch (every repository of the project with a remote, as
    the header's; not while a git action runs in one), Rename Project (project review), Delete
    Project… (both).
  - **General**: New Project… ⌘N, Go to Branches, Go Back ⌘[, Go Forward ⌘], Show / Hide Sidebar
    ⌘B, Refresh, Add Repository…, Check for Updates…, What's New, About Gitgel, Report an Issue.
  - **Settings**: Open Settings ⌘,, Settings: <section> for each section, Theme: <name> for every
    theme in every mode but the chosen one ("Theme: GitHub System", "Theme: GitHub Light", …), Commit Rows: <name> and Layout: <name> for the Appearance choice not
    made (One Line / Two Lines, Columns / Tree), and Hide Commit SHA / Show Commit SHA (Hide
    SHA's other state).
- Screens add their rows with `useCommandSource` (`src/commands/registry.ts`), read when the
  palette opens; the app's own are in `global.ts`, the branch's in `branch.ts`, which reuse the
  menus' rules (`syncState`, `rebaseBase`, `canCheckout`, `canDeleteBranch`, `branchScripts`).

### Settings (`Settings.dc.html`)

- A page header, serif 22px "Settings". Under it, like VS Code's settings, a 200px section list
  (padding 16px 10px, 1px `border.row` on its right) and the chosen section's pane (scrolls on
  its own; content max 760px, padding 28px 32px 40px, groups 28px apart; a setting row is at
  least 36px tall, rows 14px apart). Sections: 34px rows
  (radius 8, 13px, 16px muted icon, gap 10): **General** (sliders), **Repositories** (folder icon,
  repo count in mono 12 muted on the right), **Scripts** (prompt icon, script count; §14),
  **AI** (sparkles icon), **Prompts** (help), **Shortcuts** (keyboard). The chosen one:
  `bg.sidebarActive`, `text.strong` 500, `aria-current="page"`; others hover `bg.sunken`.
  Settings opens on the section shown last (General at first; kept for the session).
  The sidebar's "N repositories" row and every "path not found" link open Repositories; the
  gear and ⌘, open the last one.
- **Repositories:** serif 18px heading; a `List`. Row: 500-weight name
  (96px), mono 12 muted path (ellipsis), a note (`base <defaultBase>`, "no base found", or a
  danger pill "path not found" + 28px "Locate", or "git error"), ✕ remove. "+ Add repository"
  (last row, `accent.text`) opens the folder picker and sheet (flow A).
  - Locate: the picked folder must be a repository (or resolve to one) not already added under
    another id; errors show as a failed toast with the picked folder under the message ("Not a git
    repository", "Already added as <name>"). Fixes every entry of that repo.
  - ✕ asks first only when projects use the repo (and Prompts › "Removing repositories" is on): "Confirm Remove Repository" · a `folder` row (`~/…`) · "Its N project entries are
    removed too. Nothing on disk is touched." · Cancel (focused) / danger "Remove Repository". Removing drops the repo,
    its branch bases and its project entries.
  - Under the card, "Default base" ("Used when a branch has no base"; label level with the first
    row): an ordered list, one branch per row, so no separator is ever typed (flow M4/M5). A 280px
    compact `List` (radius 10); 34px rows: mono 11 faint position, mono 12 name (ellipsis),
    then ↑ / ↓ / ✕ (24px icon buttons, shown while the row is hovered or holds focus): move up,
    move down, remove. ↑ is disabled on the first row, ↓ on the last, ✕ when only one is left
    (the list is never empty). The last row "+ Add branch" (`accent.text` 500) becomes a 28px
    mono `Input` ("Branch name, e.g. develop"). ↵ adds the trimmed name at the end; a name already in the list ("<name> is already in
    the list") or not a valid ref name ("Not a valid branch name": `git check-ref-format` rules,
    e.g. spaces, `~ ^ : ? * [ \`, `..`, `@{`, `//`, a leading `-` or `/`, a trailing `/` or `.`,
    a part starting with `.` or ending in `.lock`) is not added: the field turns invalid and the
    line under the card says why in danger. Esc, or leaving the field empty, closes it. Each change is
    saved at once.
  - "Active threshold" ("Branches without a worktree are listed if committed within"): 60px
    right-aligned mono input + "days"; anything but an integer 1–365 restores the old value.
  - Changing either rescans every repo.
  - "Check Out New Branches In": a dropdown (`Select`): Repository folder (default), New
    worktree, Branch only (`settings.newBranchCheckout`: `main` / `worktree` / `none`). The row
    New Branch's Check out list opens on (§15 "New branch").
- **General:** serif 18px heading "General", then Language, Editor, Terminal and Check for updates
  in one group.
  - "Language": a dropdown at the top (native `<select>`, as Terminal): System (default, follows
    the browser language), English, Türkçe. The pick stays pending until a `ConfirmModal`
    ("Confirm Reload", "Gitgel reloads to show the new language.", Cancel / Reload) applies it: confirm saves
    (`settings.language`) and reloads the page; Cancel reverts. The route is restored from
    `sessionStorage` after the reload.
  - "Editor": a dropdown (native `<select>`, as Terminal): "Automatic (<Name>)" (default: the
    first installed of Cursor, VS Code, Windsurf, Zed, Sublime Text, Xcode, Typora; "Automatic"
    when none is), Cursor, VS Code, Windsurf, Zed, Sublime Text, Xcode, Typora, "Other". Editors
    that are not installed are disabled. At launch a chosen editor that is not installed falls
    back to Automatic (an Other one is left alone). Other shows under it, as Terminal's, a 36px
    mono input (placeholder `idea %`, saved on blur/↵, trimmed; empty = Automatic) and a 12px
    muted note: "An app name such as Nova, or a command. % becomes the folder or file." A word or
    path that resolves to an app (looked up as the Other terminal) opens with it; anything else
    runs as the Other terminal's command, `%` being the folder or file, in that folder (a file:
    its folder); no line. When the chosen editor is gone while the app runs, a right-aligned
    12px `warning` line: "<Name> is not installed". Saved at once (`settings.editor`,
    `settings.editorCommand`). The open items list only this editor (Other: its app's or the
    command's name as the Other terminal's, id `editor`).
  - "Terminal": a 230 × 36px
    dropdown (native `<select>`, `bg.elevated`, 1px border, radius 8, 13px, 12px chevron at the
    right): "Automatic (<Name>)" (default: the first installed of iTerm2, WezTerm, Terminal),
    Terminal, iTerm2, WezTerm, "Other". Terminals that are not installed are disabled. At
    launch a chosen terminal that is not installed falls back to Automatic (an Other command
    cannot be checked, so it is left alone). Other shows under it, full width, a 36px mono input
    (placeholder `wezterm start --cwd %`, saved on blur/↵, trimmed; empty = Automatic) and a
    12px muted note: "A command, or an app name such as Ghostty. `%` becomes the worktree folder;
    the command runs in your login shell, in that folder." When the chosen app is not installed,
    a right-aligned 12px `warning` line: "<Name> is not installed; the menus show it disabled".
    Saved at once (`settings.terminal`, `settings.terminalCommand`).
  - "Check for updates": a switch, on by default (`settings.checkUpdates`). Off hides a found
    update; on checks at once.
- **Appearance:** serif 18px heading "Appearance".
  - "Theme": one row, the label and a 230px field drawn as a Select showing the choice
    ("Gitgel System"). It opens a menu (width 230) of every theme, custom ones last, in every mode it
    has — "<Theme> System", "<Theme> Light", "<Theme> Dark" (§4 "Themes"), a check on
    the current one, opened with focus on it. The row under the keyboard (↑ ↓) or the pointer is
    previewed at once in this window (page and editor; System shows the macOS appearance);
    ↵ or a click saves it (`settings.theme`, `settings.appearance`; default Gitgel System), esc
    or a click outside goes back to the saved theme.
  - "Formatting": three dropdowns (native `<select>`, as Terminal), each option showing a sample
    (the current date and time / 1234567.89) followed by its pattern, then a checkbox:
    - "Date Format" (`settings.dateFormat`, default `MMM d, yyyy`): `MMM d, yyyy`, `MMMM do,
      yyyy`, `MMMM d, yyyy`, `d MMM yyyy`, `d MMMM yyyy`, `MM/dd/yyyy`, `dd/MM/yyyy`, `dd-MM-yyyy`, `dd.MM.yyyy`, `yyyy/MM/dd`, `yyyy-MM-dd`,
      `yyyy.MM.dd`, `MM/dd/yy`, `dd/MM/yy`, `dd-MM-yy`, `dd.MM.yy`, `yy/MM/dd`, `yy-MM-dd`,
      `yy.MM.dd`. Anything else reads as the default.
    - "Time Format" (`settings.timeFormat`, default `HH:mm`): `HH:mm:ss`, `HH.mm.ss`, `HH:mm`,
      `HH.mm`, `h:mm:ss aaa`, `h.mm.ss aaa`, `h:mm aaa`, `h.mm aaa`. Anything else reads as the
      default.
    - "Number Format" (`settings.numberFormat`, default plain `1234567,89`): `1234567.89`,
      `1234567,89`, `1,234,567.89`, `1.234.567,89`, `1 234 567.89`, `1 234 567,89`. Applies to
      counts only, never to SHAs, versions, years or ports.
    - "Prefer absolute dates over relative dates": a switch, off by default
      (`settings.preferAbsoluteDates`). On, every relative age shows the absolute date and time
      instead; Review's commit rows show it as well. The tooltip always shows the other form (relative when absolute is shown and
      vice versa).
    - Month names (`MMM`/`MMMM`), the `do` ordinal (`19th` in English, `19.` in Turkish) and
      `aaa` (`am`/`pm` in English, `ÖÖ`/`ÖS` in Turkish) follow the app language (T25); the
      order and separators come from the pattern and never change with the language.
  - "Diff": "Tab size" (`settings.diffTabSize`, default 4): a dropdown with 1, 2, 3, 4, 5, 6, 8,
    10, 12; anything else reads as 4. It sets the Monaco diff's tab size (split and unified,
    spaces); the output panel is unaffected.
  - "Review" (was "History"): "Commit rows" (`settings.commitRows`, default `two-line`): a dropdown with "Two
    lines" / "One line"; anything else reads as two lines. It sets Review's commit rows (§16
    "Commit row"). "Hide SHA" under it (`settings.hideCommitSha`, a `Switch`, off by default; user
    request 2026-11-21) leaves the short SHA out of the rows, one or two lines. "Layout" (`settings.historyLayout`, default `tree`): a dropdown with "Tree" /
    "Columns"; anything else reads as tree. It sets where Review lists the picked row's files
    (§16 "Files column").
- **Scripts:** see §14 "Settings › Scripts".
- **AI**: serif 18px heading "AI".
  - "Generate commit message with AI": a `Switch`, on by default (`settings.ai.enabled`). Off
    hides the commit form's generate control; a run asked for meanwhile is refused.
  - No default provider is stored: the default is the topmost switched-on and installed
    provider in menu order (reorder with the handle to change it); the commit form's ✦
    generates with it.
  - One `List` row per provider, in menu order (drag the handle to reorder; ↑ / ↓ on the
    focused handle): a `sparkles` tile, its 500-weight name, a danger sm pill "Not installed" when
    its CLI is missing, a neutral sm pill "off" when switched off, then a `Switch` (off hides
    it from the commit menu) and ✎. While its CLI is missing the `Switch` and ✎ are disabled;
    the handle never is. ✎ opens an "Edit Provider" modal (sub `<provider> · <cli>`): a 36px mono
    `Input` "Model" (placeholder `Default`; empty = the CLI's own default), a 36px mono
    `Input` "Effort" (only for the CLIs that take one, not Cursor or Apple Foundation Models; placeholder `Default`;
    empty = default; free text — the names are the model provider's own, e.g. opencode
    variants like `max`), and a growing mono textarea
    "Prompt" (the effective prompt: the provider's own when untouched) with a
    "+ Variable" menu (`{branch}`, `{repo}`, `{stat}`, `{patch}`, `{examples}`; inserted at
    the cursor); Cancel / primary "Save". Saved on Save, trimmed; an empty model, prompt or
    effort is the default again; a prompt without `{patch}` does not save, and saving
    without changes writes nothing. Left of
    "+ Variable", a "Reset" button puts the built-in default back (disabled when already
    default; saving then stores null). The install state
    is read from the login shell (`command -v`) when the section opens.
- **Prompts** (M6, `FlowM6`; GitHub Desktop's section and texts): serif 18px heading "Show a
  confirmation dialog before...", then one `Checkbox` per line, gap 12: "Removing repositories"
  (the Repositories ✕), "Discarding changes" (§15 "Discard"), "Dropping stashes" (Drop, P6),
  "Deleting projects" (flow G), "Aborting a rebase or merge" (T3), "Amending pushed commits"
  (Hi10), "Clearing notes" (Review's Notes). All on by default (`settings.prompts`); off, the action runs
  without its dialog. Saved at once. Each of those dialogs has a `Checkbox` "Do not show this
  message again" above its buttons (`ConfirmModal`'s `dontAsk`; Confirm Discard Changes and Confirm Amend their own,
  §15); confirming with it checked turns its box here off (`src/lib/prompts.ts`).
- **Shortcuts:** serif 18px heading "Keyboard shortcuts" + muted "Not editable yet"; four cards
  (`bg.sunken`, radius 12, padding 6px 0) in a `repeat(2, minmax(max-content, 1fr))` grid, gap 12
  (a narrow window scrolls instead of squeezing): **General**, **Branches and projects**,
  **Review**, **Lists and dialogs**. Group
  title 11px uppercase (padding 8px 14px 6px); rows min 34px, padding 0 14px: label (`#e0ddd6`,
  nowrap), optional 11px `#75726b` note, keycaps on the right. Keycap: min 22 × 22px, padding 0 6,
  `#211f1c`, 1px `#383631` border with a 2px bottom, radius 6, mono 11 `#faf9f5`; "/" between
  alternatives is 11px muted text, not a keycap. The list comes from `src/lib/shortcuts.ts` (§7).
- Nothing else: no refresh interval, focus refresh or git-binary settings.

### Add repositories sheet

- Modal, 600px wide, top 110px. Serif 22px "Add repositories". Subtitle: "N folders selected.
  Worktree folders resolve to their main repository." (no repos yet) or "N folders selected.
  Repositories already in Gitgel are skipped."
- One row per folder: 22px round icon (✓ success, ↪ warning, ✕ danger), mono 12 `~path`, 12px
  muted note:
  - repo: `Git repository · default base <base>` / `Git repository · no default base found`
  - worktree: `Worktree of <~repo> · adds the main repository`
  - subfolder: `Inside <~repo> · adds the repository root`
  - already added: `Already added · skipped`; a worktree of an added repo:
    `Worktree of <~repo> · already added, skipped`
  - repeated in the same batch: `Already in this list · skipped` (worktree:
    `Worktree of <~repo> · already in this list, skipped`)
  - not a repo: `Not a git repository · skipped`
- Footer (`bg.sunken`): the note "N repositories to add" ("1 repository to add"), counting only
  new repos, then Cancel and primary "Add Repositories", disabled when there are none.

### Drop overlay

Folders dropped anywhere, on any screen, open the sheet. While dragging over the window, above
everything and click-through: 2px inset accent border, `rgba(79,143,163,0.06)` wash and a
centred elevated pill (padding 12px 18px, radius 12, 1px accent border) with an 18px accent
folder-plus icon and 14px "Drop folders to add repositories". Drops are ignored while a modal is
open.

---

## 6. Flows

- **A · First run.** Branches is empty ("No repositories yet"). **Add repository** (multi-folder
  picker) or dropping folders opens the sheet, which checks each folder: ✓ git repository with
  its default base; ↪ worktree or subfolder, resolved to the main repository (duplicates
  skipped); ✕ not a repository, skipped. "Add Repositories" fills Branches.
- **A · More repositories later.** The sidebar footer's "+", Settings' "+ Add repository" and
  dropping folders on any screen all end in the same sheet.
- **B · Project from a Branches row.** "+ Add" in a row's Projects cell opens the project
  picker; pick a project, or "+ New project" → name form → "Create & add ↵". The row stays; its
  cell shows the new count; a toast offers Undo and "Open project →". A project page with one
  entry shows the "add related branches" card; ⌘K opens the palette for that project.
- **C · Empty project.** Sidebar "New project" or ⌘N opens a draft project ("Untitled project",
  "Untitled project 2", …) with the title in rename mode. ↵ saves; Esc discards it and goes
  back. "Add branches ⌘K" opens the palette; picks go into the draft.
- **D · Review.**
  1. Project → "Review changes" opens project review (Committed).
  2. Uncommitted applies to the whole project.
  3. A Branches row opens single-branch review.
  4. ↑ ↓ (⌥↑ / ⌥↓) jump between changes and continue into the next / previous file.
  5. The view button switches Split / Unified / Editor and Ignore whitespace (and the
     context: changes only with 3 / 5 / 10 lines, or the whole file — flow D9).
  6. With whitespace ignored, an indentation-only line is no longer a change and the chip shows.
  7. Clicking a commit shows only that commit's changes against its parent; ↑ ↓ (⌥⇧↑ / ⌥⇧↓)
     step through commits.
- **E · Stacked branch.** With base main, the entry lists another branch's commits dimmed and
  labelled, plus the warning note. The entry menu's "Change base" suggests that branch. After choosing,
  only that group recomputes and the banner confirms. The base is stored per branch.
- **F · Broken entries.** Labels, not errors: a deleted branch offers its last known state; a
  missing repo is fixed with Locate in Settings (fixes all its entries); "base missing" opens the
  base menu.
- **G · Rename / delete project.** As described under the Project screen.
- **H · Project from a selection.** Select rows on Branches; the selection bar offers "Add to
  project ▾" (the project picker) or "New project" (a draft project with those entries, title in
  rename mode, as in C).
- **I · Which projects a branch is in.** The Projects column counts them; clicking the count
  lists them and offers "+ Add to another project". The "Not in a project" filter shows only
  branches in no project.
- **N · Scripts**. Settings › Scripts lists the user's scripts (N5); "+ New
  script" or ✎ opens the editor (N6); Import previews a file first (N7). A branch's menu (Branches
  row or Project entry) lists the scripts whose Show when matches (N1); worktree scripts are
  left out when the branch is not checked out (N2). Running shows a toast (N3) and, for output
  clicking the toast opens the output panel (N4); "Open the output panel automatically" opens it
  as the script starts. When a script exits its repo is rescanned.
- **O · Script inputs.** A script with inputs opens the run dialog first (O1, O2); one with
  "Ask before running" and nothing to fill in asks in a short confirmation (O3); ⌘↵ runs it.
- **V · New branch.** A Branches repo band's ⋮ › "New Branch…" opens New Branch (V2, V3): a name, a base (the repo's
  default) and where to check it out: a new worktree beside the repository (default), the
  repository folder (its uncommitted changes brought along or stashed) or nowhere. Create Branch
  runs as a git action; the new branch then shows in the band.
- **X · Orphan branches.** A Branches repo band's ⋮ › "Delete Orphan
  Branches…" lists the repo's local branches whose upstream is gone or that are merged into the
  base, all checked (X1); Delete Branches deletes the checked ones in one run.
- **P · Stashes.** Each repo band on Branches lists its stash stack (P1); a stash opens the
  stash review (P3). Project and branch reviews list the stashes taken on their branches under
  the files (P2). Picking one shows what it holds, against the commit it was taken on. Stash
  stashes an entry's uncommitted changes, all or the picked files (P4); Apply / Pop pick a worktree (P5); Drop asks first (P6).
  Each runs git like a script: a toast, and its output on click.
- **J · Open elsewhere.** The ⋯ menu of an entry (Project, Review) or
  row (Branches) opens its worktree folder in Finder or in an installed editor or terminal; a
  branch that is not checked out opens the repository folder instead, with a note saying so.

---

## 7. Keyboard shortcuts and menus

`src/lib/shortcuts.ts` is the list shown in Settings. It is not read by the handlers; each
handler carries a `Listed in lib/shortcuts.ts` comment, so change both together. ⌥ turns letters
into other characters, so ⌥ shortcuts check the physical key (`e.code`). Every shortcut also
works while the diff has focus: the read-only diff is not a text field (`isTextField`), Review's
are registered as Monaco commands (its own ⌥↑/⌥↓/⌥⇧↑/⌥⇧↓ line actions are free), and Back /
Forward are caught before Monaco (which would take ⌘← / ⌘→ for line start / end).

Menus: an item that cannot be used is left out, not shown disabled (a divider then left at
either end or next to another goes too), unless this file says that item is shown disabled.

| Group | Action | Keys | Where |
|---|---|---|---|
| General | New project | ⌘N | everywhere, unless a modal is open |
| | Go to branch or project | ⌘P | everywhere, unless a modal is open (command palette) |
| | Command palette | ⇧⌘P | everywhere, unless a modal is open |
| | Show / hide sidebar | ⌘B | everywhere, unless a modal is open |
| | Back / Forward | ⌘[ / ⌘] (physical keys; ⌘ğ / ⌘ü on a Turkish Q layout), also ⌘← / ⌘→ outside text fields (the diff is not one) | everywhere |
| | Settings | ⌘, | app menu |
| | Font size | ⌘- / ⌘. , ⌘0 resets | View menu |
| | Close menu or dialog | Esc | topmost popover, menu, modal or palette; otherwise clears the selection or filter |
| Branches and projects | Focus filter | ⌘K | Branches; Review focuses the file filter |
| | Add branches | ⌘K | Project (opens the palette) |
| | Review changes | ⌘R | Project |
| | Rename project | F2 | Project |
| | Collapse or expand all repos | ⌥-click a repo band | Branches |
| Review | Next / previous change | ⌥↓ / ⌥↑ | continues into the next / previous file |
| | Newer / older commit | ⌥⇧↑ / ⌥⇧↓ | with no commit picked, ⌥⇧↓ picks the newest |
| | Split / Unified / Editor | ⌥V | cycles |
| | Ignore whitespace | ⌥W | |
| | Blame | ⌥B | |
| | Add Note | ⌥N | on the selected lines, else the cursor's (§5 "Notes") |
| | Changes only / Whole file | ⌥C | |
| | Switch branch | ⇧⌘B | Review of a branch (opens Switch Branch) |
| | Show / hide commits | ⌥⌘B | Review (the list column, "Hidden list column") |
| | Pick commits | ⌘-click / ⇧-click, ⇧↑ / ⇧↓ | Review's list (Uncommitted too; Esc goes back to one) |
| | Pick stashes | ⌘-click / ⇧-click, ⌘A | the stash review's list (also each row's checkbox; Esc clears; §15) |
| Lists and dialogs | Move | ↑ / ↓ | |
| | Mark row | Space | Add palette |
| | Run script | ⌘↵ | script run dialog |
| | Confirm | ↵ | |
| | Cancel | Esc | |

⌘R never reloads the webview (default prevented everywhere). Multi-select on Branches is by
checkbox only (no ⌘/⇧-click).

**App menu** (`src-tauri/src/menu.rs`, the standard macOS menus plus). The Gitgel menu reads
About Gitgel, divider, Settings… (⌘,), Check for Updates…, divider, Services, Hide, Quit.

About, Software Update and What's New are **windows of their own** (`src-tauri/src/windows.rs`),
not modals: the same page with `?window=about|update|whats-new` (`src/windows/AuxApp.tsx`, no
Monaco, no stores), `bg.elevated` ground, overlay title bar with hidden title (traffic lights,
28px drag strip), not minimizable or maximizable, centred; opening one that is open brings it
forward (`open_window`). They follow Settings › Appearance (`config-changed`), Esc or ⌘W closes
them. About and Software Update are fixed-size and as tall as their content; What's New is
resizable. Each opens hidden and shows itself once drawn and sized (its ground, `bg.elevated`,
painted by `index.html` before the bundle), so it never flashes or jumps; not with
`requestAnimationFrame`, which a hidden webview does not run. The main window works the same way:
hidden until the app's first render calls `reveal_window`, with a 3 s fallback in Rust. They are children of
the main window (in front of it, moved with it), and the main window is blocked while any is
open (`aux-windows` → `AuxBlocker`): a click on it brings the small window forward, shortcuts
and menus that open things are off, only its 52px title strip still drags it.

- **Gitgel › About Gitgel**: opens the app's own **About** window (`AboutWindow`, 340px wide,
  instead of the standard panel; `FlowU3.dc.html`): the 88px app icon,
  serif 30px "Gitgel", 13px muted `Version <version>` and the build time (`Oct 6, 2026, 8:40 PM`,
  `__BUILD_TIME__` from `vite.config.ts`), then full-width 40px secondary buttons "What's New"
  (closes About, opens What's New) and "Report an Issue" (`report_issue`: the issues page).
- **Gitgel › Check for Updates…**: checks now, whatever the setting, and opens the
  **Software Update** window (`UpdateWindow`, 360px; Esc / Later closes it except while
  installing, when it cannot be closed). It starts from the last `update-check` the backend
  sent (`get_update_check`) and follows the event (`checking` → `upToDate` /
  `available` / `failed`); "Try Again" after a failed check calls `check_for_updates`. Top to
  bottom, centered: the 88px app icon (`src-tauri/icons/128x128@2x.png`, soft drop shadow), a
  serif 22px title, then by state:
  - checking: "Checking for updates…" and an indeterminate 4px accent bar; Cancel.
  - up to date: "You’re up to date", muted `Gitgel <version> is the newest version.`; OK.
  - available: "A new version is available", the versions as mono pills (`<current>` muted →
    `<new>` accent), then the release notes of every version newer than the current one, newest
    first, in a 200px scrolling box (`bg.sunken`, `border`, radius 10, padding 0 14px; the What's
    New body below at 12px, version mono 12, group titles 10px) when the feed has any; the window
    is 440px wide with them, and keeps them while downloading (`FlowU1.dc.html`
    30–48, data 85–101). Muted "Gitgel restarts to finish the update."; Later /
    **Update and Restart**. Installing shows the download bar (`Downloading… N%`, then `Installing…`) and
    disables both; a failed install shows its error and the primary becomes "Try Again".
  - failed: "Cannot check for updates" and the error (mono 11, danger tint); Close / Try Again.
  Buttons are 36px and share the width, the primary last.
- **Help › What's New** (first in Help, then a divider): opens the **What's New**
  window (`WhatsNewWindow`, 520 × 640, at least 420 × 360): the release notes of `CHANGELOG.md`, bundled into the app at build
  time (Vite `?raw`), newest first, the running version's section first. Each version: its
  number (mono) and date, then the groups New / Improved / Fixed as bulleted lines; `code` spans
  render mono. A small parser in `src/lib/changelog.ts` reads `## <version> — <date>`,
  `### <group>` and `- ` lines; nothing else of Markdown is supported. Esc / OK closes it; the
  footer stays at the bottom and the notes scroll.
  It opens by itself once after an update: at startup, when `settings.lastSeenVersion` is older
  than the running version, or empty in a config that has repositories (versions before 0.1.17
  did not write it), it is shown and `lastSeenVersion` is set to it; on a fresh install (empty,
  no repositories) it is only set. Opened this way it knows the version it was updated from
  (`open_window`'s `from`, in the window's URL as `&from=`; digits and dots only): the sub reads
  `Gitgel <version> · updated from <from>`, every version newer than `from` has an accent sm
  pill "new" after its date, and the first version seen before starts under a rule with
  "Earlier" in its middle (11px/500 uppercase `text.faint`, 1px `border` lines) in place of its
  top border. From the Help menu, or when the version before is not known, none of that. Look and sizes:
  `FlowU2.dc.html` (light twin on the canvas): the window, 20px under the traffic lights a `ModalHeader`
  "What's New", sub `Gitgel <version>`; the notes scroll between a top `border` and a
  `ModalFooter` with primary "OK" (19–42). Each version (padding 18px 0, `border.row` between):
  mono 13/500 number, 12px muted date (`Oct 6, 2026`); groups gap 12: 11px uppercase
  `text.faint` title, 13px lines (line-height 1.5) after a 4px `text.faint` dot; `code` mono 12
  on `bg.hover`, radius 4 (data 50–87).
- **Gitgel › Settings…** (⌘,): emits `open-settings`; the frontend opens Settings unless a modal
  is open or Settings is already showing.
- **View › Font Size**: Decrease (⌘-), Increase (⌘.), Reset (⌘0). Zooms the whole window in steps
  50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200 %; saved as `settings.zoom` and applied at
  startup. ⌘- and ⌘. need no Shift on Turkish and US layouts. The native traffic lights do not
  zoom, and neither does the strip beside them: the page header (64px, title, subtitle and its
  controls) and the sidebar's top row are zoomed back by the inverse (CSS `zoom: var(--unzoom)`,
  `src/lib/zoom.ts`, cached in `localStorage` for the next launch). Menus they open take the
  page's size.
- **Help › Discuss on GitHub** (after What's New and a divider; opens https://github.com/gokberkakdeniz/gitgel/discussions),
  **Search or Report an Issue on GitHub** (…/issues), divider, **Show Logs in Finder** (writes all
  logs with the app and libgit2 versions to `~/Downloads/Gitgel-logs-<time>.log` and reveals it).
- **Window › Show Web Inspector** (⌥⌘I) and **Reload Page** (⌥⌘R), after a divider, in dev builds
  only (the webview's own context menu is off); they act on the focused window.

---

## 8. Data model and shared types

TypeScript types are in `src/lib/types.ts`; the Rust equivalents in `src-tauri/src/model.rs`
use the same field names (`#[serde(rename_all = "camelCase")]` on structs, `snake_case` on enums,
`Option<T>` for nullable fields).

### Entry key

```ts
// src/lib/entryKey.ts; the same function exists in model.rs
entryKey = branch !== null ? `${repoId}:${branch}` : `${repoId}:@${worktreePath}`
```

The same key indexes `branchBases`.

### Config (on disk)

```ts
export interface RepoConfig { id: string; path: string }          // id: "r_" + 8 hex
export interface LastKnownTip { sha: string; seenAt: string }      // seenAt: ISO 8601 UTC
export interface EntryConfig {
  repoId: string;
  branch: string | null;         // null => detached HEAD worktree entry
  worktreePath: string | null;   // only set on detached entries
  lastKnownTip: LastKnownTip | null;
}
export interface ProjectConfig {
  id: string;                    // "p_" + 8 hex
  name: string;
  createdAt: string;             // ISO 8601 UTC
  entries: EntryConfig[];
}
export type DiffLayout = 'split' | 'unified' | 'editor';
export type NumberFormat = 'plain-dot' | 'plain-comma' | 'group-comma-dot' | 'group-dot-comma' | 'group-space-dot' | 'group-space-comma';
export interface Settings {
  defaultBaseOrder: string[];    // default ["origin/HEAD", "main", "master"]
  activeDays: number;            // default 14
  newBranchCheckout: 'worktree' | 'main' | 'none'; // New Branch's first row; default 'main'
  diffView: DiffLayout;          // default 'split'
  ignoreWhitespace: boolean;     // default false
  diffBlame: boolean;            // default false; Review's Blame (§5)
  diffContext: 'changes' | 'whole'; // default 'changes'
  diffContextLines: 3 | 5 | 10;  // default 3; anything else reads as 3
  zoom: number;                  // View › Font Size, percent; default 100
  language: 'system' | 'en' | 'tr'; // Settings › General › Language; default 'system'
  editor: 'auto' | 'cursor' | 'vscode' | 'windsurf' | 'zed' | 'sublime' | 'xcode' | 'typora' | 'other'; // Settings › General › Editor; default 'auto'
  editorCommand: string;         // Other: an app or a command (`%` = folder or file); default ''
  terminal: 'auto' | 'terminal' | 'iterm' | 'wezterm' | 'other'; // default 'auto'
  terminalCommand: string;       // Other: a command (`%` = folder) or an app; default '' (T14.7)
  checkUpdates: boolean;         // Settings › General › Check for updates; default true
  lastSeenVersion: string;       // version whose What's New was shown; default ''
  theme: string;                 // Settings › Appearance › Theme: a theme id (§4 "Themes"); default 'gitgel', an unknown one shows as it
  appearance: 'system' | 'light' | 'dark'; // Settings › Appearance › Theme: the theme's mode; default 'system' (T10.1)
  dateFormat: string;            // Settings › Appearance › Formatting › Date Format pattern; default 'MMM d, yyyy'
  timeFormat: string;            // Settings › Appearance › Formatting › Time Format pattern; default 'HH:mm'
  numberFormat: NumberFormat;    // Settings › Appearance › Formatting › Number Format; default 'plain-comma'
  preferAbsoluteDates: boolean;  // Settings › Appearance › Formatting › Prefer absolute dates over relative dates; default false
  diffTabSize: number;           // Settings › Appearance › Diff › Tab size; default 4
  commitRows: 'two-line' | 'one-line'; // Settings › Appearance › Review › Commit rows; default two-line
  hideCommitSha: boolean;        // Settings › Appearance › Review › Hide SHA; default false
  historyLayout: 'tree' | 'columns'; // Settings › Appearance › Review › Layout; default tree
  sidebarVisible: boolean;       // the main sidebar is shown; remembered; default true
  prompts: Prompts;              // Settings › Prompts; every one true by default
  notesList: NotesList;          // Review's Notes › List Options (§5 "Notes"); all false by default
}
export interface NotesList {
  allBranches: boolean;          // a project review lists every branch's notes
  byFile: boolean;               // grouped by file instead of by date added
  oldestFirst: boolean;          // by date added, oldest first
  showResolved: boolean;         // resolved and outdated notes listed and copied, resolved ones in the diff
}
export interface Prompts {       // "Show a Confirmation Dialog Before…"
  removeRepositories: boolean;
  discardChanges: boolean;       // off after "Do not show this message again" (§15 "Discard")
  discardStash: boolean;         // Drop (P6)
  deleteProjects: boolean;       // flow G
  abortOperation: boolean;       // Abort of a rebase or merge (T3)
  amendPushed: boolean;          // Amend of a commit already on the remote (Hi10)
  clearNotes: boolean;           // Review's Notes: Clear All / Clear Resolved
}
export interface Config {
  version: 1;
  repos: RepoConfig[];
  branchBases: Record<string, string>;   // entryKey -> base ref name
  projects: ProjectConfig[];
  settings: Settings;
  scripts: ScriptConfig[];               // §14, menu order
  pinnedRepos: string[];                 // repo ids pinned to the top of Branches, in pin order
}
export interface EntryRef { repoId: string; branch: string | null; worktreePath: string | null }
```

Notes on diff lines (§5 "Notes") are in `notes.json` beside it (`notes.rs`; same atomic save and
broken-file handling, `notes.broken-<unix>.json`):

```ts
export interface Note {
  id: string;
  path: string;                  // the file, relative to the repository (its new path)
  side: 'old' | 'new';
  from: number; to: number;      // 1-based, inclusive: where the lines were when it was written
  lines: string[];               // their text then: where it is found again; outdated once gone
  text: string;
  createdAt: number;             // unix ms
  resolved: boolean;
}
export type Notes = Record<string, Note[]>; // entry key -> its notes, in the order written
```

Settings fields added later default when missing (`#[serde(default)]`), so older config files
load. A broken config file is renamed to `config.broken-<unix>.json` and the app starts with the
defaults. Saves are atomic (`config.json.tmp` + rename). Every change goes through
`config::update`, which saves and emits `config-changed`.

### Scan and summaries

```ts
export type EntryState =
  | 'ok' | 'merged' | 'detached' | 'base_missing'
  | 'branch_deleted' | 'repo_missing' | 'git_error';

export interface EntrySummary {
  key: string;                   // entryKey
  repoId: string;
  repoName: string;              // basename of the repo folder
  branch: string | null;
  worktreePath: string | null;   // where it is checked out; null if not checked out
  headSha: string | null;        // current tip; null if deleted or the repo is missing
  shortSha: string | null;
  base: string | null;           // effective base ref: custom, else the nearest default
  baseIsCustom: boolean;
  ahead: number | null;
  behind: number | null;         // base commits the branch does not have
  files: number | null;          // files changed merge-base..tip
  add: number | null;
  del: number | null;
  uncommitted: number | null;    // null if not checked out
  conflicts: number;             // uncommitted files with merge conflicts (unmerged)
  lastCommitAt: number | null;   // committer time of the tip, unix seconds
  changedAt: number | null;      // newest uncommitted file mtime; only when newer than lastCommitAt
  state: EntryState;
  error: string | null;          // detail for git_error / base_missing
  upstream: Upstream | null;     // where it is pushed to (§15 "Sync"); null when detached, deleted or without a remote
  operation: Operation | null;   // a rebase / merge / cherry-pick / revert stopped in its worktree (§15)
  pending: boolean;              // ahead/behind/files/add/del, uncommitted/conflicts/changedAt and the state are not computed yet
}
export interface Operation {     // §15 "Operations in progress"
  kind: 'rebase' | 'merge' | 'cherry_pick' | 'revert';
  onto: string | null;           // rebase: what it rebases on (a branch at that commit, else the short SHA)
  other: string | null;          // merge: what is merged in ("main", "origin/feat")
  commit: string | null;         // short SHA of the commit it stopped at (rebase) or applies (cherry-pick, revert)
  subject: string | null;        // that commit's subject
  step: number | null;           // rebase: the commit it stopped at (1-based) of `total`
  total: number | null;
  unresolved: string[];          // conflicted files that still have git's markers
}
export interface Upstream {      // as of the last fetch
  remote: string;                // e.g. "origin"
  name: string | null;           // remote-tracking branch ("origin/feat"); null: not on the remote
  ahead: number;                 // commits the remote lacks (on top of `name`, else of the base)
  behind: number;                // commits of `name` the branch lacks
  mergeBase: string | null;      // newest commit shared with `name`
}

export interface OtherBranch {   // palette "Older" group
  repoId: string; repoName: string; branch: string; lastCommitAt: number; merged: boolean;
}
export interface RemoteBranch {    // Branches "Remote branches" (K2)
  name: string; lastCommitAt: number;   // name e.g. "origin/feat/x"
}
export interface RepoScan {
  repo: RepoConfig;
  name: string;
  status: 'ok' | 'missing' | 'error';
  error: string | null;
  defaultBase: string | null;        // e.g. "main"
  defaultBaseSource: string | null;  // matching defaultBaseOrder item, e.g. "origin/HEAD"
  baseBranch: string | null;         // local name of the base branch, always in `active`
  active: EntrySummary[];            // active branches + detached worktrees, newest first
  others: OtherBranch[];             // all other local branches except the base branch
  remotes: RemoteBranch[];           // remote-tracking branches with no local twin, newest first
  stashes: StashInfo[];              // the stash stack, newest first (§15)
  pending: boolean;                  // first phase of a two-phase full scan: a second repo-updated follows
}
export interface StashInfo {
  index: number;                     // n in stash@{n}; 0 is the newest
  sha: string;
  message: string;                   // text after "On <branch>: ", or the whole "WIP on …" line
  branch: string | null;             // taken on; null on a detached HEAD
  branchExists: boolean;
  base: string;                      // the commit it was taken on (first parent)
  files: number | null;              // null when its changes could not be read
  pending: boolean;                  // files not counted yet
  createdAt: number;
}
export interface ScanResult { repos: RepoScan[]; scannedAt: number }

export interface RepoUpdated {       // payload of `repo-updated`
  repoId: string;
  scan: RepoScan;                    // full current state; replaces the stored record
  reason: 'refs' | 'worktree' | 'rescan';
  worktreePath: string | null;       // the changed worktree when reason is 'worktree'
}
```

**Entry state.** Priority: `repo_missing` > `git_error` > `branch_deleted` > `base_missing` >
`detached` > `merged` > `ok`. `base_missing` when the base does not resolve ("base <name> not
found") or has no common ancestor with the tip ("no common ancestor"). `merged` =
`(ahead == 0 || squashMerged) && (uncommitted ?? 0) == 0`, so a fresh agent worktree with only
uncommitted changes is not "merged". **Squash merges:** with `ahead > 0`, take the paths the
branch changed (A, old and new paths of renames) and diff base ↔ tip limited to exactly A; no
delta means the changes are already in base. Unexpected git2 errors become `git_error` with the
message and a `log::warn!`; nothing panics (`unwrap`/`expect` only in tests).

### Review

```ts
export type DiffMode = 'committed' | 'uncommitted' | 'all';
export type FileKind = 'A' | 'M' | 'R' | 'D' | 'U' | 'C'; // C: unmerged (git2 Delta::Conflicted)
export interface FileChange {
  path: string;
  oldPath: string | null;        // R only
  kind: FileKind;
  add: number | null;            // null if binary
  del: number | null;
  binary: boolean;
  oldOid: string | null;         // null => left side empty (added / untracked)
  newOid: string | null;         // null => right side read from disk (worktree); empty for D
}
export interface CommitInfo {
  sha: string; shortSha: string; subject: string; committedAt: number;
  fromBranch: string | null;     // the other branch this commit belongs to (stacked)
}
export interface StackHint { branch: string; contains: number; total: number }
export interface ReviewGroup {
  entry: EntrySummary;
  mergeBase: string | null;
  files: Record<DiffMode, FileChange[]>;   // all three modes at once; the toggle is instant
  commits: CommitInfo[];                   // newest first, at most 200
  stackHint: StackHint | null;
}
export interface CommitChanges {           // one commit against its first parent
  sha: string;
  parent: string | null;                   // null => root commit (empty tree)
  files: FileChange[];
}
export interface RangeChanges {            // Review's picked rows taken together (§16)
  parent: string | null;                   // the oldest one's first parent; null => empty tree
  files: FileChange[];
}
export interface StashChanges {            // a stash against its first parent; untracked = U
  sha: string;
  base: string;
  files: FileChange[];
}
// History (§16)
export interface HistoryCommit {
  sha: string; shortSha: string;
  subject: string;
  body: string;                   // the message after the subject, trimmed; '' when none
  author: string; authorEmail: string;
  committedAt: number;            // committer time, unix seconds
  parents: number;                // > 1: a merge commit
  inBase: boolean;                // reachable from the base asked for (below the base line)
  tags: string[];                 // tags pointing at it, newest first
  tagMessages?: Record<string, string>; // annotated tags' messages by name (trimmed, no signature); absent when none
}
export interface HistoryPage {
  rev: string;                    // as asked for
  tip: string | null;             // null => the rev does not resolve
  commits: HistoryCommit[];       // newest first (`git log`'s order), at most `limit`
  more: boolean;                  // the walk has more commits (or matches) past `limit`
  ahead: number | null;           // commits not in the base; null without a base
  fetchedAt: number | null;       // FETCH_HEAD's modification time; null if never fetched
  upstream: Upstream | null;      // when rev is a local branch: where it is pushed to (§15 "Sync")
}
export interface ReviewData {
  groups: ReviewGroup[];          // reviewable entries, in project order
  notInReview: EntrySummary[];    // project scope only
  totalEntries: number;
}
export type ReviewTarget =
  | { kind: 'project'; projectId: string }
  | { kind: 'branch'; repoId: string; branch: string | null;
      worktreePath: string | null; tipOverride: string | null }
  | { kind: 'stashes'; repoId: string };   // a repo's stash stack: no groups (§15)
export interface FilePair { original: string; modified: string; binary: boolean; tooLarge: boolean; lossy: boolean; image: ImagePair | null }
// A changed binary image: each side a `data:` URL (null: not there, or not an image) and its bytes.
export interface ImagePair { original: string | null; modified: string | null; originalSize: number; modifiedSize: number }
export interface RemoteInfo { base: string; kind: 'github' | 'gitlab' | 'bitbucket' | 'other' }
```

Reviewable states: `ok`, `detached`, `merged`. In project scope every other state goes to
`notInReview`. Layers for an entry checked out in a
worktree: `uncommitted` = HEAD ↔ working tree (untracked included), `all` = merge-base ↔ working
tree; not checked out: `uncommitted = []`, `all = committed`. A base branch without an upstream
has only its working-tree layers.

### Other

```ts
export type FolderKind = 'repo' | 'resolved' | 'duplicate' | 'not_git';
export interface FolderCheck {
  input: string;                          // the path the user picked
  kind: FolderKind;
  repoPath: string | null;                // resolved main repository root
  via: 'worktree' | 'subdir' | null;      // how resolved/duplicate inputs were resolved
  duplicateOf: 'config' | 'batch' | null;
  defaultBase: string | null;
}
export interface BaseCandidate {
  name: string;                           // "master" or "origin/master"
  remote: boolean;
  ahead: number | null;                   // the entry's commits on top of it; null if unrelated
  sameAs: string | null;                  // the other candidate's name when both are one commit
  unrelated: boolean;                     // no common ancestor with the entry's tip
  auto: boolean;                          // the one the nearest-default rule picked
}
export interface BaseOptions {
  current: string | null;
  suggested: StackHint[];                 // descending by contains, contains > 0
  defaults: { source: string; candidates: BaseCandidate[] } | null; // local first
  branches: string[];                     // all local branches except the entry itself
  remotes: string[];                      // remote-tracking, same-name first
  tags: string[];
}
export interface ProjectView { project: ProjectConfig; entries: EntrySummary[] }
export interface OpenApp {
  id: string;                    // "vscode" (the chosen editor); "finder"; "terminal" is the chosen terminal
  name: string;                  // "VS Code"
  icon: string | null;           // PNG data URL of the app's icon
  found: boolean;                // false only for a chosen editor or terminal that is not installed
}
export interface EditorOption {
  choice: 'cursor' | 'vscode' | 'windsurf' | 'zed' | 'sublime' | 'xcode' | 'typora';
  name: string;                  // "VS Code"
  found: boolean;                // false when not installed; the dropdown disables it
}
export interface TerminalOption {
  choice: 'terminal' | 'iterm' | 'wezterm';
  name: string;                  // "Terminal"
  found: boolean;                // false when not installed; the dropdown disables it
}
```

### Errors

```rust
#[derive(Debug, thiserror::Error, serde::Serialize)]
#[serde(tag = "code", content = "message", rename_all = "snake_case")]
pub enum AppError {
    #[error("git error: {0}")] Git(String),   // from git2::Error: message (class/code)
    #[error("not a git repository: {0}")] NotARepo(String),
    #[error("name conflict: {0}")] NameConflict(String),
    #[error("not found: {0}")] NotFound(String),
    #[error("forbidden: {0}")] Forbidden(String),
    #[error("io: {0}")] Io(String),
    #[error("invalid: {0}")] Invalid(String), // input the user can fix (a script without a name)
}
```

`invoke` rejects with `{ code: string; message: string }`.

### Frontend state

- `state/data.ts`: `config`, `scan` (by repo id), `scannedOnce`, `repoVersion[repoId]` (bumped on
  each `repo-updated`), `configVersion`. Scan records of repos no longer in the config are ignored.
  `openApps`: the installed apps for the open items, loaded with the config and
  again on every window focus (an app installed meanwhile appears) and when the editor or
  terminal settings change. `editorOptions` / `terminalOptions`: the install state of the editors
  and of Terminal/iTerm2/WezTerm for the Settings dropdowns, loaded the same way.
- `state/nav.ts`: history router (`stack`, `index`; `push`, `replace`, `back`, `forward`). Routes:
  `branches` (optional `focusRepoId`), `project` (`projectId`, `'draft'` for a draft),
  `review` (`target`, `focusKey?`, `backLabel`), `settings`. The stack persists in
  `sessionStorage` across the language reload (a draft route comes back as Branches).
- `state/ui.ts`: sidebar visibility, Branches filter and scope, selection, draft project, palette,
  toast, add-repos sheet, open modal count.
- `useInvoke(fetcher, deps, { repoIds?, onConfig?, enabled? })`: refetches when deps change, when
  one of `repoIds` gets a `repo-updated`, or on `config-changed`; keeps the old data while
  reloading (no flicker); drops out-of-order and post-unmount responses.
- `src/lib/events.ts` is the only place backend events are listened to. It subscribes first,
  then loads the config and the scan (so nothing emitted in between is lost), rescans on window
  focus, and handles `open-settings`.

---

## 9. Tauri commands and events

All commands live in `src-tauri/src/commands.rs` as `async fn`, run git and disk work on
`spawn_blocking`, and return `Result<T, AppError>`. Typed wrappers are in `src/lib/ipc.ts`.

| Command | Arguments | Returns |
|---|---|---|
| `get_config` | – | `Config` |
| `get_notes` | – | `Notes` (§8 "Config (on disk)") |
| `set_notes` | `key, list: Note[]` | – (replaces a branch's notes, none drops them; emits `notes-changed`) |
| `get_note_files` | `repoId, worktreePath: string\|null, rev, paths: string[]` | `(string \| null)[]` (the files now: from the worktree, else at `rev`; null when missing, binary, over 1 MiB or not UTF-8) |
| `inspect_folders` | `paths: string[]` | `FolderCheck[]` |
| `add_repos` | `paths: string[]` | `Config` |
| `get_scan` | – | `ScanResult` (stored result; full scan if none yet) |
| `rescan_all` | `force: boolean` | `ScanResult` (always scans; `force` also rereads every working tree) |
| `get_review` | `target: ReviewTarget` | `ReviewData` |
| `get_commit_changes` | `repoId, sha` | `CommitChanges` |
| `get_stash_changes` | `repoId, sha` | `StashChanges` |
| `get_range_changes` | `repoId, oldest, newest: string\|null, worktreePath: string\|null` | `RangeChanges` (Review's picked rows, §16; `newest` null: to the working tree) |
| `get_history` | `repoId, rev, base: string\|null, query, limit` | `HistoryPage` (§16) |
| `get_blame` | `repoId, rev, path, content: string\|null` | `Blame` (§5 "Blame": `commits` and `hunks` of `{ start, lines, commit: index \| null }`; with `content` that text against `rev`; empty when `rev` lacks the file, git is missing, or the blame was killed; from `git blame`, cached per commit and file) |
| `read_file_pair` | `repoId, worktreePath: string\|null, change: FileChange` | `FilePair` |
| `create_project` | `name, entries: EntryRef[]` | `ProjectConfig` |
| `rename_project` | `projectId, name` | `Config` |
| `delete_project` | `projectId` | `Config` |
| `add_entries` | `projectId, entries: EntryRef[]` | `Config` |
| `remove_entries` | `projectId, keys: string[]` | `Config` |
| `get_project_view` | `projectId` | `ProjectView` |
| `get_base_options` | `repoId, key` | `BaseOptions` |
| `set_branch_base` | `key, base: string\|null` | `Config` |
| `verify_ref` | `repoId, rev` | `string\|null` (full SHA) |
| `commit_exists` | `repoId, sha` | `boolean` |
| `repoint_entry` | `projectId, key, branch` | `Config` |
| `remove_repo` | `repoId` | `Config` |
| `set_repo_pinned` | `repoId, pinned` | `Config` (a pin goes after the earlier ones) |
| `locate_repo` | `repoId, path` | `Config` |
| `update_settings` | `settings: Settings` | `Config` |
| `get_open_apps` | – | `OpenApp[]` (Finder, the chosen editor, the chosen terminal; an explicit editor and the terminal always, `found: false` when missing) |
| `get_editor_options` | – | `EditorOption[]` (Cursor/VS Code/Windsurf/Zed/Sublime Text/Xcode/Typora with install state) |
| `get_terminal_options` | – | `TerminalOption[]` (Terminal/iTerm2/WezTerm with install state) |
| `get_remote_url` | `repoId` | `RemoteInfo \| null` (`base` + `kind`: github, gitlab, bitbucket, other; `origin`, else the first remote; null for no remote or a local path) |
| `open_remote_link` | `url` | `null` (opens an `https://…` remote page in the browser; anything else is refused) |
| `open_folder` | `path, app: string` | `null` (`app`: an `OpenApp` id) |
| `open_file` | `folder, file, app: string, line?, column?` | `null` (`file` relative to `folder`, must exist; `finder` reveals it, the terminal is refused; an editor goes to `line:column`) |
| `save_script` | `script: ScriptConfig` | `Config` (a new id when `id` is empty; an unknown id is added back) |
| `delete_script` | `scriptId` | `Config` |
| `reorder_scripts` | `ids: string[]` | `Config` |
| `export_scripts` | `path` | `null` |
| `read_scripts_file` | `path` | `ScriptConfig[]` (ids empty) |
| `import_scripts` | `scripts: ScriptConfig[], replace: string[]` | `Config` |
| `run_script` | `script: ScriptConfig, entry: EntryRef, inputs: Record<string,string>, context: { base, project }` | `ScriptRun` (a running one for the same script and entry is returned instead of a second start) |
| `write_script_input` | `runId, data: string` | `null` |
| `stop_script` | `runId` | `null` |
| `get_script_run` | `runId` | `ScriptRun` with its buffered output and `bufferedEnd` |
| `resize_script` | `runId, cols, rows` | `null` (the run's pty) |
| `stash_push` | `entries: StashPush[]` (an `EntryRef` with `paths: string[] \| null`, `untracked`), `message: string` | `ScriptRun` (one git action for all entries, §15) |
| `stash_lines` | `entry: EntryRef`, `lines: StashLines` (`path`, `content`: the file in the stash, `rest`: the file left in the working tree, `expect`: the file's text they were made from, `expectIndex`: its staged blob or null), `message: string` | `ScriptRun` (§15 "Writing stashes", picked lines) |
| `stash_apply` | `repoId, stashes: { index, sha }[], worktreePath, pop: boolean` | `ScriptRun` (one git action for all) |
| `stash_drop` | `repoId, stashes: { index, sha }[]` | `ScriptRun` (one git action for all, §15 "Drop") |
| `git_checkout_commit` | `repoId, sha` (full), `target: CheckoutTarget` | `ScriptRun` (§16 "Checkout Commit") |
| `check_checkout_commit` | `repoId, sha, target: CheckoutTarget` | `CheckoutProblem \| null` |
| `git_commit` | `entry: EntryRef`, `files: CommitFiles` (`summary`, `description`, `noVerify`, `amend`: the newest commit's SHA or null) | `ScriptRun` (§15 "Commit"; commits what is staged) |
| `get_index_changes` | `entry: EntryRef` | `IndexChanges` (`staged`: HEAD ↔ index, `unstaged`: index ↔ working tree, untracked included; `FileChange[]` each) |
| `git_stage` | `entry: EntryRef`, `files: StageFiles` (`stage: string[]`, `unstage: string[]`) | `ScriptRun` (§15 "Stage") |
| `git_stage_lines` | `entry: EntryRef`, `lines: StageLines` (`path`, `content`: the file's new staged version, `expect`: the staged blob it was made from or null, `unstage`) | `ScriptRun` (§15 "Stage", picked lines) |
| `git_discard_lines` | `entry: EntryRef`, `lines: DiscardLines` (`path`, `content`: the file's new working-tree version, `expect`: the file's text it was made from) | `ScriptRun` (§15 "Discard", picked lines) |
| `git_discard` | `entries: DiscardFiles[]` (`EntryRef` + `paths: string[]`, `keepIndex: string[]`: those of `paths` that go back to the index) | `ScriptRun` (§15 "Discard") |
| `git_ignore` | `files: IgnoreFiles` (`EntryRef` + `paths: string[]`) | `ScriptRun` (§15 "Ignore") |
| `git_fetch` | `repoId, branches: string[]` | `ScriptRun` (§15 "Sync") |
| `get_orphan_branches` | `repoId` | `OrphanBranch[]` (`name`, `tip`, `reason: 'gone' \| 'merged'`, `lastCommitAt`; §15 "Delete orphan branches") |
| `git_delete_branches` | `repoId, branches: { name, tip }[]` | `ScriptRun` (§15 "Delete orphan branches") |
| `git_pull` | `entry: EntryRef, rebase: boolean` | `ScriptRun` |
| `git_push` | `entry: EntryRef, force: boolean` | `ScriptRun` |
| `git_operation` | `entry: EntryRef, abort: boolean` | `ScriptRun` (§15 "Operations in progress") |
| `git_revert` | `entry: EntryRef, sha` | `ScriptRun` (§16 "Revert Changes") |
| `git_reset` | `entry: EntryRef, sha, tip` (the branch's newest commit as shown), `hard: boolean` | `ScriptRun` (§16 "Reset to Commit") |
| `git_create_tag` | `entry: EntryRef, sha, name, message` (annotated when `message` is not empty), `push: boolean` (to the remote too) | `ScriptRun` (§16 "Create Tag") |
| `git_push_tag` | `entry: EntryRef, name` | `ScriptRun` (§16 "Push Tag") |
| `check_new_tag` | `repoId, name` | `NewTagProblem \| null` (`badName`, `exists`) |
| `git_delete_tag` | `entry: EntryRef, name, remote: boolean` (the tag on the remote too) | `ScriptRun` (§16 "Delete Tag") |
| `get_tag_remote` | `repoId` | `string \| null` (`origin`, else the only remote) |
| `git_reword` | `entry: EntryRef, sha, summary, description` | `ScriptRun` (§16 "Reword") |
| `git_reorder` | `entry: EntryRef, order: string[]` (HEAD's newest commits in their new order, newest first) | `ScriptRun` (§16 "Reorder") |
| `git_squash` | `entry: EntryRef, shas: string[]` (newest first), `summary, description` | `ScriptRun` (§16 "Squash") |

Notes:

- Commands that affect a repo (`add_repos`, `remove_repo`, `locate_repo`, `set_branch_base`, and
  `update_settings` when the base order or threshold changed) rescan the affected repos, update
  the watch list and emit `repo-updated`.
- Project names: trimmed, not empty, unique case-insensitively (`NameConflict`). `create_project`
  and `add_entries` fill each entry's `lastKnownTip`; an entry already in the project is skipped.
- `set_branch_base` stores any ref, a Default candidate included; `null` (the Automatic row)
  removes the key from `branchBases`.
- `repoint_entry` fails if the new key is already in the project.
- `get_project_view` and project `get_review` refresh `lastKnownTip` when the tip moved or was
  seen over an hour ago, in one config write (no write when nothing changed).
- `read_file_pair`: blobs are read from the main repo (worktrees share its object DB). Either
  side over 1 MiB (checked with the blob header, not the content) → `tooLarge`, empty content.
  `binary` if the change is binary or either side has a NUL in its first 8000 bytes. Text is
  UTF-8 lossy (`lossy` when a side is not valid UTF-8: its lines cannot be staged). A path with
  an image extension the webview draws is read even when binary, each side up to 10 MiB: `binary`
  with `image`, the sides as base64 `data:` URLs with the extension's media type (a renamed
  file's old side by its old path). The right side comes from disk when `newOid` is null and the kind is not D: the
  worktree path must be one of the repo's known worktrees and the canonical file path must stay
  inside it (else `Forbidden`); symlinks show their link text; a file that just vanished is `""`.
- `update_settings` validates the base order (not empty) and threshold (1–365) and clamps
  `zoom` to 50–200.
- Open items, in `src-tauri/src/apps.rs`: a fixed list of `id`, name and bundle
  id — `cursor` Cursor `com.todesktop.230313mzl4w4u92`, `vscode` VS Code `com.microsoft.VSCode`,
  `windsurf` Windsurf `com.exafunction.windsurf`, `zed` Zed `dev.zed.Zed`, `sublime` Sublime Text
  `com.sublimetext.4`, `xcode` Xcode `com.apple.dt.Xcode`, `typora` Typora `abnerworks.Typora`;
  `finder` Finder `com.apple.finder` first; terminals: Terminal `com.apple.Terminal`, iTerm2 `com.googlecode.iterm2`, WezTerm
  `com.github.wez.wezterm`, or the Other app (Settings › General), listed last with id
  `terminal`, always (with `found: false` when not installed; Automatic picks
  the first installed of iTerm2, WezTerm, Terminal). `get_open_apps` asks Launch Services for each bundle id
  (`NSWorkspace URLForApplicationWithBundleIdentifier:`), so apps outside `/Applications` are
  found too. Icons: `NSWorkspace iconForFile:` on the app's bundle, the 16pt
  representation (32px on Retina) encoded as PNG, cached per app path for the app's lifetime. `open_folder`
  accepts only an existing folder and a listed id; it opens the folder with
  `tauri-plugin-opener` (`open_path`, with the app's bundle path). No git.
  - `open_file` at a line: Cursor, VS Code, Windsurf and Zed get `<scheme>://file/<path>:<line>:<column>`
    (`cursor`, `vscode`, `windsurf`, `zed`; percent-encoded) through `open_url` with the app's
    bundle, so it needs no `code` on the PATH; Sublime Text runs its bundled
    `Contents/SharedSupport/bin/subl <path>:<line>:<column>`, Xcode its bundled
    `Contents/Developer/usr/bin/xed --line <line> <path>`; without them (and in Typora), the plain
    file.
  - Terminals: Terminal and iTerm2 open with `open_path`. WezTerm runs
    `<bundle>/Contents/MacOS/wezterm start --cwd <folder>`. Other: a single word or path that
    resolves to an app (name in `/Applications`, `/Applications/Utilities`,
    `/System/Applications`, `/System/Applications/Utilities`, `~/Applications`, with or without
    `.app`; an existing `.app` path; a bundle id) opens with `open_path`; anything else is a
    command: every `%` is replaced with the folder, single-quoted for the shell, and it runs as
    `$SHELL -l -c <command>` (`/bin/zsh` without `$SHELL`) with the folder as working directory,
    stdin/stdout/stderr null, not waited for (a thread reaps it). Its name is the first of its
    words (split on spaces outside quotes; flags and words with `%` skipped) that names an app
    (icon too; `open -a TextEdit %` is TextEdit), else the first word.

| Event | Payload | When |
|---|---|---|
| `config-changed` | `Config` | every `config::update` (user actions, `lastKnownTip` refresh, font size) |
| `notes-changed` | `Notes` | every change of `notes.json` |
| `repo-updated` | `RepoUpdated` | after the watcher handles a change, and after a command or scan rescans a repo whose result changed (its tags count: a tag added, moved or deleted is a change) |
| `open-settings` | – | Gitgel › Settings… (⌘,) |
| `script-output` | `{ runId, data, end }` | output from a running script (`end`: bytes so far) |
| `script-exited` | `ScriptRun` | a script ended (exit code or signal) or could not start |

---

## 10. Git layer (git2)

### Setup and boundary

- Crate `git2`, `default-features = false`, `features = ["vendored-libgit2"]`.
- git2 is used only under `src-tauri/src/git/`. No git2 type leaks out: SHAs are hex `String`s,
  errors `AppError`, results the types in §8.
- `src-tauri/clippy.toml` turns every writing API into a compile error under `-D warnings`:
  - `std::process::Command::new` (allowed only in `apps.rs` for the terminal, in `updates.rs`
    for the relaunch after an update, in `ssh.rs` for `ssh-add` and in `git/blame.rs` for
    `git blame`).
  - `git2::Repository::` `init`, `init_bare`, `init_opts`, `clone`, `clone_recurse`,
    `checkout_head`, `checkout_index`, `checkout_tree`, `set_head`, `set_head_detached`,
    `set_head_bytes`, `commit`, `commit_signed`, `branch`, `branch_from_annotated_commit`,
    `reference`, `reference_matching`, `reference_symbolic`, `reference_symbolic_matching`, `tag`,
    `tag_annotation_create`, `tag_lightweight`, `tag_delete`, `note`, `note_delete`, `stash_*`,
    `worktree`, `remote*`, `merge`, `cherrypick`, `revert`, `reset`, `reset_default`, `apply`,
    `cleanup_state`, `blob`, `blob_path`, `blob_writer`, `set_workdir`, `set_index`, `submodule`.
  - `Branch::delete/rename/set_upstream`, `Reference::delete/rename/set_target`,
    `Index::write/write_tree/write_tree_to/add_path/add_all/remove_path`,
    `Worktree::prune/lock/unlock`, `Remote::fetch/push/download`, `Odb::write`,
    `Config::set_*/remove`, `DiffOptions::update_index`, `StatusOptions::update_index`.
  - Types: `build::CheckoutBuilder`, `build::RepoBuilder`, `build::TreeUpdateBuilder`,
    `TreeBuilder`, `Rebase`.
  - The only exception is `git/testutil.rs` (`#[cfg(test)]`, inside its own `TempDir`).
- Writes are never made here: they are git actions (`scripts/git.rs`, §0, §15). Before one, the
  stash it names is checked here (`stash@{n}` still points at the SHA the screen showed).

### Repository pool

- One `Repository` per canonical repo or worktree path, opened with
  `Repository::open_ext(path, RepositoryOpenFlags::NO_SEARCH, &[])`. `Repository::discover`
  (searches upwards) is used only when inspecting picked folders.
- libgit2 rereads refs and HEAD from disk on every read and refreshes the object DB when an
  object is missing, but **not the index**: call `repo.index()?.read(false)?` before any diff that
  uses it (read-only; rereads only if it changed on disk).
- `retain_existing()` drops repos whose folder is gone. Lock order when both are needed: main
  repo, then worktree. Never hold the cache lock while git2 works.

### Operations

| Operation | git2 | Note |
|---|---|---|
| Folder resolution | `Repository::discover(dir)` → `is_bare()`, `workdir()`, `commondir()`, `is_worktree()` | main root = parent of `commondir()` when it ends in `.git`, else `workdir()`; bare → not a repo |
| Default base | each `defaultBaseOrder` item: `<remote>/HEAD` → `find_reference("refs/remotes/<remote>/HEAD")?.symbolic_target()` (local branch of that name if it exists, else `origin/<name>`); otherwise a local branch, else any ref that resolves | first match wins |
| Ref check | `revparse_single(rev)?.peel_to_commit()?.id()` | error = missing |
| Local branches | `branches(Some(BranchType::Local))` → `name()`, `get().target()` | skip symbolic (`target()` None) |
| Remote branches | `branches(Some(BranchType::Remote))` → `name()`, tip's committer time | skip `*/HEAD` and symbolic refs; the Branches list (`RepoScan.remotes`) also skips a local branch's upstream (`upstream_of`) and `<remote>/<local name>` |
| Upstream | `find_branch(name, Local)?.upstream()?.name()` | none → `<remote>/<name>` if it resolves |
| Ancestry | `graph_descendant_of(a, b)` | a == b is not a descendant; compare ids first |
| Commit time | `find_commit(oid)?.time().seconds()` | committer time |
| Tags | `tag_names(None)` | |
| Worktrees | main: `workdir()` + `head()`; linked: `worktrees()` → `find_worktree(name)` → `validate()`, `path()` | `worktrees()` does not list the main one; failed `validate()` or missing folder = prunable, skip; unborn HEAD, skip |
| Worktree HEAD | open the worktree path from the pool → `head_detached()`, `head()` | detached by a stopped rebase of a branch (`rebase-merge/head-name`): the worktree belongs to that branch |
| Operation in progress | on the worktree's repo: `state()`, then files in its git dir: `rebase-merge/` (`head-name`, `onto`, `msgnum`, `end`, `done`) or `rebase-apply/` (`next`, `last`), `MERGE_MSG` / `MERGE_HEAD`, `CHERRY_PICK_HEAD`, `REVERT_HEAD`; unmerged paths from `index().conflicts()` | `git/operation.rs`; markers read from the working-tree files |
| Merge-base | `merge_base(base, tip)` | `NotFound` = no common ancestor |
| Ahead | `graph_ahead_behind(tip, base)?.0` | |
| Commit list | `revwalk()`: `push(tip)`, `hide(base)`, `Sort::TOPOLOGICAL \| Sort::TIME`, first 200 | |
| Committed diff | `diff_tree_to_tree(from, to)` + `find_similar` | |
| Commit diff | `diff_tree_to_tree(first parent tree or None, commit tree)` + `find_similar` | root commit: empty tree |
| Working-tree diff | on the worktree's repo: `diff_tree_to_workdir_with_index(tree)` + `find_similar` | Uncommitted: HEAD tree; All: merge-base tree, limited to paths that can differ |
| Line counts | `Patch::from_diff(&diff, i)?` → `line_stats()` | `None` = binary or no content change |
| Blob size / content | `odb()?.read_header(oid)?.0` / `find_blob(oid)?.content()` | |
| Commit exists | `find_commit(oid).is_ok()` | |
| Stash stack | `find_reference("refs/stash")`, then `reflog("refs/stash")` → `id_new()`, `message_bytes()`, `committer().when()` | index 0 = `stash@{0}`; not `stash_foreach` (needs `&mut`) |
| Stash changes | `diff_tree_to_tree(first parent tree, stash tree)` + `find_similar`, plus `diff_tree_to_tree(None, third parent tree)` as `U` | the third parent holds the untracked files (`-u`) |
| Ignore check | `is_path_ignored(rel)` from the path's top-most ancestor down | watcher filter |

### Diff options

```rust
let mut opts = DiffOptions::new();
opts.context_lines(0)             // only counts are needed; cheaper patches
    .include_typechange(true)
    .ignore_submodules(true);
// working-tree diffs also:
opts.include_untracked(true).recurse_untracked_dirs(true).show_untracked_content(true);
// NEVER opts.update_index(true): it writes the index (banned in clippy.toml)

let mut find = DiffFindOptions::new();
find.renames(true);
diff.find_similar(Some(&mut find))?;
```

Ignored files stay out (never `include_ignored`).

### Delta → `FileChange`

- `status()` → kind: Added → A; Modified, Typechange, Conflicted → M; Renamed → R (`oldPath` =
  old path); Copied → A (`oldPath` set); Deleted → D; Untracked → U; Unmodified, Ignored,
  Unreadable → skipped.
- `path` = new path (old path for D), `to_string_lossy`.
- `oldOid` = old id unless zero. `newOid` = new id unless zero on tree diffs, **always null on
  working-tree diffs** (libgit2 may hash the disk content, but that blob is not in the object DB;
  the right side is read from disk).
- Line counts from `Patch::from_diff`; if it is `None` and the delta is binary →
  `binary: true`, counts `null`; otherwise (e.g. an empty file) `0`/`0`.

### Stacked branches (suggested base)

Read-only equivalent of `git for-each-ref refs/heads --merged=<tip> --no-merged=<default-base>`:
candidates are local branches (not the entry itself, not at the same tip) whose tip is reachable
from the entry's tip and not merged into the default base. S = commits `tip` minus `base`; each
candidate's `contains` = how many of S it contains (set membership on its own commits minus
base). Candidates with `contains > 0`, descending, are `suggested`. If the best one is not the
current base, the group gets `stackHint { branch, contains, total: |S| }`. A commit's
`fromBranch` is the first ranked candidate that contains it.

### Nearest default

Only for entries without a stored custom base, and not for the base branch itself (it keeps its
upstream comparison, §1).

1. The default order resolves to a name N and a source, as today.
2. Candidates: local `N` if it exists, and its remote-tracking twin — the configured upstream of
   local `N`, else `<remote>/N` where `<remote>` comes from the matched `<remote>/HEAD` item,
   else `origin/N` — if it resolves. One candidate: it is the base, as today.
3. For each: `merge_base(candidate, tip)`; `NotFound` → unrelated, dropped (shown disabled in
   the menu). Both unrelated → `base_missing` ("no common ancestor"), as today.
4. Both related, merge-bases mbL and mbR:
   - mbL == mbR → the configured default (the ref N resolved to: local if it exists).
   - mbR descends from mbL → remote; mbL descends from mbR → local (the newer merge-base gives
     the smaller, correct diff).
   - Diverged (neither descends): fewer `ahead` (`graph_ahead_behind(tip, candidate).0`) wins;
     a tie → the configured default.
5. The picked ref is the entry's `base` everywhere: stats, commit list, merged state, squash
   detection, Review. Put the rule in a pure function (`pick_default(local, remote,
   configured)` over merge-base relations and ahead counts) with unit tests; the git2 part only
   gathers its inputs.
6. Cache the pick with the committed stats, keyed `(repo, tip, local tip, remote tip)`; the
   per-repo merged-state walk runs once per candidate that some entry uses.

### Change watching

No polling. The backend watches the file system, recomputes what changed and pushes the result.

- `notify-debouncer-full` (FSEvents), 300 ms debounce; use its `notify` re-export. No file-ID
  cache (`NoCache`): it only pairs up renames, which we do not need, and it would walk every
  watched folder into memory.
- **Watched roots** (recursive, canonical; FSEvents reports real paths such as `/private/…`):
  each repo's git dir (`commondir()`), and every worktree folder (main and linked, anywhere under
  home). A root inside another watched root is not watched separately; missing paths are skipped.
- **Classification** by the longest matching root:

  | Path under a git dir | Change |
  |---|---|
  | `HEAD`, `packed-refs`, `refs/**` | `Refs` |
  | `logs/refs/stash` | `Refs` (dropping a stash below the top only rewrites it) |
  | `index` | `Worktree` (main worktree) |
  | `worktrees/<name>/HEAD` | `Refs` |
  | `MERGE_HEAD`, `CHERRY_PICK_HEAD`, `REVERT_HEAD`, `rebase-merge/**`, `rebase-apply/**` (also under `worktrees/<name>/`) | `Refs` (an operation started, moved on or ended; a merge leaves HEAD as it is) |
  | `worktrees/<name>/index` | `Worktree` (that worktree) |
  | adding/removing `worktrees/<name>`, or `worktrees` itself (git removes it with the last one) | `Refs` (worktree list changed) |
  | anything else (`objects/`, other `logs/`, `*.lock`, `FETCH_HEAD`, …) | ignored |

  A linked worktree's root folder itself, when it lies inside another worktree, is `Refs` (made
  or removed). Under a worktree root, the `.git` file is ignored and everything else is `Worktree` after the
  `.gitignore` filter (checked from the top-most ancestor down and cached per batch, so thousands
  of events under `node_modules/` cost one check).
- **Work:** the debouncer callback only forwards to a channel. One worker thread waits, drains
  every queued batch, reduces them to a set of `(repo, kind, worktree)` jobs (a `Refs` job for a
  repo absorbs its `Worktree` jobs) and runs them:
  - `Refs` → rescan that repo (unmoved branches come from the cache); update the watch list if
    the worktree list changed. A worktree folder made or removed inside another worktree (`git
    worktree add <name>` puts it in the repository folder) changes that one's untracked files,
    but its events are filed under the inner root: every scan notes the repo's worktree folders
    (`Cache::note_worktrees`) and, when one appeared or went inside another, drops that outer
    worktree's cached state before reading it.
  - `Worktree` → drop that worktree's cached state, recompute its uncommitted count and update the
    entry in the stored scan (including `merged`/`ok` transitions).
  - Then `repo-updated`. Each round is logged with its jobs and timings.
- `sync_watches` diffs the desired roots against the current ones; it runs at startup, after full
  scans, after rescans that changed the worktree list (also the rescan after a git action or
  script), and after adding, removing or locating a repo. A failed `watch` is logged; that root then relies on focus and refresh rescans.

### Two-phase full scan

A full scan (`scan_all`: launch, refresh button, focus) reads each repo in two phases when the
caches below cannot answer everything:

1. **Refs:** base, worktrees, branches, remotes, nearest default, upstream and the stash stack, and
   whatever the caches hold for each entry (committed stats, working-tree state, stash changes,
   merged state). Nothing else is computed. Entries missing a cached value are `pending`; a recent
   branch outside a worktree whose stats are not cached goes to `others` (it is only active when
   ahead of its base, §1); the active entries are sorted by their tip's time. Emitted at once as
   `repo-updated` with `pending: true`, and logged as `scan <name> (first phase): …`. On the
   perf repos (`scripts/make-perf.mjs large`) it takes 1.2–1.6 s, most of it the nearest default;
   the second phase ~10 s.
2. **Fill:** the same scan with nothing skipped (the worktrees in parallel); it fills the
   caches, so it reuses what phase 1 found. Emitted again, `pending: false`. It reads through
   repositories opened for it alone (`RepoPool::open_unpooled`), as does any one-phase scan, so
   a command (opening a review, …) never waits seconds for the pooled repository's lock.

With nothing missing after phase 1 it is the only one (`pending: false`), so a scan with warm
caches still emits once. Watcher rescans (`Refs`, `Worktree`) keep one phase. A repo's folders
are watched as soon as its first phase is stored, not after the whole scan. A change the
watcher reports while phase 2 runs must still reach the screen: phase 2 must not store a count
read before that change over the one the watcher job stored.

### Caches

`src-tauri/src/cache.rs`; a result is reused as long as its inputs did not move:

- **Committed stats** (merge-base, ahead, files, add/del, squash-merged) per
  `(repo, tip, base tip)`; the nearest-default pick per `(repo, tip, local tip, remote tip)`.
- **Committed detail** for Review (committed files, commits with `fromBranch`, stack candidates)
  per `(repo, tip, base tip)`.
- **Merged state** per repo: which branch tips are reachable from the default base, from one
  time-ordered history walk instead of an ancestry check per branch (it reads a commit's date
  for the stop condition only every 1024 commits: each read keeps the whole commit in libgit2's
  object cache); when the base moves forward only its new commits are walked.
- **Working-tree state** per worktree folder (a scan reads a repo's missing ones up to 3 at a
  time), valid while its HEAD is unchanged and the watcher reports nothing in it: uncommitted count, the HEAD ↔ working tree list, and the merge-base ↔
  working tree list per merge-base (computed only on the paths the committed and uncommitted
  lists touch). The refresh button clears it; window focus does not.
- **Commit changes** per `(repo, sha)`, kept until the repo is removed (commits never change).
- **Stash changes** per `(repo, stash sha)`; a scan drops the ones no longer on the stack.
- After a repo scan, entries for tips no branch has any more are pruned; past 5000 entries the
  cache is dropped.
- libgit2's own object cache (up to 256 MB across repositories) speeds a scan up but is not
  needed once the results above are stored, so every full scan ends by closing the pooled
  repositories and handing freed memory back to macOS (`src-tauri/src/memory.rs`); they reopen
  on the next request. The scan log line reports the object cache and the memory before and
  after. The app is launched with `MallocLargeCache=0` (`src-tauri/Info.plist` `LSEnvironment`;
  `main.rs` removes it so child processes do not inherit it): macOS malloc would otherwise keep
  the freed large blocks, ~100 MB after the first scan of a long history.

---

## 11. Design reference map

| Screen | File | Key lines |
|---|---|---|
| Sidebar | `Sidebar.dc.html` | top row 20–35, nav 37–48, "Projects" header 50–60, list 62–77, footer 81–92 (repo row + "+" 82–88), row and footer styles 102–123 |
| Branches | `Main.dc.html` | header 24–46 (scope selector 34–38), columns 50–52 (Diff 51), repo band 34–42 (its ⋮ 40, its menu: `bandMenu`), row 64–83 (checked-out icon 67–74, Diff cell 77, Projects cell 79, ⋯ button 81), row and cell styles 230–285 (row menu target 240–242, checked-out, sub and Diff values 275–283), filter logic 309–318 and 351–359, empty state 90–100, picker 102–115, new-project form 117–133, projects menu 135–151, row menu 153–164 and 341–350, toast 166–172, selection bar 173–186, drop overlay 189–196, sheet 198–222 and 364–373; `FlowK2.dc.html` (canvas page "Branch actions", K2): remote branches while filtering |
| Review | `ReviewFocus.dc.html` (+ `ReviewBranch`, `ReviewBase`, `ReviewRebase`, `ReviewConflicts`, `ReviewStashes`, `ReviewRail`) | canvas page "Review": R1 the prototype (Play; tweaks in its `data-props`: `scope` project / branch / stashes, `focus`, `op`, `open`, `embedded`, `picked` (stash scope: every stash picked, the selection pane), `layout`, `list` (open / rail), `commitRows`, `branches`, `baseCommits`, `hooks`, `stageGit`, `theme`): header (search, sync group, ⋮ with Project / Branch parts), op banner, list column (branch head above the scrolling list, stacked hint, Uncommitted with Staged / Unstaged, commits, origin and base lines, base log), Stashes, Branches, commit form; pane headers, file bar and diff; R2–R7 mount it with a state set; W1–W12 (`Notes*.dc.html`, tweak `notes`) its notes on lines |
| Project | `Projects.dc.html` | header 22–43, table 47–60 and 219–230, "add related" card 62–68, empty project 72–80, deleted-branch entry menu with icons, disabled open items and note 82–94, open-item entry menu 95–109 (`openMenu`: worktree / notCheckedOut / repoMissing, 140–145; items 177–188; note and position 211–215), project menu 110–116, delete modal 119–130, rename 173–202, pills 146–155 |
| Palette | `Palette.dc.html` | dialog 25–56, row style 70–76, pills 62–69 |
| Command palette | `CommandPalette.dc.html` | dialog 26–68 (search row 27–31, the line and titles 36–37, place rows with kind icons 40–51, `?` prefix rows 52–56, command rows 57–62), data per `mode` (go, search, commands, help) 73–140; `CommandPaletteSearch` / `CommandPaletteCommands` / `CommandPaletteHelp` mount it with `mode` |
| Settings | `Settings.dc.html` | section list 30 (data 235–238), Repositories 35–59 (repository `List` 38, items 300–304; Default base `List` 44 with rows, actions and add states 239–266 and 305–312; Active threshold 50–53, Check Out New Branches In 54–57), General 61–91 (Language 63–69; Terminal 72–84, options with disabled flag 311; Check for updates 87–89), Appearance: Theme 95–114, tile builder 253; Formatting 116–134 with Date/Time/Number Format selects and the absolute-dates checkbox; Diff 135–141 with Tab size, Scripts 143–161 (`List` 121, items 313–318), Prompts 127–134 (data 290), Shortcuts after it, shortcut data and keycap style after the section data. Flow M (canvas): M1–M3 one per section (General, Repositories, Shortcuts), M4 default base hover + adding, M5 rejected name, M6 Prompts (`FlowM6` mounts `Settings` with `section` prompts), M7 Appearance, M8 AI (`FlowM7`, `FlowM8`, the same way) |
| Scripts | `FlowN4`, `FlowN6`, `FlowN7`, `FlowO1`, `FlowO2`, `FlowO3.dc.html`; `Main.dc.html` (`scripts`, `scriptRun`), `Settings.dc.html` (section `scripts`) | canvas flow N1–N7, O1–O3: menu group in Main's row menu data, run toast, output panel N4, Settings › Scripts list, editor N6 (popover tweak: icon / command / when), import N7, inputs O1–O2, ask O3 |
| Stashes | `FlowP1`, `FlowP5.dc.html`, `ReviewStashes`, `ReviewConflicts` | canvas flow P: P1 Branches stash list (`List` with heading, `stashes…` data, menu), P5 worktree submenu beside Apply to (`FlowP5` mounts `FlowP1` with `picker`); Review's stash section, the stash stack (R6) and a merge conflict after Apply (R5) on the Review page |
| Sync | `ReviewFocus.dc.html` | Review's header group Fetch / Pull / Push (the `sync` values in its logic), the origin line; the Branches menus' Sync group in `Main` |
| New branch | `FlowV2.dc.html`, `FlowV3.dc.html` | canvas page "Branch actions": V2, the form under a repo band's ⋮, interactive (`case` worktree, checkout, branchOnly: the row picked first; `dirty`: the repository folder has changes); V3 mounts it with Repository folder picked; the ⋮ on the bands of `Main` (`newBranch` shows it pressed, `bandMenu` its menu open) |
| Checkout branch | `FlowV4.dc.html` | canvas page "Branch actions": V4, the dialog over Branches, interactive (`case` repository, worktree, new: the row picked first; `remote`: from a Remote Branches row) |
| Delete orphan branches | `FlowX1.dc.html` | canvas page "Branch actions": X1, the modal over Branches (`case` list, loading, empty); the band's ⋮ menu on `Main` (`bandMenu` shows it open) |
| Delete branch | `FlowR2.dc.html` | canvas page "Branch actions": R2, the confirmation over Branches (`ConfirmModal` with `options`; `case` worktree, noStash, notCheckedOut); the item in the menus of `Main` (row menu), `Projects`, `ReviewFocus` (page menu) |
| Operations in progress | `FlowT1.dc.html`, `ReviewRebase.dc.html` | canvas page "Branch actions", T1: Branches with a rebasing and a merging row (`rebasing 2/4` / `merging` + conflicts pills) and the rebasing row's ⋮ menu (Continue Rebase disabled, Abort Rebase); canvas page "Review", R4: the operation banner (names, (2/4), Abort / Continue), the head's `rebasing` pill, ⚠ / ✓ file marks and the Abort confirmation |
| File menu | `ReviewFocus.dc.html` | the file row's right-click menu (its `file` menu in the logic): Discard for Uncommitted, the copy paths, Open in Finder / the chosen editor |
| Discard | `ReviewFocus.dc.html` | the Uncommitted row's and file rows' menus, the hover ↶ and Confirm Discard Changes (`discard` / `discardAll` modals in its logic) |
| Review, sidebar open | `ReviewSidebar.dc.html` | Sidebar + `ReviewFocus` with `embedded` (width 1020, no traffic lights / show-sidebar) |
| Themes | every file above except Projects and Palette | `.theme-dark` / `.theme-light` token classes in each file's `<style>` (e.g. `ReviewFocus.dc.html` 16–17); the root gets `class="theme-…"` from its `theme` prop (`Settings` derives it from `appearance`). Canvas page "Light mode": L1 Branches, L2 Review with sidebar (and its dark twin), L3 Settings (Appearance). Projects and Palette still use hex; theme them with the same mapping |

Icons (copy into `src/components/icons.tsx`): sidebar toggle `Sidebar.dc.html:27`; back / forward
`:30`, `:33`; plus `:40` (small, footer `:87`); branch `:45` (large `Main.dc.html:81`); search
`:54`; sort/filter `:57`; folder `:83` (folder-plus `Main.dc.html:149`); gear `:90`; refresh
`Main.dc.html:32`; chevron down `Main.dc.html:136`; close `Main.dc.html:140`; more
`Projects.dc.html:39`. Split / unified / check icons come from `ReviewFocus.dc.html`'s view menu; the editor icon is the same frame with a gutter bar and two lines.

---

## 12. Testing, fixtures, build and release

- **Rust unit tests** use `TestRepo` (`git/testutil.rs`): throwaway repositories in their own
  `TempDir` (commits via tree updates, branches, origin/HEAD, worktrees, detached worktrees,
  merge commits). Covered: pool, folder inspection, delta conversion, worktree listing,
  merged/squash detection and state priority, uncommitted, commit list, commit changes (rename,
  root, merge), stacked, ignore filter, config, project name rules, path safety, event
  classification and root de-duplication, zoom steps, timings.
- **Vitest:** `useInvoke`, `format.ts`, `paths.ts`, entry key, change navigation, review
  selection, Branches rows and filter, palette items, draft rows, default base parsing, project
  helpers.
- **Fixtures:** `scripts/make-fixtures.sh` builds throwaway repos in `~/gitgel-fixtures` (or
  `$GITGEL_FIXTURES`). Nearest default: a `base-cases` repo (cloned from a bare remote,
  `origin/HEAD` → `master`; local `master` has an unpushed commit and `origin/master` moved on)
  with `from-origin` (started from `origin/master` → `origin/master`), `from-local` (started
  from local `master` → `master`) and `diverged` (from local `master`, then `origin/master`
  merged in: the merge-bases diverge → `origin/master`, fewer commits ahead); its remote also has
  `origin/from-origin` (same-name row) and `origin/release/2026.09` (remote only); and a
  `base-unrelated` repo whose `origin/master` was force-pushed to an unrelated history, with
  `unrelated-origin` (→ `master`, the remote row disabled). That case needs its own repo because
  it rewrites `origin/master`. It uses the git CLI and writes, but only inside the folder it creates and
  marks with `.gitgel-fixtures` (it refuses to touch a folder without the marker). Ask the user
  before running it for the first time.
  - **web-app** (cloned from a bare remote so `origin/HEAD` → `main`): `session-token-refresh`
    (5 commits: edit, add, `token.ts` → `tokens.ts` rename, test, "Reformat the auth config"; a
    1600-line `src/catalog/items.ts` with 14 changes for change navigation; `src/auth/config.ts`
    with a reindented line, trailing spaces and one real change; `src/auth/scopes.ts` with
    whitespace-only changes), checked out in `wt/token-refresh` with a modified file and an
    untracked `scripts/token-debug.ts`; `feat/billing-v2` (4 commits, a 128×128 PNG added blue and then made green, not checked
    out); `feat/search` (started before main's last commit, then main merged in: a merge commit
    for commit review); `old-feature` (60 days old, unmerged); `merged-ff` (fast-forwarded);
    `squashed` (squash-merged). Stashes: `stash@{0}` "debug logging for refresh" on
    `session-token-refresh`, `stash@{1}` a WIP one with an untracked file on `old-login` (deleted).
  - **api-server** (default `master`, no origin): `feat/job-queue` (3 commits),
    `token-rotation-job` (stacked on it, checked out in `wt/token-rotation` with a change),
    a detached worktree `wt/detached` at `feat/job-queue~1`, `to-be-deleted`. `master` has a
    modified `src/config/schedule.ts` and an untracked `notes/todo.md` (Stash on the base
    branch). Stashes: `stash@{0}` "worker draft" on `master` (adds `src/queue/worker.ts`: applies
    cleanly to master, conflicts in `wt/detached` and `wt/token-rotation`); `stash@{1}` a WIP one
    with 2 files on `token-rotation-job`, whose apply git refuses there (its worktree has
    uncommitted changes to `rotate-tokens.ts`, which the stash also changes).
  - `not-a-repo/`.
  - Subcommands: `delete-branch` (deletes `to-be-deleted`), `remove-repo` / `restore-repo` (moves
    web-app away and back).
- **Demo:** `scripts/make-demo.sh` builds the README's demo in `~/gitgel-demo` (or
  `$GITGEL_DEMO`, marker `.gitgel-demo`): `storefront` and `orders-api`, each cloned from a bare
  remote, with `claude/…`, `codex/…` and `cursor/…` branches, two of them in worktrees (one with
  uncommitted changes), a stash, and a "Checkout redesign" project. The config sits in the demo's
  own home (`~/gitgel-demo/home`); `make-demo.sh open` starts the app with `HOME` set to it, so
  the user's config and repositories stay out of the screenshots. The README's images are in
  `docs/assets/` (WebP; window 1440×900, dark, with its shadow on a generated gradient
  wallpaper); its recording is `demo.webp`, an animated WebP
  (an image, so `<img>` plays it; a video file in the repository does not play in a README).
- **Perf repositories:** `node scripts/make-perf.mjs large|small` builds the repositories of
  `docs/SCAN-PERFORMANCE.md` in `~/gitgel-perf/<preset>` (or `$GITGEL_PERF`, marker
  `.gitgel-perf`) with one `git fast-import`: `large` is a frontend with 300k commits on main
  over 4.5 years, 1454 local and 2377 remote-tracking branches, a 1210-section branch config,
  19 worktrees and 40 stashes (8 with 3000 untracked files), plus a small backend; `small` the
  second machine's. Like the demo, the config sits in the preset's own home; `open <preset>`
  starts the app on it, `scans <preset>` prints its scan lines, `fetch <preset>` moves
  `origin/main` and `churn <preset>` writes and deletes 8000 untracked files in a worktree.
  Frontend also has a merged worktree branch and one stopped in a merge with a conflict
  (`states <preset>` adds them to an older one). `PERF_FILES` sets the tracked file count (30000).
- **Performance targets:** first scan < 3 s; a file change reaches the screen in < 1 s (300 ms
  debounce included); a full rescan with nothing changed < 300 ms; switching files in Review is
  instant; an event storm (hundreds of files) is merged into a few jobs without freezing the UI.
- **Read-only audit:** `grep -rn "Command::new" src-tauri/src` finds only `apps.rs` and
  `updates.rs`; git2 appears only under
  `src-tauri/src/git/`; `disallowed` only in `git/testutil.rs`; clippy passes; after using the app
  on the fixtures (with file edits, focus changes and refreshes, but no git action),
  `find ~/gitgel-fixtures -path '*/.git/*' -newer <marker>` is empty.
- **Build:** `pnpm tauri build --bundles app` → `src-tauri/target/release/bundle/macos/Gitgel.app`,
  ad-hoc signed (`bundle.macOS.signingIdentity: "-"`), not notarized; only `pnpm release` signs
  with Developer ID (below). The version comes from `package.json`.
- **Release:** `pnpm release` (`scripts/release.sh`) needs a clean, pushed working tree, on an
  arm64 Mac. It builds, zips with `ditto` (`Gitgel-<version>-macos-arm64.zip`) and uploads to
  this repo's GitHub release `<version>` (no `v`; created on first run): the zip, a copy of it
  as `Gitgel-macos-arm64.zip` (no version in the name, for the cask), the signed update and
  `latest.json` (below). Everything is published here and nowhere else. After new commits, bump
  the version first. It also needs the update's key.
  Versions up to 0.2.5 read their feed from the Homebrew tap, which is not written any more:
  they are updated once with `brew reinstall --cask gitgel` (or the zip).
- **Signing:** `release.sh` signs with the "Developer ID Application" certificate in the login
  keychain (passed as `--config` `signingIdentity` and `APPLE_SIGNING_IDENTITY`; hardened
  runtime, no entitlements) and has Tauri notarize and staple the app with an App Store Connect
  API key (`APPLE_API_KEY_PATH` / `APPLE_API_KEY` / `APPLE_API_ISSUER`): the `.p8` file
  `~/.private_keys/AuthKey_<key id>.p8` (or `$APPLE_API_KEY_PATH`), the key id from its name (or
  `$APPLE_API_KEY`), the issuer id from `$APPLE_API_ISSUER` (never in the repo). Only the
  key's path reaches `notarytool`'s command line, never a password. It stops before building when either is
  missing, and before uploading unless `codesign --verify --deep --strict`, `stapler validate`
  and `spctl --assess` pass.
- **Release notes:** `CHANGELOG.md` holds one `## <version> — YYYY-MM-DD`
  section per release, newest first, with `### Changed`, `### New`, `### Improved` and `### Fixed`
  groups of `- ` lines in the user's terms (empty groups left out). Changed is a breaking change:
  something the user relied on works differently, moved or is gone; New is a feature the user did not have;
  Improved is something that existed doing or showing more (a new detail, option or control
  in an existing panel or setting); Fixed is a bug from an earlier release. A feature new in the
  release gets one line: its own fixes and tweaks are left out, and its parts join that line only
  when needed to find or use it. Lines go most important first, name what a control does rather
  than its icon, and skip details too small to notice. Claude writes the section when a
  release is asked for: it reads the commits since the previous `chore: release v…` commit, keeps
  only what a user would notice (no refactors, design canvas, docs, tests or tooling) and puts
  it in the same commit as the version bump (`chore: release v<version>`). `release.sh` stops
  when the version has no section; it uses the section as the GitHub release notes (above the
  install note) and puts the sections of the last 10 versions, as Markdown, in `latest.json`'s
  `notes`, so an app several versions behind still sees what it skips.
- **Updates:** the release build also makes `Gitgel.app.tar.gz` and its minisign signature
  (`createUpdaterArtifacts`, passed with `--config` only by `release.sh`, so a plain build needs
  no key; key `~/.tauri/gitgel.key` or `$TAURI_SIGNING_PRIVATE_KEY`, public key in `tauri.conf.json`).
  It is uploaded as `Gitgel-<version>-macos-arm64.app.tar.gz` next to the zip, with
  `latest.json` (`version`, `pub_date`, `notes`, `platforms.darwin-aarch64` url + signature).
  The app reads the newest release's:
  `github.com/gokberkakdeniz/gitgel/releases/latest/download/latest.json`. Only release
  builds install; a lost key means existing installs can no longer update in-app (a new key
  ships with `brew reinstall`).
- **Install:** `brew install --cask gokberkakdeniz/tap/gitgel` (Apple silicon), or the zip from
  the releases. The cask in the tap is fixed: `version :latest`, `sha256 :no_check`, the URL
  `…/gitgel/releases/latest/download/Gitgel-macos-arm64.zip` and `auto_updates true`, so it
  always installs the newest release, a release changes nothing in the tap, and `brew upgrade`
  leaves the self-updating app alone. The app is notarized, so it opens without removing the
  quarantine flag.
- macOS asks for access to repositories in protected folders (`~/Desktop`, `~/Documents`); the
  first scan waits until the user answers.

---

## 13. Later (not planned yet)

- **Open in editor:** open a worktree file with `cursor://file/<path>:<line>` or
  `vscode://file/<path>:<line>`.
- **Go to definition:** search-based navigation over git blobs with tree-sitter (no checkout);
  Monaco `registerDefinitionProvider` + `registerEditorOpener`.
- **Renamed branch detection:** the reflog's "Branch: renamed …" entry (`repo.reflog(...)`), or
  local branches whose tip equals an entry's `lastKnownTip`.
- **Intel builds:** the release and cask are arm64 only.

---

## 14. Scripts

The user's own items in the branch menus: each runs a shell command for that branch. Canvas flow
N (N1–N7) and O (O1–O3); boards `FlowN4`, `FlowN6`, `FlowN7`, `FlowO1`, `FlowO2`, `FlowO3.dc.html`.

### Decisions

- A script is a **shell command** (bash/zsh, or any file with a shebang), not a JS API: the jobs
  people want are shell jobs (`gh pr create`, `pnpm test`, `git rebase`), and the context goes in
  environment variables. git2 still writes nothing; a script is the user's own process, started
  only by a click. Gitgel's own writes (§15) reuse the same runner as git actions (§0).
- One branch at a time: no script in the selection bar, no per-script shortcuts (user decisions
  2026-10-04).
- When a script exits, the repo it ran in is rescanned (as after `set_branch_base`), which also
  catches what the watcher ignores (`.git/config`, `info/exclude`, dropped FSEvents) (user
  decision 2026-10-04).

### Definition

```ts
export interface ScriptInput {
  id: string;            // A–Z, 0–9, _; unique in the script; env GITGEL_INPUT_<ID>
  label: string;
  type: 'text' | 'textarea' | 'checkbox' | 'select' | 'branch';
  default: string;       // checkbox: '1' or ''
  options: string[];     // select only
  required: boolean;
  when: string;          // CEL; '' = always shown
}
export interface ScriptConfig {
  id: string;            // "s_" + 8 hex
  name: string;          // {branch}, {base}, {repo} are filled in on the menu
  icon: IconName;        // the Icon set (Icons page, src/components/icons.tsx)
  command: string;
  inputs: ScriptInput[];
  runsIn: 'worktree' | 'repo';         // the branch's worktree folder, or the repository folder
  showIn: ('branches' | 'project')[];  // Branches row menu, Project entry menu
  when: string;          // CEL; '' = always shown
  openOutput: boolean;   // "Open the output panel automatically"
  askFirst: boolean;     // "Ask before running"
  disabled: boolean;     // turned off in Settings › Scripts: in no menu
}
export interface ScriptRun {
  runId: string;
  scriptId: string;
  name: string;          // filled-in name; a git action's or generation's is replaced by the
                         // frontend's, in the UI language (the backend names it in English)
  icon: string;
  entryKey: string;
  repoLabel: string;     // "web-app / session-token-refresh"
  repoId: string;
  folder: string;
  status: 'running' | 'exited' | 'failed';  // failed: could not start (lastLine says why)
  exitCode: number | null;                  // null when a signal ended it
  signal: string | null;                    // e.g. "SIGINT"
  stopped: boolean;                         // Stop was asked for
  startedAt: string; endedAt: string | null;
  lastLine: string;      // last non-empty output line, terminal escapes removed
  command: string;       // the shell command as it runs, shown in the output panel
  commandVars: { name: string; value: string }[]; // the $VARs it names with their values, for hover
  buffered?: string;     // get_script_run only: the output so far (at most 2 MB, oldest dropped)
}
```

### Show when (CEL)

- `when` is a CEL expression the user writes; empty shows the script always. Fields:
  `branch.name`, `branch.repo` (repo name), `branch.base`, `branch.checkedOut`, `branch.detached`,
  `branch.uncommitted` (int), `branch.ahead`, `branch.behind`, `branch.merged`, `branch.project`
  (Project entry menu only; test with `has(branch.project)`), `branch.menu`
  (`'branches' | 'project'`); an input's `when` also sees the inputs before it as
  `inputs.<id in lower case>` (a checkbox as a bool, the others as strings).
- Evaluated in the frontend (`src/scripts/when.ts`, `@marcbachmann/cel-js`) from the entry
  summary, when the menu opens; no process starts. Conditions are type-checked; one that does not
  give a bool is an error ("Must be true or false, not int").
- A `when` that is false or fails hides the script. An unknown field is an error in the editor
  ("No such field: branch.checkedOt (did you mean checkedOut?)"), and the script cannot be saved.

### In the branch menus (N1–N3)

- After the open items: divider, then the scripts that are not turned off, whose `showIn` has
  this menu and whose `when` matches, in the Settings order, each with its icon and filled-in
  name (one line, then "…"; the whole name as tooltip; menu item labels in general stay on one
  line). One script is an item of its own; more go in a "Run Script" submenu (prompt icon,
  chevron; it opens beside the item on hover or →, ← closes it). No group when none is left.
- Scripts that cannot run are left out, not shown disabled: every script when the repo is
  missing, and `runsIn: 'worktree'` scripts when the branch is not checked out; the menu's closing
  note (§6 open items) covers them: "Not checked out".
- A pick: inputs or `askFirst` → the run dialog (O); otherwise it runs at once. With `openOutput`
  its output panel opens as it starts. A script already running for that entry is not started
  twice: its output panel opens instead.
- Every run shows a toast. While running: spinner, "Running “<name>”…" (a git action or a
  message generation says what it does instead: "Pushing…", "Committing…", "Generating a commit
  message with <provider>…"), mono `repo / branch` sub line; it stays until the run ends. Then ✓ "“<name>” finished" or ✕ "“<name>” failed · exit
  <code>" (or "· stopped") with the last output line as the sub line (`repo / branch` when there
  is none). Clicking the toast opens the run's output panel. While that panel is open the run has
  no toast (the panel's pill says the same); closing the panel while it still runs brings the
  running toast back, closing it after the end shows none. One toast at a time: a newer one
  replaces it. Its ✕ dismisses the toast only; the script keeps running.
- Quitting (⌘Q or closing the window) with scripts running asks first in a native dialog:
  "2 scripts are running. Quit anyway?" (Quit / Cancel); Quit stops them.

### Running (`scripts.rs`)

- `$SHELL -l -c <command>` (`/bin/zsh` without `$SHELL`) in the worktree folder or the repository
  folder. Environment: `GITGEL_BRANCH` (empty when detached), `GITGEL_BASE` (the base in use),
  `GITGEL_WORKTREE` (empty when not checked out), `GITGEL_REPO` (repository folder),
  `GITGEL_REPO_NAME`, `GITGEL_PROJECT` (Project entry menu only), `GITGEL_HEAD` (tip SHA),
  `GITGEL_INPUT_<ID>` for each shown input (hidden inputs are not set). Values are never pasted
  into the command, so they cannot inject shell.
- A run's variables are display only (`command_vars`): the run's environment values of the
  variables its command names (long ones too, so the AI prompt in `GITGEL_PROMPT` reads in
  full). The panel marks a `$VAR` / `${VAR}` as the shell expands it: not inside single
  quotes (a `'` inside double quotes is no quote), not after `\`; unknown variables stay
  plain text. The pty always gets the raw command.
- Every script runs in a pty (`portable-pty`, `TERM=xterm-256color`), so tools see a terminal:
  colours, progress bars and prompts work. A script that asks a question waits for an answer in
  its output panel (the toast stays on running; a click opens it). Output streams as `script-output`; the backend keeps
  the last 2 MB per run, so a reopened panel shows it all. Finished runs are kept until the app
  quits (at most 20; the oldest go first).
- Stop: SIGINT to the process group, SIGKILL after 3 s if it is still running. A script is the
  session leader in its pty.
- The worktree is found from the repository's worktree list (git2), never taken from the
  frontend; a worktree script on a branch that is not checked out is refused (`invalid`).
- On exit: `script-exited`, then the repo is rescanned (`repo-updated` if the result changed).
- Logged: start, exit code and duration per run (`log::info!`), never the output or the inputs.

### Output panel (N4)

- A 760 × 520 modal: header with a 28px icon tile, the name (14px 600) and a mono sub line
  `repo / branch · ~/folder` (one line; the repo stays whole, branch and folder share the rest
  equally and end in an ellipsis when long; each part has its full text as tooltip and copies it
  on click, turning `success.text` for 1.5 s), a mono pill (running:
  `running · m:ss`, neutral; exited: `exit N · m:ss`, success for 0, danger otherwise), ✕.
  Under the header the running command (`ScriptRun.command`: the user's script, or the git
  action's fixed command): one mono 11px row, `$` in `accent.text` and the command in
  `text.muted` (pre-wrapped, scrolls past 260px, no tooltip; drag its bottom border to make it
  taller, double-click resets; the terminal below shrinks with it, re-fitting its visible
  box (frame padding and scrollbar excluded; re-fit again when fonts arrive, so wrapped
  lines never hide on the right). A `$VAR` / `${VAR}` the
  command names is `accent.text` with a dotted underline: hovering or focusing it opens a
  popover with its value (`ScriptRun.commandVars`; mono 11px, wrapped, 420 × 260 at most,
  then scrolls; the popover stays inside the window and the value selects as text). A 24px
  Copy sits at the value's bottom-right, sticking there while a long value scrolls (✓
  success for 1.5 s after). A variable
  the run does not know stays plain text.
  Body:
  the terminal (`@xterm/xterm`, pinned; JetBrains Mono 12px, 20px lines, colours from the theme
  tokens, `bg.sunken`). Footer (`ModalFooter`): while running
  Copy, Stop; when done Copy and primary "Run again" (same inputs); Close on the far left
  (`lead`). Copy is 96px wide at least and turns into ✓ "Copied" for 1.5 s; a focused output
  shows only its accent ring.
- Clicking the output focuses it; typed keys go to the script (`write_script_input`); ⌃C goes
  through the pty (SIGINT). Closing the panel does not stop the script. The pty takes the
  terminal's size (`resize_script`). The panel reads the output so far (`get_script_run`), then
  appends `script-output` chunks whose `end` is past `bufferedEnd`, so nothing shows twice.

### Run dialog: inputs and Ask before running (O1, O2)

- A 600px modal: `ModalHeader` "Run Script" with a mono sub line
  `<filled-in name> · repo / branch · <folder it runs in>`, ✕. One field per
  shown input, in order: text (36px `Input`), textarea, checkbox (`Checkbox` with the label),
  select (≤ 4 options: bordered radio `Segmented`; more: `Select`), branch (a `Select` with a
  branch icon listing the repo's local branches; mono; placeholder "Pick a branch"; read from
  disk with git2 when the dialog opens, through `get_base_options` as the "Point to another
  branch…" picker does; no fetch, so a branch only on the remote is not listed). The command is
  not shown (the user saw it when writing the script). Footer: a note only when Run is disabled
  ("Pick a branch to run"), then Cancel and primary "Run Script ⌘↵".
- "Ask before running" with no shown input (O3): a 460px confirmation laid out like Delete
  project: serif 22px "Confirm Run Script", a `bg.sunken` card (radius 10, padding 12px 14px, mono
  12px) with a row of the filled-in name (the script's icon), a branch-icon row `repo / branch`
  and a folder-icon row with the folder it runs in (ellipsis; full path as tooltip), then Cancel
  and primary "Run Script ⌘↵" (focused).
- Each input's `when` is evaluated again on every change; a hidden input is not validated and not
  set. A `when` that fails keeps the field shown with the error under it. Required inputs must be
  filled for Run.
- The dialog always opens with each input's default; nothing typed is remembered. ⌘↵ runs,
  Esc cancels. With no shown input and `askFirst` off, no dialog opens.

### Settings › Scripts (N5)

- Serif 18px "Scripts". On the right: Import…, Export…, primary "+ New Script…".
- A `List` of 48px rows: drag handle, 28px icon tile, name (500), an
  on/off `Switch` (tooltip "On: shown in its menus. Switch off to hide it" /
  "Off: in no menu. Switch on to show it"), ✎ edit (opens N6), ✕ remove (at once, with an Undo
  toast).
  Dragging a row reorders (`reorder_scripts`). Empty: one muted row "No scripts yet".
- Switching off turns the script off at once (saved, no toast): it leaves every menu but keeps its
  place, command and inputs. An off row dims its icon tile (0.45), shows the
  name in `text.muted` and a small neutral "off" `Pill` after it; switching on brings it back. The
  section's count in the list counts all scripts.

### Editor (N6)

- 600px modal, `ModalHeader` "New script" / "Edit script" with ✕; the body scrolls when the
  window is short. Fields, top to bottom:
  - **Name** (36px `Input`) with an icon button inside on the left that opens a 6-column grid of
    18 icons from the set (play, prompt, test, pull-request, rebase, link, upload, download,
    refresh, undo, code, package, rocket, bug, search, copy, folder, bolt; picked: accent
    outline), and a "+ Variable" menu on the right inserting `{branch}`, `{base}` or `{repo}` at
    the cursor.
  - **Command** (mono textarea; grows with the command up to 360px,
    then scrolls; its corner handle drags it taller, and it never shrinks below that),
    "+ Variable" menu inserting `$GITGEL_…` names (with a short note each, inputs included) at the
    cursor.
  - **Inputs** (card): rows with drag handle, chevron, type chip, label, `$GITGEL_INPUT_<ID>`,
    a "when" pill if set, ✕. Expanded: Label, ID (upper-cased as typed), Type (`Select`), Default
    (a checkbox input: a "Checked" checkbox), Options (select:
    one per line, "4 or fewer show as buttons"), Show when (a mono textarea like Options, "Can use
    branch and the inputs above", with its live result and a "+ Variable" menu of the branch
    fields and the inputs above it as `inputs.<id>` with their types), Required. "+ Add input".
  - **Runs in** (radio: Worktree folder "Hidden when the branch is not checked out" /
    Repository folder "Always available") and **Show in** (checkboxes: Branches row menu,
    Project entry menu) side by side.
  - **Show when** (mono textarea, "+ Variable" listing the fields with their types; a "CEL Syntax"
    link on the label row opens the CEL language definition in the browser), with the
    live result under it: ✓ "Matches N branches" with a ? (when N > 0) whose hover or focus
    opens a popover listing them as "<repo> · <branch>" (as wide as the field, branch names
    cut in the middle like Branches rows; 240px tall at most, then scrolls) / ✕ the error
    (danger; the field turns invalid) / "Always shown".
  - **Open the output panel automatically** and **Ask before running**: plain `Checkbox`es.
  - Footer: Cancel, primary "Save". Save needs a name, a command, at least one
    menu under Show in, unique valid input ids and no `when` error; the footer note says what is
    missing.

### Import and export (N7)

- Export: native save panel, one file `gitgel-scripts.json`: `{"version": 1, "scripts": [...]}`
  (no ids, no paths of this machine). An off script is exported with `"disabled": true` and
  imported off.
- Import: native open panel, then the preview modal: `ModalHeader` "Import scripts" with the
  mono file path and count; a card with one row per script: `Checkbox`, icon tile, name with a
  "new" (accent) or "same name exists" (warning) `Pill`, the full command in mono, a 12px meta
  line (runs in · menus, then "Opens the output" when `openOutput`); a conflicting row has Replace / Keep both / Skip (bordered
  radio `Segmented`). A warning note: "Scripts run as you, with your permissions. Read each
  command before importing. Imported scripts ask before running; you can turn that off per
  script." Footer: "N of M selected", Cancel, primary "Import Scripts". Imported scripts get
  `askFirst: true`; "Keep both" adds " (2)" to the name.
- Teams share a file by keeping it in the repo; everyone imports it. There is no "trust this
  repo" flow.

---

## 15. Stashes

The stash stack is listed and reviewed with git2; stashing, applying, popping and dropping are git
actions (§0, "Writing stashes" below). Canvas flow P (P1, P5) and the Review page (R1, R5, R6).

- **Reading** (§10): the `refs/stash` reflog, newest first. The message `On <branch>: <text>`
  shows `<text>`; `WIP on <branch>: <sha> <subject>` shows whole. `<branch>` is the branch it was
  taken on (`(no branch)` = detached HEAD); a branch that no longer exists is "deleted". A
  stash's changes are its tree against its first parent (the commit it was taken on), staged and
  unstaged together, plus its untracked files (the third parent, `stash push -u`) as `U`; both
  sides are read from the object database (`read_file_pair` with `worktreePath` null). Every scan
  lists the stack with each stash's file count (cached per stash).
- **Branches** (P1): under a repo band's rows (only while the band has rows), a `List` with the
  heading "Stashes" and its count (collapsible; remembered per repo in `localStorage`,
  `gitgel.branches.collapsedStashes`; while filtering open, collapsed as the bands are), padding 8px 16px 14px 52px (8px at the bottom
  while collapsed, as at the top), bottom border `border.row`. Rows: lead `package` icon, prefix `stash@{n}`, the message; sub line: the branch
  as an `accent` sm Pill (`<branch> · deleted` as `outline`; `detached HEAD` as `outline`),
  `N files` (a pulsing dot as in the Branches rows while the stash is `pending`), the age. The text filter applies (message, branch, repo name). Clicking a row opens
  the stash review (P3) on it; the ⋮ button ("Stash options") opens a 280px menu: "Review
  changes ↵", "Apply to", "Pop to" (no second line; a chevron on the right), divider,
  danger "Drop…" (`⌫`). Apply to and Pop to open the worktree picker (P5) beside the item on
  hover or click (→ from the keyboard, ← back), Drop opens the confirmation (P6). Popovers follow
  their anchor when the page scrolls or resizes (scroll listener and `ResizeObserver`).
- **Review list** (P2): after the groups (and the "not reviewable" line), under a 1px `bg.hover`
  rule: section label `Stashes of this project · N` (branch scope `Stashes of this branch · N`),
  the stashes taken on one of the review's branches (project order). Rows (padding 6px 8px,
  radius 8, hover `bg.sunken`): 13px `package` icon (muted; `accent.text` when picked), 13px
  `text.strong` message (line-height 18px, up to two lines, then ellipsis; the icon and
  `stash@{n}` sit on its first line), mono 11 muted `stash@{n}`; line 2 (indent 21) mono 11 muted
  `<repo> / <branch> · N files · <age>` (`<branch> (deleted)`, `detached HEAD`). Picking one lists
  its files under it (file rows as in a group) and opens its first file; the right pane shows
  it. Right-click opens "Stash Options" at the pointer (row tinted `bg.sunken` meanwhile): "Apply…"
  (`stash-apply`) and "Pop…" (`stash-pop`), which ask for the worktree (§15 "Apply / Pop
  dialog"), divider, danger Drop (`trash`, the confirmation P6). Picking an entry's file, switching mode or typing in the file filter leaves the stash; the
  section is hidden while filtering.
- **Stash pane:** an entry bar of two lines (P3): 15px/600 `text.strong` message (one line,
  ellipsis, tooltip the whole message) with the buttons on the right; under it a mono 11 muted
  meta line, gap 8, faint `·` between (no `stash@{n}`: the row and the compare label have it):
  `<repo> / <branch>` (the part that gives way when short of room), `from <short base>`,
  `<age> ago`. Then the file bar (compare label
  `<short base> ↔ stash@{n}`, view menu, change navigation over the stash's files) and the diff.
  No buttons on the bar: the **stash actions** are in the page header, left of the ⋮, in the
  place of Fetch | Pull | Push while a stash is shown or picked (every scope), one control drawn
  as that group (32px, `bg.elevated`, 1px border, 26px buttons with a 12px icon): Apply
  (`stash-apply`: an open tray with a dotted arrow, a caret over three dots, leaving it), Pop
  (`stash-pop`: the tray with a solid, filled arrow), a 16px divider, Drop (`trash`, `danger` text and icon). They act on the
  picked stashes when any is picked, else on the stash shown. Apply
  and Pop open the Apply / Pop dialog ("Writing stashes" below), which asks for the worktree;
  Drop opens the confirmation (P6). No
  uncommitted banner while a stash is shown.
- **Stash review** (P3, `ReviewTarget` `stashes`): from Branches; title "Stashes", subtitle
  `<repo> · N stashes`; no mode segmented and no file filter; the list is the stash rows only
  (no heading: the subtitle names the repository and the count; padding 8px; line 2 without the
  repo), with the clicked stash
  picked (else the newest; also when the picked one is dropped). Empty stack: "No stashes".
  **Several stashes** (user request 2026-11-16; in the Review list's stash section too, where
  ⌘A is not taken and another row picked drops the picks): a 16px `Checkbox` takes the `package` icon's
  place on the hovered row, and on every row once one is picked (as on Branches); ⌘-click adds or
  drops a row, ⇧-click takes the range from the last one clicked, ⌘A picks them all, a plain
  click or Esc clears. Picked rows are tinted `rgba(accent, 0.18)` as picked files are, and no
  stash lists its files. While any is picked the pane is the **selection pane** in place of the
  stash pane (no diff): an entry bar with 15px/600 `text.strong` "N stashes selected" ("1 stash
  selected") and on its right 12px `accent.text` links "Select All" (left out when all are
  picked) and "Clear", under it a mono 11 muted meta line `N files +A −D` over all of them; then,
  scrolling (padding 10, gap 12), each picked stash in list order: its row as in the list (icon,
  message, `stash@{n}`, line 2), not a button, and its file rows under it. A file opens its stash
  on that file and clears the picks. The header's stash actions then act on the
  picked stashes. A right-click on a picked row (2+ picked) opens a 230px menu: "Apply N
  Stashes…" (`stash-apply`), "Pop N Stashes…" (`stash-pop`), divider, danger "Drop N Stashes…". Listed in Settings › Shortcuts ("Pick Stashes").

### Writing stashes

Every write is a git action (§0): a run on the scripts' runner (§14 "Running": `$SHELL -l -c`, a
pty, `TERM=xterm-256color`) whose command is fixed by Gitgel; values are only in `GITGEL_*`
variables, quoted (`"$GITGEL_MESSAGE"`), and the stash as `'stash@{n}'`, so the command reads the
same in sh, bash, zsh and fish. It has the run toast and output panel of a script (name and
`package` icon below; no "Run again"), and its repositories are rescanned when it ends. One that
fails (exits non-zero, not stopped) opens its output panel by itself instead of the failed toast.

- **Checks before running** (backend): the folders come from the repository's worktree list
  (git2), never from the frontend; `stash@{n}` must still point at the SHA the screen showed,
  else "The stash list changed. Pick the stash again." (and the repo is rescanned); one git
  action at a time per repository, else "Another git action is running in <repo>." A refused
  action shows a failed toast `“<name>” could not start` with that text.
- **Stash changes** (P4; `StashDialog`): from Changes' "Stash All Changes…" (every uncommitted
  file of the entry) or a file's "Stash Changes…" (that file, or the picked ones; below). It asks
  only for the message: a `Modal` (480px, 160px from the top; `ModalHeader` "Stash Changes", sub
  `<repo> / <branch>` mono, ✕) with a 36px `Input` "Message", focused (empty: git writes its own "WIP on <branch>: …"),
  Cancel and primary "Stash ↵". ↵ stashes, Esc cancels. Not offered for an entry with merge
  conflicts (git refuses to stash them) or an operation in progress.
  One git action "Stash changes" for those entries, one after another, stopping at the first
  failure: `git -C "$GITGEL_FOLDER_1" stash push [--include-untracked] [--message
  "$GITGEL_MESSAGE"] [-- "$GITGEL_PATH_1_1" …] && git -C "$GITGEL_FOLDER_2" …`, run in the first
  folder, with `GIT_LITERAL_PATHSPECS=1` (a picked name is never a glob). An entry with every file
  picked has no paths; otherwise the picked paths (a rename's old path too).
  `--include-untracked` when an untracked file is picked. git puts every staged change in a stash,
  picked or not (and leaves the unpicked ones in place too), so when files are picked and other
  files are staged (`worktrees::staged`, read with git2), the stash is made from a copy of the
  index in the temp folder without them: `env GIT_INDEX_FILE="$GITGEL_INDEX_1" git … reset -q --
  <unpicked staged>`, the same `stash push` with that variable, then `git … reset -q -- <picked>`
  on the real index; the copy is deleted when the run ends. Toast sub line `repo / branch` for one
  entry, else `N entries`.
- **Picked lines** (user request 2026-11-21; the diff's right-click menu on an Unstaged row, §5
  "Diff"): "Stash Selected Lines…" / "Stash Change…" put the picked changes (cut as Stage's, §15
  "Stage") in a stash and take them out of the working tree; what is staged and every other file
  stay. It asks for the message as P4 (empty: git's "WIP on <branch>: <sha> <subject>"), then
  `stash_lines` (same name, icon and script id as Stash changes) checks as `git_stage_lines` and
  `git_discard_lines` do (the staged blob and the file's text are still the ones shown, a
  regular file, no conflicts, no other git action) and builds the stash without touching the
  working tree: two temp indexes read from HEAD, one with the file's staged version (the index
  commit), one with that version plus the picks (the stash's tree, `hash-object -w
  --path`), each made a commit with `commit-tree`, the stash put on the stack with `git stash
  store -m "$GITGEL_MESSAGE"`, and only then the file gets the rest (`cat "$GITGEL_REST" >
  …`). The stash is based on HEAD, or, when the file has staged changes, on a commit of HEAD with
  them (parent HEAD, written to a temp file first), so it holds the picks alone and applies where
  those changes are staged or committed. Applying it over other unstaged changes to the file is
  refused by git (above).
- **Apply / Pop dialog** (user request 2026-11-17; `ApplyStashModal`; the stash actions and
  Review's stash row menu): Apply and Pop always ask where. A `Modal` as P4 (480px, 160px from
  the top; `ModalHeader` "Apply Stash" / "Pop Stash", several: "Apply N Stashes" / "Pop N
  Stashes"; sub mono `stash@{n} · <message>`, several: `<repo> · N stashes`; ✕), then a
  radiogroup drawn as New Branch's Check out list (`Choice` rows, 40px: box, the branch or short
  SHA, the folder `~/…` mono 11 muted on the right), one per checked-out entry of the repository
  in the worktree picker's order, the first picked (stashes of several repositories: a list per
  repository under its name, 12px/500, and a run per repository); Cancel and primary "Apply ↵" / "Pop ↵"
  (focused; disabled with no worktree). It runs as a pick in the worktree picker does (below).
- **Worktree picker** (P5; Apply to / Pop to in the Branches stash menu): a 280px menu with no label, one item
  per checked-out entry of the repository (scan order, the branch the stash was taken on first):
  `branch` icon, the branch (short SHA when detached) and under it the folder (`~/…`), nothing
  else; each on one line, ending in "…" when long. A pick runs `git stash apply 'stash@{n}'` (or `pop`) in
  that folder, named "Apply stash@{n}" / "Pop stash@{n}", sub line `repo / branch`. With
  conflicts git leaves the markers in the files and keeps the stash (also for pop); the toast is
  failed with git's last line, and Gitgel does nothing more.
  When the folder has uncommitted changes to a file the stash also changes, git refuses before
  touching anything ("Your local changes to the following files would be overwritten by merge");
  that is git's own guard and is shown as is.
- **Drop** (P6; Drop in the menu or the pane): a 460px confirmation laid out like O3: serif 22px
  "Confirm Drop Stash", a `bg.sunken` card with a `package` row (`stash@{n} · <message>`) and a `branch` row
  `repo / branch · N files`, 13px muted "Its changes are lost unless they are somewhere else.",
  then Cancel (focused) and danger "Drop Stash". Runs `git stash drop 'stash@{n}'` in the
  repository folder, named "Drop stash@{n}". The stash review then picks the newest stash (above).
  With Settings › Prompts › "Dropping stashes" off it drops without asking.
  Several stashes (the picked ones): "Confirm Drop Stashes", the card names up to
  five (`stash@{n} · <message>` each; more than five: four and "N more") and a `branch` row
  `repo · N stashes` (of several repositories, a project review: each row starts with its
  repository and the last is `N stashes`), "Their changes are lost unless they are somewhere
  else.", danger "Drop N Stashes". One git action "Drop N stashes" per repository, one after
  another: every stash is checked against its SHA first, then
  `git stash drop 'stash@{5}' && git stash drop 'stash@{2}' …`, the highest index first (a drop
  renumbers only the stashes above it), stopping at the first failure. Apply and Pop of several
  are built the same way (`git stash pop 'stash@{5}' && …` in the picked worktree, named "Apply N
  stashes" / "Pop N stashes"; the oldest goes in first, and a conflict stops the rest).

### Discard

Uncommitted files go back to HEAD, as GitHub Desktop's Discard Changes; its texts are used word
for word (§0). A file picked only from Review's Unstaged section goes back to what is staged
instead: only its changes since then go. Canvas: `ReviewFocus.dc.html`.

- **Picking files** (Review's Uncommitted):
  ⌘-click adds a file to the picked ones or takes it out (the first one starts from the file
  shown), ⇧-click picks the range from the last one clicked, in list order (across entries in a
  project review). Picked rows are tinted `rgba(accent, 0.18)` over every other state. A plain
  click picks just that file again and shows it; esc clears; the diff keeps the file it shows.
  The picks are dropped when the row, branch or mode changes, and files that leave the list
  (discarded, committed) leave them too. Listed in Settings › Shortcuts ("Pick files").
- **File menu** (right-click an Uncommitted file; deleted files too): on a picked file it acts on
  every picked one, on any other file on that file alone. A 230px menu: danger "Discard
  Changes…" (several: "Discard N Selected Changes…"); "Stash Changes…" (several: "Stash N
  Selected Changes…"; asks for the message (P4) and stashes only those files;
  left out with merge conflicts or an operation in progress); "Add to .gitignore" (several: "Add
  N Files to .gitignore"; only when every file is untracked and none is `.gitignore`; §15
  "Ignore"); with several files, a divider
  and "Stage Selected Files" (`plus`, when some are in Unstaged) / "Unstage Selected Files"
  (`remove`, when some are in Staged), left out while a commit or a stage runs (§15 "Stage"); a
  divider, "File History" (one file that is not new; §16 "File history"), "Copy File Path" (the absolute path; several: "Copy
  Paths", one per line) and "Copy Relative File Path" ("Copy Relative Paths"), `copy` icons;
  then a divider and the open items of §5 Review "File rows" for the files on disk (several open
  one after another). Each file is read from its own entry's worktree, so picks across repos
  with the same paths copy and open the right files. A commit's or a stash's files have the two copy items, then
  the open items after a divider (none for a deleted file).
- **Uncommitted row menu** (Review, the Changes header's ⋮ or a right-click on it, while there are uncommitted
  files; 230px, under the ⋮ or at the pointer): "Stash All Changes…" (`package`; asks for the message (P4), disabled when nothing can be stashed), then danger "Discard All Changes…" (`trash`).
- **Confirm Discard Changes** (`Modal` 480px, 160px from the top): `ModalHeader` "Confirm Discard
  Changes" with ✕ ("Confirm Discard All Changes" for Discard All Changes); a body (padding 4px
  24px 22px, gap 16) with a 28px `warning` icon (stroke 1.6, `warning`) beside a column (gap 12):
  14px "Are you sure you want to discard all changes to:", the paths (mono 12 `text.code`,
  ellipsis; with files of several entries, one block per entry under its 12px/600 repo name and
  mono 11 muted branch), 13px muted "Changes can be restored by retrieving them from the Trash.",
  and a `Checkbox` "Do not show this message again". Footer: Cancel (focused) and danger "Discard
  Changes" ("Discard All Changes"). Esc and ✕ cancel. Discard All Changes, or more than 10 files,
  shows "Are you sure you want to discard all N changed files?" instead of the list, without the
  checkbox, and always asks. The checkbox turns Settings › Prompts › "Discarding changes" off;
  with it off a discard of up to 10 picked files runs without asking.
- **Running** (`git_discard`): a git action named "Discard changes", `undo` icon, script id
  `git:discard`, toast sub line `repo / branch` (or `N entries`), the repositories rescanned when
  it ends. Before it starts, the backend checks the paths (relative, no `..`), the entries'
  worktrees and that no other git action runs in their repositories (§15 "Writing stashes"),
  then puts a copy of each file still on disk into the Trash (`trash.rs`): copied into the temp
  folder as `<file name> <HH-mm-ss-SSS><ext>` (`x1.txt 20-42-56-018.txt`, local time; files of
  one discard sharing a name get the least that tells them apart in brackets before the time:
  the repo, then its branch, else the repo and folder, else all three, `index.ts (web-app › src ›
  auth) 20-42-56-018.ts`; a `/` in a branch becomes `∕`) and moved
  with NSFileManager's `trashItemAtURL`. If a copy fails, nothing is discarded and the toast says
  `“Discard changes” could not start` with "Could not put a copy of <name> in the Trash, so
  nothing was discarded. …". Then, in each entry's worktree one after another: `git -C
  "$GITGEL_FOLDER_n" restore --source=HEAD --staged --worktree -- <paths git knows>` (in the
  index or HEAD; staged and unstaged changes alike, a staged new file removed) `&& git … restore
  --worktree -- <keepIndex paths in the index>` (Review's Unstaged rows: back to the staged
  version, `worktrees::in_index` decides) `&& git … clean -f -q -- <untracked paths>`
  (`worktrees::tracked` decides), with `GIT_LITERAL_PATHSPECS=1`; a
  rename sends its old path too. Only the working copy goes to the Trash: a staged version that
  differs from it is not kept.
- **Picked lines** (the diff's right-click menu on an Unstaged row, §5 "Diff"): "Discard Selected
  Lines" / "Discard Change" take the picked changes (cut as Stage's, §15 "Stage") out of the
  working tree, back to what is staged. When that takes all of the file's changes it is the
  row's Discard Changes… instead. Otherwise Confirm Discard Changes asks as for one picked file
  (same setting), with "Are you sure you want to discard the selected changes to:", then
  `git_discard_lines` (same name, icon and script id as Discard) checks the file is still the
  text shown ("<path> changed. Pick the lines again."), a regular file in the worktree, not
  conflicted and no other git action running, puts its copy in the Trash as above, and runs
  `cat "$GITGEL_BLOB" > "$GITGEL_FOLDER/$GITGEL_PATH"` (the new text in a temp file removed when
  the run ends; the file's mode stays).

### Ignore

"Add to .gitignore" in the file menu (above) writes the worktree's top `.gitignore`, which is not
the repository, but it changes what git sees, so it is a git action too (`git_ignore`, script id
`git:ignore`, name "Add to .gitignore", `package` icon, toast sub line `repo / branch`, rescanned
when it ends). Each untracked file gets a line `/<path>` (anchored, so only that file; `\`, `*`,
`?`, `[` and a trailing space escaped with `\`), skipping lines the file already has, after a
newline when the file does not end in one. The lines are worked out from the file on disk and
appended with `printf '%s' "$GITGEL_LINES" >> "$GITGEL_FOLDER/.gitignore"` (a missing file is
created). Refused before running: a path outside the worktree or with a line break, an entry
that is not checked out, another git action in the repository.

### Stage

Review's Uncommitted sections (Hi5, §16) are git's index: "+" on an Unstaged row (or Stage all,
Stage Selected Files) stages the file whole, "−" on a Staged row unstages it whole. Staging a
file after reviewing it marks it as reviewed: when it changes again (an agent keeps editing) it
is in Unstaged too, and that row's diff shows only the changes since. A git action (`git_stage`,
script id `git:stage`, name "Stage" / "Unstage", no toasts of its own): `{ git -C "$GITGEL_FOLDER"
add -A -- <stage paths> && git … restore --staged -- <unstage paths>; } || { sleep 0.5 && …; }`
(`rm --cached -q --` before the first commit; a rename's old path too), the paths in
`GITGEL_STAGE_n` / `GITGEL_UNSTAGE_n` with `GIT_LITERAL_PATHSPECS=1`; run once more after half a
second when it fails, as another git process may hold `index.lock`. Refused before running: no
path, a path outside the worktree, an entry that is not checked out, another git action in the
repository.

- **Queue** (`screens/Review/stage.ts`): a click moves the row to its section at once (the file
  whole: against HEAD, a new file untracked again when unstaged); its command waits 150ms for
  more clicks and runs with them as one, one at a time per repository; moving a file back where
  it was before the command ran sends nothing for it. While the repository's queue has clicks
  waiting or a command running, the Commit button is off (tooltip "Staging…"). Once the commands
  ended the index is read again (`get_index_changes`) and shown as git has it.
- **Failed**: the rows go back and a failed toast says “Couldn't stage <file>” (“Couldn't stage
  N files”, “Couldn't unstage …”) with the last output line and "Show Output", which opens the
  run's output panel.
- **Picked lines** (the diff's right-click menu, §5 "Diff"; `src/monaco/lineStage.ts`): on an
  Unstaged row's diff (index ↔ working tree) "Stage Selected Lines" / "Stage Change" put the
  picked changes in the index; on a Staged row's diff (HEAD ↔ index) "Unstage Selected Lines" /
  "Unstage Change" take them out. The changes are Monaco's, as shown (whitespace setting
  included): a change cut to the selected lines pairs them one to one when both sides have as
  many lines, else takes the other side whole (VS Code's rule); a change with no lines on the
  side selected is taken when the selection spans its place; an empty side (new, untracked or
  deleted file) has no lines. The texts on screen give the file's new staged version: when it is
  the whole file (all of its changes), the row's + / − runs instead. Otherwise the index side of
  the diff shows it at once and `git_stage_lines` queues (same queue, Commit off, one command of
  its own): `{ git -C "$GITGEL_FOLDER" update-index --add --cacheinfo
  "$GITGEL_MODE,$(git … hash-object -w --path="$GITGEL_PATH" -- "$GITGEL_BLOB"),$GITGEL_PATH"; }
  || { sleep 0.5 && …; }`, the content in a temp file (`GITGEL_BLOB`, removed when the run ends)
  cleaned as `git add` would for that path, the mode the index entry's, else HEAD's, else the
  file's (executable or not). Refused before running: the index no longer holds `expect` for the
  path ("The staged version of <path> changed. Pick the lines again."), a conflicted file, a
  symlink or submodule, plus `git_stage`'s checks. The items are left out while a stage or commit
  runs, for a binary, too large or not UTF-8 file, and until the last stage of the file was read
  back. Failed: the diff goes back and the toast is the row's (“Couldn't stage <file>”).

### Commit

Commit (W1a, in Review, §16) is a git action too: name "Commit", `package` icon, script id
`git:commit`, run in the entry's worktree, so the user's hooks (husky, lefthook,
`core.hooksPath`) see it as they would in a terminal. The command is built in `commit_command`:
`git commit [--no-verify] -m <summary> [-m <description>]`, the message in `GITGEL_*` variables:
it commits what is staged (§15 "Stage"), so changes made after a file was staged stay out.
Refused before running: an empty summary, nothing staged, an entry that is not checked out,
another git action in the repository. An Amend (§16, Hi10) is the same run with `--amend` after
`commit` (name "Amend"; nothing staged changes only the message) and the newest commit's SHA: it
is refused when the worktree's HEAD is another commit by then.

- **Running**: the run toast “Committing…” (sub `repo / branch`); a click opens the
  output panel with the hooks' output.
- **Failed**: the output panel opens by itself. Its footer, besides Close and Copy, has
  the buttons "Commit without hooks"
  (the same commit with `--no-verify`) and "Retry" (primary, ⌘↵), which send the same message
  again. Stopping the run does not open it.
- **Generate message**: `generate_message_start` (`entry`, the staged `include`
  paths, `provider`: opencode, claude, cursor, antigravity, codex or foundation, `amend`: the SHA of
  the HEAD commit being amended, or null; `squash`: Squash's commits, newest first, or null) asks that agent CLI for a
  commit message for the staged files (HEAD ↔ index; while amending, for what the amended commit
  will hold: the commit's changes against its parent, the staged files as staged; nothing staged
  is needed then; for Squash, the newest commit's tree against the oldest one's parent, nothing
  staged either), as a run (`ai:generate`, `sparkles` icon) in the entry's
  worktree: a running toast ("Generating a commit message with <provider>…") that opens its output
  panel on click, stoppable there. The prompt is built from git2 reads only: the staged
  files' patch (at most ~12k characters: past it, documentation and lock files go last and each
  file is cut to an equal share of at least 600) and up to 15 recent subjects from the branch, those
  touching the staged files first (while amending, from below the amended commit; for Squash,
  from below the oldest commit, those touching its changed files first). The CLI's fixed command carries the prompt in
  `GITGEL_PROMPT`; it never writes to the repository (codex and Antigravity run sandboxed,
  Claude denies anything that would prompt, opencode runs its read-only `plan` agent
  (`--agent plan`), cursor with `--trust` but without `--force`, Apple Foundation Models (`fm respond
  --no-stream`, Apple's on-device model) with no tools). Past 5.5 minutes the run is stopped (agy's own print timeout is
  5 minutes). The answer arrives as `generate-finished`: the provider's text (opencode's
  `text` events, codex's block after its last `codex` line up to `tokens used`) split into summary (first line) and description (the rest), or an error; a
  stopped run stays quiet; blank lines inside the description are kept. The run rescans nothing and toasts nothing at its end.
  The provider, model, effort and prompt template come from Settings › AI: `--model
  "$GITGEL_MODEL"` when a model is set (all six), `--variant "$GITGEL_EFFORT"` for opencode,
  `--effort "$GITGEL_EFFORT"` for Claude Code and Antigravity and `-c
  "model_reasoning_effort=\"$GITGEL_EFFORT\""` for Codex when an effort is set (free text;
  for Codex quotes, backslashes and line breaks are refused). The template fills `{branch}`, `{repo}`, `{stat}`,
  `{patch}` and `{examples}`; without one of its own the provider's built-in default is sent
  (Apple Foundation Models has its own: no examples, which the on-device model copies back,
  and one `<type>(<area>): <summary>` line spelled out). A
  provider switched off is refused too.

### Sync (W4a)

Fetch, Pull and Push of one branch: buttons in Review's header, and a group in the branch
menus (Branches row, Project entry, Review entry); Fetch also in each Branches repo band's ⋮ menu. Review's header has none: it only shows where
each branch stands. Each is a git action as above (`upload` icon; toast sub line `repo / branch`,
`repo` for Fetch). Gitgel never fetches on its own, force-pushes only when asked ("Force push",
`--force-with-lease`), and syncs one branch at a time.

- **Upstream** (`refs::tracking`, `scan::branch_upstream`; `EntrySummary.upstream`, and
  `HistoryPage.upstream` when `rev` is a local branch): the configured upstream when it is on a
  remote (`branch.<name>.remote` / `.merge`), else the same name on the default remote (`origin`,
  else the only remote); none without a remote, for a detached HEAD, or when the branch shares no
  history with it. `ahead` / `behind` against the remote-tracking branch, as of the last fetch;
  when the remote does not have the branch (`name` null), `ahead` is the branch's commits on top
  of its base. Shown as `origin ↑2 ↓1` (`origin` when level, `not on origin · ↑3`).
  An upstream set to a URL instead of a remote's name (`gh pr checkout` of a fork's branch
  writes `branch.<name>.remote = git@github.com:<owner>/<repo>.git`) has no remote-tracking
  branch in git, so Gitgel keeps one, `refs/remotes/<owner>/<branch on the remote>`
  (`Tracking::own_ref`; not when a remote is named `<owner>`): the remote is shown as
  `<owner>`, and Fetch, Pull and Push below move the ref.
- **What each can do** (`syncState`): Pull needs the remote-tracking branch, commits behind it
  and a checkout (else disabled with "Not on origin" / "Nothing to pull" / "Not checked out");
  Push needs a remote, commits ahead and none behind (else "No remote" / "Behind origin, pull
  first" / "Nothing to push"). A branch that is ahead and behind is **diverged**. While an
  operation is in progress in its worktree, both are disabled with "Rebase in progress" (Merge,
  Cherry-Pick, Revert).
- **Review header**, after the search field: one 32px group (`bg.elevated`, 1px `border`,
  radius 8, padding 2, gap 2) of 26px buttons (12px, 12px icon, radius 6): "Fetch" (`download`,
  `text.muted`, tooltip `Fetch <repo> from origin · last fetch <age> ago`), a 1px divider, "Pull" (`arrow-down`, mono 11
  `↓N` when behind), "Push" (`arrow-up`, `↑N` when ahead; accent fill when it can push). Disabled
  ones carry the reason as tooltip. While a sync runs in the repository all three are disabled
  and the running one's icon spins. Diverged: a warning banner under the header, `<branch> is
  behind origin by 1 commit, so it cannot be pushed. Pull it first.`, with a 24px "Pull (rebase)"
  button when checked out and a 24px "Force push" button; both are disabled ("A git action is
  running") while any git action runs in the repository, the force push itself included.
- **Branch menus**: after the open items, a divider, then "Checkout Branch…" (§15
  "Checkout branch"; only for a branch checked out nowhere, so also without a remote), "Fetch"
  (`download`), "Pull" (`arrow-down`, hint `↓N`), "Pull (rebase)" (`rebase`; only when diverged
  and checked out), "Rebase on `<base>`" (`rebase`; a checked-out branch whose base, custom or
  the repo's default, is not itself or its own remote branch: the base branch's base is its
  upstream), "Push" (`arrow-up`, hint `↑N`), "Force push" (`arrow-up`; only when diverged). Disabled items carry the reason as tooltip ("A sync is running"
  while one runs; Push of a branch the remote lacks: `Not on origin yet`). No sync items for a detached HEAD, a branch without a remote, a deleted branch or a
  missing repository. Review's page menu, whose header has Fetch / Pull / Push, keeps only
  Checkout Branch… and Rebase on `<base>` of the group. While an operation is in progress the group is its Continue / Abort
  instead (§15 "Operations in progress"; also for a detached HEAD).
- **Fetch**: `git fetch --all --prune` in the repository folder, then, for each branch it runs
  for whose upstream is a URL, `&& git fetch "$GITGEL_REMOTE_<n>" "$GITGEL_REFSPEC_<n>"`
  (`+refs/heads/<branch on the remote>:<its own ref>`): a branch's Fetch its own, a project's
  Fetch its entries' in that repository, a repo band's none. Other branches' forks are left alone
  (a merged PR's fork branch is often gone). Each such step runs in `/bin/sh -c '…'` (fixed text):
  when the fork no longer has the branch (`git ls-remote --exit-code` exits 2) it drops the own
  ref (`git update-ref -d "$GITGEL_OWN_<n>"`), as `--prune` does for a named remote, and the run
  still succeeds; any other failure (unreachable, no access) fails it. Success toast `Fetched <repo>`.
- **Pull**: `git pull [--rebase] "$GITGEL_REMOTE" "$GITGEL_MERGE"` (`refs/heads/<branch on the
  remote>`) in the worktree, so a branch without a configured upstream pulls too and git's own
  `pull.rebase` / `pull.ff` settings apply; for an upstream on a URL `$GITGEL_MERGE` is the
  Fetch refspec above, so the pull moves the own ref too. Success toast `Pulled <branch>`.
- **Rebase on `<base>`** (`git_rebase_on_base`): the branch onto the entry's base, in the
  worktree. When the base is on a remote (a local base's upstream the remote has, or a
  remote-tracking base, `origin/HEAD` followed to its branch): `git pull --rebase
  "$GITGEL_REMOTE" "$GITGEL_MERGE"` (`refs/heads/<base on the remote>`), so it rebases on the
  remote's latest, like oh-my-zsh's `gupom` for the default base; else `git rebase
  "$GITGEL_BASE"`. Success toast `Rebased <branch> on <base>`; a conflict stops the rebase (the
  failed run's output panel says so) and §15 "Operations in progress" takes over.
- **Push**: `git push [--set-upstream] "$GITGEL_REMOTE" "$GITGEL_REFSPEC"`
  (`refs/heads/<branch>:refs/heads/<branch on the remote>`), in the worktree when there is one
  (hooks see it), else the repository folder; `--set-upstream` only for a branch the remote does
  not have and that has no configured upstream. To a URL it ends with `&& git update-ref
  "$GITGEL_TRACKING" "$GITGEL_LOCAL"` (the own ref, to the pushed branch). Success toast
  `Pushed <branch>`.
- **Force push** (a diverged branch, e.g. after a rebase): the same with `--force-with-lease`, so
  it overwrites only what the last fetch saw on the remote (a push someone made since is refused);
  to a URL, `--force-with-lease="$GITGEL_LEASE"` (`refs/heads/<branch on the remote>:<own ref>`).
  Success toast `Force pushed <branch>`.
- **Failures**: a sync that exits non-zero opens its output panel (N4) instead of the failed toast
  (git's message, or a prompt for a password or passphrase, is there). One that cannot start shows
  the usual `“<name>” could not start` toast.

### New branch

A Branches repo band's ⋮ › "New Branch…" (§5) opens it under the ⋮ (`sync/NewBranch.tsx`, `Popover`, 400px;
`FlowV2.dc.html`, V2; `FlowV3.dc.html`, V3). Esc or a click outside closes it.

- **Form:** serif 18px "New Branch" with the repo's name beside it (mono 12px muted); "Name" (`Input` 32, mono, focused); "Base" (a field drawn
  as a `Select` 32, mono, `branch` icon, full width; not a native select, whose macOS menu jumps
  over the field): a click opens a list under it as wide as the field, another click on the
  field closes it; a "Search" filter (words, any order), the check on the base in use, ↑ / ↓ and
  ↵ to pick. It lists the repo's default base, its base branch, the other local branches by
  name, then the remote branches no local branch has (`branchDefaults.ts` `baseChoices`), the
  default base picked. "Check out": opens on Settings › Repositories' "Check Out New Branches
  In" (Repository folder unless changed); a list in Settings' order (`bg.sunken`, 1px `border`, radius 10; 40px rows
  split by `border.row`) of three rows, one picked (a 16px box drawn as the `Checkbox`, accent
  with a check when picked; the picked row `rgba(accent, 0.08)`). A picked row with options opens
  them under it, indented to its title (38px), and its 12px chevron turns down; the others stay
  one line:
  - "Repository folder" (Repository Folder below), on the right mono 11 muted `<branch it is on
    now> →` (tooltip "The repository folder is on <branch>"): with uncommitted changes there, "N uncommitted changes" (12px muted) and two 28px
    rows, "Bring to new branch" (default) / "Stash". With none, no options and no chevron.
  - "New worktree" (New Worktree below): the folder (`Input` 32, mono, `folder` icon,
    no label, `~/…`; while it is not being edited its end, the branch's folder, stays in view)
    and "Choose…" (folder picker). The folder follows the name, `<repo folder's
    parent>/<repo>-worktrees/<branch, "/" as "-">`, until it is typed in; Choose… picks the
    folder that holds it (it follows the name again).
  - "Branch only" (Nowhere below): no options.

  A danger 12px line under the fields says what stops it; Cancel / primary "Create Branch ↵"
  (disabled until the name is there and the checks pass, and while a git action runs in the
  repo).
- **Checks** (`check_new_branch`, read only, 150 ms after the last change; again before the run):
  the name is one git takes for a branch, not `HEAD` or `@` and not starting with `-` ("Not a
  valid branch name"), and no local branch has it ("<branch> already exists"). New Worktree: the
  folder is absolute and not a file ("Not a folder path") and missing or empty ("The folder is not
  empty"). Repository Folder: no operation in progress or conflicts there ("The repository folder
  has an operation in progress"); bringing the changes, none of the changed files (staged,
  unstaged, untracked) also differs between HEAD and the base (`diff::changes_block_switch`;
  `git switch` would refuse: "The changes conflict with <base>", so they are stashed instead).
- **Run** (`git_create_branch`, script id `git:new-branch`, `branch` icon, toast sub line `repo /
  branch`), in the repository folder, the base resolved to its commit when it starts, values in
  `GITGEL_*` variables:
  - New Worktree: `git worktree add --no-track -b "$GITGEL_BRANCH" "$GITGEL_FOLDER"
    "$GITGEL_BASE"` (makes the folder and its parents).
  - Repository Folder: `git switch --no-track -c "$GITGEL_BRANCH" "$GITGEL_BASE"` (the changes
    come along); with Stash, `git stash push --include-untracked --message "Before switching to
    <branch>"` first.
  - Nowhere: `git branch --no-track "$GITGEL_BRANCH" "$GITGEL_BASE"`.

  `--no-track`: a remote base does not become its upstream. The worktree folder is, with Checkout
  Branch's, the one path a git action takes from the frontend; it goes only in the variable. Success toast `Created
  <branch>`; a failure opens the output panel. A base other than the repo's default base is then
  stored for the branch (`set_branch_base`).

### Checkout branch

"Checkout Branch…" (`worktree`) first in the branch menus' Sync group (§15 "Sync"), for a local
branch that is there and checked out nowhere; also in a Remote Branches row's menu (K2), where the
remote branch becomes a local one of its name after the remote, tracking it. Disabled while a git
action runs in the repository ("A git action is running").

- **Dialog** (`sync/CheckoutBranch.tsx`, `Modal` 460px, top 140px; `FlowV4.dc.html`, V4): serif
  22px "Checkout Branch", under it mono 12px muted `<repo> / <branch>`; "Check out": New Branch's
  list in its order (Settings'): "Repository folder", "New worktree" (the folder,
  `<repo>-worktrees/<branch, "/" as "-">` beside the repository folder, and "Choose…", as New
  Branch's), then the repo's linked worktrees by folder, titled with the folder's name. A
  worktree's row has on the right mono 11 muted `<branch it is on> →` (tooltip `The folder is on
  <branch>`) and its folder as tooltip (`~/…`). Long folder and branch names cut from the middle
  (the start and the end stay visible). A picked worktree with uncommitted changes
  opens "N uncommitted changes" and "Bring to <branch>" (default) / "Stash" under it. It opens on
  New worktree when Settings › Repositories' "Check Out New Branches In" is New worktree, else
  on the repository folder. A danger 12px line says what stops it; Cancel / primary "Checkout ↵"
  (focused; disabled until the checks pass, and while a git action runs). Esc closes it.
- **Checks** (`check_checkout`, read only, 150 ms after the last change; again before the run):
  the local branch is there and checked out nowhere, or the remote branch is there ("<branch>
  cannot be checked out") and no local branch has its name ("<branch> already exists"); names
  starting with `-` are refused. An existing worktree: one of the repo's ("The folder is not a
  worktree of the repository"), with no operation in progress or conflicts ("The folder has an
  operation in progress"); bringing the changes, none of its changed files also differs between
  its HEAD and the branch ("The changes conflict with <branch>"). A new worktree's folder as New
  Branch's ("Not a folder path", "The folder is not empty").
- **Run** (`git_checkout_branch`, script id `git:checkout-branch`, `branch` icon, toast sub line
  `repo / branch`), in the repository folder, values in `GITGEL_*` variables:
  - Existing worktree: `git -C "$GITGEL_FOLDER" switch "$GITGEL_BRANCH"` (the changes come
    along); with Stash, `git -C "$GITGEL_FOLDER" stash push --include-untracked --message
    "Before switching to <branch>"` first. A remote branch: `switch --track -c "$GITGEL_BRANCH"
    "$GITGEL_START"` (`refs/remotes/<remote branch>`).
  - New worktree: `git worktree add "$GITGEL_FOLDER" "$GITGEL_BRANCH"`; a remote branch: `git
    worktree add --track -b "$GITGEL_BRANCH" "$GITGEL_FOLDER" "$GITGEL_START"`.

  An existing worktree's folder is taken from the repo's worktree list; a new one is checked and
  goes only in the variable. Success toast `Checked out <branch>`; a failure opens the output
  panel.

### Delete branch

"Delete Branch…" (`trash`, danger) at the end of the branch menus (Branches row, Review entry,
Review page menu, after the Scripts group and a divider; Project entry, under "Remove from
project"), before the closing note. Only for a local branch that is there, is not its repo's base
branch and has no operation in progress (left out otherwise, not disabled); disabled while a git
action runs in the repository ("A git action is running").

- **Confirmation** (`sync/DeleteBranch.tsx`, `ConfirmModal`, 460px; R2): title "Confirm Delete Branch",
  rows `<repo> / <branch>` (`branch`) and, when checked out, its folder (`folder`, `~/…`). The note
  says what else happens, in this order: `N commits are lost: they are on no other branch or
  remote.` (`danger.text`; `get_branch_loss`, `refs::branch_loss`: the branch's commits that no
  other local branch, tag or remote-tracking branch has, the stash not counted; with the remote
  option, its own remote-tracking branch does not count either; none when 0), `The
  folder switches to <base>.` (checked out in the repository folder) or `The worktree folder is
  removed.` (a linked worktree), `N uncommitted changes are lost.` (when they are not stashed).
  Options: `Stash N uncommitted changes` (checked; when the checkout has any), `Also delete
  origin/<branch>` (unchecked; when the remote has it). Cancel (focused) and danger "Delete
  Branch". Always asked.
- **Run** (`git_delete_branch`, script id `git:delete-branch`, `trash` icon, toast sub line `repo /
  branch`), in the repository folder, steps joined with `&&`, values in `GITGEL_*` variables:
  1. With the remote option: `git push "$GITGEL_REMOTE" --delete "$GITGEL_REMOTE_REF"`
     (`refs/heads/<branch on the remote>`, the Keychain keys loaded as for a sync), so a refused
     push changes nothing.
  2. Checked out, with the stash option (or nothing to stash): `git -C "$GITGEL_FOLDER" stash push
     --include-untracked --message "Before deleting <branch>"`.
  3. In the repository folder: without the stash option `reset -q --hard` and `clean -fdq` there,
     then `git -C "$GITGEL_FOLDER" switch -q "$GITGEL_BASE"` (the repo's base branch). In a linked
     worktree: `git worktree remove --force "$GITGEL_FOLDER"`.
  4. `git branch -D "$GITGEL_BRANCH"`; for an upstream on a URL (§15 "Sync"), then `git update-ref -d
     "$GITGEL_TRACKING"` (the ref Gitgel kept for it).

  Refused for the base branch, an operation in progress, or a tip that is no longer the one the
  menu showed (the repo is rescanned). Success toast `Deleted <branch>`; a failure opens the
  output panel. A project entry on it becomes "branch deleted". Its notes (§5 "Notes") are dropped.
- **After** (`leaveDeletedBranch`, `state/nav.ts`): when the branch's own Review is
  showing, every page about the branch leaves the navigation stack (forward ones too) and
  Branches shows; inside a project (a project page or project review under it), the project page
  it was opened from shows instead. Elsewhere nothing moves.

### Delete orphan branches

A Branches repo band's ⋮ › "Delete Orphan Branches…" (§5, flow X) lists the repository's left-over
local branches and deletes the checked ones in one git action. Canvas: `FlowX1.dc.html`.

- **Orphan** (`get_orphan_branches`, `refs::orphans`, read through git2 each time the modal
  opens): a local branch that is
  - **gone**: its configured upstream is on a named remote (`branch.<name>.remote` / `.merge`) and
    that remote-tracking branch no longer exists (Fetch prunes, §15 "Sync"); an upstream on a URL
    never counts as gone; or
  - **merged**, as the last scan found it: a branch outside the active list whose tip is in the
    default base's history (Branches' "merged", `OtherBranch.merged`), or an active one not
    checked out whose state is "merged" (§6 "Entry state": no commits ahead, or squash-merged);

  and is not the base branch, not checked out in any worktree, not another branch's base picked
  by hand (an operation in progress needs a checkout, so none has one). A branch that is both is
  "gone". Newest commit first.
- **Modal** (`sync/DeleteOrphans.tsx`, `Modal`, 560px; X1): `ModalHeader` "Delete Orphan
  Branches", sub line the repo name (mono). A spinner while it reads (a failure shows its message).
  Then a compact `List` look (the rows at most 420px high, then they scroll) with a header row: a
  `Checkbox` (aria-label "Select all") that checks or clears all (mixed when some are checked) and
  "N branches" (12px muted); one row per branch, a `label` that toggles it: a `Checkbox`
  (checked), the mono 13 name (ellipsis, tooltip the full name), an sm pill "gone" (neutral) or
  "merged" (success) and the age (12px muted, tooltip the date). `ModalFooter`: note "N
  selected", Cancel (focused) and danger "Delete Branches" (disabled with none checked). With no
  orphans the body says "No orphan branches" and the footer has only Close.
- **Run** (`git_delete_branches`, script id `git:delete-branches`, `trash` icon, toast “Deleting N
  branches…”, sub line `repo`), in the repository folder: `git branch -D "$GITGEL_BRANCH_1"
  "$GITGEL_BRANCH_2" …`, then for an upstream on a URL `git update-ref -d` of the ref Gitgel kept
  for it (as Delete branch step 4). Refused when a branch's tip is no longer the listed one or it
  was taken meanwhile (checked out, the base, a picked base): "Some branches changed. Look at them
  again.", and the repo is rescanned. Refused while another git action runs in the repository. Success toast `Deleted N branches`; a failure
  opens the output panel. As for Delete branch, project entries on them become "branch deleted",
  their notes are dropped, and pages about them leave the navigation (`leaveDeletedBranch`).

### Operations in progress

A rebase, merge, cherry-pick or revert that git stopped in an entry's worktree, usually on
conflicts, whoever started it (Gitgel's Pull or Rebase on `<base>`, a terminal, an editor). Read
on every scan of the worktree (`git/operation.rs`, `EntrySummary.operation`); the watcher rescans
when one starts, moves on or ends (§10 "Change watching").

- **Which entry:** a stopped rebase detaches the worktree's HEAD at the commit it stopped at, but
  `rebase-merge/head-name` names the branch: the worktree stays that branch's checkout (no
  detached entry; the branch keeps its tip until the rebase ends). A rebase of a detached HEAD
  stays a detached entry. The worktree's uncommitted files are against its own HEAD.
- **Shown** (T1, T2): a warning sm pill after the state pill on the Branches row (`rebasing 2/4`,
  `merging`, `cherry-picking`, `reverting`; tooltip `Rebasing onto main, paused at commit 2 of 4`,
  `Merging origin/feat`) and in the Review group's line 2 (`rebasing`, in place of the upstream
  state), next to the conflicts pill, whose tooltip then names the files (`Conflicts in
  src/auth/session.ts`). `onto` is a branch or remote-tracking branch at that commit (the entry's
  base first), else the short SHA; a merge's `other` is the name quoted in `MERGE_MSG`'s first
  line, else `MERGE_HEAD`'s short SHA; `commit` / `subject` are the commit a rebase stopped at
  (the last line of `rebase-merge/done`) or the one being cherry-picked or reverted.
- **Review banner** (T2), one per such entry, in place of the conflicts banner for it: one line,
  40px min, padding 6px 12px 6px 20px, 12px, then 28px "Abort" (secondary) and "Continue"
  (primary). `Resolve conflicts to continue rebasing` (`merging <other> into`, `cherry-picking
  <sha> onto`, `reverting <sha> on`; refs and SHAs mono 11), then the entry's names as the entry
  bar shows them (repo 13px/600 `text.strong`, branch mono 12 `text.body`, worktree folder `~/…`
  mono 11 `text.muted`, ellipsis), then `(2/4)` for a rebase. Danger while a conflicted file
  still has a line starting `<<<<<<< ` or `>>>>>>> ` (`unresolved`; Continue disabled, "Fix the
  conflicts first"); warning once none has, starting `Continue rebasing`. While a git action runs
  in the repository both buttons are disabled ("A git action is running").
- **A branch's Review** (T4), for its `rev` when that is the entry in progress: the same banner
  without the names (the header has them), under the header: `Resolve conflicts to continue
  rebasing (2/4)`, `Continue merging main` (no `into` / `onto` / `on`).
- **Conflicted files** (T2, T4): Review opens on Uncommitted while an entry has merge conflicts,
  and with nothing picked the first conflicted file is shown. In Review's file rows
  a conflicted file of an operation shows, in place of `+N` / `−N`, a 14px `warning` (danger,
  title "Has conflicts") while it has markers, else a `check` (success, "Conflicts resolved").
  Picking it shows HEAD ↔ the working tree file with its markers.
- **Menus** (T1): the branch menus' Sync group becomes "Continue Rebase" (`arrow-right`,
  disabled as Continue) and "Abort Rebase" (`undo`, danger) — Merge, Cherry-Pick, Revert alike.
  Review's Pull and Push are disabled with "Rebase in progress".
- **Continue** (`git_operation`, `abort: false`; script id `git:continue`, `rebase` icon, run name
  "Continue Rebase"): in the worktree, `git -C "$GITGEL_FOLDER" add -A -- "$GITGEL_PATH_1" … &&
  git -C "$GITGEL_FOLDER" rebase --continue` (`merge`, `cherry-pick`, `revert`), the conflicted
  paths in variables with `GIT_LITERAL_PATHSPECS=1` and `GIT_EDITOR=true`, so the commit keeps
  git's message. Refused while a conflicted file keeps its markers. Success toast `Rebased <branch>
  onto <onto>` (`Merged <other> into <branch>`, `Cherry-picked <sha> onto <branch>`, `Reverted <sha>
  on <branch>`); a next commit that conflicts too fails the run, which opens its output panel, and
  the banner moves on (`3 of 4`).
- **Abort** (`abort: true`, `git:abort`, "Abort Rebase"): `git -C "$GITGEL_FOLDER" rebase --abort`
  (…). Asks first (T3, `ConfirmModal`, 460px): title "Confirm Abort Rebase" ("Confirm Abort Merge", …), rows `<repo> /
  <branch>` (`branch`) and the pill's tooltip (`rebase`), no note, "Do not show this message
  again", Cancel (focused) and danger "Abort Rebase"; Settings › Prompts › "Aborting a rebase or
  merge" off skips it. Success toast `Aborted the rebase of <branch>` (`Aborted the merge of
  <branch>` …).

### SSH passphrase (S1)

Git actions and scripts run in a login shell that is not interactive (§14), so an ssh-agent that
only `~/.zshrc` starts (oh-my-zsh's `ssh-agent` plugin, a `ssh-add` line) is not there, and ssh
asks for a key's passphrase in the pty. Gitgel answers that itself, the macOS way (Keychain), and
never edits `~/.ssh`:

- **Before a sync**: Fetch, Pull and Push first run `ssh-add --apple-load-keychain >/dev/null
  2>&1;` in the same shell, which loads every passphrase saved in the Keychain into the agent, so
  a key remembered once is not asked for again, also after a restart. Without Apple's `ssh-add`
  it fails silently.
- **Asked anyway** (any run: a git action or a script): when a run's output ends with
  `Enter passphrase for key '<path>': ` (no newline after it), `scripts/run.rs` emits
  `ssh-passphrase` `{ runId, key }` and the main window opens the **Passphrase** dialog over
  whatever is shown (`PassphraseDialog`, 420px modal, top 180; `FlowS1.dc.html` 25–42, the
  states in `renderVals` 47–63; canvas page "Branch actions", S1–S3, `state` `ask` / `wrong`):
  `ModalHeader` "Passphrase" with the key, `~` for the home folder, as mono sub line; a 36px
  password `Input` (autofocus, `aria-label` "Passphrase"); a `Checkbox` "Remember in Keychain",
  on by default; footer Cancel / primary "Continue" (↵). Continue types the passphrase and a
  return into the run's pty (`write_script_input`); with Remember on it also calls
  `remember_ssh_key(key, passphrase)` once the run ends without ssh asking again (below).
  Cancel or Esc stops the run.
- **Wrong passphrase**: ssh asks again; the dialog opens again with a 12px `danger` line under
  the field, "Wrong passphrase", and the field empty. Remember is only done for a passphrase ssh
  accepts (`ssh-add` checks it too).
- **Remember** (`src-tauri/src/ssh.rs`): `/usr/bin/ssh-add --apple-use-keychain <key>`, with the
  passphrase handed over by `SSH_ASKPASS` = Gitgel's own binary and `SSH_ASKPASS_REQUIRE=force`;
  the binary started with `GITGEL_ASKPASS=1` prints `GITGEL_ASKPASS_SECRET` and exits before Tauri
  starts. ssh-add checks the passphrase, saves it in the login Keychain and adds the key to the
  agent. A `Command` exception (§0). A failure is logged, never shown with the passphrase.
- The passphrase is never logged, kept, or put in the command text.

---

## 16. History

History is no longer a screen of its own: its list, pane, commit form and
commit actions are Review's (§5 "Review"), and "History" below means that part of Review. What
changes: the title is Review's, the page menu is Review's, the list has no day labels and gets
the origin and base lines as buttons, and opening goes through Review's scopes.

A branch's commits, newest first, each one shown on its own against its first parent, like
GitHub Desktop's History tab. Reads are a revwalk and diffs; the writes are Commit and Discard (§15).
Canvas page "Review", `ReviewFocus.dc.html` (§11).

- **Reading** (§10, `git/history.rs`): `get_history` resolves `rev` (a local
  branch, a remote-tracking branch or a SHA) and walks from it newest first in `git log`'s order
  (an unsorted revwalk, which queues parents by committer date as it goes; any libgit2 sort mode,
  `Sort::TIME` too, walks the whole graph before the first commit), returning the first `limit`
  commits. A page further down is the same call with a larger `limit` (the list asks for 200 more
  when scrolled near its end). There is no total count: it would read the whole graph (a second
  on vscode). With `base` (the entry's base) the commits not reachable from
  it are counted (`ahead`) and the rest are `inBase`. `query`: every word (the Branches filter
  rule) must appear in the subject, body, author name or email, the full SHA, or a path the
  commit changed against its first parent (read only when the text did not match); the walk goes
  on until `limit` commits match. A query `path:<file>` is a file's history instead (below).
  `fetchedAt`: the modification time of
  `FETCH_HEAD` in the common git dir. Every call logs one line with its timings.
- **File history** ("File History", `history` icon: first in a file row's right-click menu, and
  in the diff's; in Uncommitted's after the stash items, not for an added or untracked file;
  never in a stash): the search becomes `path:<file>` at once (it can be typed too), and the
  list is the commits of the open branch that changed that file, with search's label, empty
  state and rules (no Changes, no stashes; Esc or the field's ✕ ends it). A commit counts when
  its entry at the path differs from every parent's, as `git log -- <path>` (a merge that took
  one side as it is does not; a folder's path works too); a commit that put the file there by
  renaming another carries the walk on under the old name too (`--follow`). Each commit opens on
  that file (by its path or old path, else a file of the same name, else its first file).
- **Opening, header and page menu:** Review's (§5 "Review": Scopes, Header).
- **Switch Branch** (⇧⌘B, or the page menu of a branch's Review; `Review/SwitchBranch.tsx`): the Add
  palette's dialog (620px, top 96px; Esc or a click outside closes it) for this repo only, with
  the repo name in the hint and no checkboxes or footer. Groups: Worktrees, Active branches,
  Older · found by search, Remote Branches (the last two only while searching, at most 50 each).
  Meta: `<~worktree> · ↑N · N files · ● N uncommitted`, or the age; merged ones carry the
  "Merged" pill. `rev` itself is dimmed with a neutral pill "Current". A click, or ↵ on the row
  reached with ↑ / ↓, opens Review on that branch in place of this one (`replace`: Back still
  leads where it did).
- **List** (§5 "List column"): 360px, `bg.sidebar`, right border `border`, scrolls. Its right
  border is a drag handle (8px hit area, `col-resize`; a 2px accent line on hover, focus and
  drag); 280–640px, ←/→ by 16px when focused, double-click resets. The width is remembered
  on this machine (`localStorage`). Only while searching a label (section
  label style, padding 14px 16px 6px) `N matching commits` (`N+` while there are more); otherwise
  the list starts with its rows (the subtitle names the rev). Rows (padding 6px 8px 8px, gap 2):
  - **Changes** (VS Code's Changes; when `rev` is a local branch checked out in a worktree;
    never while searching): first, a header button across the list's full width (margin 0
    −8px, padding 4px 16px) that folds what is under it (per branch while the app runs;
    open by default): a chevron, "Changes" in the section label style but 600 `text.body`, its
    file count in a §5 section pill (`0` when the worktree is clean), a danger sm pill "commit
    failed" after a failed commit, and on the right mono 11 muted `<age>` (the newest
    uncommitted file's, as on Branches; left out when unknown), after `N conflicts · ` when
    some are unmerged. With uncommitted files it stands for Uncommitted too: ⌘ / ⇧-click takes
    it among several rows (tinted then), and a ⋮ closes the header (a 24px icon button,
    `more-vertical` 14, 12px from the edge, lit while its menu is open): it or a right-click
    opens Stash All Changes… / Discard All Changes…. Under it, whichever row is picked (tree layout), Uncommitted's files in two
    sections, Staged and Unstaged ("Sections" under "Commit form"); clicking one picks
    Uncommitted with that file (↑ / ↓ reach Uncommitted too). Its files can be picked with ⌘ /
    ⇧-click (while Uncommitted is picked) and discarded, staged or copied from their
    right-click menu (§15 "Discard", Hi8). Picking Uncommitted shows the commit form below.
  - **Commits** (with Changes): a header button as Changes' (but padding 10px 16px 4px, plus
    margin-top 6 and a top border `bg.hover`): chevron and "Commits". It folds every row under
    it (per branch while the app runs; ↑ / ↓ then skip them); folded, padding-bottom 10 and a
    bottom border `bg.hover` close it.
  - **Commit row** (`role="option"`, tooltip: the full message, subject and body): padding 7px 8px, radius 8, gap
    10; picked: `bg.hover`. A 24px avatar: the author's initials (first letters of the first two
    words, upper case), 10px/600 `text.strong` on `bg.avatar`; an author whose name contains
    `[bot]` gets "BOT" in `text.muted` on `bg.band` with a 1px dashed `border.strong`. Then 13px
    `text.strong` subject (ellipsis) with an outline sm pill "merge" for a merge commit and a
    neutral mono sm pill for the newest tag on it (annotated tags peeled; by an annotated tag's
    date or a lightweight one's ref file's, packed lightweight ones last by name; at most 120px,
    ellipsis; its native tooltip the name, and an annotated tag's message under it); with more
    tags a second pill's edge shows 4px behind it on the right (`border.strong`; GitHub Desktop's
    stack) and resting the pointer on it 300ms lists them all under it (mono 11, one per line,
    selectable, ten lines tall and scrolling past that; an annotated tag's message is its line's
    native tooltip; not a tooltip itself, since the row has its own; it stays open while the
    pointer is in it and closes 150ms after it leaves both) on the right of the line; line 2
    mono 11 muted `<author> · <age>` and, on the right, the short SHA in `accent.text` (not with
    "Hide SHA", §5 Settings › Appearance). Commits
    below the base line: subject `text.muted`, row opacity 0.7. With "Commit rows: One line"
    (§5 Settings › Appearance) the row is one line, padding 5px 8px: the short SHA (mono 11
    `accent.text`, a 7ch column, wider for a longer SHA; not while the list is under 340px, nor with
    "Hide SHA"), the subject and its pills, and on the right the age (mono 11
    muted; tooltip author · date); no avatar. Right-click on it (Hi10; a 240px menu): "Amend Commit…" (`pencil`; only on the branch's newest commit when it is checked out
    in a worktree; disabled while a commit runs or mid-operation), "Reword Commit…" (`edit`, below), "Undo Commit" (`undo`, below),
    "Reset to Commit…" (`history`, below), "Checkout Commit…" (`worktree`, below), "Revert Changes" (`revert`, below), "Create Branch from Commit…" (`branch`, below), "Create Tag…" (`tag`, below), "Push Tag" (`arrow-up`, below; only on a commit with a tag, in a repository with a remote), "Delete Tag…" (`trash`, below; only on a commit with a tag), "Cherry-Pick to" (`rebase`, a
    chevron; Hi11, below; left out when it has no target) and a divider, then "Copy SHA" (`copy`), "Copy Tags" (`copy`; "Copy Tag" for one; the names with spaces between; left out without a tag) and "Open Permalink" (`link`; the commit's page on the remote in the browser, as the header's SHA; only for a commit the branch's upstream has, on a GitHub, GitLab or Bitbucket remote). On one of several picked commits (below) the menu is theirs: "Squash N Commits…" (`rebase`; Hi13, below), and none opens when they cannot be squashed. The commit being amended carries an accent sm pill "amending" after its subject.
  - **Origin and base lines**: §5 "List column" (buttons that pick the rows above them).
  - The picked commit (or Uncommitted) lists its files under it: file rows as in Review (the
    file shown on `bg.hover`). Not with "Layout: Columns" (below).
  - Empty: "No commits"; while searching "No commits match “<query>”" with "Clear search"; a rev
    that does not resolve: `<rev> not found`.
  - **Stashes** (the stashes taken on `rev`, never while searching): Review's
    stash section (§15, "Stashes of this branch · N", rows without the repo), under the commits
    but pinned to the bottom of the list column (top border `bg.hover`, padding 2px 8px 8px, at
    most 40% of its height, scrolls on its own), since the commits keep loading as they scroll.
    Picking one lists its files under it and shows Review's stash pane (P2: message, Apply / Pop /
    Drop, meta line), then the file bar (`<short base> ↔ stash@{n}`) and the diff. ↑ / ↓ do not
    step into it; a dropped or popped stash leaves Uncommitted, else the newest commit, picked.
- **Files column** (with "Layout: Columns", §5 Settings › Appearance; the Review + History
  prototype's `columns`): the list is 300px by default and the picked row's files (a stash's
  too, or several rows' taken together) move to a column of their own between it and the diff:
  300px, `bg.main`, right border `border`, rows padding 6px 8px 16px, not indented. On top, once
  the files are in, a 32px header (padding 0 12px, `bg.sidebar`, bottom border `border`, mono 11
  muted): `N files`, `+a −d` on the right, which the pane's header then leaves out.
  Its right border is a drag handle as the list's (220–560px, remembered apart). Clicking the
  picked row again does not fold its files. The commit form moves to the bottom of this column.
- **Commit form** (§15 "Commit"): pinned to the bottom of the list
  column (the files column with "Layout: Columns"), under the stashes, while Uncommitted is picked. Padding 12, gap 8, top border `border`,
  `bg.sidebar`: a 32px `Input` "Summary (required)", a 56px description textarea (12px, no resize),
  and a full-width primary 32px button "Commit N files" (tooltip `Commit to <rev>`; disabled with
  no summary, nothing staged, merge conflicts, or a stage running, each saying why in the tooltip). ⌘↵ in either
  field commits. While the commit runs (hooks included) the form is locked and the button reads
  "Committing…" with a spinner. Each branch keeps its form (summary, description, amending)
  while the app runs: leaving History or picking another branch and coming back finds it as it
  was; a generated message fills the form of the branch it was asked on.
  - **Generate message**: a 24px `sparkles` (✦) icon button at the end of the summary field
    (tooltip `Generate commit message with <provider>`, the default: the topmost switched-on
    and installed provider in menu order) that fills the summary and description, which stay
    editable. It needs a staged file, or an amend. Right-click on it opens its menu (the switched-on providers in menu order;
    switched off or missing ones are not listed at all); picking one generates with it at
    once, leaving the default alone. With no provider to list it is hidden. While it runs
    the ✦ is a spinner, and a running toast opens the generation's output panel on click, so a slow
    provider can be watched (and stopped); a failure shows a failed toast and leaves the form
    alone.
  - **Sections** (Hi5; §15 "Stage"): the files in two sections, as git's index has
    them: "Staged" (HEAD ↔ index) and "Unstaged" (index ↔ working tree, untracked included). A
    file staged and changed again is in both; a conflicted one is in Unstaged only, against HEAD.
    Each section starts with a 26px row (padding-top 6, left as the file rows): 11px/500
    uppercase muted label with letter-spacing 0.06em, its mono `text.faint` count, and on the
    right a link button "Unstage all" / "Stage all" (when it has files). A file row ends in a
    20px button (1px `border.strong`, radius 6, `bg.elevated`, mono 12): "−" in Staged (tooltip
    `Unstage <file>`), "+" in Unstaged (`Stage <file>`), shown on the row's hover, on the row
    shown in the diff and on keyboard focus; off while a commit runs. The diff of a Staged row is
    HEAD ↔ index (file bar `HEAD ↔ index`), of an Unstaged one index ↔ working tree (`index ↔
    working tree`): a file staged and changed again shows only what changed since. A file shown
    that moves to the other section stays shown there.
  - **After it ends:** success empties the form and shows the toast “Committed to <rev>”. A failure
    (a hook exited non-zero, or git refused) keeps the message and the index, opens the output
    panel, and puts the pill on the Uncommitted row, until the next commit starts.
  - **Amend** (Hi10; GitHub Desktop's flow and texts): "Amend Commit…" on the newest
    commit. When that commit is on the remote already (the upstream has no commits to push), it
    first asks "Confirm Amend" (`AmendModal`, 560px, as Confirm Discard Changes:
    the warning icon, "Amend will require force push. Are you sure you want to amend?", "At the end of the amend flow, Gitgel
    will enable you to force push the branch to update the upstream branch. Force pushing will
    alter the history on the remote and potentially cause problems for others collaborating on
    this branch.", "Do not show this message again" (Settings › Prompts › "Amending pushed
    commits"), Cancel (focused) and primary "Amend"). Then the form is in amend mode: the
    summary and description are the commit's (the text there before is kept aside), Uncommitted
    is picked when there is one, and the form stays whatever row is picked. Above the button a
    `border.strong` rule with a 16px "i" in `accent.text` in its middle, then centred 12px muted
    "Your changes will modify your **most recent commit**. <u>Stop amending</u> to make these
    changes as a new commit." (bold `text.strong`; the link `accent.text`, underlined). Stop
    amending puts the earlier text back. The button reads "Amend Last Commit" (tooltip `Amend
    <sha> on <rev>`; "Amending…" while it runs) and needs a summary but nothing staged: what is
    staged goes into the commit, nothing staged changes only the message. Success empties the form and ends
    amend mode (toast “Amended the last commit of <rev>”); a commit on the remote leaves the
    branch diverged, so the diverged banner offers Force Push. If the branch gets a new commit
    meanwhile, amend mode ends by itself.
  - **Undo Commit** (Hi10; GitHub Desktop's Undo): only on the branch's newest commit
    when it is checked out in a worktree, has one parent and is not on the remote yet (the
    upstream has commits to push, or there is none), and no commit, amend of it or operation is
    in progress; left out otherwise. Runs `git reset -q --soft "$GITGEL_PARENT"` in the worktree
    as a git action (script id `git:undo-commit`, name "Undo Commit", `undo` icon, toast
    “Undoing commit…”, then “Undid commit <sha>”): the commit goes, its changes stay staged, so
    Uncommitted lists them under Staged. When the form is empty, the commit's summary and description
    come back into it. Refused before running: HEAD is another commit by then, a root or merge
    commit, a commit on the remote, an operation in progress, another git action in the repository.
  - **Reset to Commit** (GitHub Desktop's Reset to Commit…; `ResetModal`): on a commit under
    the branch's newest one when `rev` is checked out in a worktree and no commit, amend or
    operation is in progress; left out otherwise. It asks first: "Confirm Reset to Commit"
    (`ConfirmModal`, 460px; the box names `<repo> / <branch>` with the `branch` icon and `<sha>
    <subject>` with the `history` icon), the note `N commits leave the branch.` (not while
    searching) and, when one of them is under the upstream line, `Some are on the remote: the
    branch will need a force push.`, a `Checkbox` "Discard their changes" (off; "Discard their
    changes and N uncommitted changes" when the worktree has some), Cancel (focused) and danger
    "Reset". Runs `git reset -q --soft "$GITGEL_COMMIT"` in the worktree as a git action (script
    id `git:reset`, name "Reset to <sha>", `undo` icon, toast “Resetting to <sha>…”, then “Reset
    <rev> to <sha>”): the commits above it go and their changes stay staged, as Undo Commit's
    (GitHub Desktop keeps them unstaged). With the option, `--hard`: their changes and the
    uncommitted ones go too (untracked files stay). Refused before running: HEAD is no longer
    the commit the list showed as newest, the commit is HEAD or not under it, an operation in
    progress, another git action in the repository. Pushed commits leave the branch diverged, so
    the diverged banner offers Force Push.
  - **Checkout Commit** (GitHub Desktop's Checkout Commit): on any commit, whether `rev` is
    checked out or not. Opens Checkout Branch's dialog (§15 "Checkout branch") for the commit:
    title "Checkout Commit", sub `<repo> / <sha>`, the same list (the repository folder, New
    worktree with the folder `<repo>-worktrees/<sha>`, the linked worktrees; "Bring to <sha>" /
    "Stash" for a picked one with uncommitted changes) and the same checks
    (`check_checkout_commit`; the commit must be one the repository has: "<sha> cannot be
    checked out"). Run (`git_checkout_commit`, script id `git:checkout-commit`, name "Checkout
    <sha>", `branch` icon, toast “Checking out <sha>…”, then “Checked out <sha>”), in the
    repository folder: an existing worktree `git -C "$GITGEL_FOLDER" switch --detach
    "$GITGEL_COMMIT"` (after `stash push --include-untracked --message "Before switching to
    <sha>"` with Stash), a new one `git worktree add --detach "$GITGEL_FOLDER"
    "$GITGEL_COMMIT"`. The folder is then a detached entry on Branches.
  - **Revert Changes** (GitHub Desktop's Revert Changes in Commit, shortened): on any commit
    when `rev` is checked out in a worktree and no commit, amend of it or operation is in
    progress; left out otherwise. Runs `git revert --no-edit "$GITGEL_COMMIT"` (`-m 1` for a merge
    commit) in the worktree as a git action (script id `git:revert`, name "Revert <sha>", `undo`
    icon, toast “Reverting <sha>…”, then “Reverted <sha> on <rev>”): a new commit that undoes it.
    Refused before running: the branch no longer has the commit, an operation in progress,
    another git action in the repository. On conflicts git stops, the toast fails with git's last
    line, and the entry shows the revert in progress (§15 "Operations in progress").
  - **Create Branch from Commit** (GitHub Desktop's): on any commit, whether `rev` is checked
    out or not. Opens New Branch's form (§15 "New branch", `NewBranchForm`) at the pointer with
    the commit as its base: "Base" shows the short SHA (`history` icon, mono) and is not a
    picker; the name, Check out, the checks and the run are New Branch's (`GITGEL_BASE` is the
    commit). No base is stored for the branch.
  - **Create Tag** (GitHub Desktop's Create Tag…; `TagModal`): on any commit, whether `rev` is
    checked out or not. It opens "Create a Tag" (480px; sub `<repo> / <sha>` mono): a 36px mono
    `Input` "Name", a 3-row textarea "Message (optional)", Cancel and primary "Create Tag" (↵ in
    the name, ⌘↵ anywhere). The name is checked 150 ms after the last key (`check_new_tag`): one
    git does not take for a tag (or starting with `-`, or `HEAD`) shows 12px `danger.text` "Not a
    valid tag name", one a tag already has "<name> already exists"; the field is invalid and the
    button off meanwhile. Runs `git tag "$GITGEL_TAG" "$GITGEL_COMMIT"` (a lightweight tag), with a
    message `git tag -a -m "$GITGEL_MESSAGE" …` (an annotated one), in the repository folder as a
    git action (script id `git:create-tag`, name "Create Tag <name>", `tag` icon, toast “Creating
    tag <name>…”, then “Created tag <name> on <sha>”); the commit row then gets its pill. The tag
    stays local: tags are not pushed with the branch. With a remote (Delete Tag's,
    `get_tag_remote`) a `Checkbox` "Push to <remote>" (off) sits under the message; checked, the
    tag then goes to the remote as Push Tag's below, in the same run, and the toast says “Created
    and pushed tag <name>”; a failed push keeps the local tag Refused before
    running: a bad or taken name, a commit the repository does not have, another git action in
    the repository.
  - **Push Tag**: on a commit with a tag, when the repository has a remote
    (`origin`, else the only one; `get_tag_remote`). With several tags the item has a chevron and
    opens Delete Tag's picker. No dialog: it runs `git push "$GITGEL_REMOTE"
    "$GITGEL_REMOTE_REF"` (`refs/tags/<name>`) in the repository folder as a git action (script
    id `git:push-tag`, name "Push Tag <name>", `arrow-up` icon, toast “Pushing tag <name>…”, then
    “Pushed tag <name> to <remote>”), after §15 "SSH passphrase"'s `ssh-add` as a sync. Whether
    the remote has the tag is not known without asking it, so the item is there for every tag; a
    tag the remote already has on the same commit ends "up to date", a success. The remote's own
    tag of that name on another commit refuses the push: the run fails and its output panel says
    why, as a sync's (§15 "Sync" Failures); there is no force push of a tag (delete it and create
    it again). Refused before running: the tag is gone already, no remote, another git action in
    the repository.
  - **Delete Tag** (`DeleteTagModal`): on a commit with a tag. With several tags the item has a
    chevron and opens a 220px picker beside it, as Cherry-Pick to: one item per tag (`tag` icon,
    the name, newest first). It asks first: "Confirm Delete Tag" (`ConfirmModal`, 460px; the box
    names `<repo> / <tag>` with the `tag` icon), with a remote (`origin`, else the only one;
    `get_tag_remote`) a `Checkbox` "Also delete from <remote>" (off), Cancel (focused) and danger
    "Delete Tag". Runs `git tag -d "$GITGEL_TAG"` in the repository folder as a git action
    (script id `git:delete-tag`, name "Delete Tag <name>", `trash` icon, toast “Deleting tag
    <name>…”, then “Deleted tag <name>”). With the option the tag goes on the remote first, when
    the remote has it: `git ls-remote --exit-code` asks (status 2, not there, is fine), then `git
    push "$GITGEL_REMOTE" --delete "$GITGEL_REMOTE_REF"`; a failure there stops the run and keeps
    the local tag. That form is one `/bin/sh -c '…'` of fixed text, so the user's shell reads only
    a quoted string. Without the option a tag that was pushed stays on the remote and comes back
    with the next fetch (GitHub Desktop disables the item for those instead). Refused before
    running: the tag is gone already, no remote for the option, another git action in the
    repository.
  - **Cherry-Pick to** (Hi11; `CherryPickMenu`): opens a 280px picker beside the item
    on hover or click (→ from the keyboard, ← back), like Apply to (P5): one item per
    checked-out entry of the repository but the one History shows (scan
    order; one with an operation in progress is left out): `branch` icon, the branch (short SHA
    when detached) and under it the folder (`~/…`), nothing else; each on one line, ending in
    "…" when long. A pick
    runs `git cherry-pick "$GITGEL_COMMIT"` (`-m 1` for a merge commit) in that folder as a git
    action (script id `git:cherry-pick`, name "Cherry-Pick <sha>", toast “Cherry-picking
    <sha>…”, then “Cherry-picked <sha> onto <branch>”). Refused before running: another git action
    in the repository, an operation in progress there, a commit the repository does not have. On
    conflicts git stops, the toast fails with git's last line, and the entry shows the
    cherry-pick in progress (§15 "Operations in progress": pill, Continue / Abort).
  - **Squash** (Hi13; `SquashModal`): only for several consecutive commits of a branch
    checked out in a worktree (pushed ones and ones in the base too), the oldest not the
    branch's first commit, Uncommitted not picked, no commit or operation in progress. It opens "Squash Commits"
    (560px; sub `<repo> / <branch>` mono): a 36px `Input` "Summary (required)" filled with the
    oldest commit's subject, a 6-row description with its body and the newer commits' messages
    (oldest first, blank lines between), when a commit is below the upstream line a 12px
    `warning` note "Some of these commits are on the remote: the branch will need a force push.";
    the summary has the commit form's ✦ (Generate message, same provider, menu and toast), which
    fills both fields from the commits' changes as one;
    Cancel and primary "Squash" (⌘↵; disabled with no summary). Squash runs `git commit-tree`
    with the newest commit's tree on the oldest one's parent (the oldest one's author and date),
    then `git reset -q --soft` onto it, or `git rebase -q --autostash --rebase-merges --onto <it>
    <newest>` when newer commits sit above; the index and the working tree stay as they were. A
    git action (script id `git:squash`, name "Squash N Commits", toast “Squashing N commits…”,
    then “Squashed N commits on <rev>”). Refused before running: the commits are not each the
    first parent of the one before, the branch no longer has them, an operation in progress,
    another git action in the repository. Pushed commits leave the branch diverged, so the
    diverged banner offers Force Push.
  - **Reword** (not in GitHub Desktop, which only amends the newest commit; `SquashModal` with `reword`): on a commit with
    one parent under the branch's newest one (Amend rewords that one) when `rev` is checked out in a worktree and no commit, amend of it or operation
    is in progress; left out otherwise. Opens "Reword Commit" (Squash's dialog; sub `<repo> /
    <sha>` mono): the summary and description filled with the commit's, the ✦ (for that
    commit's changes), under the upstream line the note "This commit is on the remote: the
    branch will need a force push.", Cancel and primary "Reword" (⌘↵). Runs as a squash of that
    one commit (`git_reword`): `git commit-tree` with its tree, parent, author and date and the
    new message, then `git reset -q --soft` onto it, or `git rebase -q --autostash
    --rebase-merges --onto <it> <sha>` when commits sit above; the index and the working tree
    stay. A git action (script id `git:reword`, name "Reword <sha>", `pencil` icon, toast
    “Rewording <sha>…”, then “Reworded <sha> on <rev>”). Refused as Squash, and for a merge
    commit or the branch's first one. Unlike Amend it runs no hooks and takes nothing staged.
  - **Reorder** (GitHub Desktop's drag to reorder; `reorder.ts`): a commit row dragged to
    another place. Only among the branch's own one-parent commits, from the newest down to the
    first merge commit or commit under the base line, when `rev` is checked out in a worktree,
    not while searching, and no commit, amend or operation is in progress. A press becomes a
    drag after 6px (pointer events, as Settings › Scripts' rows): the row dims to 0.5, the
    cursor is `grabbing`, and a 2px `accent` line across the list marks where it lands (above
    the first row, else under the row before it); release moves it, Esc cancels, and the click
    that ends a drag picks nothing. A moved commit under the upstream line asks first: "Confirm
    Reorder Commits" (`ConfirmModal`, 460px; `<repo> / <branch>`, Squash's force-push note,
    Cancel focused, primary "Reorder"). Runs `git rebase -q -i --autostash "$GITGEL_PARENT"`
    (the parent of the lowest commit that changes place) in the worktree as a git action
    (`git_reorder`, script id `git:reorder`, name "Reorder Commits", `rebase` icon, toast
    “Reordering commits…”, then “Reordered commits on <rev>”); the todo is one `pick` per commit
    from there up, oldest first, in `GITGEL_TODO`, written to git's todo file by a fixed
    `GIT_SEQUENCE_EDITOR` (`/bin/sh -c 'printf "%s\n" "$GITGEL_TODO" > "$1"' --`). Refused
    before running: the commits sent are not exactly HEAD's newest ones (the branch moved), a
    merge or the branch's first commit among them, an operation in progress, another git action
    in the repository. On conflicts git stops and the entry shows the rebase in progress (§15
    "Operations in progress").
- **Several rows** (Hi12; GitHub Desktop's multi-commit diff): ⌘-click adds a row to
  the picked one or takes it out, ⇧-click takes the range from the last row clicked, ⇧↑ / ⇧↓ in
  the list move the range's far end; Uncommitted can be one of them, the stashes cannot. The
  picked rows are tinted (`rgba(accent, 0.18)`, as Hi8's picked files) and the files are listed
  under the oldest one. A plain click, ↑ / ↓ or Esc goes back to one row. The pane shows them
  taken together: the oldest one's first parent ↔ the newest one, or ↔ the working tree with
  Uncommitted (`get_range_changes`, untracked files included). Its header: "N commits selected"
  ("Uncommitted changes and N commits"), then one line per row (mono 12 `accent.text` short SHA,
  an 8px `accent.text` dot for Uncommitted; 13px `text.body` subject, ellipsis; the list scrolls
  past 104px), then the meta `<parent>..<newest> · N files +a −d` (without the span for the
  working tree); the file bar's compare label `<parent> ↔ <newest>` (`↔ working tree`). Rows with
  others between them have no single diff: the pane says "Pick consecutive commits to see their
  diff". No commit form while several rows are picked (an amend keeps it).
- **Picking:** on opening, Uncommitted when there is one, else the newest commit (its first file). ↑ / ↓ in the list and ⌥⇧↑ / ⌥⇧↓
  anywhere (newer / older; past the loaded end it loads more) step through the rows,
  Uncommitted included. Clicking the picked row again folds its file list, and opens it again;
  picking another row opens its files. A row brought into view (stepping, or rows above it
  folding) keeps 8px, the list's side padding, above or below it. After a refresh the picked
  commit stays when it is still listed, else Uncommitted or the newest is picked. Search picks the
  first match.
- **Pane** : a commit header (padding 14px 18px, bottom border `border`, gap 8):
  15px/600 `text.strong` subject (selectable) with its tags on the right as on its row (the newest one's pill, stacked when there are more, the list on hover); the body (13px, line-height 1.5, `text.muted`, `white-space:
  pre-wrap`, max-width 720px; left out when empty; selectable); mono 11 muted meta (selectable): an 18px avatar, the author
  (`text.body`), `·` the committer time (`today 11:42`, `yesterday 11:42`, `Oct 2, 11:42`, `Oct 2,
  2025`), `·` the short SHA (selectable; `accent.text` and a click opens the commit on the remote when the repo
  has one (GitHub, GitLab, Bitbucket, Gitea-style) and the branch's upstream has the commit, tooltip "Open remote";
  otherwise the meta line's colour) with a copy icon beside it (tooltip "Copy full SHA",
  copies the full SHA; ✓ and "Copied" for 1.5 s); a hand selection across the header copies as one line (line breaks from the
  layout, and the body's within a wider selection, are collapsed to spaces, `·` to `-`, the relative time to `y/m/d h:i:s`), `·`
  `N files`, `+a` (`success`), `−d` (`danger`). For Uncommitted: "Uncommitted changes", meta
  `N files +a −d` (the worktree is in the subtitle). Then Review's file bar (compare label `<parent> ↔ <sha>` or `HEAD
  ↔ working tree`, whitespace chip, view menu, change navigation over the picked row's files) and
  the diff, with Review's view settings and ⌥V / ⌥C / ⌥W / ⌥B / ⌥↑ / ⌥↓.
- **Refresh:** the page is fetched again when the repo is updated (`repo-updated`), keeping the
  loaded length; the Uncommitted row follows the scan.

