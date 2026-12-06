import { t } from '../i18n';
import styles from './PendingDot.module.css';

/** A value still being counted (first phase of a full scan, SPEC §10): a small pulsing dot. */
export function PendingDot() {
  return <span className={styles.dot} title={t('branches.counting')} role="img" aria-label={t('branches.counting')} />;
}
