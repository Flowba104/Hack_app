import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import BackupPage from './modules/backup/BackupPage';
import { describeLastBackup, readLastBackup } from './modules/backup/lastBackup';
import EnglishPage from './modules/english/EnglishPage';
import MemoPage from './modules/memo/MemoPage';
import { db } from './db';

const modules = [
  {
    id: 'memo',
    name: '메모',
    Page: MemoPage,
    summary: async () => `${await db.memos.count()}개 저장됨`,
  },
  {
    id: 'english',
    name: '영어',
    Page: EnglishPage,
    summary: async () =>
      `${await db.words.where('dueAt').belowOrEqual(Date.now()).count()}개 복습할 단어`,
  },
  {
    id: 'backup',
    name: '백업',
    Page: BackupPage,
    summary: async () =>
      (await db.memos.count()) + (await db.words.count())
        ? describeLastBackup(readLastBackup())
        : '파일로 저장하고 복원',
  },
];

function readModuleId() {
  const path = window.location.hash.slice(1).replace(/^\/+/, '');
  return path.split('/')[0] ?? '';
}

function ModuleCard({ id, name, summary }: (typeof modules)[number]) {
  const text = useLiveQuery(summary, []);
  return (
    <a className="module-card" href={`#/${id}`}>
      <h2>{name}</h2>
      <p>{text ?? '…'}</p>
    </a>
  );
}

function HomePage() {
  return (
    <main>
      <h1>Hack_app</h1>
      <p>오늘 필요한 기록과 복습을 시작하세요.</p>
      <a className="button primary" href="#/memo/new">
        새 메모
      </a>
      <nav className="module-grid" aria-label="모듈">
        {modules.map((module) => (
          <ModuleCard key={module.id} {...module} />
        ))}
      </nav>
    </main>
  );
}

export default function App() {
  const [moduleId, setModuleId] = useState(readModuleId);

  useEffect(() => {
    const updateModule = () => setModuleId(readModuleId());
    window.addEventListener('hashchange', updateModule);
    return () => window.removeEventListener('hashchange', updateModule);
  }, []);

  const currentModule = modules.find((module) => module.id === moduleId);
  if (!currentModule) {
    return (
      <div className="app-shell">
        <HomePage />
      </div>
    );
  }

  const { name, Page } = currentModule;
  return (
    <div className="app-shell">
      <header className="module-header">
        <a className="home-link" href="#/">
          ← 홈
        </a>
        <span>{name}</span>
      </header>
      <main>
        <Page />
      </main>
    </div>
  );
}
