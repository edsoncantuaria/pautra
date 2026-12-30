import { type ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Avatar } from '../ui/Avatar';
import { ConfirmProvider } from '../ui/Dialogs';
import { Icon, type IconName } from '../ui/Icon';
import { Menu } from '../ui/Menu';
import { Seal } from '../ui/Seal';
import { ToastProvider } from '../ui/Toasts';
import { ApiError, api } from './api';
import { createLatest } from './latest';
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

const ICONS: Record<string, IconName> = {
  mesa: 'layout-text-window-reverse',
  novo: 'pencil-square',
  agenda: 'calendar3',
  push: 'bell',
  ajustes: 'sliders',
};

const NavIcon = ({ name }: { name: string }) => <Icon name={ICONS[name] ?? 'layout-text-window-reverse'} size={18} />;

function useMeLoader() {
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [latest] = useState(createLatest);
  const load = useCallback(async () => {
    const signal = latest.next();
    try {
      const value = await api.get<Me>('/me', signal);
      if (signal.aborted) return;
      setMe(value);
      setError(null);
    } catch (e) {
      if (signal.aborted) return;
      // Só sessão vencida leva ao login; falha de rede mantém a pessoa onde está.
      if (e instanceof ApiError && e.status === 401) {
        location.href = `/entrar?de=${encodeURIComponent(location.pathname)}`;
        return;
      }
      setError(e instanceof Error ? e.message : 'Não foi possível carregar o painel.');
    }
  }, [latest]);
  useEffect(() => {
    void load();
    return latest.cancel;
  }, [load, latest]);
  return { me, error, load };
}

const SIDE_KEY = 'pautra.side';

/** Barra lateral recolhível: o estado fica no aparelho e o painel abre recolhido no editor, que precisa de largura. */
function useSideCollapsed(page: PanelPage): [boolean, () => void] {
  const [collapsed, setCollapsed] = useState(page === 'editor' || window.innerWidth < 1024);
  useEffect(() => {
    const saved = localStorage.getItem(SIDE_KEY);
    if (saved !== null && page !== 'editor' && window.innerWidth >= 1024) setCollapsed(saved === '1');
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
    { label: <><Icon name="box-arrow-up-right" /> Ver o portal</>, href: `/j/${me.newsroom.slug}` },
    { label: <><Icon name="box-arrow-right" /> Sair</>, onSelect: () => void logout() },
  ];
  const avatar = <Avatar name={me.user.name} photoUrl={me.user.photoUrl} size={28} />;
  const account = (
    <Menu
      items={userMenu}
      label={`Conta de ${me.user.name}`}
      className="account"
      trigger={{ text: me.user.name, className: 'ps-btn', chevron: true, sub: ROLE_LABEL[me.user.role], lead: avatar, prefix: 'Conta de' }}
    />
  );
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
            <Icon name={collapsed ? 'layout-sidebar' : 'layout-sidebar-inset'} size={18} />
          </button>
        </div>
        {page !== 'editor' && (
          <a className="btn side-new" href="/painel/editor/novo" data-tip="Nova matéria" aria-label="Nova matéria">
            <NavIcon name="novo" />
            <span className="side-lbl">Nova matéria</span>
          </a>
        )}
        <nav className="side-nav" aria-label="Seções do painel">
          {links.map(([key, href, label]) => (
            <a key={key} href={href} data-tip={label} aria-label={label} aria-current={page === key ? 'page' : undefined}>
              <NavIcon name={key} />
              <span className="side-lbl">{label}</span>
            </a>
          ))}
        </nav>
        <div className="side-foot">
          <Menu
            items={papers}
            label={`${me.newsroom.name}, edição de ${edition()}, trocar de jornal`}
            trigger={{ text: me.newsroom.name, className: 'ps-btn', chevron: true, sub: `Edição de ${edition()}`, lead: <span className="paper-mark" aria-hidden="true">{me.newsroom.name.slice(0, 1)}</span>, prefix: 'Trocar de jornal:' }}
          />
          {account}
        </div>
      </aside>
      <header className="mtop">
        <a className="brand" href="/painel" aria-label="Pautra, mesa de pauta">
          <Seal />
          <span className="sr">Pautra</span>
        </a>
        <div className="mtop-r">
          <Menu items={papers} label={`${me.newsroom.name}, trocar de jornal`} trigger={{ text: me.newsroom.name, className: 'ps-btn', chevron: true }} />
          {account}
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
          <NavIcon name={key} />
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
  if (error && !me) {
    return (
      <main id="main" className="wrap" style={{ paddingTop: 48 }}>
        <div className="errbox" role="alert">
          <h3>Não foi possível abrir o painel</h3>
          <p>{error}</p>
          <button type="button" className="btn sec sm" onClick={() => void load()}>
            <span className="lbl">Tentar novamente</span>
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
          <div className="shell-body">{children}</div>
          <BottomBar page={page} staff={me.user.role !== 'reporter'} />
        </ConfirmProvider>
      </ToastProvider>
    </MeContext.Provider>
  );
}
