import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Memo } from '../../db';
import { drafts } from './drafts';
import { classify, setFolderManually } from './folders';
import FoldersPage from './FoldersPage';
import { fileName, memoPaths, toMarkdown } from './markdown';
import { LatestSaveQueue } from './saveQueue';
import { extractTags } from './tags';
import { makeZip } from './zip';
import './MemoPage.css';

type MemoRoute =
  | { kind: 'list' }
  | { kind: 'new' }
  | { kind: 'folders' }
  | { kind: 'edit'; id: number }
  | { kind: 'not-found' };

type SaveStatus = 'saving' | 'saved' | 'failed';

function readRoute(): MemoRoute {
  const parts = window.location.hash.slice(1).replace(/^\/+/, '').split('/').filter(Boolean);
  if (parts[0] !== 'memo') return { kind: 'list' };
  if (parts.length === 1) return { kind: 'list' };
  if (parts.length !== 2) return { kind: 'not-found' };
  if (parts[1] === 'new') return { kind: 'new' };
  if (parts[1] === 'folders') return { kind: 'folders' };
  if (!/^\d+$/.test(parts[1])) return { kind: 'not-found' };
  return { kind: 'edit', id: Number(parts[1]) };
}

function routeKey(route: MemoRoute): string | null {
  if (route.kind === 'new') return 'new';
  if (route.kind === 'edit') return `memo:${route.id}`;
  return null;
}

function routeHash(route: MemoRoute): string {
  if (route.kind === 'new') return '#/memo/new';
  if (route.kind === 'edit') return `#/memo/${route.id}`;
  return '#/memo';
}

function isEditor(route: MemoRoute) {
  return route.kind === 'new' || route.kind === 'edit';
}

function sameRoute(left: MemoRoute, right: MemoRoute) {
  return left.kind === right.kind && (left.kind !== 'edit' || (right.kind === 'edit' && left.id === right.id));
}

function getTitleAndPreview(body: string) {
  const lines = body.split(/\r?\n/);
  const titleIndex = lines.findIndex((line) => line.trim().length > 0);
  if (titleIndex === -1) return { title: '내용 없음', preview: '' };
  return {
    title: lines[titleIndex].trim(),
    preview: lines.slice(titleIndex + 1).find((line) => line.trim().length > 0)?.trim() ?? '',
  };
}

function formatUpdatedAt(updatedAt: number) {
  return new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }).format(updatedAt);
}

function download(blob: Blob, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  // Revoking right away can cancel the download on some phones.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

export default function MemoPage() {
  const memos = useLiveQuery(() => db.memos.orderBy('updatedAt').reverse().toArray(), []);
  const [route, setRoute] = useState<MemoRoute>(readRoute);
  const routeRef = useRef(route);
  const [body, setBody] = useState('');
  const bodyRef = useRef('');
  const [loaded, setLoaded] = useState(route.kind !== 'edit');
  const loadedRef = useRef(route.kind !== 'edit');
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [errorMessage, setErrorMessage] = useState('');
  const folders = useLiveQuery(() => db.folders.toArray(), []);
  const [folderFilter, setFolderFilter] = useState('all');
  const [actionError, setActionError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const memoIdRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isLeavingRef = useRef(false);
  const flushRef = useRef<() => Promise<boolean>>(async () => true);
  const queueRef = useRef<LatestSaveQueue | null>(null);

  if (queueRef.current === null) {
    queueRef.current = new LatestSaveQueue(async (nextBody) => {
      const currentId = memoIdRef.current;
      const now = Date.now();
      const tags = extractTags(nextBody);

      if (currentId === null) {
        if (!nextBody.trim()) return;
        // A reload can cut off this save after the memo was stored but before the draft was
        // cleared. The draft's createdAt finds that memo again, so it is not created twice.
        const createdAt = Number(drafts.get('new:createdAt')) || now;
        const id = await db.transaction('rw', db.memos, db.rules, async () => {
          const rules = await db.rules.toArray();
          const stored = await db.memos.filter((memo) => memo.createdAt === createdAt).first();
          if (!stored) return db.memos.add(classify({ body: nextBody, tags, createdAt, updatedAt: now }, rules));
          await db.memos.put(classify({ ...stored, body: nextBody, tags, updatedAt: now }, rules));
          return stored.id;
        });
        memoIdRef.current = id;
        const latestDraft = drafts.get('new');
        if (latestDraft !== undefined) drafts.set(`memo:${id}`, latestDraft);
        else drafts.set(`memo:${id}`, nextBody);
        drafts.delete('new');
        drafts.delete('new:createdAt');

        if (window.location.hash === '#/memo/new' && routeRef.current.kind === 'new') {
          const textarea = textareaRef.current;
          const wasFocused = textarea !== null && document.activeElement === textarea;
          const selectionStart = textarea?.selectionStart ?? 0;
          const selectionEnd = textarea?.selectionEnd ?? selectionStart;
          window.history.replaceState(window.history.state, '', `#/memo/${id}`);
          const nextRoute: MemoRoute = { kind: 'edit', id };
          routeRef.current = nextRoute;
          setRoute(nextRoute);
          if (wasFocused && textarea) {
            requestAnimationFrame(() => {
              textarea.focus();
              textarea.setSelectionRange(selectionStart, selectionEnd);
            });
          }
        }
        return;
      }

      await db.transaction('rw', db.memos, db.rules, async () => {
        const existing = await db.memos.get(currentId);
        if (!existing) throw new Error('메모를 찾을 수 없습니다.');
        if (existing.body === nextBody) return;
        const rules = await db.rules.toArray();
        await db.memos.put(classify({ ...existing, body: nextBody, tags, updatedAt: Date.now() }, rules));
      });
      if (drafts.get(`memo:${currentId}`) === nextBody) drafts.delete(`memo:${currentId}`);
    });
  }

  const queue = queueRef.current;

  const flushNow = async () => {
    try {
      await queue.flush();
      setSaveStatus('saved');
      setErrorMessage('');
      return true;
    } catch {
      setSaveStatus('failed');
      setErrorMessage('저장에 실패했습니다. 입력한 내용은 그대로 유지됩니다.');
      return false;
    }
  };
  flushRef.current = flushNow;

  useEffect(() => {
    if (route.kind === 'edit') {
      if (memoIdRef.current === route.id && loadedRef.current) return;
      let active = true;
      loadedRef.current = false;
      setLoaded(false);
      setErrorMessage('');
      db.memos
        .get(route.id)
        .then((memo) => {
          if (!active) return;
          if (!memo) {
            memoIdRef.current = null;
            loadedRef.current = true;
            setLoaded(true);
            const nextRoute: MemoRoute = { kind: 'not-found' };
            routeRef.current = nextRoute;
            setRoute(nextRoute);
            return;
          }

          memoIdRef.current = memo.id;
          const cachedDraft = drafts.get(`memo:${memo.id}`);
          const nextBody = cachedDraft ?? memo.body;
          bodyRef.current = nextBody;
          setBody(nextBody);
          loadedRef.current = true;
          setLoaded(true);
          if (cachedDraft !== undefined && cachedDraft !== memo.body) {
            setSaveStatus('saving');
            queue.enqueue(cachedDraft);
          } else {
            if (cachedDraft !== undefined) drafts.delete(`memo:${memo.id}`);
            setSaveStatus('saved');
          }
        })
        .catch(() => {
          if (!active) return;
          setErrorMessage('메모를 불러오지 못했습니다. 다시 시도해 주세요.');
        });
      return () => {
        active = false;
      };
    }

    if (route.kind === 'new') {
      memoIdRef.current = null;
      const cachedDraft = drafts.get('new') ?? '';
      bodyRef.current = cachedDraft;
      setBody(cachedDraft);
      loadedRef.current = true;
      setLoaded(true);
      if (cachedDraft) {
        queue.enqueue(cachedDraft);
        setSaveStatus('saving');
      } else {
        setSaveStatus('saved');
      }
      setErrorMessage('');
      return;
    }

    memoIdRef.current = null;
    bodyRef.current = '';
    setBody('');
    loadedRef.current = true;
    setLoaded(true);
    setSaveStatus('saved');
    setErrorMessage('');
  }, [queue, route]);

  useEffect(() => {
    if (!isEditor(route) || !loaded) return;
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      void flushRef.current();
    }, 500);
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [body, loaded, queue, route]);

  useEffect(() => {
    const handleHashChange = () => {
      const currentRoute = routeRef.current;
      const nextRoute = readRoute();
      if (isEditor(currentRoute) && !sameRoute(currentRoute, nextRoute)) {
        if (timerRef.current !== null) {
          window.clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        const destination = window.location.hash;
        void flushRef.current().then((saved) => {
          if (window.location.hash !== destination) return;
          if (saved) {
            routeRef.current = nextRoute;
            setRoute(nextRoute);
          } else {
            window.history.replaceState(window.history.state, '', routeHash(currentRoute));
          }
        });
        return;
      }
      routeRef.current = nextRoute;
      setRoute(nextRoute);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') void flushRef.current();
    };
    const handlePageHide = () => void flushRef.current();

    window.addEventListener('hashchange', handleHashChange);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, []);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      void flushRef.current();
    },
    [],
  );

  useEffect(() => {
    const handleNavigation = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest<HTMLAnchorElement>('a[href^="#/"]');
      const destination = anchor?.getAttribute('href');
      if (!anchor || !destination || destination === window.location.hash) return;
      event.preventDefault();
      if (!isEditor(routeRef.current)) {
        window.location.hash = destination;
        return;
      }
      if (isLeavingRef.current) return;
      isLeavingRef.current = true;
      void flushRef.current().then((saved) => {
        isLeavingRef.current = false;
        if (saved) window.location.hash = destination;
      });
    };

    document.addEventListener('click', handleNavigation, true);
    return () => document.removeEventListener('click', handleNavigation, true);
  }, []);

  useEffect(() => setActionError(''), [route]);

  const handleBodyChange = (nextBody: string) => {
    bodyRef.current = nextBody;
    setBody(nextBody);
    const key = routeKey(routeRef.current) ?? (memoIdRef.current === null ? 'new' : `memo:${memoIdRef.current}`);
    if (key === 'new' && !drafts.get('new:createdAt')) drafts.set('new:createdAt', String(Date.now()));
    drafts.set(key, nextBody);
    queue.enqueue(nextBody);
    setSaveStatus('saving');
    setErrorMessage('');
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('이 메모를 삭제할까요?')) return;
    setIsDeleting(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    await queue.cancelAndWait();
    try {
      await db.memos.delete(id);
      drafts.delete(`memo:${id}`);
      memoIdRef.current = null;
      setIsDeleting(false);
      window.location.hash = '#/memo';
    } catch {
      setSaveStatus('failed');
      setErrorMessage('삭제에 실패했습니다. 입력한 내용은 그대로 유지됩니다.');
      queue.enqueue(bodyRef.current);
      try {
        await queue.flush();
      } catch {
        setErrorMessage('저장과 삭제에 실패했습니다. 입력한 내용은 그대로 유지됩니다.');
      }
      setIsDeleting(false);
    }
  };

  const folderOf = (memo: Memo | undefined) => folders?.find((folder) => folder.id === memo?.folderId);

  const changeFolder = async (id: number, folderId: number | undefined) => {
    setActionError('');
    try {
      await setFolderManually(id, folderId);
    } catch {
      setActionError('폴더를 바꾸지 못했습니다.');
    }
  };

  const handleExport = async (id: number) => {
    setActionError('');
    if (!(await flushNow())) return;
    try {
      const memo = await db.memos.get(id);
      if (!memo) return;
      download(new Blob([toMarkdown(memo)], { type: 'text/markdown' }), fileName(memo));
    } catch {
      setActionError('내보내지 못했습니다.');
    }
  };

  const handleExportAll = async () => {
    setActionError('');
    try {
      const [allMemos, allFolders] = await db.transaction('r', db.memos, db.folders, () =>
        Promise.all([db.memos.toArray(), db.folders.toArray()]),
      );
      const encoder = new TextEncoder();
      const zip = makeZip(
        memoPaths(allMemos, allFolders).map(({ memo, path }) => ({ name: path, data: encoder.encode(toMarkdown(memo)) })),
      );
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      download(zip, `hack-app-memos-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.zip`);
    } catch (cause) {
      setActionError(`내보내지 못했습니다. ${cause instanceof Error ? cause.message : ''}`);
    }
  };

  if (route.kind === 'folders') return <FoldersPage />;

  if (route.kind === 'list') {
    const allMemos = memos ?? [];
    const tags = [...new Set(allMemos.flatMap((memo) => memo.tags))].sort((left, right) => left.localeCompare(right, 'ko'));
    const normalizedSearch = search.trim().toLocaleLowerCase();
    // A deleted folder that is still selected falls back to "all".
    const filter = folderFilter === 'inbox' || folders?.some((f) => String(f.id) === folderFilter) ? folderFilter : 'all';
    const visibleMemos = allMemos.filter(
      (memo) =>
        (filter === 'all' || String(folderOf(memo)?.id ?? 'inbox') === filter) &&
        memo.body.toLocaleLowerCase().includes(normalizedSearch) &&
        (selectedTag === null || memo.tags.includes(selectedTag)),
    );

    return (
      <section className="memo-page">
        <div className="memo-heading-row">
          <h1>메모</h1>
          <a className="button primary" href="#/memo/new">
            새 메모
          </a>
        </div>
        <label className="memo-search-label" htmlFor="memo-search">
          메모 검색
        </label>
        <input
          id="memo-search"
          className="memo-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="본문에서 찾기"
        />
        <div className="memo-filter">
          <label>
            폴더
            <select value={filter} onChange={(event) => setFolderFilter(event.target.value)}>
              <option value="all">전체</option>
              <option value="inbox">Inbox</option>
              {folders?.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
            </select>
          </label>
          <a className="button" href="#/memo/folders">
            폴더와 규칙 관리
          </a>
          {allMemos.length > 0 && (
            <button type="button" onClick={() => void handleExportAll()}>
              전체 내보내기 (.zip)
            </button>
          )}
          {actionError && <p className="danger" role="alert">{actionError}</p>}
        </div>
        {tags.length > 0 && (
          <div className="memo-tag-filters" aria-label="태그 필터">
            {tags.map((tag) => (
              <button
                key={tag}
                type="button"
                className="memo-tag-button"
                aria-pressed={selectedTag === tag}
                onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
              >
                #{tag}
              </button>
            ))}
          </div>
        )}
        {allMemos.length === 0 ? (
          <p className="memo-empty">아직 메모가 없습니다. 새 메모를 작성해 보세요.</p>
        ) : visibleMemos.length === 0 ? (
          <p className="memo-empty">조건에 맞는 메모가 없습니다.</p>
        ) : (
          <ul className="memo-list">
            {visibleMemos.map((memo) => (
              <MemoListItem key={memo.id} memo={memo} folderName={folderOf(memo)?.name ?? 'Inbox'} />
            ))}
          </ul>
        )}
      </section>
    );
  }

  if (route.kind === 'not-found') {
    return (
      <section className="memo-page">
        <h1>메모를 찾을 수 없음</h1>
        <a className="button" href="#/memo">
          메모 목록으로
        </a>
      </section>
    );
  }

  if (!loaded) {
    return <p className="memo-page">{errorMessage || '메모를 불러오는 중…'}</p>;
  }

  const editingExisting = route.kind === 'edit';
  const currentId = editingExisting ? route.id : memoIdRef.current;

  const current = memos?.find((memo) => memo.id === currentId);

  return (
    <section className="memo-page memo-editor">
      <div className="memo-heading-row">
        <h1>{editingExisting ? '메모 편집' : '새 메모'}</h1>
        {editingExisting && currentId !== null && (
          <button className="danger" type="button" onClick={() => void handleDelete(currentId)} disabled={isDeleting}>
            삭제
          </button>
        )}
      </div>
      {editingExisting && current && (
        <div className="memo-filter">
          <label>
            폴더
            <select
              value={folderOf(current)?.id ?? ''}
              disabled={isDeleting}
              onChange={(event) => void changeFolder(current.id, Number(event.target.value) || undefined)}
            >
              <option value="">Inbox</option>
              {folders?.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
            </select>
          </label>
          {current.folderSource === 'auto' && folderOf(current) && (
            <div className="memo-row">
              <span>자동 분류됨</span>
              <button type="button" disabled={isDeleting} onClick={() => void changeFolder(current.id, undefined)}>
                되돌리기
              </button>
            </div>
          )}
          <button type="button" disabled={isDeleting} onClick={() => void handleExport(current.id)}>
            .md 내보내기
          </button>
        </div>
      )}
      {actionError && <p className="danger" role="alert">{actionError}</p>}
      <label htmlFor="memo-body">본문</label>
      <textarea
        ref={textareaRef}
        id="memo-body"
        value={body}
        onChange={(event) => handleBodyChange(event.target.value)}
        aria-describedby="memo-save-status"
        disabled={isDeleting}
        placeholder="마크다운 원문으로 메모를 작성하세요."
        spellCheck={false}
      />
      <p id="memo-save-status" className={`memo-save-status ${saveStatus === 'failed' ? 'is-error' : ''}`} role="status">
        {saveStatus === 'saving' ? '저장 중…' : saveStatus === 'saved' ? '저장됨' : errorMessage}
      </p>
    </section>
  );
}

function MemoListItem({ memo, folderName }: { memo: Memo; folderName: string }) {
  const { title, preview } = getTitleAndPreview(memo.body);
  return (
    <li>
      <a className="memo-card" href={`#/memo/${memo.id}`}>
        <span className="memo-card-title">{title}</span>
        <span className="memo-card-tags">{folderName}</span>
        {preview && <span className="memo-card-preview">{preview}</span>}
        <time className="memo-card-time" dateTime={new Date(memo.updatedAt).toISOString()}>
          {formatUpdatedAt(memo.updatedAt)}
        </time>
        {memo.tags.length > 0 && (
          <span className="memo-card-tags">{memo.tags.map((tag) => `#${tag}`).join(' ')}</span>
        )}
      </a>
    </li>
  );
}
