import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { branchCommands } from '../../commands/branch';
import { entryGoItem } from '../../commands/global';
import { useCommandSource, type Command } from '../../commands/registry';
import { BranchIcon, CheckIcon, ChevronDownIcon, CopyIcon, Icon, MoreVerticalIcon } from '../../components/icons';
import { BaseMenu } from '../../components/BaseMenu/BaseMenu';
import { IconButton } from '../../components/IconButton';
import { Input } from '../../components/Input';
import { Menu, MenuDivider, MenuItem, MenuLabel } from '../../components/Menu';
import { Popover } from '../../components/Popover';
import { ResizeHandle, useStoredWidth } from '../../components/ResizeHandle';
import { askDiscard, targetOf } from '../../discard/discard';
import { range, toggled, usePicks } from '../../discard/picks';
import { PageHeader } from '../../components/PageHeader/PageHeader';
import { Pill } from '../../components/Pill';
import { Banner } from '../../components/Banner';
import { Button } from '../../components/Button';
import { ConfirmModal } from '../../components/ConfirmModal';
import { startGitAction, useRuns } from '../../scripts/runs';
import { providerOrder } from '../../lib/ai';
import { ScriptsMenu } from '../../scripts/ScriptsMenu';
import { conflictOf, conflictsTooltip, useGitActionRunning } from '../../sync/operation';
import { OperationBanner, OperationPill } from '../../sync/OperationUi';
import { SyncButtons, SyncItems } from '../../sync/SyncButtons';
import { DeleteBranchItem } from '../../sync/DeleteBranch';
import {
  divergedBanner,
  fetchRepo,
  forcePushBranch,
  pullBranch,
  syncState,
  upstreamLabel,
  upstreamTitle,
  type SyncTarget,
} from '../../sync/sync';
import { StashActions } from '../../stash/StashActions';
import { StashBar } from '../../stash/StashBar';
import { StashSelection } from '../../stash/StashSelection';
import { StashDialog, stashPush } from '../../stash/StashDialog';
import { PageMenu } from '../../components/PageMenu';
import { rescanAll } from '../../lib/events';
import { ageText, ageTitle, cnt, formatCount } from '../../lib/format';
import { t } from '../../i18n';
import {
  getAiStatus,
  getCommitChanges,
  getHistory,
  getRangeChanges,
  getIndexChanges,
  getRemoteUrl,
  getReview,
  getStashChanges,
  generateMessageStart,
  gitCommit,
  gitCreateTag,
  gitDeleteTag,
  gitPushTag,
  getTagRemote,
  gitIgnore,
  gitReorder,
  gitReset,
  gitRevert,
  gitReword,
  gitSquash,
  gitUndoCommit,
  openRemoteLink,
} from '../../lib/ipc';
import { isTextField } from '../../lib/shortcuts';
import { basename, tildifyHome } from '../../lib/paths';
import type {
  AiStatus,
  CommitChanges,
  CommitFiles,
  CommitProvider,
  EntryRef,
  EntrySummary,
  FileChange,
  HistoryCommit,
  RangeChanges,
  ReviewGroup,
  ReviewTarget,
  StashChanges,
  StashLines,
} from '../../lib/types';
import { useCopy } from '../../lib/useCopy';
import { writeText } from '@tauri-apps/plugin-clipboard-manager';
import { useInvoke } from '../../lib/useInvoke';
import { next, prev } from '../../monaco/changeNav';
import { commitUrl } from '../../monaco/reference';
import { DiffView, type DiffNav, type LineStage, type NavInfo } from '../../monaco/DiffView';
import { CopyBranchItem, EntryMenuNote, OpenItems, useEntryFolder, useRepoFolder } from '../../components/OpenItems';
import { useData } from '../../state/data';
import { type CommitDraft, commitDraftKey, EMPTY_COMMIT_DRAFT, useUi } from '../../state/ui';
import { DiffStat, FileBar, FileRow, StashSection, useDiffView, type FileActions } from './parts';
import { ListRail, type RailFiles, type RailRow, useListColumn } from './rail';
import parts from './parts.module.css';
import { reviewStashes, type ReviewStash } from './stashes';
import { CopyableSubtitle, editProject, ReviewHeader, selectWhole } from './header';
import { conflictsBanner } from './banners';
import styles from './Review.module.css';
import { AmendModal } from './AmendModal';
import { CherryPickMenu, cherryTargets } from './CherryPickMenu';
import { openCheckout } from '../../sync/CheckoutBranch';
import { NewBranchForm } from '../../sync/NewBranch';
import { DeleteTagModal } from './DeleteTagModal';
import { CommitForm } from './CommitForm';
import { generateMessage } from './generate';
import { reorderSpan, useCommitDrag } from './reorder';
import { ResetModal } from './ResetModal';
import { SquashModal } from './SquashModal';
import { TagModal } from './TagModal';
import { requestStage, requestStageLines, useStage, withMoves, type StageOp, type StageTo } from './stage';
import { SwitchBranchDialog } from './SwitchBranch';
import {
  NotesButton,
  notesEntry,
  useDiffNotes,
  useNoteJump,
  useNotePlaces,
  useNotesList,
  type NotesEntry,
} from './notes';
import { historyRows, initials, isBot, lineRows, whenLabel, type HistoryRow } from './rows';

/** Commits asked for at a time; scrolling near the end asks for this many more. */
const PAGE = 200;
const WIP = 'wip';
/** A stash row's id in the list: `stash:<sha>`. */
const stashRow = (sha: string) => `stash:${sha}`;

interface Props {
  repoId: string;
  rev: string;
  backLabel: string;
  /** A deleted branch's last tip (`rev` is its SHA): the subtitle names the branch and says so. */
  lastKnown?: { branch: string | null };
  /** Project scope (SPEC §5): this branch is the project's open entry. */
  project?: ProjectScope;
}

/** A project's review around its open entry (SPEC §5, project scope). */
export interface ProjectScope {
  projectId: string;
  projectName: string;
  /** Every reviewable entry, in project order (the open one too). */
  groups: ReviewGroup[];
  notInReview: number;
  onOpen: (key: string) => void;
  /** The row picked when this entry was open before, while the screen is open. */
  pick: { get: () => string | null; set: (row: string | null) => void };
}

/** Review of one branch (SPEC §5, branch scope): the rev the target names, else its branch, else
 * the SHA a detached worktree is on. */
export function BranchReview({
  target,
  backLabel,
}: {
  target: Extract<ReviewTarget, { kind: 'branch' }>;
  backLabel: string;
}) {
  const headSha = useData((s) =>
    target.worktreePath
      ? s.scan[target.repoId]?.active.find((e) => e.worktreePath === target.worktreePath)?.headSha
      : undefined,
  );
  const rev = target.rev ?? target.tipOverride ?? target.branch ?? headSha ?? null;
  if (!rev) return null;
  return (
    <BranchView
      repoId={target.repoId}
      rev={rev}
      backLabel={backLabel}
      lastKnown={target.tipOverride ? { branch: target.branch } : undefined}
    />
  );
}

/** A project's review (SPEC §5, project scope): one entry open at a time, the one a project row
 * asked for, else the first; each keeps its picked row while the screen is open. */
export function ProjectReview({
  projectId,
  backLabel,
  focusKey,
}: {
  projectId: string;
  backLabel: string;
  focusKey?: string;
}) {
  const projects = useData((s) => s.config?.projects);
  const project = projects?.find((p) => p.id === projectId);
  const repoIds = useMemo(() => [...new Set(project?.entries.map((e) => e.repoId) ?? [])], [project]);
  const { data, error } = useInvoke(() => getReview({ kind: 'project', projectId }), [projectId], {
    repoIds,
    onConfig: true,
  });
  const groups = useMemo(() => data?.groups ?? [], [data]);
  const [openKey, setOpenKey] = useState<string | null>(focusKey ?? null);
  const picks = useRef(new Map<string, string | null>());
  const open = groups.find((g) => g.entry.key === openKey) ?? groups[0];
  const scope = useMemo<ProjectScope | null>(
    () =>
      open
        ? {
            projectId,
            projectName: project?.name ?? '',
            groups,
            notInReview: data?.notInReview.length ?? 0,
            onOpen: setOpenKey,
            pick: {
              get: () => picks.current.get(open.entry.key) ?? null,
              set: (row) => {
                picks.current.set(open.entry.key, row);
              },
            },
          }
        : null,
    [open, projectId, project?.name, groups, data],
  );
  // ⌘P lists the project's entries; picking one opens it here.
  useCommandSource(() => ({
    go: groups.map((g) => entryGoItem(g.entry, project?.name ?? '', () => setOpenKey(g.entry.key), g === open)),
  }));
  const rev = open ? (open.entry.branch ?? open.entry.headSha) : null;
  if (!open || !scope || !rev)
    return (
      <div className={parts.screen}>
        <ReviewHeader entry={undefined} target={{ kind: 'project', projectId }} backLabel={backLabel} stashes={[]}>
          {null}
        </ReviewHeader>
        {(data || error) && <div className={parts.empty}>{error?.message ?? t('review.nothingToReview')}</div>}
      </div>
    );
  return <BranchView key={open.entry.key} repoId={open.entry.repoId} rev={rev} backLabel={backLabel} project={scope} />;
}

/** A repository's stash stack (SPEC §5, stash scope), opened from Branches: the stashes are the
 * list column, the picked one (the one asked for, else the newest) on the right. */
export function StashReview({ repoId, backLabel, focusKey }: { repoId: string; backLabel: string; focusKey?: string }) {
  const projects = useData((s) => s.config?.projects);
  const scans = useData((s) => s.scan);
  const repos = useData((s) => s.config?.repos);
  const stashes = useMemo(() => reviewStashes({ kind: 'stashes', repoId }, projects, scans), [repoId, projects, scans]);
  const [picked, setPicked] = useState<string | null>(focusKey ?? null);
  const stash = stashes.find((x) => x.sha === picked) ?? stashes[0];
  const [data, setData] = useState<Record<string, StashChanges>>({});
  const requested = useRef(new Set<string>());
  const load = (st: ReviewStash | undefined) => {
    if (!st || requested.current.has(st.sha)) return;
    requested.current.add(st.sha);
    getStashChanges(st.repoId, st.sha).then(
      (c) => setData((d) => ({ ...d, [c.sha]: c })),
      (e) => {
        console.error('stash changes failed', e);
        requested.current.delete(st.sha);
      },
    );
  };
  useEffect(() => load(stash), [stash]);
  const changes = stash ? data[stash.sha] : undefined;
  const base = changes?.base ?? stash?.base ?? '';
  const files = changes?.files ?? [];
  const [path, setPath] = useState<string | null>(null);
  const fileIndex = Math.max(
    0,
    files.findIndex((f) => f.path === path),
  );
  const file = files[fileIndex];
  const [land, setLand] = useState<'first' | 'last'>('first');
  const [nav, setNav] = useState<NavInfo>({ index: null, count: 0 });
  const diffNav = useRef<DiffNav | null>(null);
  const ids = files.map((f) => f.path);
  const step = (dir: 1 | -1) => {
    const r = (dir > 0 ? next : prev)({ index: nav.index, count: nav.count, files: ids, fileIndex });
    if (r?.kind === 'hunk') diffNav.current?.goTo(r.index);
    if (r?.kind === 'file') {
      setPath(r.key);
      setLand(r.land);
    }
  };
  const stepRef = useRef(step);
  stepRef.current = step;
  const view = useDiffView();
  const listPane = useRef<HTMLDivElement>(null);
  const railPane = useRef<HTMLElement>(null);
  const [listWidth, setListWidth] = useStoredWidth('gitgel.historyListWidth');
  const { hidden: listHidden, rail: railShown, live: liveWidth, setLive: setLiveWidth } = useListColumn();
  const pick = (sha: string) => {
    setPicked(sha);
    setPath(null);
    setLand('first');
  };
  // Several stashes (a row's checkbox, ⌘ / ⇧-click, ⌘A): the pane then acts on them together.
  // Listed in lib/shortcuts.ts.
  const order = useMemo(() => stashes.map((s) => s.sha), [stashes]);
  const picks = usePicks(order, stash?.sha ?? null, repoId);
  const allRef = useRef(picks.all);
  allRef.current = picks.all;
  const several = stashes.length > 1;
  const pickedStashes = stashes.filter((s) => picks.picked.includes(s.sha));
  const picking = pickedStashes.length > 0;
  // The selection pane lists the picked stashes' files.
  const pickedKey = pickedStashes.map((s) => s.sha).join(' ');
  useEffect(() => pickedStashes.forEach(load), [pickedKey]);
  useEffect(() => {
    if (!several) return;
    const onKey = (e: KeyboardEvent) => {
      if (!e.metaKey || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'a') return;
      if (isTextField(e.target) || useUi.getState().modalCount > 0) return;
      // In the diff ⌘A selects its text.
      if ((e.target as HTMLElement | null)?.closest?.('.monaco-editor')) return;
      if (document.querySelector('[data-popover]')) return;
      e.preventDefault();
      allRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [several]);
  return (
    <div className={parts.screen}>
      <ReviewHeader entry={undefined} target={{ kind: 'stashes', repoId }} backLabel={backLabel} stashes={stashes}>
        {stash && <StashActions stashes={picking ? pickedStashes : [stash]} />}
        <PageMenu>
          {(close) => (
            <MenuItem
              icon="refresh"
              onSelect={() => {
                close();
                void rescanAll(true);
              }}
            >
              {t('review.refresh')}
            </MenuItem>
          )}
        </PageMenu>
      </ReviewHeader>
      <div className={parts.body}>
        {railShown && <ListRail ref={railPane} />}
        <div
          ref={listPane}
          className={styles.listPane}
          style={paneStyle(railShown, liveWidth ?? listWidth, liveWidth !== null)}
        >
          <div className={styles.stashStack}>
            {stashes.length > 0 && (
              <StashSection
                stashes={stashes}
                picked={picking ? undefined : stash?.sha}
                changes={changes}
                file={file?.path}
                divider={false}
                withRepo={false}
                picks={picks}
                onPick={pick}
                onFile={(p) => {
                  setPath(p);
                  setLand('first');
                }}
              />
            )}
          </div>
        </div>
        {/* Kept while hidden, on the rail's edge: dragged out, the column shows again. */}
        <ResizeHandle
          pane={listHidden ? railPane : listPane}
          min={280}
          max={640}
          onResize={setListWidth}
          onReset={() => setListWidth(null)}
          onCollapse={() => useUi.getState().setReviewListHidden(true)}
          collapsed={listHidden}
          onPreview={setLiveWidth}
          onExpand={() => useUi.getState().setReviewListHidden(false)}
          label={t('history.resizeList')}
        />
        <section className={parts.main}>
          {!stash ? (
            <div className={parts.empty}>{t('review.noStashes')}</div>
          ) : picking ? (
            <StashSelection
              stashes={pickedStashes}
              changes={data}
              folderOf={(id) => repos?.find((r) => r.id === id)?.path ?? null}
              onFile={(sha, p) => {
                picks.clear();
                setPicked(sha);
                setPath(p);
                setLand('first');
              }}
              onAll={pickedStashes.length < stashes.length ? picks.all : undefined}
              onClear={picks.clear}
            />
          ) : (
            <>
              <StashBar stash={stash} base={base} />
              {file ? (
                <>
                  <FileBar
                    file={file}
                    label={`${base.slice(0, 7)} ↔ stash@{${stash.index}}`}
                    view={view}
                    nav={nav}
                    place={{ at: fileIndex + 1, of: ids.length }}
                    prevFile={fileIndex > 0 ? `\u0000${ids[fileIndex - 1]}` : undefined}
                    nextFile={fileIndex < ids.length - 1 ? `\u0000${ids[fileIndex + 1]}` : undefined}
                    onStep={step}
                  />
                  <DiffView
                    repoId={stash.repoId}
                    worktreePath={null}
                    folder={repos?.find((r) => r.id === stash.repoId)?.path ?? null}
                    commit={null}
                    parent={null}
                    change={file}
                    mode="committed"
                    fileKey={`${stash.sha}\u0000${file.path}`}
                    land={land}
                    onNav={setNav}
                    onStep={(dir) => stepRef.current(dir)}
                    navRef={diffNav}
                    layout={view.layout}
                    ignoreWhitespace={view.ignoreWs}
                    tabSize={view.tabSize}
                    onToggleLayout={() => view.viewRef.current.toggleLayout()}
                    onToggleWhitespace={() => view.viewRef.current.toggleWs()}
                    context={view.context}
                    contextLines={view.contextLines}
                    onToggleContext={() => view.viewRef.current.toggleContext()}
                    onCommitStep={() => {}}
                    onFocusFilter={() => {}}
                    compareLabel={`${base.slice(0, 7)} ↔ stash@{${stash.index}}`}
                  />
                </>
              ) : (
                changes && <div className={parts.empty}>{t('review.noChanges')}</div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

/** One branch's Review (SPEC §5, §16): its log, Uncommitted and stashes on the left, the picked
 * row's files and diff on the right. */
export function BranchView({ repoId, rev, backLabel, lastKnown, project }: Props) {
  const repoScan = useData((s) => s.scan[repoId]);
  const repoName = repoScan?.name ?? '';
  // The entry for this rev, when it is an active branch (or a detached worktree's SHA): its base
  // draws the base line, its worktree the Uncommitted row.
  const entry: EntrySummary | undefined = repoScan?.active.find(
    (e) => e.branch === rev || (e.branch === null && e.headSha === rev),
  );
  const base = entry?.base ?? null;
  // The files' right-click menu opens them from the worktree, else from the repository folder.
  const repoFolder = useRepoFolder(repoId);
  const entryFolder = useEntryFolder(entry);
  const folder = entry ? entryFolder : repoFolder;

  // Search, debounced; a new query starts again from the first page.
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(query.trim()), 200);
    return () => window.clearTimeout(timer);
  }, [query]);
  // A file's history (SPEC §16 "File history"): the search `path:<file>`, at once.
  const searchNow = (text: string) => {
    setQuery(text);
    setSearch(text);
  };
  const fileHistory = (file: string) => searchNow(`path:${file}`);
  const historyOf = search.startsWith('path:') ? search.slice(5).trim() : null;
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => setLimit(PAGE), [search]);
  const { data, error, loading } = useInvoke(
    () => getHistory(repoId, rev, base, search, limit),
    [repoId, rev, base, search, limit],
    { repoIds: [repoId] },
  );
  const commits = useMemo(() => data?.commits ?? [], [data]);
  const tip = data?.tip ?? null;

  // Uncommitted: a checked-out branch with changes in its working tree, never while searching.
  // While the scan has not counted them yet (`pending`), the files are read here to find out.
  const dirtyOrUnknown =
    !!entry?.worktreePath && ((entry.uncommitted ?? 0) > 0 || (entry.pending && entry.uncommitted === null));
  const { data: wipReview } = useInvoke(
    () =>
      getReview({
        kind: 'branch',
        repoId,
        branch: entry?.branch ?? null,
        worktreePath: entry?.worktreePath ?? null,
        tipOverride: null,
      }),
    [repoId, entry?.key],
    // Also while searching: the Stash button needs the files.
    { repoIds: [repoId], enabled: dirtyOrUnknown },
  );
  const wipFiles = wipReview?.groups[0]?.files.uncommitted ?? [];
  const wip = !search && dirtyOrUnknown && ((entry?.uncommitted ?? 0) > 0 || wipFiles.length > 0);

  // Commit (W1a): Uncommitted's files in Staged (HEAD ↔ index) and Unstaged (index ↔ working
  // tree), git's index as it is; + / − stage and unstage at once (stage.ts), and the commit takes
  // what is staged.
  const entryRef: EntryRef | null = entry
    ? { repoId, branch: entry.branch, worktreePath: entry.branch === null ? entry.worktreePath : null }
    : null;
  const entryKey = entry?.key ?? '';
  const stageDone = useStage((s) => s.done[entryKey] ?? 0);
  const { data: indexRead } = useInvoke(() => getIndexChanges(entryRef!), [repoId, entry?.key, stageDone], {
    repoIds: [repoId],
    enabled: wip && !!entryRef,
  });
  const moves = useStage((s) => s.over[entryKey]);
  const staging = useStage((s) => !!s.busy[repoId]);
  // The index read again with nothing in flight: the moves are in it now.
  useEffect(() => {
    if (indexRead && !useStage.getState().busy[repoId]) useStage.getState().settle(entryKey);
  }, [indexRead, repoId, entryKey]);
  const index = useMemo(() => (indexRead ? withMoves(indexRead, wipFiles, moves) : null), [indexRead, wipFiles, moves]);
  const staged = index?.staged ?? [];
  const unstaged = index?.unstaged ?? [];
  const stagePaths = (f: FileChange) => (f.oldPath ? [f.path, f.oldPath] : [f.path]);
  /** Moves files into Staged or out of it, whole. */
  const stageFiles = (list: FileChange[], to: StageTo) => {
    if (!entry || !entryRef) return;
    const where = (path: string): StageOp['from'] => {
      const s = staged.some((f) => f.path === path);
      const u = unstaged.some((f) => f.path === path);
      return s && u ? 'both' : s ? 'staged' : 'unstaged';
    };
    const seen = new Set<string>();
    const ops: StageOp[] = list
      .filter((f) => !seen.has(f.path) && !!seen.add(f.path))
      .map((f) => ({ path: f.path, paths: stagePaths(f), to, from: where(f.path) }));
    requestStage(stageTarget(entry, entryRef), ops);
  };
  const stageTarget = (e: NonNullable<typeof entry>, ref: EntryRef) => ({
    entry: ref,
    entryKey: e.key,
    repoId,
    label: `${repoName} / ${e.branch ?? e.shortSha ?? ''}`,
  });
  // The form is kept per branch in the store, so leaving Review and coming back keeps it.
  const draftKey = commitDraftKey(repoId, rev);
  const { summary, description, amending } = useUi((s) => s.commitDrafts[draftKey]) ?? EMPTY_COMMIT_DRAFT;
  const setDraft = (patch: Partial<CommitDraft>, key = draftKey) => useUi.getState().setCommitDraft(key, patch);
  const [askAmend, setAskAmend] = useState<HistoryCommit | null>(null);
  // Generate message (SPEC §15): the provider's CLI writes the form for the checked files.
  // The default is the topmost switched-on provider in menu order (Settings › AI).
  const ai = useData((s) => s.config?.settings.ai ?? null);
  // Whether each CLI is installed; null while unknown (nothing is disabled).
  const [aiStatus, setAiStatus] = useState<AiStatus[] | null>(null);
  useEffect(() => {
    if (ai && !ai.enabled) {
      setAiStatus(null);
      return;
    }
    void getAiStatus().then(setAiStatus, () => {});
  }, [ai?.enabled]);
  // The menu lists the switched-on and installed providers in menu order (all while
  // the install state is unknown).
  const enabledProviders = useMemo(
    () => providerOrder(ai?.order ?? []).filter((id) => ai === null || ai[id]?.enabled !== false),
    [ai],
  );
  const menuProviders = useMemo(
    () => enabledProviders.filter((id) => aiStatus === null || aiStatus.some((s) => s.id === id && s.installed)),
    [enabledProviders, aiStatus],
  );
  // The bolt's provider: the menu's topmost; none when nothing switched on is installed.
  const provider = menuProviders[0] ?? null;
  const [generating, setGenerating] = useState(false);
  // The generation this form waits for; a late answer never unlocks a newer one.
  const genRun = useRef<string | null>(null);
  useEffect(() => {
    genRun.current = null;
    setGenerating(false);
  }, [repoId, rev]);
  // The commit running for this entry, and how the last one ended.
  const committing = useRuns((s) =>
    Object.values(s.runs).some(
      (r) => r.scriptId === 'git:commit' && r.status === 'running' && r.entryKey === entry?.key,
    ),
  );
  const lastCommit = useRuns(
    (s) =>
      Object.values(s.runs)
        .filter((r) => r.scriptId === 'git:commit' && r.entryKey === entry?.key)
        .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))[0],
  );
  const commitFailed =
    !!lastCommit && lastCommit.status === 'exited' && lastCommit.exitCode !== 0 && !lastCommit.stopped;
  const included = wip ? staged : [];
  const commitNow = (files: CommitFiles) => {
    if (!entryRef) return;
    // Retry and Commit Without Hooks send the same files and message again.
    const again = (noVerify: boolean) => commitNow({ ...files, noVerify });
    const amend = !!files.amend;
    const name = amend ? t('amend.button') : t('history.commitBtn');
    const running = amend ? t('history.amending') : t('history.committing');
    void startGitAction(name, running, () => gitCommit(entryRef, files), {
      done: amend ? t('history.amended', { rev }) : t('history.committedTo', { rev }),
      onStart: (runId) => {
        const key = draftKey;
        // The form empties when the commit lands; a failed one keeps the message.
        const ended = () => {
          const r = useRuns.getState().runs[runId];
          if (!r || r.status === 'running') return false;
          if (r.status === 'exited' && r.exitCode === 0) setDraft(EMPTY_COMMIT_DRAFT, key);
          return true;
        };
        if (ended()) return;
        const off = useRuns.subscribe(() => ended() && off());
      },
      again: {
        retry: () => again(false),
        skipHooks: files.noVerify ? undefined : () => again(true),
      },
    });
  };
  const commitChecked = () =>
    commitNow({
      summary,
      description,
      noVerify: false,
      amend: amending?.sha ?? null,
    });
  const beginAmend = (c: HistoryCommit) => {
    setDraft({
      amending: amending ?? { sha: c.sha, short: c.shortSha, summary, description },
      summary: c.subject,
      description: c.body,
    });
    if (wip) pick(WIP);
  };
  // A commit already on the remote asks first (Settings › Prompts can turn that off).
  const startAmend = (c: HistoryCommit) => {
    const up = data?.upstream;
    const pushed = !!up?.name && up.ahead === 0;
    const ask = useData.getState().config?.settings.prompts.amendPushed !== false;
    if (pushed && ask) setAskAmend(c);
    else beginAmend(c);
  };
  // Undo Commit (Hi10): only the newest commit, one parent, not on the remote yet.
  const undoable = (c: HistoryCommit) =>
    c.sha === tip &&
    c.parents === 1 &&
    !!entry?.worktreePath &&
    !entry.operation &&
    !committing &&
    amending?.sha !== c.sha &&
    !(data?.upstream?.name && data.upstream.ahead === 0);
  const undoCommit = (c: HistoryCommit) => {
    if (!entryRef) return;
    const key = draftKey;
    void startGitAction(t('undo.act'), t('undo.running'), () => gitUndoCommit(entryRef, c.sha), {
      done: t('undo.done', { sha: c.shortSha }),
      onStart: (runId) => {
        // Its message comes back to an empty form, as in GitHub Desktop.
        const ended = () => {
          const r = useRuns.getState().runs[runId];
          if (!r || r.status === 'running') return false;
          const now = useUi.getState().commitDrafts[key] ?? EMPTY_COMMIT_DRAFT;
          if (r.status === 'exited' && r.exitCode === 0 && !now.summary && !now.description && !now.amending)
            setDraft({ summary: c.subject, description: c.body }, key);
          return true;
        };
        if (ended()) return;
        const off = useRuns.subscribe(() => ended() && off());
      },
    });
  };
  // Revert Changes: any commit of the checked-out branch, a new commit undoing it.
  const revertable = (c: HistoryCommit) =>
    !!entry?.worktreePath && !entry.operation && !committing && amending?.sha !== c.sha;
  const revertCommit = (c: HistoryCommit) => {
    if (!entryRef) return;
    const sha = c.shortSha;
    void startGitAction(t('revert.act', { sha }), t('revert.running', { sha }), () => gitRevert(entryRef, c.sha), {
      done: t('revert.done', { sha, rev }),
    });
  };
  // Reset to Commit: the checked-out branch back to a commit under its newest one; asks first.
  const resettable = (c: HistoryCommit) =>
    !!entry?.worktreePath && !entry.operation && !committing && !amending && !!tip && c.sha !== tip;
  const [askReset, setAskReset] = useState<HistoryCommit | null>(null);
  const resetTo = (c: HistoryCommit, hard: boolean) => {
    if (!entryRef || !tip) return;
    const sha = c.shortSha;
    void startGitAction(
      t('reset.act', { sha }),
      t('reset.running', { sha }),
      () => gitReset(entryRef, c.sha, tip, hard),
      {
        done: t('reset.done', { sha, rev }),
      },
    );
  };
  // Open Permalink: a commit the branch's remote has (below the upstream line), on a host whose
  // commit pages are known.
  const { data: remoteInfo } = useInvoke(() => getRemoteUrl(repoId), [repoId]);
  const webRemote = remoteInfo && remoteInfo.kind !== 'other' ? remoteInfo : null;
  const onRemote = (c: HistoryCommit) => !!data?.upstream?.name && commits.indexOf(c) >= data.upstream.ahead;
  // Create Branch from Commit: New Branch's form with the commit as its base, at the menu's place.
  const [askBranch, setAskBranch] = useState<{ commit: HistoryCommit; at: DOMRect } | null>(null);
  // Create Tag: any commit, checked out or not; the name (and a message) in a dialog.
  const [askTag, setAskTag] = useState<HistoryCommit | null>(null);
  const createTag = (c: HistoryCommit, tag: string, message: string, push: boolean) => {
    if (!entryRef) return;
    void startGitAction(
      t('tag.act', { tag }),
      t('tag.running', { tag }),
      () => gitCreateTag(entryRef, c.sha, tag, message, push),
      { done: push ? t('tag.donePushed', { tag }) : t('tag.done', { tag, sha: c.shortSha }) },
    );
  };
  // Push Tag: no dialog; to the remote Delete Tag's option uses. Left out without one.
  const { data: tagRemote } = useInvoke(() => getTagRemote(repoId), [repoId]);
  const pushTag = (tag: string) => {
    if (!entryRef || !tagRemote) return;
    void startGitAction(t('tag.pushAct', { tag }), t('tag.pushing', { tag }), () => gitPushTag(entryRef, tag), {
      done: t('tag.pushed', { tag, remote: tagRemote }),
    });
  };
  // Delete Tag: asks first; with a remote, there too.
  const [askDeleteTag, setAskDeleteTag] = useState<string | null>(null);
  const deleteTag = (tag: string, remote: boolean) => {
    if (!entryRef) return;
    void startGitAction(
      t('tag.deleteAct', { tag }),
      t('tag.deleting', { tag }),
      () => gitDeleteTag(entryRef, tag, remote),
      { done: t('tag.deleted', { tag }) },
    );
  };
  const stopAmend = () => {
    if (!amending) return;
    setDraft({ summary: amending.summary, description: amending.description, amending: null });
  };
  const generateChecked = (forced?: CommitProvider) => {
    if (!entryRef || generating) return;
    // From the menu: generate with the picked provider at once.
    const active = forced ?? provider;
    if (!active) return;
    // The answer fills the form of the branch it was asked on, never the one shown when it lands.
    const mine = draftKey;
    const stop = () => {
      genRun.current = null;
      setGenerating(false);
    };
    setGenerating(true);
    generateMessage(
      active,
      () => generateMessageStart(entryRef, included.flatMap(stagePaths), active, amending?.sha ?? null),
      {
        started: (runId) => (genRun.current = runId),
        ended: (runId) => {
          if (runId === null || genRun.current === runId) stop();
        },
        answer: (summary, description) => setDraft({ summary, description }, mine),
      },
    );
  };

  // The stashes taken on this branch (§15), or on any branch of the project, under the list; not
  // while searching.
  const allStashes = repoScan?.stashes;
  const projects = useData((s) => s.config?.projects);
  const scans = useData((s) => s.scan);
  const projectId = project?.projectId;
  const stashes: ReviewStash[] = useMemo(
    () =>
      search
        ? []
        : projectId
          ? reviewStashes({ kind: 'project', projectId }, projects, scans)
          : (allStashes ?? []).filter((s) => s.branch === rev).map((s) => ({ ...s, repoId, repoName })),
    [search, allStashes, rev, repoId, repoName, projectId, projects, scans],
  );
  const repos = useData((s) => s.config?.repos);
  // The open entry's group in a project review: its totals, stacked hint and commits' branches.
  const group = project?.groups.find((g) => g.entry.key === entry?.key);
  const stashesShut = useUi((s) => s.reviewStashesShut);
  const fromBranch = useMemo(
    () => Object.fromEntries((group?.commits ?? []).filter((c) => c.fromBranch).map((c) => [c.sha, c.fromBranch!])),
    [group],
  );

  const rows = useMemo(
    () => historyRows(commits, { wip, base, ahead: data?.ahead ?? null, upstream: search ? null : data?.upstream }),
    [commits, wip, base, data, search],
  );
  // A checked-out branch's list opens with Changes (Uncommitted's files, `0` when clean) and
  // Commits headings; each folds what is under it (per branch while the app runs).
  const headed = !search && !!entry?.worktreePath;
  const shutSections = useUi((s) => s.shutSections);
  const changesShut = !!shutSections[`${draftKey}\u0000changes`];
  const commitsShut = headed && !!shutSections[`${draftKey}\u0000commits`];
  const foldList = (part: 'changes' | 'commits') => useUi.getState().toggleSection(`${draftKey}\u0000${part}`);
  // The rows ↑ / ↓ step through, top to bottom: Uncommitted, then the commits (unless folded).
  // The stashes, in their own section under the list (as in Review), are picked by click.
  const order = useMemo(
    () => [...(wip ? [WIP] : []), ...(commitsShut ? [] : commits.map((c) => c.sha))],
    [wip, commits, commitsShut],
  );

  // The picked row: the one asked for while it is listed, else Uncommitted, else the newest commit.
  const [picked, setPicked] = useState<string | null>(() => project?.pick.get() ?? null);
  // A new search starts from its first match; the remembered row is the project's.
  const searched = useRef(search);
  useEffect(() => {
    if (searched.current === search) return;
    searched.current = search;
    setPicked(null);
  }, [search]);
  useEffect(() => {
    project?.pick.set(picked);
  }, [picked, project]);
  const listed = (row: string) => order.includes(row) || stashes.some((s) => stashRow(s.sha) === row);
  const current = picked && listed(picked) ? picked : wip ? WIP : (commits[0]?.sha ?? null);
  // Several rows picked with ⌘ / ⇧-click (Hi12): Uncommitted and commits, shown taken together.
  // `lead` is the end ⇧↑ / ⇧↓ moves; `anchor` the row a range starts from.
  const [multi, setMulti] = useState<string[] | null>(null);
  const [anchor, setAnchor] = useState<string | null>(null);
  const [lead, setLead] = useState<string | null>(null);
  useEffect(() => setMulti(null), [repoId, rev, search]);
  // In list order (newest first); rows that left the list leave it too.
  const selected = useMemo(() => (multi ? order.filter((r) => multi.includes(r)) : []), [multi, order]);
  const isMulti = selected.length > 1;
  // Only rows next to each other have one diff: the oldest one's parent ↔ the newest one.
  const consecutive = selected.every((r, i) => i === 0 || order.indexOf(r) === order.indexOf(selected[i - 1]) + 1);
  const withWip = isMulti && selected[0] === WIP;
  const oldest = isMulti ? selected[selected.length - 1] : null;
  const newest = isMulti && !withWip ? selected[0] : null;
  const { data: rangeChanges } = useInvoke<RangeChanges>(
    () => getRangeChanges(repoId, oldest!, newest, withWip ? (entry?.worktreePath ?? null) : null),
    [repoId, oldest, newest, withWip, entry?.worktreePath],
    { repoIds: [repoId], enabled: isMulti && consecutive && !!oldest },
  );
  const spanned = isMulti && consecutive ? rangeChanges : undefined;
  const commit = isMulti ? undefined : commits.find((c) => c.sha === current);
  // The commit the diff's new side is at; its permalinks need it on the remote.
  const shownCommit = isMulti ? commits.find((c) => c.sha === newest) : commit;
  const stash = isMulti ? undefined : stashes.find((s) => stashRow(s.sha) === current);

  // A commit's files are fetched once (a commit never changes).
  const [changes, setChanges] = useState<Record<string, CommitChanges>>({});
  const requested = useRef(new Set<string>());
  // Also for a dot of the hidden list's rail the pointer rests on.
  const loadChanges = (sha: string) => {
    if (requested.current.has(sha)) return;
    requested.current.add(sha);
    getCommitChanges(repoId, sha).then(
      (c) => setChanges((d) => ({ ...d, [c.sha]: c })),
      (e) => {
        console.error('commit changes failed', e);
        requested.current.delete(sha);
      },
    );
  };
  useEffect(() => {
    if (commit) loadChanges(commit.sha);
  }, [commit, repoId]);
  const commitChanges = commit ? changes[commit.sha] : undefined;

  // A stash's files, fetched once too (a stash never changes).
  const [stashData, setStashData] = useState<Record<string, StashChanges>>({});
  const stashRequested = useRef(new Set<string>());
  useEffect(() => {
    if (!stash || stashRequested.current.has(stash.sha)) return;
    stashRequested.current.add(stash.sha);
    getStashChanges(stash.repoId, stash.sha).then(
      (c) => setStashData((d) => ({ ...d, [c.sha]: c })),
      (e) => {
        console.error('stash changes failed', e);
        stashRequested.current.delete(stash.sha);
      },
    );
  }, [stash]);
  const stashChanges = stash ? stashData[stash.sha] : undefined;
  const stashBase = stashChanges?.base ?? stash?.base ?? '';
  // Several stashes (a row's checkbox, ⌘ / ⇧-click; §15): the pane lists them with their files
  // and the header's Apply | Pop | Drop act on them. Another row picked drops the picks.
  const stashOrder = useMemo(() => stashes.map((s) => s.sha), [stashes]);
  const stashPicks = usePicks(stashOrder, stash?.sha ?? null, `${repoId}\u0000${rev}\u0000${current}\u0000${isMulti}`);
  const pickedStashes = stashes.filter((s) => stashPicks.picked.includes(s.sha));
  const stashPicking = pickedStashes.length > 0;
  const pickedStashKey = pickedStashes.map((s) => s.sha).join(' ');
  useEffect(() => {
    for (const st of pickedStashes) {
      if (stashRequested.current.has(st.sha)) continue;
      stashRequested.current.add(st.sha);
      getStashChanges(st.repoId, st.sha).then(
        (c) => setStashData((d) => ({ ...d, [c.sha]: c })),
        (e) => {
          console.error('stash changes failed', e);
          stashRequested.current.delete(st.sha);
        },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickedStashKey]);

  // The single row shown is Uncommitted.
  const wipShown = current === WIP && !isMulti;
  // Uncommitted's rows: Staged then Unstaged; a file staged and changed again is in both, so a
  // row's id is `s:` / `u:` and its path. Listed under Changes whichever row is picked.
  const wipRows: WipRow[] = wip
    ? [
        ...staged.map((f) => ({ id: `s:${f.path}`, file: f, sec: 's' as const })),
        ...unstaged.map((f) => ({ id: `u:${f.path}`, file: f, sec: 'u' as const })),
      ]
    : [];
  const files: FileChange[] = isMulti
    ? (spanned?.files ?? [])
    : current === WIP
      ? wipRows.map((r) => r.file)
      : stash
        ? (stashChanges?.files ?? [])
        : (commitChanges?.files ?? []);
  const fileIds = wipShown ? wipRows.map((r) => r.id) : files.map((f) => f.path);
  // The row the files are listed under: the picked one, or the oldest of several.
  const filesAt = isMulti ? oldest : current;

  // The file shown (a row id in Uncommitted, else its path): the one picked while the row lists
  // it, else the same file in the other section (it moved there), else the first.
  const [path, setPath] = useState<string | null>(null);
  const moved = path && wipShown ? fileIds.indexOf(`${path.startsWith('s:') ? 'u' : 's'}:${path.slice(2)}`) : -1;
  // In a file's history each commit opens on that file (under its old name before a rename).
  const wanted = historyOf
    ? [
        files.findIndex((f) => f.path === historyOf || f.oldPath === historyOf),
        files.findIndex((f) => basename(f.path) === basename(historyOf)),
      ].find((i) => i >= 0)
    : undefined;
  const fileIndex =
    path && fileIds.includes(path)
      ? fileIds.indexOf(path)
      : moved >= 0
        ? moved
        : wanted !== undefined
          ? wanted
          : files.length > 0
            ? 0
            : -1;
  // The commit a blamed line names (SPEC §5 "Blame"): searched by its SHA, on that file.
  const showCommit = (sha: string, file: string) => {
    searchNow(sha);
    setPath(file);
    setLand('first');
  };
  const file = fileIndex >= 0 ? files[fileIndex] : undefined;
  const fileId = fileIndex >= 0 ? fileIds[fileIndex] : null;
  const wipRow = wipShown && fileIndex >= 0 ? wipRows[fileIndex] : undefined;
  /** What the diff compares: "a41c9e2 ↔ 7f3b2d1", "index ↔ working tree" (the file bar, the change peek). */
  const compareLabel = isMulti
    ? `${spanned?.parent?.slice(0, 7) ?? t('review.emptyTree')} ↔ ${newest ? newest.slice(0, 7) : t('history.workingTree')}`
    : current === WIP
      ? wipRow?.sec === 's'
        ? t('history.headToIndex')
        : t('history.indexToTree')
      : stash
        ? `${stashBase.slice(0, 7)} ↔ stash@{${stash.index}}`
        : `${commitChanges?.parent?.slice(0, 7) ?? t('review.emptyTree')} ↔ ${commit?.shortSha}`;

  // The hidden list's rail (SPEC §5 "Hidden list column"): Changes and the branch's own commits.
  const railRows: RailRow[] = rows.flatMap((r): RailRow[] => {
    if (r.kind === 'wip')
      return [
        {
          key: WIP,
          wip: true,
          title: t('history.changes'),
          meta: t('branches.fileCount', { ...cnt(wipRows.length || (entry?.uncommitted ?? 0)) }),
        },
      ];
    if (r.kind !== 'commit' || r.commit.inBase || commitsShut) return [];
    const c = r.commit;
    return [
      {
        key: c.sha,
        from: !!fromBranch[c.sha],
        title: c.subject,
        meta: [c.shortSha, c.author, c.committedAt ? ageText(c.committedAt) : ''].filter(Boolean).join(' · '),
      },
    ];
  });
  const railFiles = (key: string): RailFiles => {
    if (key !== WIP) {
      const c = changes[key];
      return c && [{ files: c.files.map((f) => ({ id: f.path, file: f })) }];
    }
    const sec = (label: string, list: WipRow[]) => ({ label, files: list.map((w) => ({ id: w.id, file: w.file })) });
    const s = wipRows.filter((w) => w.sec === 's');
    const u = wipRows.filter((w) => w.sec === 'u');
    return s.length && u.length
      ? [sec(t('history.staged'), s), sec(t('history.unstaged'), u)]
      : [{ files: wipRows.map((w) => ({ id: w.id, file: w.file })) }];
  };

  // Notes on lines (SPEC §5 Review "Notes"): the open branch's; a project review can list every
  // branch's. A note opens at its lines: the whole review (the base line), on its file.
  const configRepos = useData((s) => s.config?.repos);
  const notesEntries = useMemo(() => {
    const list = project ? project.groups.map((g) => g.entry) : entry ? [entry] : [];
    return list.flatMap((e) => {
      const n = notesEntry(e, configRepos?.find((r) => r.id === e.repoId)?.path);
      return n ? [n] : [];
    });
  }, [project, entry, configRepos]);
  const notesList = useNotesList();
  const notePlaces = useNotePlaces(
    project && notesList.allBranches ? notesEntries : notesEntries.filter((e) => e.key === entry?.key),
  );
  const branchNotes = useData((s) => (entry ? s.notes[entry.key] : undefined));
  const noteCount = (p: string) =>
    (branchNotes ?? []).filter(
      (n) => n.path === p && (notesList.showResolved || (notePlaces.get(n.id) !== null && !n.resolved)),
    ).length;
  const [noteReveal, setNoteReveal] = useState<{ id: string; seq: number } | null>(null);
  const outdatedNotes = useMemo(
    () => new Set([...notePlaces].flatMap(([id, at]) => (at === null ? [id] : []))),
    [notePlaces],
  );
  const diffNotes = useDiffNotes(stash || !entry ? null : entry.key, file?.path ?? null, noteReveal, outdatedNotes);
  const goNote = (note: { id: string; path: string }, e: NotesEntry) => {
    useNoteJump.getState().go({ key: e.key, noteId: note.id, path: note.path });
    if (project && e.key !== entry?.key) project.onOpen(e.key);
  };
  // Several of Uncommitted's files picked with ⌘ / ⇧-click (Hi8): their right-click menu acts on
  // all of them.
  const picks = usePicks(wipShown ? fileIds : [], fileId, `${repoId}\u0000${rev}\u0000${current}\u0000${isMulti}`);
  /** Discards rows: a Staged row's file goes back to HEAD, an Unstaged row's to what is staged. */
  const discard = (rows: WipRow[], all = false) => {
    if (!entry) return;
    const head = new Set(rows.filter((r) => r.sec === 's').map((r) => r.file.path));
    const seen = new Set<string>();
    const list = rows.map((r) => r.file).filter((f) => !seen.has(f.path) && !!seen.add(f.path));
    const keep = list.filter((f) => !head.has(f.path) && staged.some((x) => x.path === f.path)).map((f) => f.path);
    askDiscard({ targets: [targetOf(entry, list, keep)], all });
  };
  // Stash Changes (P4): all of Uncommitted (`files` null) or the picked files; the dialog asks only
  // for the message. git cannot stash merge conflicts.
  // Stash Changes (P4): picked files (null: all), or picked lines of one file (the diff's menu).
  const [askStash, setAskStash] = useState<{ files: FileChange[] | null; lines?: StashLines } | null>(null);
  const canStash = !!entry?.worktreePath && !entry.operation && entry.conflicts === 0 && wipFiles.length > 0;
  // Add to .gitignore: untracked files only (a tracked one stays tracked), not `.gitignore` itself.
  const ignorable = (list: FileChange[]) =>
    entryRef && entry?.worktreePath && list.every((f) => f.kind === 'U' && basename(f.path) !== '.gitignore')
      ? () => {
          const n = list.length;
          const name = n === 1 ? t('review.ignoreOne') : t('review.ignoreN', { n: String(n) });
          void startGitAction(name, t('review.ignoring'), () =>
            gitIgnore({ ...entryRef, paths: list.map((f) => f.path) }),
          );
        }
      : undefined;
  const wipActions = (row: WipRow): FileActions => {
    const ids = picks.targets(row.id);
    const rows = wipRows.filter((x) => ids.includes(x.id));
    const seen = new Set<string>();
    const shown = rows.filter((r) => !seen.has(r.file.path) && !!seen.add(r.file.path));
    const toStage = rows.filter((r) => r.sec === 'u').map((r) => r.file);
    const toUnstage = rows.filter((r) => r.sec === 's').map((r) => r.file);
    const off = committing || staging;
    return {
      files: shown.map((x) => ({ file: x.file, folder })),
      onHistory: fileHistory,
      onDiscard: () => discard(rows),
      onStash: canStash ? () => setAskStash({ files: shown.map((x) => x.file) }) : undefined,
      onIgnore: ignorable(shown.map((x) => x.file)),
      onStage: off
        ? undefined
        : {
            stage: toStage.length > 0 ? () => stageFiles(toStage, 'staged') : undefined,
            unstage: toUnstage.length > 0 ? () => stageFiles(toUnstage, 'unstaged') : undefined,
          },
    };
  };
  // The diff's Stage / Unstage of picked lines (§15 "Stage"): an Unstaged row stages them, a
  // Staged row takes them out; all of the file goes as the row's + / − does. Left out while a
  // commit or a stage runs, or the row's move is not read back yet.
  const lineStage: LineStage | null =
    wipRow && entry && entryRef && !committing && !staging && wipRow.file.kind !== 'C' && !moves?.[wipRow.file.path]
      ? {
          unstage: wipRow.sec === 's',
          apply: (content, expect) => {
            const f = wipRow.file;
            const unstage = wipRow.sec === 's';
            if (content === null) {
              stageFiles([f], unstage ? 'unstaged' : 'staged');
              return Promise.resolve(true);
            }
            return requestStageLines(stageTarget(entry, entryRef), { path: f.path, content, expect, unstage });
          },
          // Picked lines go back to what is staged (§15 "Discard"); all of them, as the row's
          // Discard Changes….
          discard:
            wipRow.sec === 'u'
              ? (content, expect) => {
                  if (content === null) discard([wipRow]);
                  else
                    askDiscard({
                      targets: [targetOf(entry, [wipRow.file])],
                      all: false,
                      lines: { path: wipRow.file.path, content, expect },
                    });
                }
              : undefined,
          // Picked lines into a stash (§15 "Writing stashes"), after its message (P4); not for a
          // file that is untracked or gone from the working tree.
          stash:
            wipRow.sec === 'u' && canStash && wipRow.file.kind !== 'U' && wipRow.file.kind !== 'D'
              ? (content, rest, expect, expectIndex) =>
                  setAskStash({ files: null, lines: { path: wipRow.file.path, content, rest, expect, expectIndex } })
              : undefined,
        }
      : null;
  // The Uncommitted row's right-click menu: Discard All Changes, Stash All Changes.
  const [wipMenu, setWipMenu] = useState<DOMRect | null>(null);
  // A commit row's right-click menu (Hi10): Amend Commit… on the newest one, Copy SHA. On one of
  // several picked commits (`many`, Hi13): Squash N Commits….
  const [commitMenu, setCommitMenu] = useState<{ commit: HistoryCommit; at: DOMRect; many: boolean } | null>(null);
  // Squash (Hi13): consecutive commits of the checked-out branch (pushed or in the base too), not
  // the branch's first commit, no Uncommitted among them.
  const pickedCommits = isMulti ? selected.flatMap((r) => commits.filter((c) => c.sha === r)) : [];
  const squashable =
    isMulti &&
    consecutive &&
    !withWip &&
    !!entry?.worktreePath &&
    !entry.operation &&
    !committing &&
    pickedCommits.every((c) => c.sha !== amending?.sha) &&
    (pickedCommits[pickedCommits.length - 1]?.parents ?? 0) > 0;
  // A commit below the upstream line is on the remote: the branch will need a force push.
  const squashPushed =
    !!data?.upstream?.name && commits.indexOf(pickedCommits[pickedCommits.length - 1]) >= data.upstream.ahead;
  const [askSquash, setAskSquash] = useState<HistoryCommit[] | null>(null);
  const squash = (list: HistoryCommit[], summary: string, description: string) => {
    if (!entryRef) return;
    const n = cnt(list.length);
    void startGitAction(
      t('squash.act', n),
      t('squash.running', n),
      () =>
        gitSquash(
          entryRef,
          list.map((c) => c.sha),
          summary,
          description,
        ),
      { done: t('squash.done', { ...n, rev }) },
    );
  };
  // Reword: a one-parent commit of the checked-out branch gets a new message (Squash's dialog).
  // Not the newest one, which Amend rewords.
  const rewordable = (c: HistoryCommit) =>
    c.parents === 1 &&
    c.sha !== tip &&
    !!entry?.worktreePath &&
    !entry.operation &&
    !committing &&
    amending?.sha !== c.sha;
  const [askReword, setAskReword] = useState<HistoryCommit | null>(null);
  const reword = (c: HistoryCommit, summary: string, description: string) => {
    if (!entryRef) return;
    const sha = c.shortSha;
    void startGitAction(
      t('reword.act', { sha }),
      t('reword.running', { sha }),
      () => gitReword(entryRef, c.sha, summary, description),
      { done: t('reword.done', { sha, rev }) },
    );
  };
  // Reorder: the checked-out branch's own one-parent commits, from the newest down to the first
  // merge or commit of the base, can be dragged to another place among themselves.
  const movable = useMemo(() => {
    if (!headed || !entry?.worktreePath || entry.operation || committing || amending) return [];
    const stop = commits.findIndex((c) => c.inBase || c.parents !== 1);
    const list = (stop < 0 ? commits : commits.slice(0, stop)).map((c) => c.sha);
    return list.length > 1 ? list : [];
  }, [headed, entry?.worktreePath, entry?.operation, committing, amending, commits]);
  const reorder = (order: string[]) => {
    if (!entryRef) return;
    void startGitAction(t('reorder.act'), t('reorder.running'), () => gitReorder(entryRef, order), {
      done: t('reorder.done', { rev }),
    });
  };
  // A moved commit under the upstream line is on the remote: asks first.
  const [askReorder, setAskReorder] = useState<string[] | null>(null);
  const commitDrag = useCommitDrag(movable, (next) => {
    const order = reorderSpan(movable, next);
    if (order.length < 2) return;
    if (data?.upstream?.name && order.length > data.upstream.ahead) setAskReorder(order);
    else reorder(order);
  });
  // Cherry-Pick to's picker, beside its item (Hi11).
  const [cherrySub, setCherrySub] = useState<{ el: HTMLElement; focus?: boolean } | null>(null);
  useEffect(() => setCherrySub(null), [commitMenu]);
  // Push Tag's or Delete Tag's picker beside its item, for a commit with several tags.
  const [tagSub, setTagSub] = useState<{ el: HTMLElement; push: boolean; focus?: boolean } | null>(null);
  useEffect(() => setTagSub(null), [commitMenu]);
  const closeSubs = () => {
    setCherrySub(null);
    setTagSub(null);
  };
  const cherryTo = cherryTargets(repoScan?.active ?? [], entry);
  // HEAD moved under the form (a commit made elsewhere): amending would rewrite another commit.
  useEffect(() => {
    if (amending && tip && tip !== amending.sha && !committing) stopAmend();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tip]);
  const [land, setLand] = useState<'first' | 'last'>('first');
  // Settings › Appearance › Review › Layout: the files under the picked row (tree) or in a
  // column of their own between the list and the diff (columns).
  const columns = useData((s) => s.config?.settings.historyLayout === 'columns');
  // The picked row lists its files under it; clicking it again folds them (and back). Columns
  // keep them.
  const [filesOpen, setFilesOpen] = useState(true);
  const pick = (row: string) => {
    setPicked(row);
    setMulti(null);
    setAnchor(row);
    setLead(row);
    setPath(null);
    setLand('first');
    setFilesOpen(true);
  };
  const click = (row: string) => {
    if (row !== current || isMulti) pick(row);
    else if (!columns && row !== WIP) setFilesOpen((o) => !o);
  };
  // Several rows (Hi12): ⌘-click adds or drops one, ⇧-click takes the range from the last one
  // clicked. Down to one row, that row is picked as usual.
  const select = (rows: string[], end: string) => {
    if (rows.length === 0) return;
    if (rows.length === 1) {
      pick(rows[0]);
      return;
    }
    setMulti(rows);
    setLead(end);
    setPath(null);
    setLand('first');
    setFilesOpen(true);
  };
  const clickRow = (row: string, e: React.MouseEvent) => {
    if (e.metaKey) {
      const from = isMulti ? selected : current && order.includes(current) ? [current] : [];
      select(toggled(from, row), row);
      setAnchor(row);
      return;
    }
    if (e.shiftKey) {
      select(range(order, anchor ?? current ?? row, row), row);
      return;
    }
    click(row);
  };
  // The origin and base lines (SPEC §5) pick the rows above them, as several rows.
  const pickLine = (line: 'origin' | 'base') => {
    const list = lineRows(rows, line);
    if (list.length > 0) select(list, list[list.length - 1]);
    setAnchor(list[0] ?? null);
  };
  const lineOn = (line: 'origin' | 'base') => {
    const list = lineRows(rows, line);
    const now = isMulti ? selected : current ? [current] : [];
    return list.length > 0 && list.length === now.length && list.every((r, i) => r === now[i]);
  };
  // A note picked in the Notes popover: the whole review, its file, scrolled to it.
  const noteJump = useNoteJump((s) => s.jump);
  const jumped = useRef(0);
  useEffect(() => {
    if (!noteJump || !entry || noteJump.key !== entry.key || noteJump.seq === jumped.current || !data) return;
    // A search (another note's file history) lists only its commits: clear it, and go on once the
    // branch's own list is back.
    if (search) {
      searchNow('');
      return;
    }
    const seq = noteJump.seq;
    jumped.current = seq;
    const p = noteJump.path;
    const open = (inReview: boolean) => {
      if (jumped.current !== seq) return;
      if (inReview) {
        pickLine('base');
        setPath(p);
      } else if (wip && (unstaged.some((f) => f.path === p) || staged.some((f) => f.path === p))) {
        // The whole review does not change the file (it has no commits of its own, as `master`
        // once pushed, or they leave the file alone): Uncommitted when it changes the file, else
        // the file's history, newest first.
        pick(WIP);
        setPath(unstaged.some((f) => f.path === p) ? `u:${p}` : `s:${p}`);
      } else {
        setPicked(null);
        setMulti(null);
        fileHistory(p);
        setPath(null);
      }
      setLand('first');
      setNoteReveal({ id: noteJump.noteId, seq });
    };
    const list = lineRows(rows, 'base');
    if (list.length === 0) {
      open(false);
      return;
    }
    const withWip = list[0] === WIP;
    getRangeChanges(
      repoId,
      list[list.length - 1],
      withWip ? null : list[0],
      withWip ? (entry.worktreePath ?? null) : null,
    ).then(
      (r) => open(r.files.some((f) => f.path === p)),
      () => open(true),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteJump, entry?.key, data]);
  // Not checked out: the branch opens on its base line, the whole review (once per rev).
  const openedOn = useRef<string | null>(null);
  useEffect(() => {
    if (openedOn.current === rev || !data?.tip || search) return;
    openedOn.current = rev;
    if (entry?.worktreePath || picked || multi) return;
    const list = lineRows(rows, 'base');
    if (list.length > 1) select(list, list[list.length - 1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, rev, search]);
  // ⇧↑ / ⇧↓ in the list move the range's far end.
  const extend = (dir: 1 | -1) => {
    const end = lead && order.includes(lead) ? lead : current;
    if (!end) return;
    const j = order.indexOf(end) + dir;
    if (j < 0 || j >= order.length) return;
    select(range(order, anchor ?? end, order[j]), order[j]);
  };
  // Esc goes back to one row.
  useEffect(() => {
    if (!isMulti) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || isTextField(e.target) || useUi.getState().modalCount > 0) return;
      if (document.querySelector('[data-popover]')) return;
      setMulti(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isMulti]);

  // Stepping rows: ↑ / ↓ in the list, ⌥⇧↑ / ⌥⇧↓ anywhere. Past the loaded end it loads more.
  const stepRow = (dir: 1 | -1) => {
    if (!current) return;
    const i = order.indexOf(current);
    const j = i + dir;
    if (j >= 0 && j < order.length) pick(order[j]);
    else if (j >= order.length && data?.more) setLimit(commits.length + PAGE);
  };
  const stepRowRef = useRef(stepRow);
  stepRowRef.current = stepRow;

  // Changes inside the row's files (Review's change navigation).
  const [nav, setNav] = useState<NavInfo>({ index: null, count: 0 });
  const diffNav = useRef<DiffNav | null>(null);
  const step = (dir: 1 | -1) => {
    const r = (dir > 0 ? next : prev)({ index: nav.index, count: nav.count, files: fileIds, fileIndex });
    if (r?.kind === 'hunk') diffNav.current?.goTo(r.index);
    if (r?.kind === 'file') {
      setPath(r.key);
      setLand(r.land);
    }
  };
  const stepRef = useRef(step);
  stepRef.current = step;
  // ⌥↓ / ⌥↑ (changes) and ⌥⇧↓ / ⌥⇧↑ (rows) outside the diff; inside it Monaco handles them.
  // Listed in lib/shortcuts.ts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || (e.code !== 'ArrowDown' && e.code !== 'ArrowUp')) return;
      if ((e.target as HTMLElement | null)?.closest('.monaco-editor, input, textarea')) return;
      if (useUi.getState().modalCount > 0) return;
      e.preventDefault();
      const dir = e.code === 'ArrowDown' ? 1 : -1;
      if (e.shiftKey) stepRowRef.current(dir);
      else stepRef.current(dir);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ⌘K focuses the search (inside the diff Monaco handles it). Listed in lib/shortcuts.ts.
  const searchInput = useRef<HTMLInputElement>(null);
  const focusSearch = () => {
    // The matches are listed in the list column.
    if (useUi.getState().reviewListHidden) useUi.getState().setReviewListHidden(false);
    searchInput.current?.focus();
    searchInput.current?.select();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.metaKey || e.key.toLowerCase() !== 'k' || useUi.getState().modalCount > 0) return;
      e.preventDefault();
      focusSearch();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // ⇧⌘B opens Switch Branch. Listed in lib/shortcuts.ts.
  const [switching, setSwitching] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.metaKey || !e.shiftKey || e.altKey || e.code !== 'KeyB') return;
      if (useUi.getState().modalCount > 0) return;
      e.preventDefault();
      setSwitching(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // The command palette's Review, Project and Branch groups (SPEC §5 "Command palette").
  useCommandSource(() => {
    const review = t('cmd.groupReview');
    const commands: Command[] = [];
    if (!project && repoScan)
      commands.push({
        id: 'review:switch',
        title: t('history.switchBranch'),
        group: review,
        keys: '⇧⌘B',
        run: () => setSwitching(true),
      });
    commands.push({
      id: 'review:search',
      title: t('history.searchCommits'),
      group: review,
      keys: '⌘K',
      run: focusSearch,
    });
    if (fileIds.length > 0)
      commands.push(
        {
          id: 'review:nextChange',
          title: t('cmd.nextChange'),
          group: review,
          keys: '⌥↓',
          run: () => stepRef.current(1),
        },
        {
          id: 'review:prevChange',
          title: t('cmd.prevChange'),
          group: review,
          keys: '⌥↑',
          run: () => stepRef.current(-1),
        },
      );
    if (current && order.length > 1)
      commands.push(
        {
          id: 'review:newer',
          title: t('cmd.newerCommit'),
          group: review,
          keys: '⌥⇧↑',
          run: () => stepRowRef.current(-1),
        },
        {
          id: 'review:older',
          title: t('cmd.olderCommit'),
          group: review,
          keys: '⌥⇧↓',
          run: () => stepRowRef.current(1),
        },
      );
    if (project) {
      commands.push({
        id: 'project:edit',
        title: t('review.editProject'),
        group: t('cmd.groupProject'),
        run: () => editProject(project.projectId),
      });
      // Fetch of the whole project, as the header's: each of its repositories with a remote.
      const { scan } = useData.getState();
      const repos = projectRepos.filter((r) => {
        const s = scan[r.repoId];
        return s?.status === 'ok' && (s.active.some((e) => e.upstream) || s.remotes.length > 0);
      });
      const busy = Object.values(useRuns.getState().runs).some(
        (r) => r.status === 'running' && r.scriptId.startsWith('git:') && repos.some((x) => x.repoId === r.repoId),
      );
      if (repos.length > 0 && !busy)
        commands.push({
          id: 'project:fetch',
          title: t('sync.fetchBtn'),
          group: t('cmd.groupProject'),
          run: () => repos.forEach((r) => void fetchRepo({ ...r, branch: null, worktreePath: null, upstream: null })),
        });
    }
    if (entry)
      commands.push(
        ...branchCommands(entry, project ? 'project' : 'branches', project?.projectName, {
          changeBase: () => {
            const rect = menuButton.current?.getBoundingClientRect();
            if (rect) setBaseMenu(rect);
          },
          projectFetch: !!project,
        }),
      );
    return { commands };
  });

  // Keep the picked row in view when it changes from outside the list.
  const list = useRef<HTMLElement>(null);
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [current]);
  // And the picked file (next / previous change steps through them).
  useEffect(() => {
    (columns ? filesPane : listPane).current
      ?.querySelector('[aria-current="true"]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [current, file?.path, columns]);
  const onScroll = (e: React.UIEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const nearEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 400;
    if (nearEnd && data?.more && !loading && limit <= commits.length) setLimit(commits.length + PAGE);
  };

  const view = useDiffView();
  const { layout, ignoreWs, context, contextLines, tabSize, viewRef } = view;
  // The list column's width once dragged; until then 380px.
  const listPane = useRef<HTMLDivElement>(null);
  const [listWidth, setListWidth] = useStoredWidth('gitgel.historyListWidth');
  // The files column's (columns layout) once dragged; until then 300px.
  const filesPane = useRef<HTMLDivElement>(null);
  const [filesWidth, setFilesWidth] = useStoredWidth('gitgel.historyFilesWidth');
  // Hidden (⌥⌘B or its edge dragged in): a rail in its place.
  const { hidden: listHidden, rail: railShown, live: liveWidth, setLive: setLiveWidth } = useListColumn();
  const railPane = useRef<HTMLElement>(null);
  const worktree = entry?.worktreePath ? tildifyHome(entry.worktreePath) : null;
  // A local branch syncs with its remote (W4a); `upstream` is set only for one.
  const syncTarget: SyncTarget = {
    repoId,
    repoName,
    branch: data?.upstream ? rev : null,
    worktreePath: entry?.worktreePath ?? null,
    upstream: data?.upstream ?? null,
    operation: entry?.operation ?? null,
  };
  const diverged = divergedBanner(syncTarget);
  // Its buttons wait while a git action runs in the repository (one at a time).
  const gitBusy = useGitActionRunning(repoId);
  // Change Base… (⋮) opens the Base menu where the ⋮ was.
  const [baseMenu, setBaseMenu] = useState<DOMRect | null>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [baseSaved, setBaseSaved] = useState<string | null>(null);
  // A project's repositories, for Fetch; the conflicts a stash apply left (no operation).
  const projectRepos = useMemo(() => {
    const seen = new Map<string, { repoId: string; repoName: string; branches: string[] }>();
    for (const { entry: e } of project?.groups ?? []) {
      const r = seen.get(e.repoId) ?? { repoId: e.repoId, repoName: e.repoName, branches: [] };
      if (e.branch) r.branches.push(e.branch);
      seen.set(e.repoId, r);
    }
    return [...seen.values()];
  }, [project]);
  const conflicts = conflictsBanner(project ? project.groups : entry ? [{ entry } as ReviewGroup] : []);
  const subtitle = lastKnown ? (
    <CopyableSubtitle parts={[repoName, lastKnown.branch ?? rev.slice(0, 7)]} label={t('review.lastKnownState')} />
  ) : (
    <CopyableSubtitle parts={[repoName, rev, worktree]} />
  );

  // Only a search has a label: the subtitle names the rev.
  const label =
    data?.tip && search
      ? t('history.searchLabel', {
          n: formatCount(commits.length) + (data.more ? '+' : ''),
          one: commits.length === 1 && !data.more ? '1' : '0',
        })
      : '';

  // The picked row's files: under it in the list (tree), or in the files column (columns).
  const fileList = (
    <FileList
      rows={wipShown ? wipRows : files.map((f) => ({ id: f.path, file: f }))}
      file={fileId ?? undefined}
      folder={folder}
      onHistory={fileHistory}
      stage={
        wipShown && index
          ? {
              disabled: committing,
              counts: { s: staged.length, u: unstaged.length },
              onRow: (r) => stageFiles([r.file], r.sec === 's' ? 'unstaged' : 'staged'),
              onAll: (sec) => (sec === 's' ? stageFiles(staged, 'unstaged') : stageFiles(unstaged, 'staged')),
              onDiscard: (r) => discard([r]),
              foldKey: draftKey,
            }
          : undefined
      }
      onFile={(id) => {
        setPath(id);
        setLand('first');
      }}
      picks={wipShown ? picks : undefined}
      actions={wipShown ? (r) => wipActions(r as WipRow) : undefined}
      conflict={wipShown && entry ? (f) => conflictOf(entry, f) : undefined}
      noteCount={stash ? undefined : noteCount}
    />
  );
  // Uncommitted's files under Changes (tree), whichever row is picked: a click picks Uncommitted
  // with that file.
  const wipList = wip && !columns && (
    <FileList
      rows={wipRows}
      file={wipShown ? (fileId ?? undefined) : undefined}
      folder={folder}
      onHistory={fileHistory}
      stage={
        index
          ? {
              disabled: committing,
              counts: { s: staged.length, u: unstaged.length },
              onRow: (r) => stageFiles([r.file], r.sec === 's' ? 'unstaged' : 'staged'),
              onAll: (sec) => (sec === 's' ? stageFiles(staged, 'unstaged') : stageFiles(unstaged, 'staged')),
              onDiscard: (r) => discard([r]),
              foldKey: draftKey,
            }
          : undefined
      }
      onFile={(id) => {
        if (!wipShown) pick(WIP);
        setPath(id);
        setLand('first');
      }}
      picks={wipShown ? picks : undefined}
      actions={(r) => wipActions(r as WipRow)}
      conflict={entry ? (f) => conflictOf(entry, f) : undefined}
      noteCount={noteCount}
    />
  );
  const commitForm = ((wipShown && wip) || amending) && (
    <CommitForm
      rev={rev}
      summary={summary}
      description={description}
      files={included.length}
      amend={amending?.short ?? null}
      committing={committing}
      blocked={
        wip && !index
          ? t('history.readingIndex')
          : (entry?.conflicts ?? 0) > 0
            ? t('history.resolveFirst')
            : staging
              ? t('history.staging')
              : null
      }
      provider={provider}
      providers={menuProviders}
      generating={generating}
      aiEnabled={ai?.enabled ?? true}
      onSummary={(value) => setDraft({ summary: value })}
      onDescription={(value) => setDraft({ description: value })}
      onCommit={commitChecked}
      onStopAmend={stopAmend}
      onGenerate={generateChecked}
    />
  );

  const headerRight = (
    <>
      {entry && (
        <NotesButton entries={notesEntries} open={entry.key} inProject={!!project} places={notePlaces} onGo={goNote} />
      )}
      <Input
        ref={searchInput}
        size={32}
        leftIcon="search"
        mono
        clearable
        className={styles.search}
        value={query}
        onChange={setQuery}
        placeholder={t('history.searchCommits')}
        aria-label={t('history.searchHint')}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            // Input clears a filled field first; this second Esc leaves it.
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
      />
      {stashPicking || stash ? (
        <StashActions stashes={stashPicking ? pickedStashes : stash ? [stash] : []} />
      ) : (
        <SyncButtons
          target={syncTarget}
          fetchedAt={data?.fetchedAt ?? null}
          repos={project ? projectRepos : undefined}
        />
      )}
      <PageMenu buttonRef={menuButton}>
        {(close, anchor) => {
          // The open entry's part: Branch in a project review, the whole menu for a branch.
          const branchItems = (
            <>
              {!project && (
                <MenuItem
                  icon="branch"
                  kbd="⇧⌘B"
                  disabled={!repoScan}
                  onSelect={() => {
                    close();
                    setSwitching(true);
                  }}
                >
                  {t('history.switchBranch')}
                </MenuItem>
              )}
              {entry && (
                <MenuItem
                  icon={<BranchIcon size={14} />}
                  sub={t('review.baseSub', { base: entry.base ?? t('review.baseNone') })}
                  onSelect={() => {
                    close();
                    setBaseMenu(anchor);
                  }}
                >
                  {t('review.changeBase')}
                </MenuItem>
              )}
              {entry && <SyncItems entry={entry} onDone={close} rebaseOnly />}
              {!project && (
                <MenuItem
                  icon="refresh"
                  onSelect={() => {
                    close();
                    void rescanAll(true);
                  }}
                >
                  {t('review.refresh')}
                </MenuItem>
              )}
              {entry && (
                <>
                  <CopyBranchItem entry={entry} onDone={close} />
                  <MenuDivider />
                  <OpenItems entry={entry} onDone={close} />
                  {project ? (
                    <ScriptsMenu entry={entry} menu="project" project={project.projectName} onDone={close} />
                  ) : (
                    <ScriptsMenu entry={entry} menu="branches" onDone={close} />
                  )}
                  <DeleteBranchItem entry={entry} onDone={close} />
                  <EntryMenuNote entry={entry} />
                </>
              )}
            </>
          );
          if (!project) return branchItems;
          return (
            <>
              <MenuLabel>{t('review.menuProject')}</MenuLabel>
              <MenuItem
                icon="refresh"
                onSelect={() => {
                  close();
                  void rescanAll(true);
                }}
              >
                {t('review.refresh')}
              </MenuItem>
              <MenuItem
                icon="pencil"
                onSelect={() => {
                  close();
                  editProject(project.projectId);
                }}
              >
                {t('review.editProject')}
              </MenuItem>
              <MenuDivider />
              <MenuLabel>{t('review.menuBranch')}</MenuLabel>
              {branchItems}
            </>
          );
        }}
      </PageMenu>
      {askStash && entry && entryRef && (
        <StashDialog
          push={
            askStash.lines ? { entry: entryRef, lines: askStash.lines } : stashPush(entry, wipFiles, askStash.files)
          }
          sub={`${repoName} / ${rev}`}
          onClose={() => setAskStash(null)}
        />
      )}
      {baseMenu && entry && (
        <BaseMenu
          repoId={repoId}
          entryKey={entry.key}
          branchName={entry.branch ?? entry.shortSha ?? ''}
          anchorRect={baseMenu}
          alignRight
          onClose={() => setBaseMenu(null)}
          onChosen={(b) => setBaseSaved(t('review.baseSaved', { base: b }))}
        />
      )}
      {switching && repoScan && <SwitchBranchDialog scan={repoScan} rev={rev} onClose={() => setSwitching(false)} />}
    </>
  );

  return (
    <div className={parts.screen}>
      {project ? (
        <ReviewHeader
          entry={entry}
          target={{ kind: 'project', projectId: project.projectId }}
          backLabel={backLabel}
          stashes={stashes}
        >
          {headerRight}
        </ReviewHeader>
      ) : (
        <PageHeader title={t('review.title')} subtitle={subtitle} backLabel={backLabel}>
          {headerRight}
        </PageHeader>
      )}
      {wipMenu && (
        <Popover anchorRect={wipMenu} width={230} onClose={() => setWipMenu(null)}>
          <Menu aria-label={t('history.wipActions')}>
            <MenuItem
              icon="package"
              disabled={!canStash}
              onSelect={() => {
                setWipMenu(null);
                setAskStash({ files: null });
              }}
            >
              {t('history.stashAll')}
            </MenuItem>
            <MenuItem
              icon="trash"
              danger
              disabled={wipFiles.length === 0}
              onSelect={() => {
                setWipMenu(null);
                discard(
                  wipFiles.map((f) => ({ id: f.path, file: f, sec: 's' })),
                  true,
                );
              }}
            >
              {t('history.discardAll')}
            </MenuItem>
          </Menu>
        </Popover>
      )}
      {commitMenu?.many && (
        <Popover anchorRect={commitMenu.at} width={200} onClose={() => setCommitMenu(null)}>
          <Menu aria-label={t('history.commitsMenu')}>
            <MenuItem
              icon="rebase"
              onSelect={() => {
                setCommitMenu(null);
                setAskSquash(pickedCommits);
              }}
            >
              {t('squash.menu', cnt(pickedCommits.length))}
            </MenuItem>
          </Menu>
        </Popover>
      )}
      {askSquash && entryRef && (
        <SquashModal
          commits={askSquash}
          entry={entryRef}
          sub={`${repoName} / ${rev}`}
          pushed={squashPushed}
          provider={provider}
          providers={menuProviders}
          aiEnabled={ai?.enabled ?? true}
          onClose={() => setAskSquash(null)}
          onSquash={(summary, description) => squash(askSquash, summary, description)}
        />
      )}
      {askReword && entryRef && (
        <SquashModal
          reword
          commits={[askReword]}
          entry={entryRef}
          sub={`${repoName} / ${askReword.shortSha}`}
          pushed={!!data?.upstream?.name && commits.indexOf(askReword) >= data.upstream.ahead}
          provider={provider}
          providers={menuProviders}
          aiEnabled={ai?.enabled ?? true}
          onClose={() => setAskReword(null)}
          onSquash={(summary, description) => reword(askReword, summary, description)}
        />
      )}
      {commitMenu && !commitMenu.many && (
        <Popover anchorRect={commitMenu.at} width={240} onClose={() => setCommitMenu(null)}>
          <Menu aria-label={t('history.commitMenu', { sha: commitMenu.commit.shortSha })}>
            {commitMenu.commit.sha === tip && entry?.worktreePath && (
              <MenuItem
                icon="pencil"
                disabled={committing || !!entry.operation || amending?.sha === commitMenu.commit.sha}
                onHover={closeSubs}
                onSelect={() => {
                  setCommitMenu(null);
                  startAmend(commitMenu.commit);
                }}
              >
                {t('amend.menuAmend')}
              </MenuItem>
            )}
            {rewordable(commitMenu.commit) && (
              <MenuItem
                icon="edit"
                onHover={closeSubs}
                onSelect={() => {
                  setCommitMenu(null);
                  setAskReword(commitMenu.commit);
                }}
              >
                {t('reword.menu')}
              </MenuItem>
            )}
            {undoable(commitMenu.commit) && (
              <MenuItem
                icon="undo"
                onHover={closeSubs}
                onSelect={() => {
                  setCommitMenu(null);
                  undoCommit(commitMenu.commit);
                }}
              >
                {t('undo.menu')}
              </MenuItem>
            )}
            {resettable(commitMenu.commit) && (
              <MenuItem
                icon="history"
                onHover={closeSubs}
                onSelect={() => {
                  setCommitMenu(null);
                  setAskReset(commitMenu.commit);
                }}
              >
                {t('reset.menu')}
              </MenuItem>
            )}
            {repoScan?.status === 'ok' && (
              <MenuItem
                icon="worktree"
                onHover={closeSubs}
                onSelect={() => {
                  setCommitMenu(null);
                  openCheckout({
                    repoId,
                    branch: commitMenu.commit.shortSha,
                    remote: false,
                    commit: commitMenu.commit.sha,
                  });
                }}
              >
                {t('history.menuCheckout')}
              </MenuItem>
            )}
            {revertable(commitMenu.commit) && (
              <MenuItem
                icon="revert"
                onHover={closeSubs}
                onSelect={() => {
                  setCommitMenu(null);
                  revertCommit(commitMenu.commit);
                }}
              >
                {t('revert.menu')}
              </MenuItem>
            )}
            {repoScan?.status === 'ok' && (
              <MenuItem
                icon="branch"
                onHover={closeSubs}
                onSelect={() => {
                  setAskBranch({ commit: commitMenu.commit, at: commitMenu.at });
                  setCommitMenu(null);
                }}
              >
                {t('history.menuBranch')}
              </MenuItem>
            )}
            {entryRef && (
              <MenuItem
                icon="tag"
                onHover={closeSubs}
                onSelect={() => {
                  setCommitMenu(null);
                  setAskTag(commitMenu.commit);
                }}
              >
                {t('tag.menu')}
              </MenuItem>
            )}
            {entryRef && tagRemote && commitMenu.commit.tags.length === 1 && (
              <MenuItem
                icon="arrow-up"
                onHover={closeSubs}
                onSelect={() => {
                  setCommitMenu(null);
                  pushTag(commitMenu.commit.tags[0]);
                }}
              >
                {t('tag.pushMenu')}
              </MenuItem>
            )}
            {entryRef && tagRemote && commitMenu.commit.tags.length > 1 && (
              <MenuItem
                icon="arrow-up"
                submenu
                onHover={(el) => {
                  setCherrySub(null);
                  setTagSub({ el, push: true });
                }}
                onSelect={(el) => {
                  setCherrySub(null);
                  setTagSub({ el, push: true, focus: true });
                }}
              >
                {t('tag.pushMenu')}
              </MenuItem>
            )}
            {entryRef && commitMenu.commit.tags.length === 1 && (
              <MenuItem
                icon="trash"
                onHover={closeSubs}
                onSelect={() => {
                  setCommitMenu(null);
                  setAskDeleteTag(commitMenu.commit.tags[0]);
                }}
              >
                {t('tag.deleteMenu')}
              </MenuItem>
            )}
            {entryRef && commitMenu.commit.tags.length > 1 && (
              <MenuItem
                icon="trash"
                submenu
                onHover={(el) => {
                  setCherrySub(null);
                  setTagSub({ el, push: false });
                }}
                onSelect={(el) => {
                  setCherrySub(null);
                  setTagSub({ el, push: false, focus: true });
                }}
              >
                {t('tag.deleteMenu')}
              </MenuItem>
            )}
            {cherryTo.length > 0 && (
              <MenuItem
                icon="rebase"
                submenu
                onHover={(el) => {
                  setTagSub(null);
                  setCherrySub({ el });
                }}
                onSelect={(el) => {
                  setTagSub(null);
                  setCherrySub({ el, focus: true });
                }}
              >
                {t('cherry.menu')}
              </MenuItem>
            )}
            <MenuDivider />
            <MenuItem
              icon="copy"
              onHover={closeSubs}
              onSelect={() => {
                setCommitMenu(null);
                void writeText(commitMenu.commit.sha);
              }}
            >
              {t('history.menuCopySha')}
            </MenuItem>
            {commitMenu.commit.tags.length > 0 && (
              <MenuItem
                icon="copy"
                onHover={closeSubs}
                onSelect={() => {
                  setCommitMenu(null);
                  void writeText(commitMenu.commit.tags.join(' '));
                }}
              >
                {t('history.menuCopyTags', cnt(commitMenu.commit.tags.length))}
              </MenuItem>
            )}
            {webRemote && onRemote(commitMenu.commit) && (
              <MenuItem
                icon="link"
                onHover={closeSubs}
                onSelect={() => {
                  setCommitMenu(null);
                  void openRemoteLink(commitUrl(webRemote, commitMenu.commit.sha)).catch((e) =>
                    console.error('cannot open link', e),
                  );
                }}
              >
                {t('diff.openPermalink')}
              </MenuItem>
            )}
          </Menu>
          {tagSub && (
            <Popover
              anchor={tagSub.el}
              anchorRect={tagSub.el.getBoundingClientRect()}
              side="right"
              width={220}
              onClose={() => setTagSub(null)}
            >
              <div
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowLeft') return;
                  e.preventDefault();
                  tagSub.el.focus();
                  setTagSub(null);
                }}
              >
                <Menu aria-label={t(tagSub.push ? 'tag.pushAria' : 'tag.deleteAria')} autoFocus={!!tagSub.focus}>
                  {commitMenu.commit.tags.map((tag) => (
                    <MenuItem
                      key={tag}
                      icon="tag"
                      oneLine
                      onSelect={() => {
                        setCommitMenu(null);
                        if (tagSub.push) pushTag(tag);
                        else setAskDeleteTag(tag);
                      }}
                    >
                      {tag}
                    </MenuItem>
                  ))}
                </Menu>
              </div>
            </Popover>
          )}
          {cherrySub && (
            <Popover
              anchor={cherrySub.el}
              anchorRect={cherrySub.el.getBoundingClientRect()}
              side="right"
              width={280}
              onClose={() => setCherrySub(null)}
            >
              <div
                onKeyDown={(e) => {
                  if (e.key !== 'ArrowLeft') return;
                  e.preventDefault();
                  cherrySub.el.focus();
                  setCherrySub(null);
                }}
              >
                <CherryPickMenu
                  repoId={repoId}
                  commit={commitMenu.commit}
                  targets={cherryTo}
                  autoFocus={!!cherrySub.focus}
                  onDone={() => setCommitMenu(null)}
                />
              </div>
            </Popover>
          )}
        </Popover>
      )}
      {askBranch && repoScan && (
        <NewBranchForm
          scan={repoScan}
          anchorRect={askBranch.at}
          commit={askBranch.commit}
          onClose={() => setAskBranch(null)}
        />
      )}
      {askReset && (
        <ResetModal
          sub={`${repoName} / ${rev}`}
          commit={askReset}
          count={search || commits.indexOf(askReset) < 0 ? null : commits.indexOf(askReset)}
          pushed={!search && !!data?.upstream?.name && commits.indexOf(askReset) > data.upstream.ahead}
          dirty={entry?.uncommitted ?? 0}
          onClose={() => setAskReset(null)}
          onReset={(hard) => resetTo(askReset, hard)}
        />
      )}
      {commitDrag.line &&
        createPortal(
          <div
            className={styles.dropLine}
            style={{ top: commitDrag.line.top, left: commitDrag.line.left, width: commitDrag.line.width }}
          />,
          document.body,
        )}
      {askReorder && (
        <ConfirmModal
          aria-label={t('reorder.title')}
          title={t('reorder.title')}
          width={460}
          onClose={() => setAskReorder(null)}
          context={[{ icon: 'branch', text: `${repoName} / ${rev}` }]}
          note={t('squash.forcePush')}
        >
          <Button size={36} autoFocus onClick={() => setAskReorder(null)}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="primary"
            size={36}
            onClick={() => {
              setAskReorder(null);
              reorder(askReorder);
            }}
          >
            {t('reorder.button')}
          </Button>
        </ConfirmModal>
      )}
      {askTag && (
        <TagModal
          repoId={repoId}
          sub={`${repoName} / ${askTag.shortSha}`}
          onClose={() => setAskTag(null)}
          onCreate={(tag, message, push) => createTag(askTag, tag, message, push)}
        />
      )}
      {askDeleteTag && (
        <DeleteTagModal
          repoId={repoId}
          repoName={repoName}
          tag={askDeleteTag}
          onClose={() => setAskDeleteTag(null)}
          onDelete={(remote) => deleteTag(askDeleteTag, remote)}
        />
      )}
      {askAmend && <AmendModal onClose={() => setAskAmend(null)} onBegin={() => beginAmend(askAmend)} />}
      {project
        ? project.groups.map(
            (g) => g.entry.operation && <OperationBanner key={g.entry.key} entry={g.entry} op={g.entry.operation} />,
          )
        : entry?.operation && <OperationBanner entry={entry} op={entry.operation} names={false} />}
      {conflicts && <Banner tone="danger">{conflicts}</Banner>}
      {baseSaved && <Banner tone="neutral">{baseSaved}</Banner>}
      {/* Mid-rebase the branch only looks diverged. */}
      {diverged && !entry?.operation && (
        <Banner tone="warning">
          <span className={parts.grow}>{diverged}</span>
          {!syncState(syncTarget).pull && (
            <Button
              size={24}
              disabled={gitBusy}
              title={gitBusy ? t('sync.gitBusy') : undefined}
              onClick={() => void pullBranch(syncTarget, true)}
            >
              {t('history.pullRebase')}
            </Button>
          )}
          <Button
            size={24}
            disabled={gitBusy}
            title={gitBusy ? t('sync.gitBusy') : undefined}
            onClick={() => void forcePushBranch(syncTarget)}
          >
            {t('history.forcePush')}
          </Button>
        </Banner>
      )}

      <div className={parts.body}>
        {railShown && (
          <ListRail
            ref={railPane}
            rows={railRows}
            current={current}
            shownFile={fileId}
            selected={isMulti ? selected : []}
            filesOf={railFiles}
            onHover={(key) => key !== WIP && loadChanges(key)}
            onPick={clickRow}
            onFile={(key, id) => {
              if (key !== current || isMulti) pick(key);
              setPath(id);
              setLand('first');
            }}
            onScroll={onScroll}
          />
        )}
        <div
          ref={listPane}
          className={columns ? `${styles.listPane} ${styles.listPaneColumns}` : styles.listPane}
          style={paneStyle(railShown, liveWidth ?? listWidth, liveWidth !== null)}
        >
          {project && entry && <BranchHead entry={entry} group={group} />}
          <aside
            ref={list}
            role="listbox"
            aria-label={t('history.commitsList')}
            className={styles.list}
            onScroll={onScroll}
            onKeyDown={(e) => {
              if (e.altKey || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
              e.preventDefault();
              const dir = e.key === 'ArrowDown' ? 1 : -1;
              if (e.shiftKey) extend(dir);
              else stepRow(dir);
            }}
          >
            {group?.stackHint && !search && (
              <div className={styles.stackHint}>
                {t('review.stackHint', {
                  contains: formatCount(group.stackHint.contains),
                  total: formatCount(group.stackHint.total),
                  branch: group.stackHint.branch,
                })}
              </div>
            )}
            {label && <div className={styles.listLabel}>{label}</div>}
            {headed && (
              <ChangesHead
                count={wip ? wipFiles.length || (entry?.uncommitted ?? 0) : 0}
                shut={changesShut}
                onFold={() => foldList('changes')}
                wip={
                  wip
                    ? {
                        picked: isMulti && selected.includes(WIP),
                        conflicts: entry?.conflicts ?? 0,
                        age: entry?.changedAt ?? null,
                        failed: commitFailed,
                        onPick: (e) => clickRow(WIP, e),
                        menuOpen: !!wipMenu,
                        onMenu: setWipMenu,
                      }
                    : null
                }
              />
            )}
            {headed && !changesShut && wipList}
            {headed && (
              <button
                type="button"
                className={`${styles.listHead} ${styles.commitsHead} ${commitsShut ? styles.commitsShut : ''}`}
                aria-expanded={!commitsShut}
                onClick={() => foldList('commits')}
              >
                <ChevronDownIcon
                  size={12}
                  className={commitsShut ? `${parts.sectionChevron} ${parts.sectionShut}` : parts.sectionChevron}
                />
                <span className={`${parts.sectionLabel} ${styles.headLabel}`}>{t('history.commitsList')}</span>
              </button>
            )}
            {rows.map(
              (r) =>
                r.kind !== 'wip' &&
                !commitsShut && (
                  <ListRow
                    key={rowKey(r)}
                    row={r}
                    current={isMulti ? null : current}
                    selected={isMulti ? selected : []}
                    filesAt={filesAt}
                    fileList={!columns && filesOpen ? fileList : null}
                    onPick={clickRow}
                    onLine={pickLine}
                    lineOn={lineOn}
                    onCommitMenu={(commit, at) => {
                      // On one of several picked commits the menu is theirs: Squash, when they can be.
                      const many = isMulti && selected.includes(commit.sha);
                      if (many && !squashable) return;
                      setCommitMenu({ commit, at, many });
                    }}
                    amending={amending?.sha ?? null}
                    fromBranch={fromBranch}
                    drag={commitDrag}
                  />
                ),
            )}
            {data && !data.tip && <div className={styles.listEmpty}>{t('history.revNotFound', { rev })}</div>}
            {project && project.notInReview > 0 && !search && (
              <div className={styles.notInReview}>
                {t('review.notReviewable', { ...cnt(project.notInReview) })} ·{' '}
                <button type="button" className={parts.linkButton} onClick={() => editProject(project.projectId)}>
                  {t('review.openProject')}
                </button>
              </div>
            )}
            {data?.tip && commits.length === 0 && !wip && (
              <div className={styles.listEmpty}>
                {search ? (
                  <>
                    <span>{t('history.noMatch', { q: search })}</span>
                    <button type="button" className={parts.linkButton} onClick={() => setQuery('')}>
                      {t('history.clearSearch')}
                    </button>
                  </>
                ) : (
                  t('history.noCommits')
                )}
              </div>
            )}
          </aside>
          {stashes.length > 0 && (
            <div className={styles.stashPane}>
              <StashSection
                heading={t(project ? 'review.stashOfProject' : 'review.stashOfBranch')}
                stashes={stashes}
                picked={stashPicking ? undefined : stash?.sha}
                picks={stashPicks}
                changes={!columns && filesOpen ? stashChanges : undefined}
                file={file?.path}
                divider={false}
                withRepo={!!project}
                onPick={(sha) => click(stashRow(sha))}
                onFile={(p) => {
                  setPath(p);
                  setLand('first');
                }}
                fold={{ open: !stashesShut, onToggle: () => useUi.getState().toggleReviewStashes() }}
              />
            </div>
          )}
          {project && project.groups.length > 1 && entry && <OtherBranches project={project} open={entry.key} />}
          {!columns && commitForm}
        </div>
        {/* Kept while hidden, on the rail's edge: dragged out, the column shows again. */}
        <ResizeHandle
          pane={listHidden ? railPane : listPane}
          min={280}
          max={640}
          onResize={setListWidth}
          onReset={() => setListWidth(null)}
          onCollapse={() => useUi.getState().setReviewListHidden(true)}
          collapsed={listHidden}
          onPreview={setLiveWidth}
          onExpand={() => useUi.getState().setReviewListHidden(false)}
          label={t('history.resizeList')}
        />
        {columns && !railShown && (
          <>
            <div ref={filesPane} className={styles.filesPane} style={filesWidth ? { width: filesWidth } : undefined}>
              {/* The count and totals, here instead of in the header over the diff. */}
              {(wipShown || commitChanges || stashChanges || spanned) && (
                <div className={styles.filesHead}>
                  <span>{t('branches.fileCount', { ...cnt((wipShown ? wipFiles : files).length) })}</span>
                  <span className={parts.grow} />
                  <DiffStat {...totals(wipShown ? wipFiles : files)} />
                </div>
              )}
              <div role="group" aria-label={t('history.filesList')} className={styles.filesList}>
                {fileList}
              </div>
              {commitForm}
            </div>
            <ResizeHandle
              pane={filesPane}
              min={220}
              max={560}
              onResize={setFilesWidth}
              onReset={() => setFilesWidth(null)}
              label={t('history.resizeFiles')}
            />
          </>
        )}

        <section className={parts.main}>
          {stashPicking ? (
            <StashSelection
              stashes={pickedStashes}
              changes={stashData}
              folderOf={(id) => repos?.find((r) => r.id === id)?.path ?? null}
              withRepo={!!project}
              onFile={(sha, p) => {
                stashPicks.clear();
                pick(stashRow(sha));
                setPath(p);
              }}
              onAll={pickedStashes.length < stashes.length ? stashPicks.all : undefined}
              onClear={stashPicks.clear}
            />
          ) : error ? (
            <div className={parts.empty}>{error.message}</div>
          ) : isMulti ? (
            <RangeHeader
              rows={selected}
              commits={commits}
              changes={spanned}
              consecutive={consecutive}
              stats={!columns}
            />
          ) : current === WIP ? (
            <WipHeader files={wipFiles} stats={!columns} />
          ) : stash ? (
            <StashBar stash={stash} base={stashBase} />
          ) : commit ? (
            <CommitHeader
              repoId={repoId}
              commit={commit}
              pushed={onRemote(commit)}
              changes={columns ? undefined : commitChanges}
            />
          ) : null}
          {!stashPicking && !error && file && (wipShown || commitChanges || stashChanges || spanned) && (
            <>
              <FileBar
                file={file}
                label={compareLabel}
                view={view}
                nav={nav}
                place={{ at: fileIndex + 1, of: fileIds.length }}
                prevFile={fileIndex > 0 ? `\u0000${fileIds[fileIndex - 1]}` : undefined}
                nextFile={
                  fileIndex >= 0 && fileIndex < fileIds.length - 1 ? `\u0000${fileIds[fileIndex + 1]}` : undefined
                }
                onStep={step}
              />
              <DiffView
                repoId={stash ? stash.repoId : repoId}
                worktreePath={wipShown || withWip ? (entry?.worktreePath ?? null) : null}
                folder={stash ? (repos?.find((r) => r.id === stash.repoId)?.path ?? null) : folder}
                commit={shownCommit && onRemote(shownCommit) ? shownCommit.sha : null}
                parent={isMulti ? (spanned?.parent ?? null) : (commitChanges?.parent ?? null)}
                change={file}
                mode={wipShown ? 'uncommitted' : withWip ? 'all' : 'committed'}
                fileKey={`${isMulti ? selected.join(',') : current}\u0000${fileId}`}
                land={land}
                onNav={setNav}
                onStep={(dir) => stepRef.current(dir)}
                navRef={diffNav}
                layout={layout}
                ignoreWhitespace={ignoreWs}
                tabSize={tabSize}
                onToggleLayout={() => viewRef.current.toggleLayout()}
                onToggleWhitespace={() => viewRef.current.toggleWs()}
                context={context}
                contextLines={contextLines}
                onToggleContext={() => viewRef.current.toggleContext()}
                onCommitStep={(dir) => stepRowRef.current(dir)}
                onFocusFilter={focusSearch}
                notes={diffNotes}
                lineStage={lineStage}
                blame={
                  !view.blame || stash
                    ? null
                    : wipShown || withWip
                      ? entry?.headSha
                        ? { rev: entry.headSha, buffer: true }
                        : null
                      : shownCommit
                        ? { rev: shownCommit.sha, buffer: false }
                        : null
                }
                onToggleBlame={() => viewRef.current.toggleBlame()}
                onFileHistory={stash ? null : fileHistory}
                onShowCommit={stash ? null : showCommit}
                compareLabel={compareLabel}
              />
            </>
          )}
          {!stashPicking && !error && (commitChanges || stashChanges || spanned) && files.length === 0 && !wipShown && (
            <div className={parts.empty}>{t('history.noChanges')}</div>
          )}
          {!stashPicking && !error && isMulti && !consecutive && (
            <div className={parts.empty}>{t('history.notConsecutive')}</div>
          )}
        </section>
      </div>
    </div>
  );
}

/** A project review's open branch, fixed above its rows (SPEC §5 "Branch head"): repo and the
 * branch's totals against its base, the branch and its operation / conflicts pills, then the
 * worktree it is checked out in (selectable; a long path loses its start, not its folder). */
function BranchHead({ entry: e, group }: { entry: EntrySummary; group: ReviewGroup | undefined }) {
  const files = group?.files.committed ?? [];
  const add = files.reduce((n, f) => n + (f.add ?? 0), 0);
  const del = files.reduce((n, f) => n + (f.del ?? 0), 0);
  const where = e.worktreePath ? tildifyHome(e.worktreePath) : null;
  return (
    <div className={styles.branchHead} title={[e.repoName, e.branch ?? e.shortSha].join(' · ')}>
      <div className={styles.branchHeadLine}>
        <span className={styles.branchHeadRepo}>{e.repoName}</span>
        <DiffStat add={files.length > 0 ? add : undefined} del={del > 0 ? del : undefined} />
      </div>
      <div className={styles.branchHeadLine}>
        <span className={styles.branchHeadName}>{e.branch ?? e.shortSha}</span>
        {e.operation && <OperationPill op={e.operation} short />}
        {e.conflicts > 0 && (
          <Pill tone="danger" size="sm" title={conflictsTooltip(e)}>
            {t('branches.conflictCount', { ...cnt(e.conflicts) })}
          </Pill>
        )}
      </div>
      {where && (
        <div className={styles.branchHeadPath} title={where}>
          <bdi className="selectable" {...selectWhole}>
            {where}
          </bdi>
        </div>
      )}
    </div>
  );
}

/** The project's other entries (SPEC §5 "Branches"), pinned under the stashes; a click opens one. */
function OtherBranches({ project, open: openKey }: { project: ProjectScope; open: string }) {
  const shown = useUi((s) => s.reviewBranchesOpen);
  const others = project.groups.filter((g) => g.entry.key !== openKey);
  return (
    <div className={styles.branchesPane}>
      <button
        type="button"
        className={styles.branchesHeading}
        aria-expanded={shown}
        onClick={() => useUi.getState().toggleReviewBranches()}
      >
        <ChevronDownIcon
          size={12}
          className={shown ? parts.sectionChevron : `${parts.sectionChevron} ${parts.sectionShut}`}
        />
        {t('review.branchesSection')} · {formatCount(others.length)}
      </button>
      {shown && (
        <div className={styles.branchesList}>
          {others.map((g) => {
            const e = g.entry;
            const files = g.files.committed;
            const add = files.reduce((n, f) => n + (f.add ?? 0), 0);
            const del = files.reduce((n, f) => n + (f.del ?? 0), 0);
            return (
              <button
                key={e.key}
                type="button"
                className={styles.otherBranch}
                title={[e.repoName, e.branch ?? e.shortSha, e.worktreePath ? tildifyHome(e.worktreePath) : null]
                  .filter(Boolean)
                  .join(' · ')}
                onClick={() => project.onOpen(e.key)}
              >
                <span className={styles.branchHeadLine}>
                  <span className={styles.branchHeadRepo}>{e.repoName}</span>
                  <DiffStat add={files.length > 0 ? add : undefined} del={del > 0 ? del : undefined} />
                </span>
                <span className={styles.branchHeadLine}>
                  <span className={styles.branchHeadName}>{e.branch ?? e.shortSha}</span>
                  {(e.uncommitted ?? 0) > 0 && <span className={styles.dirtyDot} title={t('history.wipTitle')} />}
                  {e.upstream && (
                    <span className={styles.otherUpstream} title={upstreamTitle(e.upstream)}>
                      {upstreamLabel(e.upstream)}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** The list column's width once dragged; kept mounted while hidden, so it keeps its scroll.
 * While its edge is dragged it may be narrower than its content, which it then cuts off. */
function paneStyle(hidden: boolean, width: number | null, dragged: boolean): React.CSSProperties | undefined {
  if (hidden) return { display: 'none' };
  if (dragged) return { width: width ?? undefined, overflow: 'hidden' };
  return width ? { width } : undefined;
}

function rowKey(r: HistoryRow): string {
  return r.kind === 'commit' ? r.commit.sha : r.kind;
}

/** Changes (SPEC §5), as Commits: folds Uncommitted's files; ⌘ / ⇧-click takes Uncommitted
 * among several rows, its ⋮ or a right-click opens its menu. */
function ChangesHead({
  count,
  shut,
  onFold,
  wip,
}: {
  count: number;
  shut: boolean;
  onFold: () => void;
  wip: {
    /** Among several picked rows (Hi12): tinted. */
    picked: boolean;
    conflicts: number;
    age: number | null;
    /** The last commit failed. */
    failed: boolean;
    onPick: (e: React.MouseEvent) => void;
    /** Its menu is open: the ⋮ stays lit. */
    menuOpen: boolean;
    /** The ⋮ (its rect) or a right-click (the pointer). */
    onMenu: (at: DOMRect) => void;
  } | null;
}) {
  const meta =
    wip &&
    [wip.conflicts > 0 && t('branches.conflictCount', { ...cnt(wip.conflicts) }), wip.age && ageText(wip.age)]
      .filter(Boolean)
      .join(' · ');
  return (
    <div
      className={`${styles.listHead} ${styles.changesHead} ${wip?.picked ? styles.rowPicked : ''}`}
      onContextMenu={(e) => {
        if (!wip) return;
        e.preventDefault();
        wip.onMenu(new DOMRect(e.clientX, e.clientY, 0, 0));
      }}
    >
      <button
        type="button"
        className={styles.headFold}
        aria-expanded={!shut}
        onClick={(e) => (wip && (e.metaKey || e.shiftKey) ? wip.onPick(e) : onFold())}
      >
        <ChevronDownIcon
          size={12}
          className={shut ? `${parts.sectionChevron} ${parts.sectionShut}` : parts.sectionChevron}
        />
        <span className={`${parts.sectionLabel} ${styles.headLabel}`}>{t('history.changes')}</span>
        <span className={parts.sectionPill}>{formatCount(count)}</span>
        {wip?.failed && (
          <Pill tone="danger" size="sm">
            {t('history.commitFailed')}
          </Pill>
        )}
        {meta && <span className={styles.changesMeta}>{meta}</span>}
      </button>
      {wip && (
        <IconButton
          size={24}
          className={styles.headMore}
          aria-label={t('history.wipActions')}
          title={t('history.wipActions')}
          aria-haspopup="menu"
          aria-expanded={wip.menuOpen}
          active={wip.menuOpen}
          onClick={(e) => wip.onMenu(e.currentTarget.getBoundingClientRect())}
        >
          <MoreVerticalIcon size={14} />
        </IconButton>
      )}
    </div>
  );
}

function ListRow({
  row,
  current,
  selected,
  filesAt,
  fileList,
  onPick,
  onLine,
  lineOn,
  onCommitMenu,
  amending,
  fromBranch,
  drag,
}: {
  row: HistoryRow;
  current: string | null;
  /** Several rows picked with ⌘ / ⇧-click (Hi12), tinted. */
  selected: string[];
  /** The row the files are listed under. */
  filesAt: string | null;
  /** The picked row's files, listed under it (tree layout); null when folded or in columns. */
  fileList: React.ReactNode;
  onPick: (row: string, e: React.MouseEvent) => void;
  /** The origin or base line clicked: picks the rows above it. */
  onLine: (line: 'origin' | 'base') => void;
  /** Whether the picked rows are exactly that line's. */
  lineOn: (line: 'origin' | 'base') => boolean;
  /** A right-click on a commit row, at the pointer. */
  onCommitMenu: (commit: HistoryCommit, at: DOMRect) => void;
  /** The commit being amended (Hi10): its row says so. */
  amending: string | null;
  /** Commits that come from another branch (stacked), by SHA: a warning pill names it. */
  fromBranch: Record<string, string>;
  /** Reorder: a press on a commit row may become a drag; the dragged one is dimmed. */
  drag: { dragging: string | null; onPointerDown: (sha: string) => (e: React.PointerEvent<HTMLElement>) => void };
}) {
  const oneLine = useData((s) => s.config?.settings.commitRows === 'one-line');
  const hideSha = useData((s) => s.config?.settings.hideCommitSha === true);
  switch (row.kind) {
    case 'origin':
    case 'base': {
      const origin = row.kind === 'origin';
      const on = lineOn(row.kind);
      const label = origin
        ? row.pushed > 0
          ? t('review.originLinePushed', { remote: row.remote, n: formatCount(row.pushed) })
          : row.remote
        : t('review.baseLine', { base: row.base, sha: row.mergeBase });
      const rule = origin ? `${styles.lineRule} ${styles.lineDashed}` : styles.lineRule;
      return (
        <button
          type="button"
          className={on ? `${styles.line} ${styles.lineOn}` : styles.line}
          aria-pressed={on}
          title={origin ? t('review.originLineHint') : t('review.baseLineHint')}
          onClick={() => onLine(row.kind)}
        >
          <span className={rule} />
          <span className={styles.lineLabel}>{label}</span>
          <span className={rule} />
        </button>
      );
    }
    case 'wip':
      // Changes, above the rows (ChangesHead).
      return null;
    case 'commit': {
      const c = row.commit;
      const on = current === c.sha;
      const many = selected.includes(c.sha);
      const cls = [
        styles.commit,
        oneLine && styles.commitOneLine,
        on && styles.rowOn,
        many && styles.rowPicked,
        c.inBase && styles.shared,
        drag.dragging === c.sha && styles.rowDragged,
      ]
        .filter(Boolean)
        .join(' ');
      const pills = (
        <>
          {c.parents > 1 && (
            <Pill tone="outline" size="sm">
              {t('history.merge')}
            </Pill>
          )}
          {amending === c.sha && (
            <Pill tone="accent" size="sm">
              {t('history.amendingPill')}
            </Pill>
          )}
          {fromBranch[c.sha] && (
            <Pill tone="warning" size="sm" mono>
              {fromBranch[c.sha]}
            </Pill>
          )}
          <TagPills tags={c.tags} messages={c.tagMessages} />
        </>
      );
      const age = c.committedAt ? ageTitle(c.committedAt) : undefined;
      return (
        <>
          <button
            type="button"
            role="option"
            aria-selected={on || many}
            title={c.body ? `${c.subject}\n\n${c.body}` : c.subject}
            className={cls}
            data-commit={c.sha}
            onPointerDown={drag.onPointerDown(c.sha)}
            onClick={(e) => onPick(c.sha, e)}
            onContextMenu={(e) => {
              e.preventDefault();
              onCommitMenu(c, new DOMRect(e.clientX, e.clientY, 0, 0));
            }}
          >
            {oneLine ? (
              // One line (Settings › Appearance › Review): SHA (unless Hide SHA), subject, pills, age.
              <>
                {!hideSha && <span className={`${styles.sha} ${styles.shaCol}`}>{c.shortSha}</span>}
                <span className={styles.subjectLine}>
                  <span className={styles.subject}>{c.subject}</span>
                  {pills}
                </span>
                <span className={styles.oneLineAge} title={age ? `${c.author} · ${age}` : c.author}>
                  {ageText(c.committedAt)}
                </span>
              </>
            ) : (
              <>
                <Avatar author={c.author} size={24} />
                <span className={styles.rowText}>
                  <span className={styles.subjectLine}>
                    <span className={styles.subject}>{c.subject}</span>
                    {pills}
                  </span>
                  <span className={styles.metaLine}>
                    <span className={styles.metaWho} title={age}>
                      {c.author} · {ageText(c.committedAt)}
                    </span>
                    {!hideSha && <span className={styles.sha}>{c.shortSha}</span>}
                  </span>
                </span>
              </>
            )}
          </button>
          {filesAt === c.sha && fileList}
        </>
      );
    }
  }
}

/** A row of the files list: a file (Uncommitted's with its section, `s` / `u`). */
interface ListedFile {
  id: string;
  file: FileChange;
  sec?: 's' | 'u';
}
type WipRow = Required<ListedFile>;

function FileList({
  rows,
  file,
  folder,
  onHistory,
  stage,
  onFile,
  picks,
  actions,
  conflict,
  noteCount,
}: {
  rows: ListedFile[];
  /** The id of the row shown. */
  file: string | undefined;
  /** Where the files' right-click menu opens them from. */
  folder: string | null;
  onHistory?: (path: string) => void;
  /** Uncommitted's sections (Hi5), when it is picked: Staged and Unstaged, + / − per row. */
  stage?: {
    disabled: boolean;
    counts: { s: number; u: number };
    onRow: (row: WipRow) => void;
    onAll: (sec: 's' | 'u') => void;
    onDiscard: (row: WipRow) => void;
    /** Where the folded sections are kept: the branch. */
    foldKey: string;
  };
  onFile: (id: string) => void;
  /** Uncommitted's files picked with ⌘ / ⇧-click (Hi8). */
  picks?: { isPicked: (id: string) => boolean; click: (id: string, e: React.MouseEvent, open: () => void) => void };
  /** Uncommitted's file menu. */
  actions?: (row: ListedFile) => FileActions;
  /** Uncommitted's conflicted files of an operation in progress: ⚠ / ✓ (T4). */
  conflict?: (f: FileChange) => 'unresolved' | 'resolved' | undefined;
  /** How many of the branch's notes a file's diff shows (SPEC §5 Review "Notes"). */
  noteCount?: (path: string) => number;
}) {
  // Staged / Unstaged (SPEC §5 "Uncommitted sections"): the header folds its section (per branch,
  // while the app runs); Stage / Unstage All on its hover; the count in a pill.
  const shut = useUi((s) => s.shutSections);
  const isShut = (sec: 's' | 'u') => !!stage && !!shut[`${stage.foldKey}\u0000${sec}`];
  const section = (sec: 's' | 'u') => {
    if (!stage) return null;
    const open = !isShut(sec);
    const all = t(sec === 's' ? 'history.unstageAll' : 'history.stageAll');
    return (
      <div key={sec} className={parts.section}>
        <button
          type="button"
          className={parts.sectionToggle}
          aria-expanded={open}
          onClick={() => useUi.getState().toggleSection(`${stage.foldKey}\u0000${sec}`)}
        >
          <ChevronDownIcon
            size={12}
            className={open ? parts.sectionChevron : `${parts.sectionChevron} ${parts.sectionShut}`}
          />
          <span className={parts.sectionLabel}>{t(sec === 's' ? 'history.staged' : 'history.unstaged')}</span>
          <span className={parts.sectionPill}>{formatCount(stage.counts[sec])}</span>
        </button>
        {stage.counts[sec] > 0 && (
          <button
            type="button"
            className={parts.sectionAct}
            aria-label={all}
            title={all}
            disabled={stage.disabled}
            onClick={() => stage.onAll(sec)}
          >
            <Icon name={sec === 's' ? 'minus' : 'plus'} size={14} />
          </button>
        )}
      </div>
    );
  };
  const row = (r: ListedFile) => (
    <FileRow
      key={r.id}
      file={r.file}
      folder={folder}
      onHistory={onHistory}
      on={r.id === file}
      picked={picks?.isPicked(r.id)}
      onClick={(e) => (picks ? picks.click(r.id, e, () => onFile(r.id)) : onFile(r.id))}
      actions={actions?.(r)}
      conflict={conflict?.(r.file)}
      notes={noteCount?.(r.file.path)}
      stage={
        stage && r.sec
          ? {
              glyph: r.sec === 's' ? '−' : '+',
              label: t(r.sec === 's' ? 'history.unstageFile' : 'history.stageFile', { file: basename(r.file.path) }),
              disabled: stage.disabled,
              onClick: () => stage.onRow(r as WipRow),
              discard: { label: t('review.discardOne'), onClick: () => stage.onDiscard(r as WipRow) },
            }
          : undefined
      }
    />
  );
  return (
    // Rows start at 8px, like the commit rows (SPEC §5).
    <div className={`${parts.fileRows} ${parts.fileRowsFlat}`}>
      {stage ? (
        <>
          {section('s')}
          {!isShut('s') && rows.filter((r) => r.sec === 's').map(row)}
          {section('u')}
          {!isShut('u') && rows.filter((r) => r.sec === 'u').map(row)}
        </>
      ) : (
        rows.map(row)
      )}
    </div>
  );
}

function Avatar({ author, size }: { author: string; size: 18 | 24 }) {
  const cls = [styles.avatar, size === 18 && styles.avatarSmall, isBot(author) && styles.avatarBot]
    .filter(Boolean)
    .join(' ');
  return (
    <span className={cls} title={author} aria-hidden>
      {initials(author)}
    </span>
  );
}

function totals(files: FileChange[]) {
  return {
    add: files.reduce((n, f) => n + (f.add ?? 0), 0),
    del: files.reduce((n, f) => n + (f.del ?? 0), 0),
  };
}

/** A short SHA that opens the commit on the remote (no `repoId`: one the remote does not have);
 * the text stays selectable, so it copies. */
function ShaLink({ repoId, sha, short }: { repoId: string | null; sha: string; short: string }) {
  const { data: remote } = useInvoke(() => (repoId ? getRemoteUrl(repoId) : Promise.resolve(null)), [repoId]);
  if (!remote) {
    return (
      <span className={`${styles.shaPlain} selectable`} title={sha}>
        {short}
      </span>
    );
  }
  return (
    <button
      type="button"
      className={`${styles.sha} ${styles.shaLink} selectable`}
      title={t('history.openRemote')}
      onClick={(e) => {
        // A drag that selects the hash should not open the link.
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed && e.currentTarget.contains(sel.anchorNode)) return;
        void openRemoteLink(commitUrl(remote, sha)).catch((e) => console.error('cannot open link', e));
      }}
    >
      {short}
    </button>
  );
}

/** A commit's tags (§16) on the right of its line (a list row, the commit's header): the newest
 * one as a neutral mono pill. With more, a second pill's edge shows behind it (GitHub Desktop's
 * stack) and resting the pointer on it lists them all under it; the pointer can move into the
 * list (ten names tall; a longer one scrolls), to select a name or rest on one for its message.
 * Not a `title`: the row has one (the commit's message), and macOS keeps showing that one. */
function TagPills({ tags, messages = {} }: { tags: string[]; messages?: Record<string, string> }) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  const opening = useRef<number | undefined>(undefined);
  const closing = useRef<number | undefined>(undefined);
  // A short wait before opening, so a pointer passing over the pills on its way down the list
  // does not leave lists over the rows.
  const open = (el: Element) => {
    window.clearTimeout(closing.current);
    window.clearTimeout(opening.current);
    opening.current = window.setTimeout(() => setRect(el.getBoundingClientRect()), 300);
  };
  const stay = () => window.clearTimeout(closing.current);
  // A short delay, so the pointer can move from the pill into the list.
  const close = () => {
    window.clearTimeout(opening.current);
    window.clearTimeout(closing.current);
    closing.current = window.setTimeout(() => setRect(null), 150);
  };
  useEffect(
    () => () => {
      window.clearTimeout(opening.current);
      window.clearTimeout(closing.current);
    },
    [],
  );
  if (!tags.length) return null;
  if (tags.length === 1)
    return (
      <span className={styles.tags}>
        <Pill
          tone="neutral"
          size="sm"
          mono
          title={messages[tags[0]] ? `${tags[0]}\n\n${messages[tags[0]]}` : tags[0]}
          className={styles.tag}
        >
          {tags[0]}
        </Pill>
      </span>
    );
  return (
    <span className={styles.tags}>
      <span
        className={styles.tagStack}
        // Empty: the row's tooltip stays away while the list shows.
        title=""
        onMouseEnter={(e) => (rect ? stay() : open(e.currentTarget))}
        onMouseLeave={close}
      >
        <Pill tone="neutral" size="sm" mono aria-label={tags.join(', ')} className={styles.tag}>
          {tags[0]}
        </Pill>
      </span>
      {rect && (
        <Popover anchorRect={rect} alignRight onClose={() => setRect(null)} onMouseEnter={stay} onMouseLeave={close}>
          <div className={styles.moreTags}>
            {tags.map((tag) => (
              <span key={tag} title={messages[tag]}>
                {tag}
              </span>
            ))}
          </div>
        </Popover>
      )}
    </span>
  );
}

/** Above a commit's diff: its subject, message, tags and who / when / which. */
function CommitHeader({
  repoId,
  commit: c,
  pushed,
  changes,
}: {
  repoId: string;
  commit: HistoryCommit;
  /** On the branch's upstream: only then does the SHA open it on the remote. */
  pushed: boolean;
  changes: CommitChanges | undefined;
}) {
  const stat = changes ? totals(changes.files) : null;
  const headRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const { copied, copy } = useCopy();
  return (
    <div
      ref={headRef}
      className={styles.head}
      onCopy={(e) => {
        // A hand selection across the header copies as one line: flex items would
        // otherwise paste with a line break each.
        const sel = window.getSelection();
        const el = headRef.current;
        if (!sel || !el || !e.clipboardData) return;
        if (!el.contains(sel.anchorNode) || !el.contains(sel.focusNode)) return;
        // Within the body alone, its own line breaks stay.
        if (bodyRef.current?.contains(sel.anchorNode) && bodyRef.current.contains(sel.focusNode)) return;
        const text = sel.toString();
        if (!text.includes('\n')) return;
        e.preventDefault();
        const d = new Date(c.committedAt * 1000);
        const pad = (n: number) => String(n).padStart(2, '0');
        const stamp = `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
        e.clipboardData.setData(
          'text/plain',
          text
            .replace(whenLabel(c.committedAt), stamp)
            .replace(/·/g, '-')
            .replace(/\s*\n\s*/g, ' ')
            .replace(/ {2,}/g, ' ')
            .trim(),
        );
      }}
    >
      <div className={parts.entryLine}>
        <span className={`${parts.barTitle} selectable`} title={c.subject}>
          {c.subject}
        </span>
        <TagPills tags={c.tags} messages={c.tagMessages} />
      </div>
      {c.body && (
        <div ref={bodyRef} className={`${styles.body} selectable`}>
          {c.body}
        </div>
      )}
      <div className={`${parts.barMeta} selectable`}>
        <Avatar author={c.author} size={18} />
        <span className={styles.metaAuthor} title={c.authorEmail}>
          {c.author}
        </span>
        <span className={parts.dot}>·</span>
        <span>{whenLabel(c.committedAt)}</span>
        <span className={parts.dot}>·</span>
        <span className={styles.shaGroup}>
          <ShaLink repoId={pushed ? repoId : null} sha={c.sha} short={c.shortSha} />
          <IconButton
            size={24}
            aria-label={copied ? t('history.copied') : t('history.copySha')}
            title={copied ? t('history.copied') : t('history.copySha')}
            className={copied ? styles.copied : undefined}
            onClick={() => void copy(c.sha)}
          >
            {copied ? <CheckIcon size={12} /> : <CopyIcon size={12} />}
          </IconButton>
        </span>
        {changes && (
          <>
            <span className={parts.dot}>·</span>
            <span>{t('branches.fileCount', { ...cnt(changes.files.length) })}</span>
            <DiffStat add={stat!.add} del={stat!.del} />
          </>
        )}
      </div>
    </div>
  );
}

/** Above several rows taken together (Hi12): how many, each one's SHA and subject, and the span. */
function RangeHeader({
  rows,
  commits,
  changes,
  consecutive,
  stats,
}: {
  rows: string[];
  commits: HistoryCommit[];
  changes: RangeChanges | undefined;
  consecutive: boolean;
  /** The file count and totals (the files column has them instead). */
  stats: boolean;
}) {
  const withWip = rows[0] === WIP;
  const picked = rows.flatMap((r) => commits.filter((c) => c.sha === r));
  const n = cnt(picked.length);
  const stat = changes ? totals(changes.files) : null;
  const newest = picked[0];
  return (
    <div className={styles.head}>
      <div className={parts.entryLine}>
        <span className={parts.barTitle}>{withWip ? t('history.selWip', n) : t('history.selCommits', n)}</span>
      </div>
      <div className={styles.rangeList}>
        {withWip && (
          <div className={styles.rangeRow}>
            <span className={styles.rangeSha}>
              <span className={styles.wipDot} />
            </span>
            <span className={styles.rangeSubject}>{t('history.wipTitle')}</span>
          </div>
        )}
        {picked.map((c) => (
          <div key={c.sha} className={styles.rangeRow}>
            <span className={`${styles.rangeSha} selectable`}>{c.shortSha}</span>
            <span className={`${styles.rangeSubject} selectable`} title={c.subject}>
              {c.subject}
            </span>
          </div>
        ))}
      </div>
      {consecutive && changes && (stats || (!withWip && newest)) && (
        <div className={parts.barMeta}>
          {!withWip && newest && (
            <span className="selectable">{`${changes.parent?.slice(0, 7) ?? t('review.emptyTree')}..${newest.shortSha}`}</span>
          )}
          {stats && (
            <>
              {!withWip && newest && <span className={parts.dot}>·</span>}
              <span>{t('branches.fileCount', { ...cnt(changes.files.length) })}</span>
              <DiffStat add={stat!.add} del={stat!.del} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

// The worktree path is already in the page subtitle.
// `stats`: the file count and totals (the files column has them instead).
function WipHeader({ files, stats }: { files: FileChange[]; stats: boolean }) {
  const stat = totals(files);
  return (
    <div className={styles.head}>
      <div className={parts.entryLine}>
        <span className={parts.barTitle}>{t('history.wipTitle')}</span>
      </div>
      {stats && (
        <div className={parts.barMeta}>
          <span>{t('branches.fileCount', { ...cnt(files.length) })}</span>
          <DiffStat add={stat.add} del={stat.del} />
        </div>
      )}
    </div>
  );
}
