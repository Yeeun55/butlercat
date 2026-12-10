import { useEffect, useRef, useState } from 'react';

type Draft = { text: string; phase: 'saving' | 'saved' | 'error'; snapshot: string };

// Keep the caret on the local edit while IndexedDB and its live query catch up.
export function useSavedText(stored: string, save: (text: string) => Promise<unknown>) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const latest = useRef(0);
  const snapshot = useRef(stored);
  useEffect(() => { snapshot.current = stored; }, [stored]);
  useEffect(() => {
    if (draft?.phase === 'saved' && (stored === draft.text || stored !== draft.snapshot)) setDraft(null);
  }, [stored, draft]);

  function change(text: string) {
    const revision = ++latest.current;
    setDraft({ text, phase: 'saving', snapshot: stored });
    void save(text).then(() => {
      if (revision === latest.current) setDraft({ text, phase: 'saved', snapshot: snapshot.current });
    }, () => {
      if (revision === latest.current) setDraft({ text, phase: 'error', snapshot: snapshot.current });
    });
  }
  return { text: draft?.text ?? stored, phase: draft?.phase ?? 'saved', change };
}
