import { type ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ConfirmProvider } from '../ui/Dialogs';
import { LinkButton } from '../ui/Button';
import { Menu } from '../ui/Menu';
import { InfoTip } from '../ui/InfoTip';
import { Odometer } from '../ui/Odometer';
import { Seal } from '../ui/Seal';
import { ToastProvider } from '../ui/Toasts';
import { ApiError, api } from './api';
import { type Me, ROLE_LABEL } from './types';

export type PanelPage = 'mesa' | 'agenda' | 'push' | 'ajustes' | 'editor';

interface MeState {
  me: Me;
  refresh: () => Promise<void>;
}

const MeContext = createContext<MeState | null>(null);

export function useMe(): MeState {
  const state = useContext(MeContext);
  if (!state) throw new Error('useMe fora do PanelShell');
  return state;
}

const initials = (name: string): string =>
  name.split(' ').filter((w) => w.length > 2).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

const edition = (): string => new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', timeZone: 'America/Sao_Paulo' }).format(new Date());

const ICONS: Record<string, ReactNode> = {
  mesa: <path d="M3 4h18v16H3zM3 9h18M12 9v11" />,
  novo: <path d="M12 4v16M4 12h16" />,
  agenda: <path d="M3 5h18v16H3zM3 10h18M8 3v4M16 3v4" />,
  push: <path d="M6 17V11a6 6 0 0112 0v6l2 2H4zM10 21h4" />,
  ajustes: <path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0" />,
};

const Icon = ({ name }: { name: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">{ICONS[name]}</svg>
);

function useMeLoader() {
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setMe(await api.get<Me>('/me'));
      setError(null);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        location.href = `/entrar?de=${encodeURIComponent(location.pathname)}`;
        return;
      }
      setError(e instanceof Error ? e.message : 'Não consegui carregar o painel.');
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  return { me, error, load };
}

function Header({ me, page }: { me: Me; page: PanelPage }) {
  const staff = me.user.role !== 'reporter';
  const links = [
    ['mesa', '/painel', 'Mesa de pauta'],
    ['agenda', '/painel/agenda', 'Agenda'],
    ...(staff ? [['push', '/painel/push', 'Push'], ['ajustes', '/painel/ajustes', 'Ajustes']] : []),
  ] as const;
  const papers = [
    { head: 'Jornais da conta' },
    ...me.newsrooms.map((n) => ({
      label: n.name,
      hint: n.id === me.newsroom.id ? 'atual' : 'trocar',
      onSelect: () => {
        if (n.id !== me.newsroom.id) void api.post('/me/newsroom', { newsroomId: n.id }).then(() => location.assign('/painel'));
      },
    })),
  ];
  const logout = async (): Promise<void> => {
    await api.post('/auth/logout').catch(() => undefined);
    location.assign('/entrar');
  };
  return (
    <header className="pbar">
      <div className="pstrip">
        <div className="wrap">
          <div className="ps-l">
            <Menu items={papers} label={`${me.newsroom.name} Edição de ${edition()}, trocar de jornal`} className="ps-paper" trigger={{ text: me.newsroom.name, className: 'ps-btn', chevron: true, sub: `Edição de ${edition()}` }} />
            <span className="ps-ed">Edição de {edition()}</span>
          </div>
          <div className="ps-r">
            <span className="ps-user">
              <i className="av" aria-hidden="true">{initials(me.user.name)}</i>
              <span className="ps-name"><b>{me.user.name}</b><span className="ps-role"> · {ROLE_LABEL[me.user.role]}</span></span>
            </span>
            <a className="ps-link hide-m" href={`/j/${me.newsroom.slug}`}>Ver o portal</a>
            <button type="button" className="ps-link link-btn" onClick={() => void logout()}>Sair</button>
          </div>
        </div>
      </div>
      <div className="prow">
        <div className="wrap">
          <a className="brand" href="/painel"><Seal />Kronel</a>
          <nav className="pnav" aria-label="Painel">
            {links.map(([key, href, label]) => <a key={key} href={href} aria-current={page === key ? 'page' : undefined}>{label}</a>)}
          </nav>
          <div className="pright">
            <div className="tir-box">
              <span className="lbl">Tiragem do dia<span className="x"><InfoTip text="Matérias publicadas hoje. Sobe um número a cada publicação." label="O que é a tiragem do dia" /></span></span>
              <Odometer value={me.tiragem} />
            </div>
            {page !== 'editor' && <LinkButton variant="secondary" small className="hide-m" href="/painel/editor/novo">Nova matéria</LinkButton>}
          </div>
        </div>
      </div>
    </header>
  );
}

function BottomBar({ page, staff }: { page: PanelPage; staff: boolean }) {
  const items = [
    ['mesa', '/painel', 'Mesa'],
    ['agenda', '/painel/agenda', 'Agenda'],
    ['novo', '/painel/editor/novo', 'Nova'],
    ...(staff ? [['push', '/painel/push', 'Push'], ['ajustes', '/painel/ajustes', 'Ajustes']] : []),
  ] as const;
  return (
    <nav className="bbar" aria-label="Painel (celular)" style={{ gridTemplateColumns: `repeat(${items.length},1fr)` }}>
      {items.map(([key, href, label]) => (
        <a key={key} href={href} className={key === 'novo' ? 'new' : ''} aria-current={page === key || (key === 'novo' && page === 'editor') ? 'page' : undefined}>
          <Icon name={key} />{label}
        </a>
      ))}
    </nav>
  );
}

/** Casca do painel: carrega a conta, mostra jornal, usuário, tiragem do dia e navegação, e repassa `me` às telas. */
export function PanelShell({ page, children }: { page: PanelPage; children: ReactNode }) {
  const { me, error, load } = useMeLoader();
  const value = useMemo(() => (me ? { me, refresh: load } : null), [me, load]);
  useEffect(() => {
    document.body.classList.add('has-bar');
  }, []);
  if (error) {
    return (
      <main id="main" className="wrap" style={{ paddingTop: 48 }}>
        <div className="errbox" role="alert">
          <h3>Não consegui abrir o painel</h3>
          <p>{error}</p>
          <button type="button" className="btn sec sm" onClick={() => void load()}><span className="lbl">Tentar de novo</span></button>
        </div>
      </main>
    );
  }
  if (!me || !value) {
    return <main id="main" className="wrap" style={{ paddingTop: 48 }} aria-busy="true"><p className="meta" role="status">Carregando a redação…</p></main>;
  }
  return (
    <MeContext.Provider value={value}>
      <ToastProvider>
        <ConfirmProvider>
          <a className="skip" href="#main">Ir para o conteúdo</a>
          <Header me={me} page={page} />
          {children}
          <BottomBar page={page} staff={me.user.role !== 'reporter'} />
        </ConfirmProvider>
      </ToastProvider>
    </MeContext.Provider>
  );
}
