import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Folder } from '../../db';
import { addRule, deleteFolder, deleteRule, saveFolder } from './folders';

export default function FoldersPage() {
  const folders = useLiveQuery(() => db.folders.toArray(), []);
  const rules = useLiveQuery(() => db.rules.toArray(), []);
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [ruleFolder, setRuleFolder] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      const message = await action();
      if (typeof message === 'string') setError(message);
      return typeof message !== 'string';
    } catch {
      setError('저장하지 못했습니다. 다시 시도하세요.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addFolder(event: FormEvent) {
    event.preventDefault();
    if (await run(() => saveFolder(name))) setName('');
  }

  async function submitRule(event: FormEvent) {
    event.preventDefault();
    if (await run(() => addRule(tag, Number(ruleFolder)))) setTag('');
  }

  function removeFolder(folder: Folder) {
    if (window.confirm(`"${folder.name}" 폴더와 그 규칙을 삭제할까요? 메모는 삭제되지 않고 Inbox로 옮겨집니다.`)) {
      void run(() => deleteFolder(folder.id));
    }
  }

  return (
    <section className="memo-page">
      <div className="memo-heading-row">
        <h1>폴더와 규칙</h1>
        <a className="button" href="#/memo">
          메모 목록
        </a>
      </div>
      {error && <p className="danger" role="alert">{error}</p>}

      <h2>폴더</h2>
      <form className="memo-form" onSubmit={addFolder}>
        <label>
          새 폴더 이름
          <input value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <button type="submit" className="primary" disabled={busy}>
          폴더 추가
        </button>
      </form>
      <ul className="memo-list">
        {folders?.map((folder) => (
          <FolderRow
            key={folder.id}
            folder={folder}
            busy={busy}
            onRename={(next) => run(() => saveFolder(next, folder.id))}
            onDelete={() => removeFolder(folder)}
          />
        ))}
      </ul>

      <h2>태그 규칙</h2>
      <p>메모에 태그가 있으면 그 폴더로 보냅니다. 위에 있는 규칙이 먼저입니다.</p>
      <form className="memo-form" onSubmit={submitRule}>
        <label>
          태그
          <input value={tag} autoCapitalize="none" onChange={(event) => setTag(event.target.value)} />
        </label>
        <label>
          보낼 폴더
          <select value={ruleFolder} onChange={(event) => setRuleFolder(event.target.value)}>
            <option value="">선택하세요</option>
            {folders?.map((folder) => (
              <option key={folder.id} value={folder.id}>
                {folder.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="primary" disabled={busy}>
          규칙 추가
        </button>
      </form>
      <ul className="memo-list">
        {rules?.map((rule) => (
          <li key={rule.id} className="memo-row">
            <span>
              #{rule.tag} → {folders?.find((folder) => folder.id === rule.folderId)?.name ?? 'Inbox'}
            </span>
            <button
              type="button"
              className="danger"
              disabled={busy}
              aria-label={`#${rule.tag} 규칙 삭제`}
              onClick={() => void run(() => deleteRule(rule.id))}
            >
              삭제
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function FolderRow(props: {
  folder: Folder;
  busy: boolean;
  onRename: (name: string) => Promise<boolean>;
  onDelete: () => void;
}) {
  const { folder, busy } = props;
  const [name, setName] = useState(folder.name);

  return (
    <li>
      <form
        className="memo-row"
        onSubmit={(event) => {
          event.preventDefault();
          void props.onRename(name).then((ok) => ok && setName(name.trim()));
        }}
      >
        <input value={name} aria-label={`${folder.name} 폴더 이름`} onChange={(event) => setName(event.target.value)} />
        <button type="submit" disabled={busy} aria-label={`${folder.name} 이름 변경`}>
          변경
        </button>
        <button type="button" className="danger" disabled={busy} aria-label={`${folder.name} 삭제`} onClick={props.onDelete}>
          삭제
        </button>
      </form>
    </li>
  );
}
