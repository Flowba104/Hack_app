import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Word } from '../../db';
import { schedule } from './schedule';
import { addExampleWords, saveWord, type WordInput } from './words';
import './EnglishPage.css';

const SAVE_FAILED = '저장하지 못했습니다. 다시 시도하세요.';
const EMPTY: WordInput = { term: '', meaning: '', example: '' };
const isReview = () => /^#\/*english\/review(\/|$)/.test(window.location.hash);

export default function EnglishPage() {
  const [review, setReview] = useState(isReview);

  useEffect(() => {
    const update = () => setReview(isReview());
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  return <div className="english">{review ? <Review /> : <WordList />}</div>;
}

function WordList() {
  const words = useLiveQuery(() => db.words.orderBy('term').toArray(), []);
  const [editingId, setEditingId] = useState<number>();
  const [error, setError] = useState('');

  if (!words) return <p>불러오는 중…</p>;
  const now = Date.now();
  const due = words.filter((word) => word.dueAt <= now).length;

  async function run(action: () => Promise<unknown>) {
    setError('');
    try {
      await action();
    } catch {
      setError(SAVE_FAILED);
    }
  }

  function remove(word: Word) {
    if (window.confirm(`"${word.term}" 단어를 삭제할까요?`)) run(() => db.words.delete(word.id));
  }

  return (
    <>
      <h1>영어</h1>
      <p>오늘 복습할 단어 {due}개</p>
      <a className="button primary" href="#/english/review">
        복습 시작
      </a>

      <h2>단어 추가</h2>
      <WordForm initial={EMPTY} submitLabel="추가" />

      <h2>단어 목록</h2>
      {error && <p className="danger" role="alert">{error}</p>}
      {words.length === 0 && (
        <>
          <p>아직 단어가 없습니다.</p>
          <button type="button" onClick={() => run(addExampleWords)}>
            예시 단어 넣기
          </button>
        </>
      )}
      <ul>
        {words.map((word) => (
          <li key={word.id}>
            {editingId === word.id ? (
              <WordForm
                id={word.id}
                initial={word}
                submitLabel="저장"
                onClose={() => setEditingId(undefined)}
              />
            ) : (
              <>
                <strong>{word.term}</strong>
                <span>{word.meaning}</span>
                <small>
                  다음 복습: {word.dueAt <= now ? '오늘' : new Date(word.dueAt).toLocaleDateString('ko-KR')}
                </small>
                <div className="english-actions">
                  <button type="button" onClick={() => setEditingId(word.id)} aria-label={`${word.term} 수정`}>
                    수정
                  </button>
                  <button type="button" className="danger" onClick={() => remove(word)} aria-label={`${word.term} 삭제`}>
                    삭제
                  </button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

function WordForm(props: {
  id?: number;
  initial: WordInput;
  submitLabel: string;
  onClose?: () => void;
}) {
  const [values, setValues] = useState<WordInput>(props.initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const message = await saveWord(values, props.id);
      setError(message ?? '');
      if (!message) {
        if (props.onClose) props.onClose();
        else setValues(EMPTY);
      }
    } catch {
      setError(SAVE_FAILED);
    } finally {
      setBusy(false);
    }
  }

  const field = (key: keyof WordInput, label: string, required = true) => (
    <label>
      {label}
      <input
        value={values[key]}
        required={required}
        autoCapitalize="none"
        onChange={(event) => setValues({ ...values, [key]: event.target.value })}
      />
    </label>
  );

  return (
    <form onSubmit={submit}>
      {/* disabled while saving, so typing is not wiped by the reset */}
      <fieldset disabled={busy}>
        {field('term', '단어')}
        {field('meaning', '뜻')}
        {field('example', '예문 (선택)', false)}
        {error && <p className="danger" role="alert">{error}</p>}
        <div className="english-actions">
          <button type="submit" className="primary">
            {props.submitLabel}
          </button>
          {props.onClose && (
            <button type="button" onClick={props.onClose}>
              취소
            </button>
          )}
        </div>
      </fieldset>
    </form>
  );
}

function Review() {
  const [queue, setQueue] = useState<Word[]>();
  const [total, setTotal] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [error, setError] = useState('');
  const busy = useRef(false);

  // The set of words is fixed when the review starts.
  useEffect(() => {
    let cancelled = false;
    db.words
      .where('dueAt')
      .belowOrEqual(Date.now())
      .toArray()
      .then((words) => {
        if (cancelled) return;
        setTotal(words.length);
        setQueue(words);
      })
      .catch(() => setError('단어를 불러오지 못했습니다.'));
    return () => {
      cancelled = true;
    };
  }, []);

  // Unlock only after the next card has rendered.
  useEffect(() => {
    busy.current = false;
  }, [queue]);

  async function answer(knew: boolean) {
    if (busy.current || !queue) return;
    busy.current = true;
    const [word, ...rest] = queue;
    const next = schedule(word.box, knew, Date.now());
    try {
      const saved = await db.words.update(word.id, next);
      setError('');
      setRevealed(false);
      // saved is 0 when the word was deleted elsewhere: drop it.
      setQueue(knew || !saved ? rest : [...rest, { ...word, ...next }]);
    } catch {
      busy.current = false;
      setError(SAVE_FAILED);
    }
  }

  const back = (
    <a className="button" href="#/english">
      단어 목록으로
    </a>
  );
  const word = queue?.[0];

  return (
    <>
      <h1>복습</h1>
      {error && <p className="danger" role="alert">{error}</p>}
      {!queue && !error && <p>불러오는 중…</p>}
      {queue && !word && <p>{total ? '복습을 모두 마쳤습니다.' : '지금 복습할 단어가 없습니다.'}</p>}
      {queue && word && (
        <>
          <p>남은 단어 {queue.length}개</p>
          <section className="english-card" aria-live="polite">
            <h2>{word.term}</h2>
            {revealed && (
              <>
                <p>{word.meaning}</p>
                {word.example && <p>{word.example}</p>}
              </>
            )}
          </section>
          <div className="english-actions">
            {revealed ? (
              <>
                <button key="no" type="button" onClick={() => answer(false)}>
                  몰랐음
                </button>
                <button key="yes" type="button" className="primary" onClick={() => answer(true)}>
                  알았음
                </button>
              </>
            ) : (
              <button key="show" type="button" className="primary" onClick={() => setRevealed(true)}>
                뜻 보기
              </button>
            )}
          </div>
        </>
      )}
      {back}
    </>
  );
}
