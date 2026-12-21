import { BellRing, CalendarClock, LayoutPanelLeft, type LucideIcon, PanelLeftClose, PanelLeftOpen, SlidersHorizontal, SquarePen } from 'lucide-react';
import { type ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ConfirmProvider } from '../ui/Dialogs';
import { Menu } from '../ui/Menu';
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

const edition = (): string =>
  new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', timeZone: 'America/Sao_Paulo' }).format(
    new Date(),
  );

const ICONS: Record<string, LucideIcon> = {
  mesa: LayoutPanelLeft,
  novo: SquarePen,
  agenda: CalendarClock,
  push: BellRing,
  ajustes: SlidersHorizontal,
};

const Icon = ({ name }: { name: string }) => {
  const Glyph = ICONS[name] ?? LayoutPanelLeft;
  return <Glyph size={18} strokeWidth={1.9} aria-hidden="true" />;
};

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
      setError(e instanceof Error ? e.message : 'Não foi possível carregar o painel.');
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  return { me, error, load };
}

const SIDE_KEY = 'pautra.side';

/** Barra lateral recolhível: o estado fica no aparelho e o painel abre recolhido no editor, que precisa de largura. */
function useSideCollapsed(page: PanelPage): [boolean, () => void] {
  const [collapsed, setCollapsed] = useState(page === 'editor' || window.innerWidth < 1180);
  useEffect(() => {
    const saved = localStorage.getItem(SIDE_KEY);
    if (saved !== null && page !== 'editor' && window.innerWidth >= 1180) setCollapsed(saved === '1');
  }, [page]);
  useEffect(() => {
    document.body.classList.toggle('side-c', collapsed);
  }, [collapsed]);
  const toggle = useCallback(() => {
    setCollapsed((v) => {
      localStorage.setItem(SIDE_KEY, v ? '0' : '1');
      return !v;
    });
  }, []);
  return [collapsed, toggle];
}

function Sidebar({ me, page }: { me: Me; page: PanelPage }) {
  const [collapsed, toggle] = useSideCollapsed(page);
  const staff = me.user.role !== 'reporter';
  const links = [
    ['mesa', '/painel', 'Mesa de pauta'],
    ['agenda', '/painel/agenda', 'Agenda'],
    ...(staff
      ? [
          ['push', '/painel/push', 'Push'],
          ['ajustes', '/painel/ajustes', 'Ajustes'],
        ]
      : []),
  ] as const;
  const papers = [
    { head: 'Jornais da conta' },
    ...me.newsrooms.map((n) => ({
      label: n.name,
      hint: n.id === me.newsroom.id ? 'atual' : 'trocar',
      onSelect: () => {
        if (n.id !== me.newsroom.id)
          void api.post('/me/newsroom', { newsroomId: n.id }).then(() => location.assign('/painel'));
      },
    })),
  ];
  const logout = async (): Promise<void> => {
    await api.post('/auth/logout').catch(() => undefined);
    location.assign('/entrar');
  };
  const userMenu = [
    { label: 'Ver o portal', href: `/j/${me.newsroom.slug}` },
    { label: 'Sair', onSelect: () => void logout() },
  ];
  return (
    <>
      <aside className="side" aria-label="Painel" data-collapsed={collapsed}>
        <div className="side-top">
          <a className="brand" href="/painel" aria-label="Pautra, mesa de pauta">
            <Seal />
            <span className="side-lbl">Pautra</span>
          </a>
          <button
            type="button"
            className="side-toggle"
            aria-label={collapsed ? 'Expandir a barra lateral' : 'Recolher a barra lateral'}
            aria-expanded={!collapsed}
            onClick={toggle}
          >
            {collapsed ? <PanelLeftOpen size={18} aria-hidden="true" /> : <PanelLeftClose size={18} aria-hidden="true" />}
          </button>
        </div>
        {page !== 'editor' && (
          <a className="side-new" href="/painel/editor/novo" data-tip="Nova matéria" aria-label="Nova matéria">
            <SquarePen size={18} strokeWidth={1.9} aria-hidden="true" />
            <span className="side-lbl">Nova matéria</span>
          </a>
        )}
        <nav className="side-nav" aria-label="Seções do painel">
          {links.map(([key, href, label]) => (
            <a key={key} href={href} data-tip={label} aria-label={label} aria-current={page === key ? 'page' : undefined}>
              <Icon name={key} />
              <span className="side-lbl">{label}</span>
            </a>
          ))}
        </nav>
        <div className="side-foot">
          <Menu
            items={papers}
            label={`${me.newsroom.name}, edição de ${edition()}, trocar de jornal`}
            className="ps-paper"
            trigger={{ text: me.newsroom.name, className: 'ps-btn', chevron: true, sub: `Edição de ${edition()}` }}
          />
          <Menu
            items={userMenu}
            label={`Conta de ${me.user.name}`}
            trigger={{ text: me.user.name, className: 'ps-btn', chevron: true, sub: ROLE_LABEL[me.user.role] }}
          />
        </div>
      </aside>
      <header className="mtop">
        <a className="brand" href="/painel" aria-label="Pautra, mesa de pauta">
          <Seal />
          Pautra
        </a>
        <div className="mtop-r">
          <Menu items={papers} label={`${me.newsroom.name}, trocar de jornal`} trigger={{ text: me.newsroom.name, className: 'ps-btn', chevron: true }} />
          <Menu items={userMenu} label={`Conta de ${me.user.name}`} />
        </div>
      </header>
    </>
  );
}

function BottomBar({ page, staff }: { page: PanelPage; staff: boolean }) {
  const items = [
    ['mesa', '/painel', 'Mesa'],
    ['agenda', '/painel/agenda', 'Agenda'],
    ['novo', '/painel/editor/novo', 'Nova'],
    ...(staff
      ? [
          ['push', '/painel/push', 'Push'],
          ['ajustes', '/painel/ajustes', 'Ajustes'],
        ]
      : []),
  ] as const;
  return (
    <nav
      className="bbar"
      aria-label="Painel (celular)"
      style={{ gridTemplateColumns: `repeat(${items.length},1fr)` }}
    >
      {items.map(([key, href, label]) => (
        <a
          key={key}
          href={href}
          className={key === 'novo' ? 'new' : ''}
          aria-current={page === key || (key === 'novo' && page === 'editor') ? 'page' : undefined}
        >
          <Icon name={key} />
          {label}
        </a>
      ))}
    </nav>
  );
}

/** Casca do painel: carrega a conta, mostra jornal, usuário, navegação, e repassa `me` às telas. */
export function PanelShell({ page, children }: { page: PanelPage; children: ReactNode }) {
  const { me, error, load } = useMeLoader();
  const value = useMemo(() => (me ? { me, refresh: load } : null), [me, load]);
  useEffect(() => {
    document.body.classList.add('has-bar', 'has-side');
  }, []);
  if (error) {
    return (
      <main id="main" className="wrap" style={{ paddingTop: 48 }}>
        <div className="errbox" role="alert">
          <h3>Não foi possível abrir o painel</h3>
          <p>{error}</p>
          <button type="button" className="btn sec sm" onClick={() => void load()}>
            <span className="lbl">Tentar de novo</span>
          </button>
        </div>
      </main>
    );
  }
  if (!me || !value) {
    return (
      <main id="main" className="wrap" style={{ paddingTop: 48 }} aria-busy="true">
        <p className="meta" role="status">
          Carregando a redação…
        </p>
      </main>
    );
  }
  return (
    <MeContext.Provider value={value}>
      <ToastProvider>
        <ConfirmProvider>
          <a className="skip" href="#main">
            Ir para o conteúdo
          </a>
          <Sidebar me={me} page={page} />
          {children}
          <BottomBar page={page} staff={me.user.role !== 'reporter'} />
        </ConfirmProvider>
      </ToastProvider>
    </MeContext.Provider>
  );
}
