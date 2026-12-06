#!/usr/bin/env node
// Builds large throwaway repositories that reproduce the slow scans of docs/SCAN-PERFORMANCE.md,
// and a Gitgel config for them in a home folder of their own.
//
// Development tool only: it uses the git CLI and writes, but only inside $ROOT, which it creates
// itself and marks with a marker file. History, branches, remote-tracking branches, tags and the
// stash stack are written in one `git fast-import` run; worktrees with `git worktree add`.
//
//   node scripts/make-perf.mjs large          (re)create the first machine: frontend with 300k
//                                             commits, 1450 branches, 19 worktrees and 40
//                                             stashes, plus backend
//   node scripts/make-perf.mjs small          (re)create the second machine: frontend with 3
//                                             worktrees, backend with 2
//   node scripts/make-perf.mjs open <preset>  launch Gitgel on it (HOME set to its home;
//                                             GITGEL_APP picks the .app)
//   node scripts/make-perf.mjs scans <preset> the scan lines of its Gitgel log
//   node scripts/make-perf.mjs fetch <preset> move origin/main in frontend (a fetch from outside)
//   node scripts/make-perf.mjs churn <preset> write and delete thousands of untracked files in
//                                             one frontend worktree (a build or install mid-scan)
//   node scripts/make-perf.mjs states <preset> add the state rows to frontend if missing (part
//                                             of a new preset): a merged worktree branch and
//                                             one stopped in a merge with a conflict
//
// PERF_FILES overrides the tracked file count of frontend (default 30000).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

const ROOT = process.env.GITGEL_PERF ?? path.join(homedir(), 'gitgel-perf');
const MARKER = '.gitgel-perf';
const APP =
  process.env.GITGEL_APP ?? path.join(import.meta.dirname, '..', 'src-tauri/target/release/bundle/macos/Gitgel.app');
const FRONTEND_FILES = Number(process.env.PERF_FILES ?? 30000);

const DAY = 86400;
const NOW = Math.floor(Date.now() / 1000);
const IDENT = 'Perf <perf@example.com>';

// Counts from the logs of 2026-11-24 (large) and 2026-12-02 (small). `active` is the recent
// branches outside worktrees (their commits on top of main keep them in the active list);
// `worktrees` the linked ones, the main worktree is on main.
const PRESETS = {
  large: [
    {
      name: 'frontend',
      files: FRONTEND_FILES,
      // 300k+ commits, the oldest branch four years old (the user's repository).
      units: 300000,
      years: 4.5,
      old: 1429,
      active: 6,
      worktrees: 18,
      remoteOnly: 1500,
      tags: 300,
      stashes: 40,
      stashesUntracked: 8,
      stashUntrackedFiles: 3000,
      buildOutput: { worktrees: 3, files: 1500 },
    },
    {
      name: 'backend',
      files: 4000,
      units: 3000,
      old: 60,
      active: 5,
      worktrees: 1,
      remoteOnly: 40,
      tags: 50,
      stashes: 3,
      stashesUntracked: 0,
      stashUntrackedFiles: 0,
      buildOutput: { worktrees: 0, files: 0 },
    },
  ],
  small: [
    {
      name: 'frontend',
      files: FRONTEND_FILES,
      units: 8000,
      old: 25,
      active: 3,
      worktrees: 2,
      remoteOnly: 40,
      tags: 100,
      stashes: 1,
      stashesUntracked: 0,
      stashUntrackedFiles: 0,
      buildOutput: { worktrees: 0, files: 0 },
    },
    {
      name: 'backend',
      files: 4000,
      units: 3000,
      old: 50,
      active: 4,
      worktrees: 1,
      remoteOnly: 30,
      tags: 50,
      stashes: 1,
      stashesUntracked: 0,
      stashUntrackedFiles: 0,
      buildOutput: { worktrees: 0, files: 0 },
    },
  ],
};

function die(msg) {
  console.error(`make-perf: ${msg}`);
  process.exit(1);
}

// Fixed identity, and none of the user's git config (signing, hooks, default branch).
const GIT_ENV = {
  ...process.env,
  GIT_AUTHOR_NAME: 'Perf',
  GIT_AUTHOR_EMAIL: 'perf@example.com',
  GIT_COMMITTER_NAME: 'Perf',
  GIT_COMMITTER_EMAIL: 'perf@example.com',
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
};

function git(cwd, args, opts = {}) {
  const r = spawnSync('git', args, {
    cwd,
    env: GIT_ENV,
    encoding: 'utf8',
    maxBuffer: 1 << 28,
    ...opts,
  });
  if (r.status !== 0) die(`git ${args.join(' ')} in ${cwd} failed:\n${r.stderr}`);
  return r.stdout;
}

// Deterministic randomness: the same preset gives the same repositories.
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  next.pick = (xs) => xs[Math.floor(next() * xs.length)];
  return next;
}

const WORDS = (
  'auth session token cart checkout price search filter modal toast button layout grid table ' +
  'chart theme icon avatar menu drawer router query cache store hook form input select upload ' +
  'invoice billing order user profile settings banner badge tooltip locale date money retry'
).split(' ');

// File content for a key: ~1.5 KB of TypeScript-looking lines. Equal keys give equal bytes, so
// fast-import stores each version once.
function content(key) {
  const r = rng(hash(key));
  const lines = [`// ${key}`];
  const n = r.int(20, 55);
  for (let i = 0; i < n; i++) {
    const w = `${r.pick(WORDS)}${r.pick(WORDS)[0].toUpperCase()}${r.pick(WORDS).slice(1)}`;
    lines.push(`export const ${w}${i} = ${r.int(0, 99999)}; // ${r.pick(WORDS)} ${r.pick(WORDS)}`);
  }
  return `${lines.join('\n')}\n`;
}

function filePath(i) {
  const pkg = String(i % 50).padStart(2, '0');
  const mod = String(Math.floor(i / 50) % 60).padStart(2, '0');
  return `packages/pkg-${pkg}/src/mod-${mod}/file-${i}.ts`;
}

function branchName(r, used) {
  for (;;) {
    const prefix = r.pick(['feature', 'feature', 'bugfix', 'chore', 'fix', 'users/dev']);
    const name = `${prefix}/FE-${r.int(1000, 9999)}-${r.pick(WORDS)}-${r.pick(WORDS)}`;
    if (!used.has(name)) {
      used.add(name);
      return name;
    }
  }
}

// Buffered writer for the fast-import stream (a file, read by fast-import afterwards).
class Stream {
  constructor(file) {
    this.fd = fs.openSync(file, 'w');
    this.parts = [];
    this.size = 0;
  }
  w(s) {
    this.parts.push(s);
    this.size += s.length;
    if (this.size > 1 << 23) this.flush();
  }
  data(s) {
    this.w(`data ${Buffer.byteLength(s)}\n${s}\n`);
  }
  flush() {
    fs.writeSync(this.fd, this.parts.join(''));
    this.parts = [];
    this.size = 0;
  }
  close() {
    this.flush();
    fs.closeSync(this.fd);
  }
}

function buildRepo(dir, spec) {
  const r = rng(hash(spec.name));
  const tmp = path.join(dir, '.git', 'perf-import');
  fs.mkdirSync(tmp, { recursive: true });
  const s = new Stream(path.join(tmp, 'stream'));
  let mark = 0;
  const commit = (ref, at, msg, { from, merges = [], files = [], deleteAll = false } = {}) => {
    mark += 1;
    s.w(`commit ${ref}\nmark :${mark}\nauthor ${IDENT} ${at} +0000\ncommitter ${IDENT} ${at} +0000\n`);
    s.data(msg);
    if (from) s.w(`from :${from}\n`);
    for (const m of merges) s.w(`merge :${m}\n`);
    if (deleteAll) s.w('deleteall\n');
    for (const [p, key] of files) {
      s.w(`M 100644 inline ${p}\n`);
      s.data(content(key));
    }
    return mark;
  };

  // Main: the initial tree, then direct commits and merged pull requests (a side branch of 1–3
  // commits forked a few commits back), over `years` (3 by default).
  const start = NOW - Math.floor((spec.years ?? 3) * 365 * DAY);
  const end = NOW - 2 * DAY;
  const unitAt = (i) => Math.floor(start + ((end - start) * i) / spec.units);
  const changes = new Map(); // file index -> [[unit, key]], for main's content at a unit
  const keyAt = (f, unit) => {
    const list = changes.get(f);
    let key = `${f}:0`;
    if (list) for (const [u, k] of list) if (u <= unit) key = k;
    return key;
  };
  const touch = (f, unit, key) => {
    if (!changes.has(f)) changes.set(f, []);
    changes.get(f).push([unit, key]);
  };
  const mainMarks = [];
  mark += 1;
  s.w(`commit refs/heads/main\nmark :${mark}\nauthor ${IDENT} ${start} +0000\ncommitter ${IDENT} ${start} +0000\n`);
  s.data('Initial import');
  s.w('M 100644 inline package.json\n');
  s.data(`{ "name": "${spec.name}", "private": true }\n`);
  s.w('M 100644 inline .gitignore\n');
  s.data('node_modules/\ndist/\n.cache/\n');
  for (let f = 0; f < spec.files; f++) {
    s.w(`M 100644 inline ${filePath(f)}\n`);
    s.data(content(`${f}:0`));
  }
  mainMarks.push(mark);
  const sideTips = []; // [unit, mark]: merged pull request branches, candidates for old branches
  for (let i = 1; i < spec.units; i++) {
    const at = unitAt(i);
    if (r() < 0.4 && i > 5) {
      const forkUnit = Math.max(0, i - r.int(1, 5));
      const fork = mainMarks[forkUnit];
      let tip = fork;
      const sideFiles = [];
      const n = r.int(1, 3);
      // Between the fork and the merge, so no commit is older than its parent.
      const step = Math.floor((at - unitAt(forkUnit)) / (n + 1));
      for (let c = 0; c < n; c++) {
        const files = [];
        for (let k = r.int(1, 3); k > 0; k--) {
          const f = r.int(0, spec.files - 1);
          const key = `${f}:m${i}.${c}.${k}`;
          files.push([filePath(f), key]);
          sideFiles.push([f, key]);
        }
        tip = commit('refs/perf-tmp/side', at - (n - c) * step, `${r.pick(WORDS)}: ${r.pick(WORDS)} ${r.pick(WORDS)}`, {
          from: c === 0 ? fork : undefined,
          files,
        });
      }
      for (const [f, key] of sideFiles) touch(f, i, key);
      mainMarks.push(
        commit('refs/heads/main', at, `Merge pull request #${i} from team/${r.pick(WORDS)}`, {
          from: mainMarks[i - 1],
          merges: [tip],
          files: sideFiles.map(([f, key]) => [filePath(f), key]),
        }),
      );
      sideTips.push([i, tip]);
    } else {
      const files = [];
      for (let k = r.int(1, 3); k > 0; k--) {
        const f = r.int(0, spec.files - 1);
        const key = `${f}:d${i}.${k}`;
        files.push([filePath(f), key]);
        touch(f, i, key);
      }
      mainMarks.push(
        commit('refs/heads/main', at, `${r.pick(WORDS)}: update ${r.pick(WORDS)}`, {
          from: mainMarks[i - 1],
          files,
        }),
      );
    }
  }
  const lastUnit = spec.units - 1;
  // origin/main is three commits ahead of local main (pulled by someone else's fetch).
  let originMain = mainMarks[lastUnit];
  for (let c = 0; c < 3; c++) {
    const f = r.int(0, spec.files - 1);
    originMain = commit('refs/remotes/origin/main', NOW - DAY + c * 3600, `fix: ${r.pick(WORDS)}`, {
      from: originMain,
      files: [[filePath(f), `${f}:o${c}`]],
    });
  }
  const unitBefore = (t) => Math.max(0, Math.min(lastUnit, Math.floor(((t - start) * spec.units) / (end - start))));

  const used = new Set(['main']);
  const config = [];
  // With the keys editors add per branch (VS Code's merge base, its GitHub extension's pull
  // request): Gitgel's upstream lookup reads the whole config for every branch, so its size is
  // what makes `upstream` slow (1210 sections: 110 ms per scan; with these keys 224 ms).
  const upstream = (b) =>
    config.push(
      `[branch "${b}"]\n\tremote = origin\n\tmerge = refs/heads/${b}\n\tvscode-merge-base = origin/main\n` +
        (config.length % 3 === 0 ? `\tgithub-pr-owner-number = "team#${spec.name}#${1000 + config.length}"\n` : ''),
    );
  upstream('main');

  // Old branches (older than the active window): merged pull request tips, or unmerged work.
  const oldLimit = unitBefore(NOW - 16 * DAY);
  const mergedPool = sideTips.filter(([u]) => u <= oldLimit);
  for (let j = 0; j < spec.old; j++) {
    const name = branchName(r, used);
    let tip;
    if (r() < 0.45 && mergedPool.length) {
      tip = mergedPool.splice(r.int(0, mergedPool.length - 1), 1)[0][1];
      s.w(`reset refs/heads/${name}\nfrom :${tip}\n\n`);
    } else {
      const fork = r.int(1, oldLimit - 1);
      const at0 = Math.min(unitAt(fork) + 3600, NOW - 15 * DAY);
      tip = mainMarks[fork];
      const n = r.int(1, 4);
      for (let c = 0; c < n; c++) {
        const f = r.int(0, spec.files - 1);
        tip = commit(`refs/heads/${name}`, at0 + c * 1800, `wip: ${r.pick(WORDS)}`, {
          from: c === 0 ? tip : undefined,
          files: [[filePath(f), `${f}:b${j}.${c}`]],
        });
      }
    }
    // Most were pushed with -u; some of those remote branches were deleted since (gone).
    const p = r();
    if (p < 0.6) {
      upstream(name);
      s.w(`reset refs/remotes/origin/${name}\nfrom :${tip}\n\n`);
    } else if (p < 0.85) {
      upstream(name);
    }
  }

  // Active branches: recent work on top of main, all pushed. A quarter are long-lived (forked
  // months ago, main merged in this week). The first `worktrees` are checked out.
  const activeNames = [];
  const count = spec.active + spec.worktrees;
  for (let j = 0; j < count; j++) {
    const name = branchName(r, used);
    activeNames.push(name);
    const longLived = r() < 0.25;
    const fork = longLived ? unitBefore(NOW - r.int(60, 120) * DAY) : lastUnit - r.int(0, 40);
    const tips = [mainMarks[fork]];
    const own = new Set();
    const n = r.int(2, 6);
    // After the fork; a long-lived branch's commits days apart.
    const at0 = unitAt(fork) + 3600;
    for (let c = 0; c < n; c++) {
      const at = at0 + c * (longLived ? 5 * DAY : 3600);
      const files = [];
      for (let k = r.int(1, 4); k > 0; k--) {
        const f = r.int(0, spec.files - 1);
        own.add(f);
        files.push([filePath(f), `${f}:a${j}.${c}.${k}`]);
      }
      tips.push(
        commit(`refs/heads/${name}`, at, `${r.pick(WORDS)}: ${r.pick(WORDS)} ${r.pick(WORDS)}`, {
          from: c === 0 ? tips[0] : undefined,
          files,
        }),
      );
    }
    if (longLived) {
      // "Merge main into the branch": main's files changed since the fork, the branch's own kept.
      const into = lastUnit - r.int(0, 20);
      const files = [];
      for (const [f] of changes) {
        if (own.has(f)) continue;
        if (changes.get(f).some(([u]) => u > fork && u <= into)) files.push([filePath(f), keyAt(f, into)]);
      }
      tips.push(
        commit(`refs/heads/${name}`, NOW - DAY - j * 60, "Merge branch 'main'", {
          merges: [mainMarks[into]],
          files,
        }),
      );
    }
    const tip = tips[tips.length - 1];
    upstream(name);
    const p = r();
    if (p < 0.5) {
      s.w(`reset refs/remotes/origin/${name}\nfrom :${tip}\n\n`);
    } else if (p < 0.75) {
      // Unpushed commits.
      s.w(`reset refs/remotes/origin/${name}\nfrom :${tips[Math.max(1, tips.length - 1 - r.int(1, 2))]}\n\n`);
    } else {
      // Pushed from elsewhere: the remote has a commit the local branch lacks (diverged when
      // it sits on an older commit).
      const f = r.int(0, spec.files - 1);
      commit(`refs/remotes/origin/${name}`, NOW - DAY / 2, `review: ${r.pick(WORDS)}`, {
        from: p < 0.9 ? tip : tips[tips.length - 2],
        files: [[filePath(f), `${f}:r${j}`]],
      });
    }
  }

  // Remote branches with no local twin.
  for (let j = 0; j < spec.remoteOnly; j++) {
    const name = branchName(r, used);
    const fork = r.int(1, lastUnit);
    if (r() < 0.5) {
      s.w(`reset refs/remotes/origin/${name}\nfrom :${mainMarks[fork]}\n\n`);
    } else {
      const f = r.int(0, spec.files - 1);
      commit(`refs/remotes/origin/${name}`, unitAt(fork) + 1800, `wip: ${r.pick(WORDS)}`, {
        from: mainMarks[fork],
        files: [[filePath(f), `${f}:x${j}`]],
      });
    }
  }

  for (let j = 0; j < spec.tags; j++) {
    const u = Math.floor(((j + 1) * lastUnit) / (spec.tags + 1));
    s.w(`reset refs/tags/v${Math.floor(j / 100)}.${Math.floor(j / 10) % 10}.${j % 10}\nfrom :${mainMarks[u]}\n\n`);
  }

  // The stash stack: commits as `git stash` makes them (index commit, optional untracked-files
  // root commit, then the stash commit with both as parents); its reflog is written below.
  const stashes = [];
  for (let j = 0; j < spec.stashes; j++) {
    const at = NOW - Math.floor(((spec.stashes - j) * 200 * DAY) / spec.stashes);
    const branch = r() < 0.5 && activeNames.length ? r.pick(activeNames) : r() < 0.5 ? 'main' : branchName(r, used);
    const base = mainMarks[unitBefore(at)];
    const msg = `On ${branch}: ${r.pick(WORDS)} ${r.pick(WORDS)} experiment`;
    const index = commit('refs/stash', at, `index on ${branch}: wip`, { from: base });
    const parents = [index];
    if (j < spec.stashesUntracked) {
      s.w('reset refs/stash\n\n');
      const files = [];
      for (let k = 0; k < spec.stashUntrackedFiles; k++) {
        files.push([`storybook-static/assets/chunk-${k}.js`, `u${j}.${k}`]);
      }
      parents.push(commit('refs/stash', at, `untracked files on ${branch}: wip`, { files }));
    }
    const files = [];
    for (let k = r.int(1, 6); k > 0; k--) {
      const f = r.int(0, spec.files - 1);
      files.push([filePath(f), `${f}:s${j}.${k}`]);
    }
    stashes.push({ at, msg, mark: commit('refs/stash', at, msg, { from: base, merges: parents, files }) });
  }
  s.close();

  const marks = path.join(tmp, 'marks');
  const stream = fs.openSync(path.join(tmp, 'stream'), 'r');
  git(dir, ['fast-import', '--quiet', `--export-marks=${marks}`], { stdio: [stream, 'pipe', 'pipe'] });
  fs.closeSync(stream);
  const sha = new Map(
    fs
      .readFileSync(marks, 'utf8')
      .trim()
      .split('\n')
      .map((l) => {
        const [m, id] = l.split(' ');
        return [Number(m.slice(1)), id];
      }),
  );
  if (stashes.length) {
    let old = '0'.repeat(40);
    const lines = stashes.map(({ at, msg, mark: m }) => {
      const line = `${old} ${sha.get(m)} ${IDENT} ${at} +0000\t${msg}\n`;
      old = sha.get(m);
      return line;
    });
    fs.mkdirSync(path.join(dir, '.git/logs/refs'), { recursive: true });
    fs.writeFileSync(path.join(dir, '.git/logs/refs/stash'), lines.join(''));
  }
  git(dir, ['update-ref', '-d', 'refs/perf-tmp/side']);
  fs.rmSync(tmp, { recursive: true, force: true });

  fs.appendFileSync(
    path.join(dir, '.git/config'),
    `[remote "origin"]\n\turl = ${path.join(path.dirname(dir), 'remotes', `${spec.name}.git`)}\n` +
      '\tfetch = +refs/heads/*:refs/remotes/origin/*\n' +
      config.join(''),
  );
  git(dir, ['symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main']);
  git(dir, ['pack-refs', '--all']);
  git(dir, ['reset', '-q', '--hard', 'main']);
  return activeNames.slice(0, spec.worktrees);
}

// Uncommitted work: a few modified and new files in every worktree; in some, build output that
// .gitignore misses.
function dirty(wt, spec, r, buildOutput) {
  for (let k = r.int(1, 8); k > 0; k--) {
    const f = r.int(0, spec.files - 1);
    fs.appendFileSync(path.join(wt, filePath(f)), `export const edited${k} = ${k};\n`);
  }
  for (let k = r.int(0, 3); k > 0; k--) {
    const p = path.join(wt, 'packages/pkg-00/src/new', `draft-${k}.ts`);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, content(`${wt}:${k}`));
  }
  if (buildOutput) {
    const out = path.join(wt, 'storybook-static/assets');
    fs.mkdirSync(out, { recursive: true });
    for (let k = 0; k < spec.buildOutput.files; k++) {
      fs.writeFileSync(path.join(out, `chunk-${k}.js`), content(`build:${k}`));
    }
  }
}

// Rows with state pills, each in a worktree of its own so they stay active: a branch merged
// into main ("Merged") and one stopped in a merge with a conflict ("merging", "1 conflict").
function states(dir, code) {
  const wtRoot = path.join(code, 'frontend-wt');
  const merged = path.join(wtRoot, 'feature-FE-9001-merged-banner');
  if (!fs.existsSync(merged)) {
    git(dir, ['worktree', 'add', '-q', '-b', 'feature/FE-9001-merged-banner', merged, 'main~3']);
    git(merged, ['status', '--porcelain']);
  }
  const conflict = path.join(wtRoot, 'bugfix-FE-9002-conflict');
  if (!fs.existsSync(conflict)) {
    git(dir, ['worktree', 'add', '-q', '-b', 'bugfix/FE-9002-conflict', conflict, 'main~10']);
    const file = 'packages/pkg-00/src/conflict.ts';
    const write = (text, msg) => {
      fs.mkdirSync(path.join(conflict, path.dirname(file)), { recursive: true });
      fs.writeFileSync(path.join(conflict, file), `export const side = '${text}';\n`);
      git(conflict, ['add', file]);
      git(conflict, ['commit', '-q', '-m', msg]);
    };
    write('theirs', 'fix: theirs');
    git(conflict, ['branch', 'bugfix/FE-9003-conflict-theirs', 'HEAD']);
    git(conflict, ['reset', '-q', '--hard', 'HEAD~1']);
    write('ours', 'fix: ours');
    // Exits 1 on the conflict, which is the point.
    spawnSync('git', ['merge', '-q', 'bugfix/FE-9003-conflict-theirs'], { cwd: conflict, env: GIT_ENV });
  }
  console.log('frontend: merged and conflicted worktrees ready');
}

function make(preset) {
  const specs = PRESETS[preset];
  const base = path.join(ROOT, preset);
  if ([homedir(), '/', ''].includes(path.resolve(ROOT))) die(`refusing to use ${ROOT}`);
  if (fs.existsSync(ROOT) && !fs.existsSync(path.join(ROOT, MARKER))) {
    die(`${ROOT} has no ${MARKER} marker; refusing to touch it`);
  }
  fs.mkdirSync(ROOT, { recursive: true });
  fs.writeFileSync(path.join(ROOT, MARKER), '');
  fs.rmSync(base, { recursive: true, force: true });
  const code = path.join(base, 'code');
  const home = path.join(base, 'home');
  fs.mkdirSync(code, { recursive: true });

  const repos = [];
  for (const spec of specs) {
    const t0 = Date.now();
    const dir = path.join(code, spec.name);
    git(code, ['init', '-q', '-b', 'main', dir]);
    console.log(`${spec.name}: writing history (${spec.files} files, ${spec.units} commits on main)…`);
    const wtBranches = buildRepo(dir, spec);
    const r = rng(hash(`${spec.name}:wt`));
    const wts = [dir];
    wtBranches.forEach((b, i) => {
      const wt = path.join(code, `${spec.name}-wt`, b.replaceAll('/', '-'));
      console.log(`${spec.name}: worktree ${i + 1}/${wtBranches.length}`);
      git(dir, ['worktree', 'add', '-q', wt, b]);
      wts.push(wt);
    });
    wts.forEach((wt, i) => {
      dirty(wt, spec, r, i >= 1 && i <= spec.buildOutput.worktrees);
    });
    // Index stat data as after the user's own `git status` (a fresh checkout's is racy).
    spawnSync('sleep', ['1.2']);
    for (const wt of wts) git(wt, ['status', '--porcelain']);
    if (spec.name === 'frontend') states(dir, code);
    repos.push({ id: `r_perf${spec.name}`, path: dir });
    console.log(`${spec.name}: done in ${Math.round((Date.now() - t0) / 1000)} s`);
  }

  const cfgDir = path.join(home, 'Library/Application Support/com.gitgel.desktop');
  fs.mkdirSync(cfgDir, { recursive: true });
  fs.writeFileSync(
    path.join(cfgDir, 'config.json'),
    `${JSON.stringify({ version: 1, repos, branchBases: {}, projects: [] }, null, 2)}\n`,
  );
  const du = spawnSync('du', ['-sh', base], { encoding: 'utf8' }).stdout.split('\t')[0];
  console.log(`\nReady in ${base} (${du})\n  node scripts/make-perf.mjs open ${preset}`);
}

function requirePreset(preset) {
  if (!PRESETS[preset]) die(`unknown preset ${preset ?? '(none)'} (use large or small)`);
  const base = path.join(ROOT, preset);
  if (!fs.existsSync(path.join(ROOT, MARKER)) || !fs.existsSync(base)) {
    die(`no ${preset} preset in ${ROOT}; run node scripts/make-perf.mjs ${preset} first`);
  }
  return base;
}

const [cmd, arg] = process.argv.slice(2);
switch (cmd) {
  case 'large':
  case 'small':
    make(cmd);
    break;
  case 'open': {
    const base = requirePreset(arg);
    const bin = path.join(APP, 'Contents/MacOS/gitgel');
    if (!fs.existsSync(bin)) die(`no app at ${APP}; build it or set GITGEL_APP`);
    const r = spawnSync('sh', ['-c', `HOME="$1" "$2" >/dev/null 2>&1 & echo $!`, 'sh', path.join(base, 'home'), bin], {
      encoding: 'utf8',
    });
    console.log(`Gitgel started on ${arg} (pid ${r.stdout.trim()})`);
    break;
  }
  case 'scans': {
    const base = requirePreset(arg);
    const log = path.join(base, 'home/Library/Logs/com.gitgel.desktop/Gitgel.log');
    if (!fs.existsSync(log)) die(`no log yet at ${log}`);
    for (const line of fs.readFileSync(log, 'utf8').split('\n')) {
      if (/\] (Gitgel \d|scan )/.test(line)) console.log(line);
    }
    break;
  }
  case 'fetch': {
    const dir = path.join(requirePreset(arg), 'code/frontend');
    const tip = git(dir, ['rev-parse', 'refs/remotes/origin/main']).trim();
    const tree = git(dir, ['rev-parse', `${tip}^{tree}`]).trim();
    const next = git(dir, ['commit-tree', tree, '-p', tip, '-m', 'fix: fetched'], {
      env: { ...GIT_ENV, GIT_AUTHOR_DATE: `${NOW} +0000`, GIT_COMMITTER_DATE: `${NOW} +0000` },
    }).trim();
    git(dir, ['update-ref', 'refs/remotes/origin/main', next, tip]);
    console.log(`origin/main moved to ${next.slice(0, 7)}`);
    break;
  }
  case 'churn': {
    const wtRoot = path.join(requirePreset(arg), 'code/frontend-wt');
    const wt = path.join(wtRoot, fs.readdirSync(wtRoot).sort()[0]);
    const out = path.join(wt, 'dist-tmp');
    console.log(`writing 8000 untracked files into ${out} over ~20 s, then deleting them`);
    fs.mkdirSync(out, { recursive: true });
    for (let batch = 0; batch < 20; batch++) {
      for (let k = 0; k < 400; k++) {
        fs.writeFileSync(path.join(out, `f-${batch}-${k}.js`), content(`churn:${k}`));
      }
      spawnSync('sleep', ['1']);
    }
    fs.rmSync(out, { recursive: true, force: true });
    console.log('done');
    break;
  }
  case 'states': {
    const code = path.join(requirePreset(arg), 'code');
    states(path.join(code, 'frontend'), code);
    break;
  }
  default:
    die('usage: make-perf.mjs large|small | open|scans|fetch|churn|states <preset>');
}
