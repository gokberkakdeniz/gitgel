# Gitgel — tasks

Work items for Gitgel, oldest first. The spec they build on is `docs/SPEC.md`; the visual
reference is `design/screens/*.dc.html`.

---

## How tasks work

The file has three parts: **Done** (one line per finished task, by phase), **Done on request**
(one line per piece of work asked for in chat, by topic) and **Open** (the full task blocks,
oldest first). New tasks are always added at the very end, so the to-do list is at the bottom.

### Writing a task (design chat)

1. Update `docs/SPEC.md` first: describe the new behaviour in the sections it belongs to and mark
   it `(planned, Tn.m)` (see SPEC §0 "Keeping this file current"). Update the `.dc.html` screens
   the same way.
2. Append the task at the **end of this file**, under "Open" (replacing "No open tasks." if it
   is there), in the form below. Never insert above existing tasks, and never edit the Done
   list. A new phase starts with a `### Phase <n> — <title>` heading; follow-ups to the current
   phase continue its numbering.
3. Keep the task short: point to the SPEC sections and screen lines instead of copying them. Put
   in the steps only what the spec does not say (order of work, traps, files to touch,
   migrations).
4. End each phase (or group of tasks worth reviewing together) with a ✋ checkpoint task.

```
#### T<phase>.<n> <title>
- **Depends on:** T…
- **Why:** … (user request / feedback, date)
- **Spec:** SPEC §… "…"
- **Reference:** `<screen>.dc.html` lines …
- **Files:** …
- **Steps:**
  1. …
- **Acceptance:** …
```

### Doing a task (implementing agent)

- Take the first task under "Open"; check that its dependencies are in the Done list.
- Build it to match SPEC and the screens. When finished and the acceptance criteria hold:
  - delete the task's block from "Open" (and its phase heading once the phase has no tasks
    left there; if nothing is left, write "No open tasks.");
  - add one line for it at the end of its phase in "Done":
    `- [x] T<phase>.<n> <title> — YYYY-MM-DD`, with `  - note: …` under it only if something
    is worth remembering (a deviation, a user decision); start the phase heading there if it is
    the phase's first finished task;
  - remove the task's `(planned, Tn.m)` markers from `docs/SPEC.md`;
  - touch nothing else in either file unless the result differs from the spec (then correct the
    spec text and mention it at the checkpoint), or a new file or folder was added (one line in
    SPEC §3).
- Left half-done: keep the block and add `- **Note:** …` at its top saying where it stopped.
- A ✋ checkpoint: stop, leave the app running (`pnpm tauri dev`), tell the user what to check and
  how, and wait. Move it to Done only after the user approves.
- Work the user asks for directly in chat (not as a task) gets a line only if it is worth
  remembering: a feature, a behaviour change, a new script or workflow, a notable fix — not
  small tweaks. Add it at the end of its topic under "Done on request" (start a new
  `### <topic>` there only if none fits): `- [x] <what> — YYYY-MM-DD`. If it changed behaviour,
  update SPEC too.

---

## Done

One line per finished task, in the order they were done; its details were removed when it was
done (they live in git history, and the behaviour in `docs/SPEC.md`). Work asked for in chat
rather than as a task is under "Done on request".

### Phase 0 — Environment and skeleton
- [x] T0.1 Check prerequisites — 2026-09-26
- [x] T0.2 Tauri 2 + React + TS + Vite skeleton — 2026-09-26
- [x] T0.3 Dependencies and pinned versions — 2026-09-26
- [x] T0.4 Folder layout and template cleanup — 2026-09-26
- [x] T0.5 Fonts, colour tokens, global CSS — 2026-09-26
- [x] T0.6 Window, title bar and permissions — 2026-09-26
- [x] T0.7 Test fixture repositories — 2026-09-26
- [x] T0.8 ✋ Checkpoint — phase 0 — 2026-09-26

### Phase 1 — Git layer, config, adding repositories
- [x] T1.1 Rust module skeleton, error type, AppState — 2026-09-26
- [x] T1.2 git2 boundary: write bans and test repo helper — 2026-09-26
- [x] T1.3 Repository pool — 2026-09-26
- [x] T1.4 Config file — 2026-09-26
- [x] T1.5 Frontend groundwork: types, IPC, stores, event bridge, useInvoke, router — 2026-09-26
- [x] T1.6 Base UI components and icons — 2026-09-26
- [x] T1.7 Sidebar and app shell — 2026-09-26
- [x] T1.8 Folder inspection and default base (backend) — 2026-09-26
- [x] T1.9 First run: empty state, folder picker, drag and drop, sheet — 2026-09-26
- [x] T1.10 ✋ Checkpoint — phase 1 — 2026-09-26

### Phase 2 — Branch and worktree discovery, Branches screen
- [x] T2.1 Diff → FileChange conversion — 2026-09-26
- [x] T2.2 Repo scan: branches, worktrees, base resolution — 2026-09-26
  - note: the base branch is compared with its upstream (user decision 2026-09-26).
- [x] T2.3 Entry summary: ahead, files, merged, state — 2026-09-26
- [x] T2.4 Uncommitted changes — 2026-09-26
- [x] T2.5 Cache and parallel scan — 2026-09-26
- [x] T2.6 Scan commands and stored result — 2026-09-26
- [x] T2.7 Branches screen — 2026-09-26
  - note: word-based filter (user decision 2026-09-26).
- [x] T2.8 File watching and targeted recompute (backend) — 2026-09-26
- [x] T2.9 Frontend: live updates, focus and refresh button — 2026-09-26
- [x] T2.10 ✋ Checkpoint — phase 2 — 2026-09-26

### Phase 3 — Committed diff (Review + Monaco)
- [x] T3.1 Monaco setup and theme — 2026-09-26
- [x] T3.2 Review data (committed) — backend — 2026-09-26
- [x] T3.3 Reading file contents — backend — 2026-09-26
- [x] T3.4 Review screen skeleton and file list — 2026-09-26
- [x] T3.5 Diff view — 2026-09-26
- [x] T3.6 Navigation: Branches → Review — 2026-09-26
- [x] T3.7 ✋ Checkpoint — phase 3 — 2026-09-26

### Phase 4 — Uncommitted layer and mode toggle
- [x] T4.1 Uncommitted and All file lists — backend — 2026-09-26
- [x] T4.2 Reading from the working tree — 2026-09-26
- [x] T4.3 Mode toggle, banner and labels — frontend — 2026-09-26
- [x] T4.4 ✋ Checkpoint — phase 4 — 2026-09-26

### Phase 5 — Projects and Add palette
- [x] T5.0 Adding repositories later: sidebar footer and drop on every screen — 2026-09-26
- [x] T5.1 Project commands — backend — 2026-09-26
- [x] T5.2 Project view data — backend — 2026-09-26
- [x] T5.3 Sidebar project list — 2026-09-26
- [x] T5.4 Project screen — 2026-09-26
  - note: repo name links go to that repo's band on Branches (user decision 2026-09-26).
- [x] T5.5 Rename and delete — 2026-09-26
  - note: F2 renames (user decision 2026-09-26).
- [x] T5.6 Flow C: empty project (New project) — 2026-09-26
  - note: ⌘N from every screen (user decision 2026-09-26).
- [x] T5.7 Flow B: adding a row to a project — 2026-09-26
- [x] T5.8 Flow H: multi-select and selection bar — 2026-09-26
- [x] T5.9 Add palette (⌘K) — 2026-09-26
  - note: Space/↵ rules (user decision 2026-09-26).
- [x] T5.10 Project-wide review — 2026-09-26
- [x] T5.11 ✋ Checkpoint — phase 5 — 2026-09-26

### Phase 6 — Base management and stacked branches
- [x] T6.1 Base options and saving — backend — 2026-09-26
- [x] T6.2 Stacked detection — backend — 2026-09-26
- [x] T6.3 Base menu — frontend — 2026-09-26
  - note: ⌘R opens the project review and never reloads the webview (user decision 2026-09-26).
- [x] T6.4 ✋ Checkpoint — phase 6 — 2026-09-26

### Phase 7 — State labels and broken entries
- [x] T7.0 Branches: all active branches, Projects column, "Not in a project" filter — 2026-09-26
- [x] T7.1 lastKnownTip tracking — 2026-09-26
- [x] T7.2 Full entry menu — 2026-09-26
- [x] T7.3 Broken entry display and redirects — 2026-09-26
- [x] T7.4 Error label and logging — 2026-09-26
- [x] T7.5 ✋ Checkpoint — phase 7 — 2026-09-26

### Phase 8 — Settings, polish, build
- [x] T8.1 Settings: Repositories — 2026-09-26
- [x] T8.2 Settings: Behaviour — 2026-09-26
- [x] T8.3 Keyboard shortcuts and focus — 2026-09-26
  - note: ⌘[ / ⌘] match physical keys; ⌘← / ⌘→ too (user decision 2026-09-26).
- [x] T8.4 Performance check — 2026-09-26
- [x] T8.5 Read-only audit — 2026-09-26
- [x] T8.6 Visual QA — 2026-09-26
- [x] T8.7 Production build and README — 2026-09-26
  - note: on first launch macOS asked for ~/Desktop access; the first scan waited for it.
- [x] T8.8 ✋ Final checkpoint — 2026-09-26

### Phase 9 — Later additions
- [x] T9.1 Review: jump between changes (flow D4) — 2026-09-26
- [x] T9.2 ✋ Checkpoint — phase 9
- [x] T9.3 Review: Split / Unified and Ignore whitespace (flows D5–D6) — 2026-09-27
- [x] T9.4 Settings: Keyboard shortcuts section and ⌘, — 2026-09-27
  - note: no "Select several rows" row; the app has no ⌘/⇧-click multi-select.
- [x] T9.5 ✋ Checkpoint — T9.3–T9.4
- [x] T9.6 Review: one commit's changes (flow D7) — 2026-09-27
- [x] T9.7 ✋ Checkpoint — T9.6

### Phase 10 — Light theme
- [x] T10.1 Light theme and Settings › Appearance — 2026-09-27
- [x] T10.2 ✋ Checkpoint — phase 10 — 2026-09-27

### Phase 11 — Review file filter
- [x] T11.1 Review: filter the file list — 2026-09-27
- [x] T11.2 ✋ Checkpoint — phase 11 — 2026-09-27

### Phase 12 — Review context
- [x] T12.1 Review: changes only / whole file and lines around changes — 2026-09-28
  - note: Monaco reopened every fold after a file switch (the wrapper's setValue drops the markers
    it keeps fold state in); folding is reset after each diff and each Context change. Sticky
    scroll is off (Monaco turns it on when nothing is folded).
- [x] T12.2 ✋ Checkpoint — phase 12 — 2026-09-28

### Phase 13 — Base: local vs origin
- [x] T13.1 Base: automatic nearest default (local vs origin), remote branches in the base menu — 2026-09-28
  - note: the unrelated case lives in its own fixture repo (`base-unrelated`): it rewrites
    `origin/master`, which the other three cases need.
  - note: after review (user decisions 2026-09-28): the base menu marks the base in use with one
    check in every section, with an Automatic row instead of the `auto` / `current` pills and the
    "Use automatic default" button; the base branch with an unrelated upstream shows its working
    tree; a branch with a stored base stays listed; a branch review keeps its one group visible.
- [x] T13.2 ✋ Checkpoint — phase 13 — 2026-09-28

### Phase 14 — Open elsewhere
- [x] T14.1 Project entry menu: Open in Finder and installed apps — 2026-09-28
  - note: a detached entry whose worktree is gone (`branch_deleted`) gets no open items; menus
    now move with ↑/↓ (shared `Menu`).
- [x] T14.2 Branches: row menu — 2026-09-28
- [x] T14.3 ✋ Checkpoint — phase 14 — 2026-09-28
  - note: user feedback: icons on the menu items (real app icons, grayscale; user decision) and a
    default terminal setting → T14.4–T14.5. Branches not checked out keep only "Copy branch
    name" (opening the repo folder would show another branch's files).
- [x] T14.4 Menu item icons — 2026-09-28
  - note: Finder is now an `OpenApp` (`finder`) and `open_folder` takes a required app id.
- [x] T14.5 Settings: default terminal — 2026-09-28
  - note: Ghostty and Warp are no longer listed on their own; they work as Other. Other runs no
    command: it names an app (opened with `open -a`), as `std::process::Command` is banned.
- [x] T14.6 ✋ Checkpoint — T14.4–T14.5 — 2026-09-28
  - note: user feedback: Other runs a command (`%` = folder), the terminal choice becomes a
    dropdown with an automatic default, open items always show (disabled, with a note) → T14.7–T14.8.
- [x] T14.7 Terminal: dropdown, Automatic, Other command — 2026-09-28
  - note: after review (user decisions 2026-09-28): terminals that are not installed cannot be
    picked in the dropdown (`get_terminal_options`); at launch a chosen terminal that is not
    installed falls back to Automatic.
- [x] T14.8 Menus: open items always listed, with a note — 2026-09-28
  - note: after review (user decision 2026-09-28): a branch that is not checked out keeps its
    buttons enabled and opens the repository folder, with a note saying so (reverses the T14.6
    decision to show only "Copy branch name").
- [x] T14.9 ✋ Checkpoint — T14.7–T14.8 — 2026-09-28

### Phase 15 — Branches: compact rows
- [x] T15.1 Branches: Diff column (ahead / files / uncommitted) and checked-out icon — 2026-09-29
  - note: user decisions 2026-09-29: the column is "Diff" (tooltip Ahead / Files / Uncommitted);
    ahead shows `↑N` and `↓N` when behind the base (new `EntrySummary.behind`, from the same
    `graph_ahead_behind` call). Ahead/behind against the upstream (force-push case) is not shown.
- [x] T15.2 ✋ Checkpoint — phase 15 — 2026-09-29

### Phase 16 — Shared components
- [x] T16.1 Shared components from the design — 2026-10-04
  - note: `Select` is the native form only; the listbox trigger (script inputs) comes with the
    Scripts work. Settings' Remove repository dialog keeps the Delete project layout (title, text,
    actions), not `ModalHeader` / `ModalFooter`.
- [x] T16.2 ✋ Checkpoint — phase 16 — 2026-10-04

### Phase 17 — Scripts
- [x] T17.1 Script config, Settings › Scripts, import and export — 2026-10-04
  - note: "+ New script" and ✎ are disabled until the editor (T17.2). Reorder is a pointer drag on
    the handle (HTML5 drag and drop is not used), and ↑ / ↓ on the focused handle.
- [x] T17.2 Script editor and Show when — 2026-10-04
  - note: CEL via `@marcbachmann/cel-js` 8.0.0 (no dependencies). Input conditions see
    `inputs.<id in lower case>`. "Try on <branch>" is disabled until T17.3/T17.4.
- [x] T17.3 Running scripts (backend) — 2026-10-04
  - note: `scripts.rs` became `scripts/mod.rs` + `scripts/run.rs`. `run_script` takes a
    `context` (base, project) besides the entry. The ⌘Q / window close guard is not tried by hand
    yet (T17.5).
- [x] T17.4 Scripts in the branch menus and the run toast — 2026-10-04
  - note: until T17.6 a script with inputs runs with the defaults of its shown inputs, and
    "Ask before running" has no dialog yet; "Show output" is hidden until T17.7. A repo that is
    missing disables every script.
- [x] T17.5 ✋ Checkpoint — scripts run — 2026-10-04
  - note: user feedback: a quick script stayed on the running toast (its end arrived before the
    start was answered; fixed); the output panel was missed, so T17.7 is done before T17.6 (user
    decision 2026-10-04).
- [x] T17.7 Output panel — 2026-10-04
  - note: done before T17.6 (user decision). `@xterm/xterm` 6.0.0 + `@xterm/addon-fit` 0.11.0; a
    panel script opens its panel as it starts; new `resize_script` and chunk offsets
    (`end` / `bufferedEnd`).
- [x] T17.6 Run dialog: inputs and Ask before running — 2026-10-04
  - note: the backend saves the last input values on Run (`scriptInputValues`). ⌘↵ is listed in
    Settings › Shortcuts under Lists and dialogs.
- [x] T17.8 ✋ Checkpoint — phase 17 — 2026-10-04
  - note: user feedback: Select options could not take a new line (fixed); Save now needs a Show in
    menu; turning a script off became T17.9.
- [x] T17.9 Turn a script off — 2026-10-04
  - note: `disabled` is always written (no `skip_serializing_if`), so the frontend type stays a
    plain boolean; a missing field still loads as on. The menu filter is `menuScripts` in
    `src/scripts/when.ts`.
- [x] T17.10 ✋ Checkpoint — turning scripts off, one run mode — 2026-10-04

### Phase 18 — Shared List
- [x] T18.1 `List` component and the Pill `outline` tone — 2026-10-04
  - note: the variants are checked on a dev-only page (`pnpm dev`, `/#list` or `/#list-light`;
    `src/components/List.story.tsx`). `ListItem` takes a `key` and `rowProps` for its `<li>`
    (`data-reorder`), `List` a `listRef` and `ordered`, so T18.2 can keep `useReorder`; the grip
    is the scripts' `DragHandle`. Button and IconButton gained a 24px size for compact rows.
- [x] T18.2 Settings lists use `List` — 2026-10-04
  - note: Locate…'s error ("Not a git repository", …) is a failed toast with the picked folder,
    not a line under the row (user decision 2026-10-04). Rows now take `bg.hover` on hover like
    every `List` row (Repositories and Scripts did not before).
- [x] T18.3 ✋ Checkpoint — phase 18 — 2026-10-04

### Phase 19 — Stashes
- [x] T19.1 Stashes: list and review (read-only) — 2026-10-04
  - note: user decision 2026-10-04: the read-only part first; the actions come disabled in
    T19.3, what they do in T19.4. Canvas W3 moved to the Flow page as flow P (P1–P4); P3 (stash review from Branches) is new.
    Stashes show only under a Branches band that has rows; the Review list hides them while the
    file filter has text. The fixtures gained three stashes.
- [x] T19.2 ✋ Checkpoint — stashes (read-only) — 2026-10-04
  - note: approved with the request to do T19.3.
- [x] T19.3 Stash actions, disabled — 2026-10-04
  - note: `MenuItem` gained a `title` (tooltip) for the disabled items.
- [x] T19.4 Writing stashes: what Stash…, Apply, Pop and Drop do — 2026-10-04
  - note: user decision 2026-10-04: git2 still only reads; every write is a git action, the
    user's `git` CLI with a fixed command run on the scripts' runner (login shell, pty, toast,
    output panel, rescan), in `src-tauri/src/scripts/git.rs`. New boards P5 (worktree picker)
    and P6 (Drop confirmation).

### Phase 20 — History
- [x] T20.1 History backend: pages, search, refs — 2026-10-04
- [x] T20.2 History screen — 2026-10-04
  - note: `Review/parts.tsx` holds what Review and History share (`useDiffView` for the view
    settings and ⌥V / ⌥C / ⌥W). The picked commit's files use Review's `FileRow` (`bg.hover`),
    not the canvas's accent outline. The search covers paths by a tree diff per commit, only
    for commits whose text did not match.
- [x] T20.3 Base branch always listed — 2026-10-04
  - note: the base branch's worktree is now refreshed in place by the watcher (it no longer
    asks for a rescan). A base branch already in a project shows History instead of its
    projects chip.
- [x] T20.4 ✋ Checkpoint — phase 20 — 2026-10-04
  - note: user feedback: the list label was cut off once the list scrolled (fixed).

### Phase 21 — Release notes
- [x] T21.1 `CHANGELOG.md` and release notes in `pnpm release` — 2026-10-06
  - note: the changelog also has 0.1.16, released before this task.
- [x] T21.2 Design: release notes in Software Update, What's New window — 2026-10-06
  - note: U1's Available and Downloading cards show notes (440px); U2 What's New is a new
    board (`FlowU2`, light twin `FlowU2Light` on the canvas only, like the other light twins).
- [x] T21.3 ✋ Checkpoint — release notes design — 2026-10-06
- [x] T21.4 Release notes in the app — 2026-10-06
  - note: the running version comes from `package.json` (bundled), not an IPC call.
- [x] T21.5 ✋ Checkpoint — phase 21 — 2026-10-06

### Phase 22 — SSH passphrase
- [x] T22.1 Design: the Passphrase dialog — 2026-10-06
  - note: on the canvas page "Branch actions" (S1–S3, `FlowS1.dc.html`), not the WIP page.
- [x] T22.2 ✋ Checkpoint — passphrase design — 2026-10-06
- [x] T22.3 Passphrase prompt, Keychain and preloading — 2026-10-06
  - note: the passphrase is saved when the run ends without ssh asking again, not at Continue,
    so a wrong one is never handed to ssh-add (which would ask again forever; it also stops
    after 10 s).
- [x] T22.4 ✋ Checkpoint — phase 22 — 2026-10-06
  - note: checked on the user's Mac with a Fetch and with a user script.

### Phase 23 — Commit message generation
- [x] T23.1 Generate message backend — 2026-10-10
- [x] T23.2 Generate message in the commit form — 2026-10-10
- [x] T23.3 ✋ Checkpoint — message generation — 2026-10-11

### Phase 24 — AI settings
- [x] T24.1 AI settings backend — 2026-10-10
- [x] T24.2 Settings › AI — 2026-10-10
- [x] T24.3 Commit form on the config — 2026-10-10
- [x] T24.5 Provider list, toggles and edit modal — 2026-10-10
- [x] T24.6 Prompt editor, row states, no binary notes — 2026-10-10
- [x] T24.4 ✋ Checkpoint — AI settings — 2026-10-11

### Phase 25 — Multi-language support (en + tr)
- [x] T25.1 i18n infrastructure — 2026-10-11
- [x] T25.2 Backend: `settings.language` — 2026-10-11
- [x] T25.3a String extraction + translation package — 2026-10-11
  - note: 786 keys; MF2 selects need `.input {$n :string}` + bare `.match $n` in messageformat 4.0.0, and expression-first variants carry one leading space (stripped by `t()`); literal `{`/`}` impossible in patterns (`{patch}` goes through a var); banner lead became single-sentence keys (the mono ref span is gone).
- [x] T25.3b Translation — 2026-10-11
  - note: no Antigravity subagent available; translated by hand instead (Turkish dev tone: dal/repo/stash/commit kept or translated per key; Discard + file-menu texts copied verbatim per TRANSLATE.md).
- [x] T25.3c Verification — 2026-10-11
- [x] T25.4 Settings › Language + reload — 2026-10-11
  - note: unknown `language` values read as `system` (lenient, like `diffContextLines`); the route stack persists in `sessionStorage` for the reload; aux windows sync the locale on load.

### Phase 26 — Appearance settings
- [x] T26.1 Appearance: Theme move, Formatting, Diff tab size — 2026-10-11
  - note: counts use `$n` (raw selector) + `$d`/`$e` (display) in MF2 keys; `t()` strips one leading space (messageformat 4.0.0 `{{{` quirk); the operation banner lead is one sentence now (mono ref span gone); Discard + file-menu texts stay English verbatim; the design canvas still needs the Appearance artboards.
- [x] T26.2 ✋ Checkpoint — phases 25–26 — 2026-10-11

### Phase 27 — Review and History in one screen
- [x] T27.1 Branch scope is History — 2026-10-18
  - note: a branch's Review (any rev: local, remote-tracking, SHA, last known state) is the
    former History screen; stored `history` routes open it. The old Review still serves the
    project and stash scopes until T27.3 / T27.4.
- [x] T27.2 Uncommitted sections, VS Code style — 2026-10-18
- [x] T27.3 Project scope: one open branch — 2026-10-18
  - note: built on the former History screen (`ProjectReview` around `History` with the open
    entry); the data for the head, the Branches rows and the stacked hint still come from
    `get_review`. No spinner on the head after a base change.
- [x] T27.4 Stash scope on the new screen — 2026-10-18
- [x] T27.5 Remove the old Review — 2026-10-18
  - note: `screens/History/` moved into `screens/Review/` (`Review.tsx` holds BranchReview,
    ProjectReview, StashReview around BranchView); the file filter and the Committed /
    Uncommitted / All modes are gone with it. Rows show the full date in absolute mode now that
    there are no day labels. `settings.historyLayout` keeps its config key.
- [x] T27.6 ✋ Checkpoint — phase 27 — 2026-10-18

### Phase 28 — Pushing tags
- [x] T28.1 Push Tag — 2026-11-21
- [x] T28.2 ✋ Checkpoint — phase 28 — 2026-11-21

### Phase 29 — Repo band menu
- [x] T29.1 Repo band menu — 2026-11-25
- [x] T29.2 Delete orphan branches — 2026-11-25
  - note: "merged" comes from the last scan (ancestry into the default base for branches outside
    the active list; squash only for active ones), so an old squash-merged branch shows only when
    it is also "gone". The run is refused, not trimmed, when a listed branch changed, so the toast
    count is exact.
- [x] T29.3 ✋ Checkpoint — repo band menu — 2026-12-06

### Phase 30 — Blame through git
- [x] T30.1 Blame from `git blame`, cached, one at a time — 2026-12-06
- [x] T30.2 ✋ Checkpoint — blame through git — 2026-12-06

## Done on request

Work asked for in chat rather than as a task, one line each, grouped by topic and in the order
it was done within a topic.

### Branches
- [x] Branches: Age of a branch with uncommitted changes (staged, unstaged or
  untracked) is their newest modification time when that is newer than the tip commit (rows
  sort by it too) — 2026-09-30
- [x] Branches: only Branch and Projects columns; three-line branch cell (name cut
  in the middle, `base · diff · age` + state pill, checked-out path or "—"), equal row heights,
  24px ⋮ column, right-click opens the row menu — 2026-09-30
- [x] Branches: the base row's menu has "Open review" (Review against its upstream)
  instead of "Open history", which its name and History button already open — 2026-10-04
- [x] Branches: repo bands collapse (chevron; ⌥-click for all); collapsed bands
  and stash lists are remembered per repo and open while filtering; repos can be pinned to the
  top (pin button on the band, `pinnedRepos` in the config, `set_repo_pinned`); `pin` icon;
  canvas Main, Icons — 2026-10-05
  - note: pin chosen over a sort option, so the newest-activity order stays the default.
- [x] Branches lists remote-tracking branches with no local twin while filtering
  (`RepoScan.remotes`; a row opens its History); History's branch picker and `get_history_refs`
  are gone; canvas K2, Hi2–Hi5 — 2026-10-09
- [x] Branches: repo bands and stash lists collapse while filtering too; that state
  is not remembered and is dropped when the filter is cleared; the filter applies 150 ms after the
  last keystroke — 2026-10-09
- [x] Branches: each repo band has a Fetch button (hover, before the count) for a repo with a remote — 2026-10-12

### Projects
- [x] Sidebar: a project with entries opens its review (sidebar kept shown), an
  empty one its page; Review header "Edit project" pencil opens the page — 2026-09-30
- [x] Sidebar: right-click Rename or double-click edits the project name inline in
  its row; double-clicking the project review title does the same — 2026-09-30
- [x] Project page (and a project's Review): the header around the title drags the window; only the title's text renames — 2026-10-12
- [x] Project review lists every entry, also one with no changes in the mode or a merged one with none: its menu reaches History and Change base — 2026-10-18

### Review and History
- [x] Review's entry bar: the branch name and the base in "N commits ahead of
  <base>" open their History; the range shows only in Uncommitted or with a commit picked
  — 2026-10-04
- [x] Stash pane header on two lines (message and actions, then stash@{n} · repo /
  branch · from · age); stash messages in lists wrap to two lines; History: clicking the picked
  row folds its files, a row scrolled into view keeps 8px above it; a collapsed `List` heading
  drops its gap and Branches' collapsed stash list has equal top and bottom padding — 2026-10-04
- [x] Review: the file list is resizable (drag its border, 220–640px, remembered;
  double-click resets); each entry header has a menu (⋮ in place of the +/− totals on hover, or
  right-click): "Change base…" (the base button left the header), then the Branches row menu
  without "Open review"; canvas D10 — 2026-10-05
- [x] Review and History headers in one order: the page's controls, then a ⋮ page
  menu (`PageMenu`) with "Stash" (only when there is something to stash), "Refresh" and,
  in a project review, "Edit project"; History's "Fetched" moves into Fetch's tooltip — 2026-10-05
- [x] History's ⋮ menu: Open review and Refresh, then the branch menu's items (Copy
  branch name, open items, Rebase on <base>, Scripts, note) — 2026-10-08
  - note: canvas board Hi4 (`HistH5.dc.html`).
- [x] Right-click in the diff: Copy relative / absolute reference (`@path:12-13`, the
  selected lines else the clicked one) and Copy / Open permalink (GitHub, at a commit) to hand to an agent — 2026-10-08
- [x] Review: switching mode keeps the file on screen when the new mode lists it, and
  between Uncommitted and All the diff keeps its place in the file — 2026-10-09
- [x] Branch review header as History's: title "Review", subtitle `<repo> · <branch>
  · <~worktree>`; project review subtitle `N repos · M branches` (was `X of Y changed`); the
  Uncommitted layer's warning banner is gone (branch and project); canvas Diff, P7 — 2026-10-09
- [x] History commit header: subject, body and meta selectable (right-click copies,
  a cross-element selection copies as one line), no parent SHA, the short SHA opens the commit on
  the remote, copy icon beside it; remote links for any host (`get_remote_url` → `RemoteInfo`,
  `open_remote_link`; GitLab `/-/`, Bitbucket `/commits` + `/src`, rest GitHub-style; was
  GitHub-only `get_github_url` / `open_github_link`) — 2026-10-09
- [x] History opens on Uncommitted when the branch has uncommitted changes, else the
  newest commit — 2026-10-09
- [x] History list resizable (drag its right border, 280–640px, remembered; double-click resets) — 2026-10-10
- [x] History base line is just `base <branch>`: the `Below: already in <base>` sub and the merge-base SHA are gone — 2026-10-10
- [x] No "· next file <name>" beside Review's change counter; the accent ↓ and its tooltip say it — 2026-10-11
- [x] Review's not-pushed line reads only "above: not pushed"; the upstream name is gone from it — 2026-10-12
- [x] Review entry bar: a long branch name ends in an ellipsis instead of running under the ahead / upstream text — 2026-10-12
- [x] History: "Switch Branch…" (⇧⌘B) in the page menu opens the Add palette's dialog for the repo's branches (worktrees, active; older and remote while searching); a pick opens that branch's History in place; canvas Hi9 (`HistH10.dc.html`) — 2026-10-13
- [x] History: the commit form is kept per branch while the app runs (leaving History and coming back keeps the message) — 2026-10-15
- [x] History's list has no `<rev> · N commits` label any more (the subtitle names the rev; counting read the whole graph); only a search shows `N matching commits` — 2026-10-16
- [x] History: several rows picked with ⌘ / ⇧-click (⇧↑ / ⇧↓), Uncommitted too, show their diff taken together (`get_range_changes`: the oldest one's parent ↔ the newest, or ↔ the working tree); the selection panel under the list is gone; canvas Hi12 (`HistH13.dc.html`), W2b removed from the WIP page — 2026-10-16
- [x] Settings › Appearance › History › "Commit rows" (`settings.commitRows`): History's commit list in two lines (avatar, subject, author · age, SHA) or one line (SHA, subject, age), from the Review + History prototype's tweak — 2026-10-17
- [x] With absolute dates on, History's commit rows show the time alone (`8:30`) under their day label — 2026-10-17
- [x] Settings › Appearance › History › "Layout" (`settings.historyLayout`): History lists the picked row's files under it (Tree) or in a column of their own between the list and the diff, with the commit form under them (Columns), from the Review + History prototype's tweak — 2026-10-17
- [x] History with Layout: Columns: `N files +a −d` moves from the pane's header to a one-line header on top of the files column — 2026-10-17
- [x] With Commit rows: One line, History's Uncommitted row is one line too (dot and title, no age), from the Review + History prototype — 2026-10-17
- [x] History's Uncommitted row shows no file count (its files are listed when picked); two-line rows keep the age — 2026-10-17
- [x] Review's commit rows and commit header show the commit's tags as neutral mono pills (read only; `HistoryCommit.tags`) — 2026-10-18
- [x] A commit row's tooltip is the commit's full message instead of "Show this commit" — 2026-10-18
- [x] Review: the Uncommitted card is a "Changes · N" header (`0` when clean) with its Staged / Unstaged files always listed, and a "Commits" header above the rows; both fold — 2026-10-20
- [x] The file bar's path and compare label are selectable, so they can be copied — 2026-11-10
- [x] Review's Changes header has a ⋮ for its menu, which only a right-click opened; Stash All Changes… is first, Discard All Changes… second with a `trash` icon — 2026-11-14
- [x] Staged / Unstaged show their count beside the label, as Changes does, instead of at the row's right end — 2026-11-14
- [x] File History in the file and diff menus (the search `path:<file>`: the commits that changed it, renames followed) and Blame in the view menu (⌥B: the cursor's line names the commit that last changed it; "Show Commit <sha>" in the diff menu) — 2026-11-16
- [x] A commit's tag list opens after the pointer rests 300ms on the stacked pill and the pointer can move into it: ten names tall (a longer one scrolls), names selectable, an annotated tag's message as its native tooltip (`HistoryCommit.tagMessages`) — 2026-11-21
- [x] Notes on diff lines (SPEC §5 "Notes"): written from the toolbar of lines picked by their numbers, ⌥N or the diff menu's Add Note, shown under their lines in every diff of the branch that has them, Resolve / Edit / Delete; the header's Notes button lists them (List Options: open or all branches, by date or by file, Show Resolved), Copy All as references for an agent, Clear All / Clear Resolved ask first; kept per branch in `notes.json` — 2026-11-21
- [x] A branch review's header subtitle can be copied: repo, rev and worktree are selectable, a double click selects the whole one — 2026-11-23
- [x] A project review's branch head shows the worktree the branch is checked out in as a third line (start cut when long, selectable) — 2026-11-23
- [x] Notes in a folded region (Changes only): the fold's bar shows their count on its right, which opens the first; opening a note from the Notes popover unfolds its region — 2026-11-23
- [x] A note whose file the whole review does not change (no commits of its own, as `master` once pushed, or they leave the file alone) opens in Uncommitted when it changes the file, else in the file's history — 2026-11-23
- [x] Review's list column can be hidden (⌥⌘B, its edge dragged in): a 36px rail stays with a dot for Changes and each of the branch's own commits, their files in a popover on hover; remembered on this machine. The file bar shows the file's place among the row's files (3/13) before its path — 2026-11-23
- [x] An outdated note shows in the diff (with Show Resolved) under the line it was written on, its card dimmed with an "outdated" pill and the lines it was written on; opening it from the Notes popover scrolls to it — 2026-11-24

### Git actions
- [x] Stashes after T19.4: the stash pane's Apply / Pop go straight to the worktree
  the stash's branch is checked out in (the picker only when it is not); History has Stash… and
  the branch's stashes in a section pinned under its commits; fixtures: master with changes and a
  "worker draft" stash (clean apply on master, conflict elsewhere) — 2026-10-04
- [x] Stash menu: Apply to… / Pop to… have a chevron and no second line and open
  the worktree picker beside them on hover; popovers follow their anchor on scroll and resize;
  Stash changes picks files per entry (`git stash push -- <paths>`, literal pathspecs; the
  untracked option became picking the files) — 2026-10-05
- [x] Stash review and Review's stash section: several stashes picked (a checkbox on the row, ⌘ / ⇧-click, ⌘A) and applied,
  popped or dropped together (the pane becomes a selection pane listing each picked stash with its files, with Select All
  and Clear; Apply |
  Pop | Drop are one group as Fetch | Pull | Push with `stash-apply` / `stash-pop` icons, Drop red,
  in the page header in place of Fetch | Pull | Push while a stash is shown or picked; Apply and
  Pop open a dialog asking for the worktree (per repository); the
  same three on right-click; one git action from the highest index down); no
  list heading there (the subtitle counts), no `stash@{n}` in the stash pane's meta line —
  2026-11-16
- [x] Merge conflicts shown: unmerged files are `C`, entries carry `conflicts` (a
  danger pill on Branches and in Review, a danger banner in Review, `· N conflicts` in History);
  Stash… leaves out entries with conflicts; canvas P7 — 2026-10-05
- [x] Sync of one branch (W4a): Fetch / Pull / Push as git actions (`fetch --all
  --prune`, `pull <remote> <branch>`, `push [--set-upstream] <remote> <refspec>`, never forced)
  in the History header and the branch menus (Branches, Project, Review); `EntrySummary.upstream`
  / `HistoryPage.upstream` (↑/↓ against the remote) shown in Review on group line 2, the entry
  bar and a dashed upstream line in the commit list; diverged banner with "Pull (rebase)" in
  History; a failed sync opens its output panel — 2026-10-05
  - note: git CLI rather than libgit2, so SSH agents, credential helpers and hooks work as in the
    terminal. User decision: no buttons in Review's header and no multi-entry sync; no shortcuts
    or force-with-lease.
- [x] "Rebase on <base>" in the branch menus' sync group: a checked-out branch onto
  its base (custom or default), from the base's remote when it has one there (`git pull
  --rebase <remote> <base>`, like `gupom`), else `git rebase <base>` (`git_rebase_on_base`);
  the canvas's W4c moved from the WIP page to "Branch actions" as R1 (`FlowR1.dc.html`) —
  2026-10-06
- [x] Commit in History: Uncommitted's files have boxes (git's index as the start), a
  summary / description form under the list, hooks run in the worktree; a failed commit keeps the
  message, opens the output with Commit without hooks and Retry (`git_commit`, `get_staged_paths`) —
  2026-10-08
  - note: canvas boards Hi5–Hi7 (`HistH6`–`HistH8.dc.html`), moved from the WIP page (W1a, W1c, W1d).
  - note: the pill and notes say "commit failed" (not "hook failed"): a refusal that is not a hook
    looks the same from outside; the toast is the usual “Running “Commit”…”, without a hook name.
- [x] Force push (`--force-with-lease`) for a diverged branch: in the branch menus'
  sync group and History's diverged banner (`git_push` takes `force`) — 2026-10-09
  - note: canvas board R1 (`FlowR1.dc.html`).
- [x] Discard, as GitHub Desktop (its texts word for word): Uncommitted files picked
  with ⌘ / ⇧-click in Review and History, a right-click menu (Discard Changes… / Discard N Selected
  Changes…, Include / Exclude Selected Files in History, Copy (Relative) Paths, open items), History's
  Uncommitted row menu (Discard All Changes…, Stash All Changes…), Confirm Discard Changes; a copy
  of each file goes to the Trash first (`trash.rs`), then `git restore` / `git clean` as a git
  action (`git_discard`); Settings › Prompts turns the confirmations of Remove repository,
  Discard, Drop stash and Delete project off, and each of them has "Do not show this message
  again" — 2026-10-09
  - note: canvas boards Hi8 (`HistH9`), D12 (`FlowD12`), M6 (`FlowM6`), moved from the WIP page
    (W4d, W4b, W4e); W4b's backup stash was dropped for the Trash copies.
- [x] Operations in progress (flow T): a rebase / merge / cherry-pick / revert stopped in a worktree, from Gitgel or not, stays on its branch's row with a `rebasing 2/4` pill; Review gets a banner per entry with Abort (asks first, Settings › Prompts) and Continue (stages the resolved files; disabled while markers remain); the branch menus swap Sync for Continue / Abort; the watcher follows MERGE_HEAD and rebase-merge/ — 2026-10-10
  - note: after the first try (user feedback): the banner names the entry as the entry bar does, says where it paused (commit N of M, SHA and subject), links the conflicted files and says what Continue does next; the conflicts pill's tooltip names the files
  - note: then (user feedback, GitHub Desktop as reference) the banner became one line (`Resolve conflicts to continue rebasing <repo> <branch> <folder> (1/6)`, `Continue rebasing …` once resolved), the conflicted files get ⚠ / ✓ in the file list and Review opens on them; History shows the banner without the names
- [x] Amend as GitHub Desktop: "Amend Commit…" in the newest commit's right-click menu (with Copy SHA), "Amend Will Require Force Push" first when it is on the remote (Settings › Prompts › "Amending pushed commits"), the commit form in amend mode with "Stop amending" and "Amend Last Commit" (`git commit --amend`, files optional); canvas Hi10 (`HistH11.dc.html`), moved from the WIP page (W2a) — 2026-10-13
- [x] Every git action (stash, discard, commit, sync) that fails opens its output panel by itself — 2026-10-15
- [x] Delete Branch… in the branch menus (`git branch -D` after a confirmation that counts the commits lost with it; a checked-out branch's folder switches to the base, a linked worktree is removed, its changes stashed unless unchecked; optionally the remote branch too; its own Review or History then goes to Branches, or back into the project); canvas R2 (`FlowR2.dc.html`) — 2026-10-15
- [x] New Branch: a "+" on each Branches repo band opens a form (name, base, check out in a new worktree beside the repository `<repo>-worktrees/<branch>`, the repository folder with its uncommitted changes brought along or stashed, or nowhere); it runs `git worktree add --no-track -b`, `git switch --no-track -c` (after `git stash push`) or `git branch --no-track` as a git action; canvas V2, V3 (`FlowV2.dc.html`, `FlowV3.dc.html`) — 2026-10-15
- [x] Checkout Branch… (TR "Dala Geç…") first in the branch menus' Sync group for a branch checked out nowhere, and in a Remote Branches row's menu (as a local branch tracking it): a dialog with New Branch's list (in Settings' order, as New Branch's now: the repository folder, New worktree, the linked worktrees; a worktree's changes brought along or stashed); it runs `git switch` (after `git stash push`) or `git worktree add` as a git action; canvas V4 (`FlowV4.dc.html`) — 2026-10-15
- [x] Cherry-pick: History's commit menu gets Cherry-Pick to, a picker of the repo's other checked-out branches; `git cherry-pick` runs in the picked worktree as a git action, conflicts go to flow T — 2026-10-16
- [x] Undo Commit: History's commit menu on the newest unpushed commit runs `git reset --soft` to its parent; its changes stay staged and its message refills an empty form — 2026-10-16
- [x] Squash: with several consecutive commits picked in History, their right-click menu has "Squash N Commits…"; a dialog takes the message (the oldest one's subject, the rest in the description) and `git commit-tree` + `git reset --soft` (or `git rebase --onto` under newer commits) makes them one; canvas Hi13 (`HistH14.dc.html`), W2c removed from the WIP page — 2026-10-16
- [x] Revert Changes (TR "Değişiklikleri Geri Al"): History's commit menu runs `git revert --no-edit` (`-m 1` for a merge) in the branch's worktree as a git action; conflicts go to flow T; canvas Hi10, Hi11 menus — 2026-10-16
- [x] Squash N Commits… also shows for commits already pushed or below the base line (e.g. on `main`); the dialog's force-push note covers them — 2026-10-17
- [x] History's Uncommitted in Staged / Unstaged sections (git's index; replaces the commit boxes): + / − and Stage all / Unstage all stage at once through a queue (150ms batches, one command at a time per repository, Commit off meanwhile, rows put back with a failed toast), a file staged and changed again is in both and its Unstaged diff shows only the changes since; commits take what is staged; discarding an Unstaged row goes back to the staged version (`get_index_changes`, `git_stage`, §15 "Stage") — 2026-10-18
- [x] Staging picked lines: the diff's right-click menu on an Uncommitted file has Stage Selected Lines / Stage Change (Unstage … on a Staged row); the new staged version is made from the shown texts and written with `hash-object` + `update-index` after checking the index still holds what was shown (`git_stage_lines`, `src/monaco/lineStage.ts`, §15 "Stage") — 2026-10-19
- [x] Right-click a stash row in Review opens Stash Options (Apply, Pop, Drop), as on the canvas — 2026-11-10
- [x] A branch whose upstream is a URL (`gh pr checkout` of a fork's branch) is followed too: Gitgel keeps `refs/remotes/<owner>/<branch>` for it, moved by Push, Pull and Fetch and removed by Delete Branch, so a push no longer stays `not on … · ↑N` — 2026-11-13
- [x] Create Tag…: the commit menu opens "Create a Tag" (name, optional message); `git tag` on that commit as a git action, annotated with a message, lightweight without; the tag stays local — 2026-11-14
- [x] Stash asks only for the message: Changes' Stash All Changes… and a new Stash Changes… in the file menu (the picked files) open a modal with only the message; Stash… left Review's page menu and the entry / file picker dialog is gone — 2026-11-14
- [x] Delete Tag…: the commit menu's item (a picker for several tags) asks first, with an option to delete the tag on the remote too; `git tag -d`, and `git push --delete` when the remote has it. Any tag can be deleted (GitHub Desktop only allows unpushed ones) — 2026-11-14
- [x] Create Branch from Commit…: the commit menu opens New Branch's form with the commit as its base (the Base field shows the short SHA and is not a picker) — 2026-11-14
- [x] Reset to Commit…: the commit menu's item on a commit under the newest one asks first; `git reset --soft` (the commits' changes stay staged, as Undo Commit), or `--hard` with "Discard their changes" — 2026-11-14
  - note: soft chosen over GitHub Desktop's mixed, to match Undo Commit.
- [x] Checkout Commit…: the commit menu opens Checkout Branch's dialog for the commit; the picked worktree (or a new one) gets it as a detached HEAD (`git switch --detach`, `git worktree add --detach`) — 2026-11-14
- [x] Reword Commit…: the commit menu opens Squash's dialog with the commit's message; any one-parent commit of a checked-out branch, the commits above it rebased onto the reworded one — 2026-11-15
- [x] Image diffs: a changed binary image (png, jpg, gif, webp, avif, bmp, ico, svg; up to 10 MiB a side) shows Before and After side by side with pixel and file sizes, in place of "Binary file not shown" — 2026-11-15
- [x] Reorder by dragging: a commit row of a checked-out branch drags to another place among its own one-parent commits (`git rebase -i` with a todo Gitgel writes); moving a pushed commit asks first — 2026-11-15
- [x] Add to .gitignore: Review's file menu on untracked files appends a `/<path>` line per file to the worktree's `.gitignore`, as a git action (`git_ignore`, §15 "Ignore") — 2026-11-21
- [x] Discarding picked lines: the diff's right-click menu on an Unstaged file has Discard Selected Lines / Discard Change; the working tree loses those changes (back to what is staged) after Confirm Discard Changes and a copy in the Trash (`git_discard_lines`, §15 "Discard") — 2026-11-21
- [x] Stashing picked lines: the diff's right-click menu on an Unstaged file has Stash Selected Lines… / Stash Change…; after the message (P4) the stash holds only those changes and the working tree loses them, the index stays (`stash_lines`, §15 "Writing stashes") — 2026-11-21
- [x] Fetch reaches only the fork of the branch it runs for (a branch whose upstream is a URL), not every `gh pr checkout` branch's fork, so a branch on origin no longer fails on a merged PR's deleted fork branch — 2026-11-26
- [x] Fetch of a branch whose fork no longer has it drops Gitgel's ref for it instead of failing (as `--prune` does for a named remote), so the branch shows `not on <owner>`; an unreachable fork still fails — 2026-11-26

### Menus and open items
- [x] Entry menus have one warning note, at the very end after a divider; not checked
  out: "Not checked out in a worktree, so some items may be unavailable." Items that cannot be
  used (open items, scripts) are left out instead of disabled; an empty Scripts group has no
  label — 2026-10-04
- [x] Right-click a file row in Review and History (commit, Uncommitted, stash) opens
  a menu: Open in Finder (file selected) and Open in each installed editor (`open_file`) —
  2026-10-07
  - note: canvas board D11 (`FlowD11.dc.html`).
  - note: an editor opens the file at the diff's cursor line and column when the row is the file shown (URL scheme, Sublime: its `subl`).
- [x] Right-click in the diff also has Open in Finder and Open in each editor, at the
  clicked line — 2026-10-09
  - note: canvas board D11 (`FlowD11.dc.html`, `menu: diff`).
- [x] Menus: an item's label stays on one line and ends in "…" (a long script name has its whole name as tooltip) — 2026-10-12
- [x] Branch menus: two or more scripts go in a Run Script submenu; a single script stays an item of its own — 2026-10-16
- [x] The open items list one editor, the one chosen in Settings › General › Editor (Automatic: the first installed of Cursor, VS Code, Windsurf, Zed, Sublime Text), instead of every installed editor; `settings.editor`, `get_editor_options` — 2026-10-19
- [x] A commit's or a stash's file menu has Copy File Path and Copy Relative File Path too (deleted files included) — 2026-11-10

### Scripts and output panel
- [x] Script run toasts have a ✕ that dismisses them; the script keeps running
  — 2026-10-04
- [x] Output panel: the folder moved from the footer to the header's sub line
  (`repo / branch · folder`), like the run dialog — 2026-10-04
- [x] One run mode: every script runs in a pty and shows a toast that opens its
  output panel when clicked (no "Show output" link); the editor's Output choice became "Open the
  output panel automatically" (`openOutput`); "Try on <branch>" removed; the pipe runner
  (`spawn_plain`) is gone, so `scripts/run.rs` no longer uses `std::process::Command` — 2026-10-04
  - note: a script that asks a question now waits for an answer in its panel instead of reading
    EOF. Scripts were never released, so a saved `output` is not migrated. portable-pty's signal
    text ("Interrupt: 2") is turned into "SIGINT".
- [x] "Ask before running" with nothing to fill in is a short confirmation (O3)
  instead of an empty run dialog — 2026-10-04
- [x] A run's toast is hidden while its output panel is open; closing the panel
  while it runs brings the toast back — 2026-10-04
- [x] An input's Show when is a mono textarea like Options, with a "+ Variable"
  menu (branch fields and the inputs above it) — 2026-10-04
- [x] Script name field: the icon picker moved to the left, a "+ Variable" menu
  (`{branch}`, `{base}`, `{repo}`) on the right; `Input` takes a `leftText` control — 2026-10-04
- [x] The script command grows with its text (up to 360px) and can be dragged taller
  (`src/lib/useAutoGrow.ts`) — 2026-10-04
- [x] The run dialog no longer remembers input values: it always opens with the
  defaults; `scriptInputValues` is gone from the config (an old file's key is ignored and dropped
  on the next save) — 2026-10-04
- [x] Settings › Scripts drops its two hint lines, the script editor its Name, Command and Inputs hints; Show when gets a "CEL Syntax" link to the CEL spec and shows "Matches N branches" with a ? listing them; Open the output panel and Ask before running are plain checkboxes — 2026-10-09
- [x] Output panel shows the running command (`ScriptRun.command`: user script or git action's fixed command) under its header; SPEC §14 and `FlowN4.dc.html` — 2026-10-10
- [x] Output panel: the sub line keeps the repo whole, branch and folder share the rest equally (ellipsis when long), each part copies on click — 2026-10-12

### Commit message generation
- [x] Commit form's provider menu only generates with the picked provider; the default changes in Settings › AI alone — 2026-10-10
- [x] No stored default provider: the bolt uses the topmost switched-on provider in menu order (`settings.ai.provider` gone, old files still load) — 2026-10-10
- [x] Sandboxed generation: Antigravity runs with `--sandbox`, Claude with `--permission-prompts none` (Codex already read-only; opencode and Cursor have no such flag) — 2026-10-10
- [x] The commit form's generate control is a 24px ✦ (`sparkles`) at the end of the summary field (right-click picks the provider); Settings › AI and generation runs use `sparkles` too — 2026-10-11
- [x] Commit form: the ✦ generate button is hidden, not disabled, when no provider is switched on and installed — 2026-10-12
- [x] Generate with Codex: the message is only Codex's answer block, not its banner, prompt and warnings — 2026-10-12
- [x] Generate with Cursor runs with `--trust`, so its workspace trust prompt no longer ends the run — 2026-10-12
- [x] Apple Foundation Models provider: the on-device model writes commit messages through `fm respond --no-stream` (model only, no effort) — 2026-10-16
- [x] Generate while amending: the prompt holds the amended commit's changes plus the checked files, so ✦ works with no file checked; its menu no longer opens while ✦ is disabled — 2026-10-16
- [x] Apple Foundation Models gets its own default prompt (one `<type>(<area>): <summary>` line, no examples); a patch over the limit puts code before docs and gives each file a share — 2026-10-16
- [x] Squash Commits has the commit form's ✦: an agent CLI writes the message from the picked commits' changes as one — 2026-10-17

### Settings
- [x] Settings: VS Code-style section list (General / Repositories / Shortcuts) with
  the chosen section's settings beside it; Default base is an ordered list (↑ ↓ ✕, "+ Add branch"
  with ref-name and duplicate checks) instead of a `→`-separated text field — 2026-09-30
- [x] Settings: no hint lines under Terminal and Check for Updates; Check for Updates is a switch — 2026-10-13
- [x] Settings: a setting row is at least 36px tall, and General's three rows are one group, so rows are evenly spaced — 2026-10-13
- [x] Settings › Terminal: the "not installed" warning shows once, translated (an untranslated copy showed under it) — 2026-10-13
- [x] Settings › Repositories › "Check Out New Branches In" (Repository folder by default, New worktree, Branch only; `settings.newBranchCheckout`): the row New Branch opens on — 2026-10-15
- [x] Date Format adds `MMMM d, yyyy`, `d MMM yyyy`, `d MMMM yyyy`; the Date and Time Format samples show the current date and time — 2026-10-17
- [x] Xcode and Typora in Settings › General › Editor (Xcode opens a file at the line with its bundled `xed --line`) — 2026-10-19
- [x] Settings › General › Editor › Other: an app name, `.app` path, bundle id or command (`%` = folder or file), as the Other terminal; `settings.editorCommand` — 2026-10-20
- [x] Themes: Gitgel, Ayu, GitHub and Monokai, each with System, Light and Dark, and Ayu Mirage and Dracula (dark only) (Settings › Appearance › Theme: one list, previewed while moving through it; palette "Theme: …"; `settings.theme`); a theme is one JSON file in `src/themes/` (app and editor colours, `theme.schema.json`) — 2026-11-13
- [x] Custom themes: `*.json` files in the `themes` folder beside `config.json`, same format as the built-in ones (schema copied there); a theme may have only light or only dark, and is then listed in that mode only — 2026-11-13
- [x] Hide SHA: Settings › Appearance › Review has a "Hide SHA" switch under Commit rows; on, the rows (one or two lines) leave the short SHA out (`settings.hideCommitSha`); the palette has Hide / Show Commit SHA — 2026-11-21

### Window, app menu and sidebar
- [x] Help › Show Logs in Finder — 2026-09-26
- [x] Help › Discuss on GitHub / Search or Report an Issue on GitHub; View › Font
  Size — 2026-09-27
- [x] Light theme review: no theme flash at launch (window hidden until its theme
  and background are set), dead code removed — 2026-09-27
- [x] The window can be dragged by its top 52px while a modal is open; the output
  panel's Copy (was "Copy output", and its typing hints are gone) and Copy SHA turn into ✓ "Copied" for 1.5 s (`useCopy`); the output panel gets a Close (far
  left) and the Add palette a Cancel in their footers; Review's page menu has "Open history" and
  History's "Open review", both ⌥H, going back instead when the other page is the one just
  before — 2026-10-06
- [x] The Gitgel menu follows the macOS HIG: About Gitgel, then Settings… and Check
  for Updates… in their own group ("…" where the command asks for more; in-app labels still
  never end in "…", SPEC §0); What's New moved to the top of Help; About Gitgel opens the app's
  own About window (`AboutModal`, canvas U3) with the version, build time, What's New and Report
  an Issue — 2026-10-06
- [x] About Gitgel, Software Update and What's New are windows of their own, not
  modals (`windows.rs`, `src/windows/`): overlay title bar, Esc / ⌘W close, About and Software
  Update fit their content; each opens hidden and shows itself once drawn (no white flash; the
  main window now does the same at launch); they are
  children of the main window, which is blocked while one is open (`AuxBlocker`) — 2026-10-06
- [x] Shortcuts work while the diff has focus: ⌥H, and ⌘← / ⌘→ for Back / Forward
  (Monaco's hidden textarea no longer counts as a text field) — 2026-10-09
- [x] Sidebar resizable (drag its right border, 200–400px, remembered; double-click resets) — 2026-10-10
- [x] Sidebar visibility is remembered in the config (`settings.sidebarVisible`); Review and History leave it as it is — 2026-10-10
- [x] Sidebar footer: too narrow for "N repositories", the row hides and the "+" always shows — 2026-10-12
- [x] ⌘B shows or hides the sidebar — 2026-10-13
- [x] The window no longer rubber-bands when scrolled over a part that does not scroll (the header stays put) — 2026-10-16
- [x] Hidden sidebar peek: resting on the header's show-sidebar button shows the sidebar over the page until the pointer leaves it; its toggle pins it — 2026-10-17
- [x] Command palette, VS Code style: ⌘P goes to a project entry, project or branch, ⇧⌘P (a `>` query) runs a command of the screen or the app, Recently Used first; SPEC §5 "Command palette" — 2026-10-18
  - note: the old ⌘K shortcuts stay as they are for now (user decision); Stash…, Change Base… and a project-wide Fetch are not in the palette yet.
- [x] Command palette: Change Base… (Branch; opens the Base menu at Review's ⋮) and a project review's Fetch of every repository (Project, in place of the Branch group's Fetch) — 2026-11-21

### Components and design canvas
- [x] Design: open-item menu states (not checked out opens the repository folder,
  repo missing, branch deleted, terminal missing) and disabled terminal options, from
  `docs/NOTES.md` (removed); canvas flows J6–J8 — 2026-09-29
- [x] `Input` component (leftIcon / rightIcon, sizes, mono, invalid, clearable) for
  every text field, placeholder "Search" on search fields; replaces `TextInput` — 2026-09-30
- [x] Page headers: one height (64px), padding and action order; Review drops its
  Back while the sidebar is shown; project titles rename in place on click without moving
  — 2026-09-30
- [x] Design: shared components (Button, Segmented, Pill, Checkbox, Select, Menu,
  Toast, ModalHeader, ModalFooter, SettingsNav) as canvas artboards with a variants board each
  on the Components page, mounted by the Flow and Scripts screens; code follows in T16.1 — 2026-10-04
- [x] Menus and popovers too tall for the window scroll inside it instead of being
  cut off; script editor's Save needs at least one Show in menu — 2026-10-04
- [x] Canvas: the Flow page split into topic pages (Ekranlar; Repos A, F; Projects
  B, C, G, H, I; Review & History D, E, Hi; Branch actions J, K, P; Settings & Scripts M, N, O);
  History boards relabelled Hi1–Hi3 so they no longer clash with flow H — 2026-10-04
- [x] Shared components instead of copies: `PageHeader` for Review and History,
  `ConfirmModal` (Delete project, Remove repository, Drop stash, Run), `Stepper`, `IconTile`,
  `Menu` dot / arrow / accent items (Branches' projects menu), Review/parts' `FileBar`, `DiffStat`,
  `StashSection` and `parts.module.css` (History no longer imports Review's CSS), `CopyBranchItem`,
  `openHistory`; canvas: `Stepper`, `KindBadge`, `ConfirmModal` boards mounted by the screens, Hi3 /
  Hi4 mount Hi2, R1 mounts D11, P5 mounts P1 — 2026-10-09
  - note: the canvas's kind badge is 18px (SPEC) instead of 17px and its commit stepper 24px
    tall instead of 22px, as the app draws them.
- [x] Smooth list reordering: the dragged row follows the pointer while the others glide aside, an accent line marks the drop slot, Escape cancels, lists auto-scroll at the edges — 2026-10-10
- [x] Canvas: M7 Settings › Appearance and M8 Settings › AI boards, L3 shows Appearance, the format selects list every choice — 2026-10-11
- [x] Rule: a `Checkbox` comes before its text, a `Switch` sits on the right of a setting row (SPEC, canvas Checkbox and Switch specs); Prefer absolute dates is a switch — 2026-10-13

### Language and UI text
- [x] Leaner UI text: Branches subtitle `N repos · M branches · K stashes`, band
  count as a bare number, no base-row icon; no keyboard hints in subtitles or under fields; the
  Project one-entry card removed; shorter Review subtitles, base banner, nav tooltips, History
  fetch tooltip, delete confirmation, Settings hint and update tooltip; entry menu notes cut to
  a few words ("Not checked out", "Branch deleted", …) — 2026-10-05
- [x] Labels drop the trailing "…" (Change base, Drop, Apply to, Pop to, Locate,
  Import, Export, + New project, Delete project, …); only progress text keeps it (SPEC §0) —
  2026-10-05
- [x] UI copy follows Apple HIG: buttons/menus/list actions in title case with a verb
  first, "…" on items needing more input (Add Repository…, Change Base…, Stash…,
  Delete Project…, Import…, Export…, Locate…), sentence case for hints/tooltips/descriptions;
  SPEC §0 updated — 2026-10-09
- [x] Turkish git terms follow VS Code's Turkish language pack (depo, dal, çalışma ağacı, geçici kayıt, getir / çek / gönder, yeniden temellendir…; commit stays); glossary in `src/i18n/TRANSLATE.md` — 2026-10-11
- [x] Git actions and generations show in the UI language and say what they do while running ("Pushing…", "Committing…", "Generating a commit message with <provider>…"); scripts keep "Running “<name>”…" — 2026-10-11
- [x] Modal titles and buttons standardized: confirmations are titled `Confirm <Action>` with no name (Confirm Delete Branch, Confirm Drop Stash, Confirm Amend, …) and show what they act on in their box; fixed form titles (Edit Provider, Run Script); action buttons name the action without "…" or a count — 2026-10-15
- [x] The branch menus' Fetch, Pull, Pull (rebase), Rebase on <base>, Push and Force Push, and the script editor's Add Variable, go through i18n (they were English in Turkish) — 2026-10-15
- [x] Turkish for the texts left in English: Discard (menu items and dialog), Amend, Copy (Relative) File Path / Paths, Include / Exclude Selected Files, stash Pop, CEL Syntax, Prompt; `TRANSLATE.md` no longer keeps `discard.*` and `amend.*` English (amend → düzelt) — 2026-10-15
- [x] Menu items follow the HIG: title case in English and Turkish, "…" only before a dialog (Stash…, Drop…; not on Apply to / Pop to submenus), the sort menu's check on the left, Turkish Continue reads "… İşlemine Devam Et" — 2026-10-16

### Scanning, performance and memory
- [x] Performance for large repositories (merged state, working-tree cache,
  progressive scan) and step timings in the log — 2026-09-26
- [x] Memory: close pooled repositories after each full scan, file watching without
  the file-ID cache, footprint on every log line (bench repos: 353 → 107 MB after a scan, watcher
  setup +110 MB → 0; scan time unchanged) — 2026-09-27
- [x] Memory: the merged walk reads a commit's date every 1024 commits instead of every commit, and the app launches with `MallocLargeCache=0` (`Info.plist` LSEnvironment) so freed memory goes back to macOS (bench repos, cold scan: peak 294 → 248 MB, 147 → 38 MB after it; vscode merged walk 1.6 → 0.75 s) — 2026-10-11
- [x] Memory: Monaco loads without its TypeScript, CSS, HTML and JSON language services (`src/monaco/monaco.ts`; only the editor worker; JSON keeps its tokenizer); hovers and folded-region breadcrumbs from those services are gone (frontend assets 16.2 → 6.4 MB; WebContent with TS, JSON and CSS diffs opened ~260 → ~190 MB) — 2026-10-12
- [x] A worktree removed from inside the repository folder (`git worktree add <name>`) no longer stays in the main worktree's Uncommitted (also when removed with `git worktree remove`): a scan that finds a worktree folder made or removed inside another drops that one's cached status; the watcher reacts to `worktrees` going and to a nested worktree folder; the rescan after a git action updates the watch list — 2026-10-15
- [x] History opens a long branch at once (vscode main 1.7 s → a few ms): the walk is unsorted (`git log`'s order) instead of `Sort::TIME`, which read the whole graph first; the commit count comes after the page, from `get_commit_count` on its own repository handle — 2026-10-16
- [x] The scan's merged check walks unsorted too, so it stops at its date cutoff instead of reading the whole graph first (rails-sized history: ~470 ms → ~8 ms when the other branches are recent) — 2026-10-16
- [x] Scans of a repository with many branches no longer spend seconds finding upstreams (frontend's 1412 branches: ~12.5 s → ~10 ms per scan, so new commits show up at once): `refs::upstreams` reads the config and each remote once instead of libgit2's `upstream()` per branch — 2026-10-20

### Releases and updates
- [x] `pnpm release`: build, zip and upload to GitHub releases; ad-hoc signing so
  the app opens on other Macs — 2026-09-26
- [x] Homebrew tap (`gokberkakdeniz/homebrew-tap`), published by `pnpm release` —
  2026-09-27
- [x] In-app updates: sidebar "Update to <version>" row, Gitgel › Check for
  Updates…, Settings › Check for updates; `pnpm release` signs the update and publishes the
  tap's `gitgel/latest.json`; the cask gets `auto_updates true` — 2026-09-30
- [x] Check for Updates… opens an in-app Software Update window (app icon, versions,
  download progress, retry) in place of native dialogs; `update-check` event and
  `check_for_updates` command — 2026-10-05
- [x] Releases are signed with Developer ID and notarized: `release.sh` takes the
  certificate from the keychain and notarizes with the App Store Connect API key in
  `~/.private_keys` (no password on the command line), and checks the signature, the stapled ticket and Gatekeeper
  before uploading; the cask no longer strips the quarantine flag (SPEC §12) — 2026-10-06
- [x] After an update the new version comes to the front focused: it is relaunched
  with `open -n` (a second `Command` exception, `updates.rs`) instead of `app.restart()`, and the
  window takes focus when first shown — 2026-10-06
- [x] Release notes: New / Improved / Fixed defined (a new detail or control in an existing panel or setting is Improved); a feature new in the release gets one line, without its own fixes and tweaks; lines most important first, no control icons, no tiny details (`.claude/agents/changelog-writer.md`, §12) — 2026-10-12
- [x] Update checks run at most every hour (was 6), also on a 5-minute timer so a Mac woken with Gitgel focused finds a new version, and a failed check retries at the next one — 2026-10-13
- [x] Release notes get a `### Changed` group, listed first, for breaking changes (something the user relied on works differently, moved or is gone); SPEC §12 "Release notes", `.claude/agents/changelog-writer.md` — 2026-10-18
- [x] `release.sh` takes its signing settings in Tauri's variables (`APPLE_API_ISSUER`, `APPLE_API_KEY_PATH`, `APPLE_API_KEY`, `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`; was `GITGEL_*`); the issuer id is no longer in the repo and the release stops without `APPLE_API_ISSUER` — 2026-11-10
- [x] What's New after an update marks what is new: the sub names the version updated from, each newer version has a "new" pill and an "Earlier" rule starts the ones seen before (several versions skipped show as such); canvas U2 — 2026-11-15
- [x] A found update shows with the sidebar hidden too: the header's show-sidebar button gets an accent dot and names the version (the "Update to" row is in the sidebar, out of sight on a Review with it hidden); canvas PageHeader `update` — 2026-11-15
- [x] Releases go to the gitgel repository only: the zip, a versionless copy for the cask, the signed update and `latest.json` are assets of its GitHub release; the app's update endpoint is `releases/latest/download/latest.json`; the tap's cask is fixed (`version :latest`), and the tap is not written any more — 2026-11-15
  - note: installs up to 0.2.5 read the tap's feed, so they update once by `brew reinstall --cask gitgel` (user decision 2026-11-15).

### Docs, fixtures and dev workflow
- [x] Docs: task list and design handoff merged into `docs/SPEC.md` — 2026-09-27
- [x] Docs: tasks moved to `docs/TASKS.md`; finished tasks keep one line — 2026-09-27
- [x] Docs: `docs/NOTES.md` handoff notes for the design assistant (stale `.dc.html`
  states, launch fallback) — 2026-09-28
- [x] Fixtures: web-app gets six 59–96 character branch names (two differing only
  at the end, one checked out in `wt/session-cookie` with a modified file, one squash-merged)
  — 2026-09-30
- [x] Dev builds rebuild when package.json's version changes (no false update
  offer) — 2026-09-30
- [x] Dev: a change to a store module (`state/*.ts`, `scripts/runs.ts`) reloads the
  page instead of hot-swapping it, which left the event listeners on the old store (runs stuck
  on running) — 2026-10-04
- [x] Dev builds add Window › Show Web Inspector (⌥⌘I) and Reload Page (⌥⌘R) — 2026-10-17
- [x] README: screenshots and an animated WebP demo (`docs/assets/`), taken on `scripts/make-demo.sh`'s
  demo repositories — 2026-11-10
- [x] Linting: `pnpm lint` (Biome: linter and formatter check; `pnpm format` rewrites) for JS, TS,
  CSS, JSON and HTML, and a pre-commit hook (`.githooks/pre-commit`) that runs it with `tsc`,
  `pnpm i18n:check`, `cargo fmt --check` and clippy — 2026-11-14
- [x] Commit messages must be Conventional Commits (`.githooks/commit-msg`) — 2026-11-14
- [x] Perf repositories: `scripts/make-perf.mjs` builds the slow scans of
  `docs/SCAN-PERFORMANCE.md` (frontend with 543k commits, 1454 branches, 19 worktrees, 40
  stashes) in `~/gitgel-perf`, with `open`, `scans`, `fetch` and `churn` — 2026-12-06

---

## Open

### Phase 31 — Faster first scan

From `docs/SCAN-PERFORMANCE.md` (items 2 and 3 of "What we can do"; the upstream config change,
item 1, was left out: user decision 2026-12-06). Measure before and after each task with
`node scripts/make-perf.mjs large` (`open large`, then `scans large`): the first frontend scan
there is ~12 s, its `status 19×` ~6.6 s.

#### T31.1 Worktrees of a repo read in parallel
- **Depends on:** –
- **Why:** a cold start reads the 19 worktrees of one repo one after the other (~32 s in the
  user's log, 6.6 s on the perf repos); user request 2026-12-06.
- **Spec:** SPEC §2 "Performance", §10 "Caches" (working-tree state).
- **Files:** `src-tauri/src/scan.rs`, maybe `src-tauri/src/timing.rs`.
- **Steps:**
  1. In `fill`, after the worktree list and before the branch loop, read the working-tree state
     (`cached_uncommitted`) of every worktree that has a HEAD and no cached state, up to 4 at a
     time (`std::thread::scope`): linked worktrees each through their own pooled repository
     (`ctx.pool.get`), the main worktree on the scan's thread with the repository it already
     holds (never lock it from another thread). `summarize` then finds them in the cache.
  2. Keep the lock order (main repo, then worktree) and never hold the cache lock while git2
     works.
  3. Timings: log the parallel step as `status N× <wall ms>` so the line stays comparable.
  4. A test: a repo with three worktrees with changes; the scan's entries carry the same
     uncommitted counts as before.
- **Acceptance:** same scan results; on `make-perf.mjs large` the first frontend scan's status
  takes about a quarter of before; memory peak noted in the checkpoint.

#### T31.2 ✋ Checkpoint — parallel worktree reads
- Show the before / after scan lines on the perf repos (first scan and the refresh button).

#### T31.3 Two-phase full scan
- **Depends on:** T31.1
- **Why:** rows on screen before their counts; the user chose dots in place, recent branches
  waiting under older, and no saved list at launch (2026-12-06).
- **Spec:** SPEC §1 "Active branch", §8 (`EntrySummary.pending`, `RepoScan.pending`,
  `StashInfo.pending`), §10 "Two-phase full scan".
- **Files:** `src-tauri/src/scan.rs`, `src-tauri/src/model.rs`, `src/lib/types.ts`.
- **Steps:**
  1. A cache-only mode for `scan_repo` / `fill` / `summarize` / `stashes`: take what the caches
     hold and mark the rest `pending` instead of computing it (committed stats, working-tree
     state, stash changes; the merged walk only when its cached state is for the current base).
  2. `scan_all`: per repo thread, phase 1 in cache-only mode, `store` + emit, then, only when
     something was pending, phase 2 as today and `store` + emit. Watcher rescans and
     `summarize_one` stay one-phase.
  3. The watcher race (SPEC §10): `update_worktree` and phase 2 both write the stored scan. Make
     phase 2 not overwrite a worktree's newer count (e.g. a per-worktree generation in the cache
     bumped when the watcher drops it; phase 2 rereads a worktree whose generation moved).
  4. Tests: phase 1 on a cold cache gives pending entries and a recent branch under others;
     phase 2 gives the one-phase result; warm caches give one non-pending phase.
- **Acceptance:** on `make-perf.mjs large` the first `repo-updated` of frontend arrives in about
  a second; the final scan equals today's.

#### T31.4 Pending values in the Branches rows and stashes
- **Depends on:** T31.3
- **Spec:** SPEC §5 Branches (row line 2 "Diff", the first-scan line, Stashes rows).
- **Reference:** add a pending row (and a pending stash row) to the Branches artboard of the
  "Gitgel App Flow" canvas, publish it, copy the changed screen into `design/screens/` (CLAUDE.md).
- **Files:** the Branches row and stash row components, `src/lib/types.ts` consumers, the i18n
  files ("Counting…" in en and tr).
- **Steps:**
  1. A small `PendingDot` (6px, `text.faint`, pulsing; kept under reduced motion).
  2. Row line 2: dots for the unknown parts, no state / conflicts pill while pending; the age is
     the tip's. Stash rows: a dot for `N files`.
  3. Anything that reads `ahead`, `files` or `uncommitted` as "—" / 0 (filters, project counts,
     merged checks in menus) must treat a pending entry as unknown, not as 0.
- **Acceptance:** on `make-perf.mjs large` the rows appear with dots, which turn into counts
  without the rows jumping in height; `pnpm test` and lint pass.

#### T31.5 ✋ Checkpoint — two-phase scan
- Launch on the perf repos (`open large`): rows first, counts after; the refresh button; a
  file change in a worktree during phase 2 still shows.
