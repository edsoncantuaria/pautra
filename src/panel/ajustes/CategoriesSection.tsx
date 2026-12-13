import { type FormEvent, useState } from 'react';
import { fold } from '../../lib/slug';
import { Button } from '../../ui/Button';
import { useConfirm } from '../../ui/Dialogs';
import { Menu } from '../../ui/Menu';
import { useToast } from '../../ui/Toasts';
import { categoryInput, fieldErrors } from '../../lib/validation';
import { ApiError, api } from '../api';
import { EmptyBox, ErrorBox, LoadingBox, useLoad } from '../common';
import type { Category } from '../types';

const fetchCategories = (): Promise<Category[]> => api.get<{ items: Category[] }>('/newsroom/categories').then((r) => r.items);

export function CategoriesSection() {
  const notify = useToast();
  const confirm = useConfirm();
  const list = useLoad(fetchCategories);
  const [term, setTerm] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);

  const fail = (e: unknown, fallback: string): void => notify(e instanceof ApiError ? e.message : fallback, true);

  const add = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const parsed = categoryInput.safeParse({ name });
    if (!parsed.success) {
      setError(fieldErrors(parsed.error).name ?? 'Nome inválido.');
      document.getElementById('s-new')?.focus();
      return;
    }
    setError('');
    try {
      await api.post('/newsroom/categories', parsed.data);
      setName('');
      await list.reload();
      notify(<>Editoria <b>{parsed.data.name}</b> criada.</>);
    } catch (err) {
      fail(err, 'Não foi possível criar a editoria.');
    }
  };

  const rename = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    if (!renaming) return;
    try {
      await api.put(`/newsroom/categories/${renaming.id}`, { name: renaming.name });
      setRenaming(null);
      await list.reload();
      notify('Editoria renomeada.');
    } catch (err) {
      fail(err, 'Não foi possível renomear.');
    }
  };

  const remove = async (c: Category): Promise<void> => {
    const ok = await confirm({ title: `Remover ${c.name}?`, danger: true, ok: 'Remover editoria', body: <p>As matérias de <b>{c.name}</b> ficam sem editoria e precisam ser reclassificadas antes de publicar de novo. A página da editoria sai do ar.</p> });
    if (!ok) return;
    try {
      await api.del(`/newsroom/categories/${c.id}`);
      await list.reload();
      notify('Editoria removida.');
    } catch (err) {
      fail(err, 'Não foi possível remover.');
    }
  };

  const shown = (list.data ?? []).filter((c) => fold(c.name).includes(fold(term)));
  let body;
  if (list.loading) body = <LoadingBox label="Carregando editorias" />;
  else if (list.error) body = <ErrorBox title="Não foi possível carregar as editorias" message={list.error} onRetry={() => void list.reload()} />;
  else if (!shown.length) body = <EmptyBox title={term ? 'Nenhuma editoria encontrada' : 'Nenhuma editoria ainda'}>{term ? `Nada combina com “${term}”.` : 'Crie a primeira abaixo.'}</EmptyBox>;
  else {
    body = shown.map((c) => (
      <div className="kv" key={c.id}>
        {renaming?.id === c.id ? (
          <form onSubmit={(e) => void rename(e)} style={{ display: 'flex', gap: 8, gridColumn: '1 / -1' }}>
            <label className="sr" htmlFor="s-ren">Novo nome de {c.name}</label>
            <input className="input" id="s-ren" autoFocus value={renaming.name} onChange={(e) => setRenaming({ id: c.id, name: e.target.value })} />
            <Button type="submit" small>Salvar</Button>
            <Button variant="secondary" small onClick={() => setRenaming(null)}>Cancelar</Button>
          </form>
        ) : (
          <>
            <span className="k">{c.name}<br /><span className="meta" style={{ fontWeight: 400 }}>/editoria/{c.slug} · {c.articles} no ar</span></span>
            <Menu label={`Ações da editoria ${c.name}`} items={[{ label: 'Renomear', onSelect: () => setRenaming({ id: c.id, name: c.name }) }, { sep: true }, { label: 'Remover editoria…', danger: true, onSelect: () => void remove(c) }]} />
          </>
        )}
      </div>
    ));
  }

  return (
    <section className="set-sec" id="editorias" aria-labelledby="h-ed">
      <h2 id="h-ed">Editorias</h2>
      <div className="field">
        <label className="sr" htmlFor="s-esearch">Buscar editoria</label>
        <input className="input" id="s-esearch" type="search" value={term} placeholder="Buscar editoria" autoComplete="off" onChange={(e) => setTerm(e.target.value)} />
      </div>
      <div>{body}</div>
      <form className="field" onSubmit={(e) => void add(e)} style={{ marginTop: 16, gridTemplateColumns: '1fr auto', gap: 8, alignItems: 'end', display: 'grid' }} noValidate>
        <div style={{ display: 'grid', gap: 6 }}>
          <label htmlFor="s-new">Nova editoria</label>
          <input className="input" id="s-new" value={name} autoComplete="off" aria-describedby="e-new" aria-invalid={error ? true : undefined} onChange={(e) => setName(e.target.value)} />
          <p className={`err${error ? ' on' : ''}`} id="e-new" role="alert">{error}</p>
        </div>
        <Button type="submit" variant="secondary">Adicionar</Button>
      </form>
    </section>
  );
}
