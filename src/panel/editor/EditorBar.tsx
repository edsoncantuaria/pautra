import { Button } from '../../ui/Button';
import { Menu, type MenuItem } from '../../ui/Menu';
import { StatusTag } from '../../ui/StatusTag';
import type { ArticleStatus } from '../types';
import type { SaveState } from './useAutosave';

const SAVE_TEXT: Record<SaveState, string> = {
  saved: 'Tudo salvo',
  saving: 'Salvando…',
  pending: 'Alterações ainda não salvas',
  error: 'Não consegui salvar. Tentando de novo ao digitar.',
  invalid: 'Falta um título válido para salvar o rascunho',
};

interface Props {
  title: string;
  status: ArticleStatus;
  save: SaveState;
  primary: { label: string; disabled: boolean; busy: boolean; onClick: () => void };
  /** "Sem mudanças a publicar" quando Atualizar está desativado. */
  note: string | null;
  menu: MenuItem[];
}

/** Barra fixa do editor: volta à Mesa, estado do salvamento, ⋯ e o botão principal. */
export function EditorBar({ title, status, save, primary, note, menu }: Props) {
  return (
    <div className={`ed-bar${save === 'saving' ? ' busy' : ''}`} id="ed-bar">
      <a className="ed-back" href="/painel" aria-label="Voltar à Mesa de pauta">
        <span className="arr" aria-hidden="true">←</span>
        <span className="eb-t"><span className="eb-l">Mesa de pauta</span><span className="eb-n">{title.trim() || 'Nova matéria'}</span></span>
      </a>
      <StatusTag status={status} />
      <p className="savestate" role="status"><i className="dot" aria-hidden="true" /><span>{note ?? SAVE_TEXT[save]}</span></p>
      <div className="ed-bar-r">
        {menu.length > 0 && <Menu items={menu} label="Mais ações da matéria" />}
        <Button small disabled={primary.disabled} loading={primary.busy} onClick={primary.onClick}>{primary.label}</Button>
      </div>
    </div>
  );
}
