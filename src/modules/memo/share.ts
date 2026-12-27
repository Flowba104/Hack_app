import { drafts } from './drafts';

/** Turns text shared into the app (`?title=&text=&url=`) into the new-memo draft. */
export function takeShare(search: string) {
  const params = new URLSearchParams(search);
  const values = ['title', 'text', 'url'].map((key) => params.get(key)?.trim() ?? '');
  const shared = [...new Set(values.filter(Boolean))].join('\n');
  if (!shared) return false;
  const draft = drafts.get('new');
  // Same as handleBodyChange in MemoPage: this time identifies the memo across a reload.
  if (!drafts.get('new:createdAt')) drafts.set('new:createdAt', String(Date.now()));
  drafts.set('new', draft ? `${draft}\n\n${shared}` : shared);
  return true;
}
