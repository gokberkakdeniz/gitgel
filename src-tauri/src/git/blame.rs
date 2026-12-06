//! Who last changed each line of a file (§5 "Blame"). Read through `git blame`, the one read
//! that runs the git binary (SPEC §0): libgit2's blame of a long history takes minutes where
//! git's takes well under a second. One runs at a time, its result is kept per repository,
//! commit and file, and one past `TIME_LIMIT` or `MEMORY_LIMIT_MB` is killed.

use std::collections::{HashMap, VecDeque};
use std::ffi::OsStr;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::mpsc::{self, RecvTimeoutError};
use std::sync::{Arc, Condvar, Mutex, MutexGuard, OnceLock};
use std::time::{Duration, Instant};

use git2::{DiffOptions, Patch, Repository, RepositoryOpenFlags};

use crate::error::AppError;
use crate::memory::footprint_mb_of;
use crate::model::{Blame, BlameCommit, BlameHunk};

/// A blame running longer is killed.
pub const TIME_LIMIT: Duration = Duration::from_secs(60);
/// A blame whose git process grows past this (physical footprint) is killed.
pub const MEMORY_LIMIT_MB: u64 = 256;
/// How many files' blames are kept.
const KEPT: usize = 64;
/// How often a running blame's time and memory are checked.
const POLL: Duration = Duration::from_millis(200);

/// Repository folder, commit, path.
type Key = (PathBuf, String, String);

/// Blames of this launch: the ones done, and the one running.
#[derive(Default)]
pub struct Blames {
    inner: Mutex<Inner>,
    changed: Condvar,
    git: OnceLock<Option<PathBuf>>,
}

#[derive(Default)]
struct Inner {
    done: HashMap<Key, Arc<Blame>>,
    /// `done`'s keys, oldest first.
    order: VecDeque<Key>,
    running: Option<Arc<Job>>,
}

/// Why a blame was killed.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Kill {
    Time,
    Memory,
    /// Another file was asked for.
    Replaced,
}

/// A running `git blame`.
struct Job {
    key: Key,
    proc: Mutex<Proc>,
}

#[derive(Default)]
struct Proc {
    /// Set while the process runs and is not reaped yet, so a kill never reaches a reused pid.
    pid: Option<i32>,
    killed: Option<Kill>,
}

impl Job {
    fn kill(&self, why: Kill) {
        let mut p = lock(&self.proc);
        if p.killed.is_some() {
            return;
        }
        p.killed = Some(why);
        if let Some(pid) = p.pid {
            // SAFETY: `pid` is our child and not reaped yet (`reaping` clears it first).
            unsafe { libc::kill(pid, libc::SIGKILL) };
        }
    }

    /// The process started; one killed before that dies now.
    fn started(&self, pid: i32) {
        let mut p = lock(&self.proc);
        p.pid = Some(pid);
        if p.killed.is_some() {
            // SAFETY: as in `kill`.
            unsafe { libc::kill(pid, libc::SIGKILL) };
        }
    }

    fn reaping(&self) {
        lock(&self.proc).pid = None;
    }

    fn killed(&self) -> Option<Kill> {
        lock(&self.proc).killed
    }
}

/// How a run ended.
enum Outcome {
    Done(Blame),
    Failed(String),
    Killed(Kill),
}

fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

impl Blames {
    /// The git to run, found once per launch by `find`; `None`: no blame.
    pub fn git(&self, find: impl FnOnce() -> Option<PathBuf>) -> Option<PathBuf> {
        self.git.get_or_init(find).clone()
    }

    /// The lines of `path` as `commit` has it, each run of them with the commit that last
    /// changed it; empty when `commit` lacks the file, git fails or the blame was killed.
    /// Waits for a blame of the same file already running; kills one of another file.
    pub fn get(&self, git: &Path, repo: &Path, commit: &str, path: &str) -> Arc<Blame> {
        let key: Key = (repo.to_path_buf(), commit.to_string(), path.to_string());
        let mut inner = lock(&self.inner);
        let mut waited = false;
        loop {
            if let Some(found) = inner.done.get(&key) {
                return found.clone();
            }
            match &inner.running {
                Some(job) if job.key == key => {
                    waited = true;
                    inner = self.changed.wait(inner).unwrap_or_else(|e| e.into_inner());
                }
                // The one waited for was killed for another file: that one wins.
                _ if waited => return Arc::default(),
                _ => break,
            }
        }
        if let Some(old) = inner.running.take() {
            old.kill(Kill::Replaced);
        }
        let job = Arc::new(Job {
            key: key.clone(),
            proc: Mutex::default(),
        });
        inner.running = Some(job.clone());
        drop(inner);

        let started = Instant::now();
        let outcome = run(git, repo, commit, path, &job);
        let ms = started.elapsed().as_secs_f64() * 1000.0;
        let short = commit.get(..7).unwrap_or(commit);
        let (blame, keep) = match outcome {
            Outcome::Done(b) => {
                log::info!(
                    "blame {path} at {short}: {ms:.1} ms · {} hunks",
                    b.hunks.len()
                );
                (b, true)
            }
            Outcome::Failed(why) => {
                log::warn!("blame {path} at {short}: failed after {ms:.1} ms: {why}");
                (Blame::default(), true)
            }
            Outcome::Killed(why) => {
                let reason = match why {
                    Kill::Time => format!("over {} s", TIME_LIMIT.as_secs()),
                    Kill::Memory => format!("over {MEMORY_LIMIT_MB} MB"),
                    Kill::Replaced => "another file was asked for".to_string(),
                };
                log::warn!("blame {path} at {short}: killed after {ms:.1} ms ({reason})");
                (Blame::default(), why != Kill::Replaced)
            }
        };

        let blame = Arc::new(blame);
        let mut inner = lock(&self.inner);
        if inner.running.as_ref().is_some_and(|r| Arc::ptr_eq(r, &job)) {
            inner.running = None;
        }
        if keep && !inner.done.contains_key(&key) {
            inner.done.insert(key.clone(), blame.clone());
            inner.order.push_back(key);
            while inner.order.len() > KEPT {
                if let Some(old) = inner.order.pop_front() {
                    inner.done.remove(&old);
                }
            }
        }
        self.changed.notify_all();
        blame
    }
}

/// One `git blame`, watched for time and memory.
fn run(git: &Path, repo: &Path, commit: &str, path: &str, job: &Arc<Job>) -> Outcome {
    // The one read through the git binary (SPEC §0): a fixed command, values as arguments.
    // `--ignore-revs-file ""` drops the user's `blame.ignoreRevsFile`; no lazy fetch in a
    // partial clone, no prompt, no optional locks.
    #[allow(clippy::disallowed_methods)]
    let spawned = std::process::Command::new(git)
        .arg("-C")
        .arg(repo)
        .args(["blame", "--incremental", "--root", "--ignore-revs-file", ""])
        .arg(commit)
        .arg("--")
        .arg(path)
        .env("GIT_NO_LAZY_FETCH", "1")
        .env("GIT_TERMINAL_PROMPT", "0")
        .env("GIT_OPTIONAL_LOCKS", "0")
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn();
    let mut child = match spawned {
        Ok(c) => c,
        Err(e) => return Outcome::Failed(e.to_string()),
    };
    let pid = child.id() as i32;
    job.started(pid);

    let mut stderr = child.stderr.take();
    let errors = std::thread::spawn(move || {
        let mut text = Vec::new();
        if let Some(s) = stderr.as_mut() {
            let _ = s.read_to_end(&mut text);
        }
        text
    });
    let (stop, stopped) = mpsc::channel::<()>();
    let watched = job.clone();
    let started = Instant::now();
    let watcher = std::thread::spawn(move || loop {
        match stopped.recv_timeout(POLL) {
            Err(RecvTimeoutError::Timeout) => {}
            _ => return,
        }
        if started.elapsed() > TIME_LIMIT {
            return watched.kill(Kill::Time);
        }
        if footprint_mb_of(pid) > MEMORY_LIMIT_MB {
            return watched.kill(Kill::Memory);
        }
    });

    let mut out = Vec::new();
    if let Some(mut s) = child.stdout.take() {
        let _ = s.read_to_end(&mut out);
    }
    job.reaping();
    let status = child.wait();
    drop(stop);
    let _ = watcher.join();
    let errors = errors.join().unwrap_or_default();

    match status {
        Ok(s) if s.success() => Outcome::Done(parse(&out)),
        _ if job.killed().is_some() => Outcome::Killed(job.killed().unwrap_or(Kill::Replaced)),
        Ok(s) => {
            let text = String::from_utf8_lossy(&errors);
            let first = text.lines().next().unwrap_or_default().trim().to_string();
            Outcome::Failed(if first.is_empty() {
                s.to_string()
            } else {
                first
            })
        }
        Err(e) => Outcome::Failed(e.to_string()),
    }
}

#[derive(Default)]
struct Info {
    author: String,
    committed_at: i64,
    subject: String,
}

/// `git blame --incremental`: per run of lines a header `<sha> <orig> <final> <count>`, the
/// commit's fields the first time it shows, and `filename` last. Runs come in any order.
fn parse(out: &[u8]) -> Blame {
    let text = String::from_utf8_lossy(out);
    let mut infos: HashMap<String, Info> = HashMap::new();
    // (first line, count, sha)
    let mut runs: Vec<(u32, u32, String)> = Vec::new();
    let mut current: Option<(u32, u32, String)> = None;
    for line in text.lines() {
        let Some((_, _, sha)) = &current else {
            let parts: Vec<&str> = line.split(' ').collect();
            if let [sha, _, start, count] = parts[..] {
                if let (true, Ok(start), Ok(count)) = (
                    sha.len() >= 40 && sha.bytes().all(|b| b.is_ascii_hexdigit()),
                    start.parse(),
                    count.parse(),
                ) {
                    current = Some((start, count, sha.to_string()));
                }
            }
            continue;
        };
        let info = infos.entry(sha.clone()).or_default();
        if let Some(v) = line.strip_prefix("author ") {
            info.author = v.to_string();
        } else if let Some(v) = line.strip_prefix("committer-time ") {
            info.committed_at = v.trim().parse().unwrap_or_default();
        } else if let Some(v) = line.strip_prefix("summary ") {
            info.subject = v.to_string();
        } else if line.starts_with("filename ") {
            runs.extend(current.take());
        }
    }
    runs.sort_by_key(|r| r.0);

    let mut out = Blame::default();
    let mut index: HashMap<String, u32> = HashMap::new();
    for (start, lines, sha) in runs {
        let commit = if sha.bytes().all(|b| b == b'0') {
            None
        } else if let Some(i) = index.get(&sha) {
            Some(*i)
        } else {
            let info = infos.remove(&sha).unwrap_or_default();
            out.commits.push(BlameCommit {
                short_sha: sha[..7].to_string(),
                sha: sha.clone(),
                subject: info.subject,
                author: info.author,
                committed_at: info.committed_at,
            });
            let i = out.commits.len() as u32 - 1;
            index.insert(sha, i);
            Some(i)
        };
        push(&mut out.hunks, start, lines, commit);
    }
    out
}

/// Adds a run of lines; neighbouring runs of the same commit read as one.
fn push(hunks: &mut Vec<BlameHunk>, start: u32, lines: u32, commit: Option<u32>) {
    match hunks.last_mut() {
        Some(last) if last.commit == commit && last.start + last.lines == start => {
            last.lines += lines
        }
        _ => hunks.push(BlameHunk {
            start,
            lines,
            commit,
        }),
    }
}

/// `committed` (the blame of `path` at `commit`) moved onto `content`, a newer text of the file
/// (what the diff shows: the index's or the working tree's): a line kept from `commit` has its
/// commit, any other none. A file `commit` lacks, or one with text but no blame (git failed or
/// the blame was killed), gives no hunks.
pub fn onto_content(
    repo_path: &Path,
    commit: &str,
    path: &str,
    committed: &Blame,
    content: &str,
) -> Result<Blame, AppError> {
    let repo = Repository::open_ext(repo_path, RepositoryOpenFlags::NO_SEARCH, &[] as &[&OsStr])?;
    let tree = repo.find_commit(git2::Oid::from_str(commit)?)?.tree()?;
    let entry = match tree.get_path(Path::new(path)) {
        Ok(e) => e,
        Err(e) if e.code() == git2::ErrorCode::NotFound => return Ok(Blame::default()),
        Err(e) => return Err(e.into()),
    };
    let Ok(blob) = entry.to_object(&repo)?.into_blob() else {
        return Ok(Blame::default());
    };
    let old = blob.content();
    if committed.hunks.is_empty() && !old.is_empty() {
        return Ok(Blame::default());
    }
    let new = content.as_bytes();

    // Each committed line's commit.
    let mut by_line: Vec<Option<u32>> = Vec::new();
    for h in &committed.hunks {
        let end = (h.start + h.lines) as usize;
        if by_line.len() < end {
            by_line.resize(end, None);
        }
        for line in h.start..h.start + h.lines {
            by_line[line as usize - 1] = h.commit;
        }
    }
    let of = |old_line: u32| by_line.get(old_line as usize - 1).copied().flatten();

    // One hunk holding every line: its context lines pair old and new line numbers.
    let lines = |b: &[u8]| b.iter().filter(|c| **c == b'\n').count() as u32 + 1;
    let mut opts = DiffOptions::new();
    opts.force_text(true)
        .context_lines(lines(old).max(lines(new)));
    let patch = Patch::from_buffers(old, None, new, None, Some(&mut opts))?;

    let mut out = Blame {
        commits: committed.commits.clone(),
        hunks: Vec::new(),
    };
    if patch.num_hunks() == 0 {
        out.hunks = committed.hunks.clone();
        return Ok(out);
    }
    for h in 0..patch.num_hunks() {
        for l in 0..patch.num_lines_in_hunk(h)? {
            let line = patch.line_in_hunk(h, l)?;
            let Some(new_line) = line.new_lineno() else {
                continue;
            };
            let commit = match line.origin() {
                ' ' => line.old_lineno().and_then(of),
                '+' => None,
                _ => continue,
            };
            push(&mut out.hunks, new_line, 1, commit);
        }
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::git::testutil::TestRepo;

    fn subjects(b: &Blame) -> Vec<(u32, u32, Option<&str>)> {
        b.hunks
            .iter()
            .map(|h| {
                (
                    h.start,
                    h.lines,
                    h.commit.map(|i| b.commits[i as usize].subject.as_str()),
                )
            })
            .collect()
    }

    /// The git on PATH; tests that need it are skipped without one.
    fn git() -> Option<PathBuf> {
        #[allow(clippy::disallowed_methods)]
        let ok = std::process::Command::new("git")
            .arg("--version")
            .output()
            .is_ok_and(|o| o.status.success());
        ok.then(|| PathBuf::from("git"))
    }

    #[test]
    fn blames_each_line_on_its_commit() {
        let Some(git) = git() else { return };
        let t = TestRepo::new();
        t.commit_on("main", &[("f", Some(b"a\nb\nc\nd\n"))], "first", 3);
        let mid = t.commit_on("main", &[("f", Some(b"a\nB\nc\nd\n"))], "second", 2);
        let tip = t.commit_on(
            "main",
            &[("f", Some(b"a\nB\nc\nd\ne\n"))],
            "third\n\nbody",
            1,
        );
        let blames = Blames::default();

        let b = blames.get(&git, t.path(), &tip.to_string(), "f");
        assert_eq!(
            subjects(&b),
            [
                (1, 1, Some("first")),
                (2, 1, Some("second")),
                (3, 2, Some("first")),
                (5, 1, Some("third"))
            ]
        );
        assert_eq!(b.commits.len(), 3);
        assert_eq!(b.commits[0].author, "Test");
        assert!(b.commits[0].committed_at > 0);

        // At an older commit the newer ones are not there.
        let b = blames.get(&git, t.path(), &mid.to_string(), "f");
        assert_eq!(
            subjects(&b),
            [
                (1, 1, Some("first")),
                (2, 1, Some("second")),
                (3, 2, Some("first"))
            ]
        );
    }

    #[test]
    fn follows_a_rename() {
        let Some(git) = git() else { return };
        let t = TestRepo::new();
        let text = b"one\ntwo\nthree\nfour\nfive\nsix\n";
        t.commit_on("main", &[("old.txt", Some(text))], "first", 2);
        let tip = t.commit_on(
            "main",
            &[
                ("old.txt", None),
                (
                    "new.txt",
                    Some(b"one\ntwo\nthree\nfour\nfive\nsix\nseven\n"),
                ),
            ],
            "rename",
            1,
        );
        let b = Blames::default().get(&git, t.path(), &tip.to_string(), "new.txt");
        assert_eq!(
            subjects(&b),
            [(1, 6, Some("first")), (7, 1, Some("rename"))]
        );
    }

    #[test]
    fn a_file_the_commit_lacks_has_no_blame() {
        let Some(git) = git() else { return };
        let t = TestRepo::new();
        let tip = t.commit_on("main", &[("f", Some(b"a\n"))], "first", 1);
        let b = Blames::default().get(&git, t.path(), &tip.to_string(), "nope");
        assert!(b.hunks.is_empty());
        let b = onto_content(t.path(), &tip.to_string(), "nope", &b, "x\n").unwrap();
        assert!(b.hunks.is_empty());
    }

    #[test]
    fn a_failed_blame_gives_no_lines_onto_content() {
        let t = TestRepo::new();
        let tip = t.commit_on("main", &[("f", Some(b"a\nb\n"))], "first", 1);
        let b = onto_content(
            t.path(),
            &tip.to_string(),
            "f",
            &Blame::default(),
            "a\nnew\nb\n",
        )
        .unwrap();
        assert!(b.hunks.is_empty());
    }

    #[test]
    fn lines_not_committed_carry_no_commit() {
        let Some(git) = git() else { return };
        let t = TestRepo::new();
        let tip = t.commit_on("main", &[("f", Some(b"a\nb\nc\n"))], "first", 1);
        let tip = tip.to_string();
        let committed = Blames::default().get(&git, t.path(), &tip, "f");
        let b = onto_content(t.path(), &tip, "f", &committed, "a\nnew\nb\nc\n").unwrap();
        assert_eq!(
            subjects(&b),
            [(1, 1, Some("first")), (2, 1, None), (3, 2, Some("first"))]
        );
        // Unchanged text: the committed blame as it is.
        let b = onto_content(t.path(), &tip, "f", &committed, "a\nb\nc\n").unwrap();
        assert_eq!(subjects(&b), [(1, 3, Some("first"))]);
        // A changed line and a removed one.
        let b = onto_content(t.path(), &tip, "f", &committed, "A\nc\n").unwrap();
        assert_eq!(subjects(&b), [(1, 1, None), (2, 1, Some("first"))]);
    }

    #[test]
    fn parses_runs_in_any_order() {
        let a = "a".repeat(40);
        let b = "b".repeat(40);
        let out = format!(
            "{b} 3 3 2\nauthor Bo\ncommitter-time 20\nsummary later\nfilename f\n\
             {a} 1 1 2\nauthor Al\ncommitter-time 10\nsummary first\nboundary\nfilename f\n\
             {a} 5 5 1\nfilename f\n"
        );
        let blame = parse(out.as_bytes());
        assert_eq!(
            subjects(&blame),
            [
                (1, 2, Some("first")),
                (3, 2, Some("later")),
                (5, 1, Some("first"))
            ]
        );
        assert_eq!(blame.commits[0].author, "Al");
        assert_eq!(blame.commits[1].committed_at, 20);
        assert_eq!(blame.commits[0].short_sha, "aaaaaaa");
    }
}
