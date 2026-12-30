import { useEffect, useRef, useState } from 'react';
import { ApiError, api } from '../api';
import type { Article } from '../types';
import { type Draft, draftErrors, sameDraft, toPayload } from './draft';

export type SaveState = 'saved' | 'saving' | 'pending' | 'error' | 'invalid';

interface Options {
  draft: Draft;
  articleId: string | null;
  saved: Draft;
  /** matéria no ar: só salva quando a pessoa clica em Atualizar */
  paused: boolean;
  onSaved: (article: Article) => void;
}

const DELAY_MS = 1200;

/** Salva sozinho o rascunho depois de um instante sem digitar. Cria a matéria no primeiro título válido. */
export function useAutosave({ draft, articleId, saved, paused, onSaved }: Options): SaveState {
  const [state, setState] = useState<SaveState>('saved');
  const latest = useRef({ draft, articleId, onSaved });
  const sent = useRef(0);
  useEffect(() => {
    latest.current = { draft, articleId, onSaved };
  });

  useEffect(() => {
    if (paused || sameDraft(draft, saved)) {
      setState('saved');
      return;
    }
    if (draftErrors(draft).title) {
      setState('invalid');
      return;
    }
    setState('pending');
    const timer = setTimeout(async () => {
      setState('saving');
      const turn = ++sent.current;
      try {
        const { draft: current, articleId: id } = latest.current;
        const article = id ? await api.put<Article>(`/articles/${id}`, toPayload(current)) : await api.post<Article>('/articles', toPayload(current));
        // Resposta antiga de uma atualização não sobrescreve a mais recente (a criação sempre é adotada, pelo id).
        if (id && turn !== sent.current) return;
        latest.current.onSaved(article);
        setState('saved');
      } catch (e) {
        if (turn !== sent.current) return;
        setState(e instanceof ApiError && e.status === 400 ? 'invalid' : 'error');
      }
    }, DELAY_MS);
    return () => clearTimeout(timer);
  }, [draft, saved, paused]);

  return state;
}
