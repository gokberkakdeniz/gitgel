// The editor layout's change peek (SPEC §5 Review "Diff"), VS Code's: a click on a gutter mark
// opens the change under its lines, as a small unified diff with a few lines around it, and
// stages, discards or steps to the neighbouring change from its header.
import { useEffect, useRef, useState } from 'react';
import { ArrowDownIcon, ArrowUpIcon, CloseIcon, Icon } from '../components/icons';
import { t } from '../i18n';
import { basename } from '../lib/paths';
import type { Hunk } from './changeNav';
import * as monaco from './monaco';
import styles from './ChangePeek.module.css';

/** Lines shown above and below the change. */
const AROUND = 3;

/** What a change is, by its sides: lines added, changed, or only removed. */
export type ChangeKind = 'added' | 'changed' | 'removed';

export const changeKind = (h: Hunk): ChangeKind =>
  h.originalEnd === 0 ? 'added' : h.modifiedEnd === 0 ? 'removed' : 'changed';

interface Row {
  old: number | null;
  new: number | null;
  text: string;
  kind: 'same' | 'del' | 'add';
}

/** The change's removed and added lines, with `AROUND` unchanged lines either side. `h` has no
 * line on an empty side (`withoutEmptySide`). */
export function peekRows(h: Hunk, original: string[], modified: string[]): Row[] {
  // First line of the change on a side, and its last (less than the first: none there).
  const oldFrom = h.originalEnd === 0 ? h.originalStart + 1 : h.originalStart;
  const oldTo = h.originalEnd === 0 ? h.originalStart : h.originalEnd;
  const newFrom = h.modifiedEnd === 0 ? h.modifiedStart + 1 : h.modifiedStart;
  const newTo = h.modifiedEnd === 0 ? h.modifiedStart : h.modifiedEnd;
  const rows: Row[] = [];
  const same = (n: number, shift: number) =>
    rows.push({ old: n + shift, new: n, text: modified[n - 1] ?? '', kind: 'same' });
  for (let n = Math.max(1, newFrom - AROUND); n < newFrom; n++) same(n, oldFrom - newFrom);
  for (let n = oldFrom; n <= oldTo; n++) rows.push({ old: n, new: null, text: original[n - 1] ?? '', kind: 'del' });
  for (let n = newFrom; n <= newTo; n++) rows.push({ old: null, new: n, text: modified[n - 1] ?? '', kind: 'add' });
  for (let n = newTo + 1; n <= Math.min(modified.length, newTo + AROUND); n++) same(n, oldTo - newTo);
  return rows;
}

export function ChangePeek({
  path,
  label,
  index,
  count,
  kind,
  rows,
  language,
  tabSize,
  arrowLeft,
  stage,
  onDiscard,
  onStep,
  onClose,
}: {
  path: string;
  /** What is compared, as the file bar says it. */
  label: string;
  index: number;
  count: number;
  kind: ChangeKind;
  rows: Row[];
  language: string;
  tabSize: number;
  /** Where the gutter's marks are, from the peek's left edge: its arrow points there. */
  arrowLeft: number;
  /** Stage (or, on a Staged row, unstage) the change; none, no button. */
  stage: { unstage: boolean; run: () => void } | null;
  /** Discard the change (an Unstaged row); none, no button. */
  onDiscard: (() => void) | null;
  onStep: (dir: 1 | -1) => void;
  onClose: () => void;
}) {
  // Each row's text in the editor's colours (Monaco escapes it); plain until it comes.
  const [html, setHtml] = useState<string[] | null>(null);
  const text = rows.map((r) => r.text).join('\n');
  useEffect(() => {
    let live = true;
    setHtml(null);
    monaco.editor
      .colorize(text, language, { tabSize })
      .then((out) => live && setHtml(out.split('<br/>')))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [text, language, tabSize]);

  // Esc closes it. The zone keeps its keys from the editor, and so from React's root listener.
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const el = ref.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
    };
    el?.addEventListener('keydown', onKey);
    return () => el?.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div ref={ref} className={`${styles.peek} ${styles[kind]}`} style={{ ['--arrow' as string]: `${arrowLeft}px` }}>
      <div className={styles.head}>
        <span className={styles.file}>{basename(path)}</span>
        <span className={styles.label}>{t('peek.title', { label, i: index + 1, n: count })}</span>
        <span className={styles.grow} />
        {stage && (
          <button
            type="button"
            className={styles.button}
            onClick={stage.run}
            aria-label={t(stage.unstage ? 'diff.unstageChange' : 'diff.stageChange')}
            title={t(stage.unstage ? 'diff.unstageChange' : 'diff.stageChange')}
          >
            <Icon name={stage.unstage ? 'remove' : 'plus'} size={15} />
          </button>
        )}
        {onDiscard && (
          <button
            type="button"
            className={styles.button}
            onClick={onDiscard}
            aria-label={t('diff.discardChange')}
            title={t('diff.discardChange')}
          >
            <Icon name="undo" size={15} />
          </button>
        )}
        <button
          type="button"
          className={styles.button}
          onClick={() => onStep(1)}
          disabled={count < 2}
          aria-label={t('peek.next')}
          title={t('peek.next')}
        >
          <ArrowDownIcon size={15} />
        </button>
        <button
          type="button"
          className={styles.button}
          onClick={() => onStep(-1)}
          disabled={count < 2}
          aria-label={t('peek.previous')}
          title={t('peek.previous')}
        >
          <ArrowUpIcon size={15} />
        </button>
        <button
          type="button"
          className={styles.button}
          onClick={onClose}
          aria-label={t('peek.close')}
          title={t('peek.closeHint')}
        >
          <CloseIcon size={15} />
        </button>
      </div>
      <div className={styles.body}>
        {rows.map((r, i) => (
          <div key={`${r.old}:${r.new}`} className={`${styles.row} ${styles[r.kind]}`}>
            <span className={styles.num}>{r.old ?? ''}</span>
            <span className={styles.num}>{r.new ?? ''}</span>
            <span className={styles.sign}>{r.kind === 'del' ? '−' : r.kind === 'add' ? '+' : ''}</span>
            {html?.[i] !== undefined ? (
              // biome-ignore lint/security/noDangerouslySetInnerHtml: Monaco's colorizer escapes the text.
              <span className={styles.code} dangerouslySetInnerHTML={{ __html: html[i] }} />
            ) : (
              <span className={styles.code}>{r.text}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
