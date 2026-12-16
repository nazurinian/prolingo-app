import React, { useLayoutEffect, useRef, useState } from 'react';
import { usePresentationOverlayFocus } from '../text/presentation/usePresentationOverlayFocus.js';

export default function DeckDialog({ kind, initial, existing, decks, submit, cancel }) {
  const panelRef = useRef(null);
  const [name, setName] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const exists = Object.hasOwn(decks, name.trim());
  const disabled = pending || !name.trim() || exists;
  const title = { create: 'Create Deck', rename: 'Rename Deck', duplicate: 'Duplicate Deck', import: 'Import CSV' }[kind];
  usePresentationOverlayFocus({ open: true, panelRef, onClose: () => !pending && cancel(), kind: 'dialog' });
  useLayoutEffect(() => {
    const input = panelRef.current.querySelector('input');
    input.focus();
    input.select();
  }, []);
  async function save(e) {
    e.preventDefault();
    if (disabled) return;
    setPending(true);
    try { await submit(name.trim(), e.nativeEvent.submitter?.value !== 'only' && kind === 'create'); }
    catch (err) { setError(err.message); }
    finally { setPending(false); }
  }
  return <div className="fixed inset-0 z-[9999] bg-slate-950/45 grid place-items-center p-4">
    <form ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} onSubmit={save}
      className="w-full max-w-sm rounded-xl bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-5 space-y-3 text-xs">
      <h2 className="font-bold text-sm">{title}</h2>
      {kind === 'import' && <p>“{existing}” already exists. Import as a new deck to keep both copies.</p>}
      {kind === 'duplicate' && <p>Copy all cards including draft edits. The new deck starts with an empty queue and no study progress.</p>}
      <label className="block">Deck name
        <input value={name} onChange={e => setName(e.target.value)}
          className="w-full mt-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-transparent p-2.5" />
      </label>
      {(error || (exists && name !== initial)) && <p role="alert">{error || 'This name is already in use.'}</p>}
      {kind === 'import' && <button type="button" className="text-amber-700 dark:text-amber-300 underline" onClick={() => submit(existing)}>
        Review replacing “{existing}”
      </button>}
      <div className="flex flex-wrap gap-2 items-center justify-end font-semibold">
        <button type="button" disabled={pending} className="mr-auto py-2" onClick={cancel}>Cancel</button>
        <button type="submit" disabled={disabled} className="order-last rounded-lg px-3 py-2.5 bg-indigo-600 text-white disabled:opacity-45">
          {kind === 'create' ? 'Create & Add Card' : kind === 'import' ? 'Import as New Deck' : title}
        </button>
        {kind === 'create' && <button disabled={disabled} type="submit" value="only" className="py-2 disabled:opacity-45">Create Only</button>}
      </div>
    </form>
  </div>;
}
