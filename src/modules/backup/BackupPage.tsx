import { useEffect, useState, type ChangeEvent } from 'react';
import { db } from '../../db';
import { exportBackup, parseBackup, restoreBackup } from './backup';
import { describeLastBackup, readLastBackup, recordBackup } from './lastBackup';
import './BackupPage.css';

const LABELS: Record<string, string> = { memos: '메모', words: '단어', folders: '폴더', rules: '규칙' };
const describeCounts = (counts: [string, number][]) =>
  counts.map(([name, count]) => `${LABELS[name] ?? name} ${count}개`).join(', ');
const pad = (n: number) => String(n).padStart(2, '0');

export default function BackupPage() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [persisted, setPersisted] = useState<boolean>();

  useEffect(() => {
    // No answer (plain HTTP, old browser, failure) reads the same as off.
    Promise.resolve(navigator.storage?.persisted?.())
      .then((on) => setPersisted(on === true))
      .catch(() => setPersisted(false));
  }, []);

  async function run(failure: string, action: () => Promise<string>) {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      setMessage(await action());
    } catch (cause) {
      setError(`${failure} ${cause instanceof Error ? cause.message : ''}`);
    } finally {
      setBusy(false);
    }
  }

  function save() {
    run('백업하지 못했습니다.', async () => {
      const blob = new Blob([JSON.stringify(await exportBackup())], { type: 'application/json' });
      const now = new Date();
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `hack-app-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
      link.click();
      recordBackup();
      // Revoking right away can cancel the download on some phones.
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
      return '백업 파일을 내려받았습니다.';
    });
  }

  function restore(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    run('복원하지 못했습니다. 기존 데이터는 그대로입니다.', async () => {
      const tables = parseBackup(await file.text());
      const incoming = Object.entries(tables).map(([name, rows]): [string, number] => [name, rows.length]);
      const current = await Promise.all(
        db.tables.map(async (table): Promise<[string, number]> => [table.name, await table.count()]),
      );
      const ok = window.confirm(
        `파일: ${describeCounts(incoming)}\n지금: ${describeCounts(current)}\n\n지금 데이터를 모두 지우고 파일 내용으로 바꿀까요?`,
      );
      if (!ok) return '복원을 취소했습니다.';
      await restoreBackup(tables);
      return `복원했습니다: ${describeCounts(incoming)}`;
    }).finally(() => {
      input.value = ''; // so the same file can be picked again
    });
  }

  return (
    <div className="backup">
      <h1>백업</h1>
      <p>데이터는 이 브라우저에만 저장됩니다. 가끔 파일로 저장해 두세요.</p>
      {persisted !== undefined && (
        <p>
          {persisted
            ? '저장소 보호 켜짐: 공간이 부족해도 브라우저가 임의로 지우지 않습니다. 사이트 데이터를 직접 지우면 사라집니다.'
            : '저장소 보호가 꺼져 있거나 지원되지 않습니다. 백업을 권합니다.'}
        </p>
      )}
      <p>{describeLastBackup(readLastBackup())}</p>
      <button type="button" className="primary" onClick={save} disabled={busy}>
        백업 파일 저장
      </button>

      <h2>복원</h2>
      <p>지금 데이터는 모두 지워지고 파일 내용으로 바뀝니다.</p>
      <label>
        백업 파일 선택
        <input type="file" accept=".json,application/json" onChange={restore} disabled={busy} />
      </label>

      {message && <p role="status">{message}</p>}
      {error && <p className="danger" role="alert">{error}</p>}
    </div>
  );
}
