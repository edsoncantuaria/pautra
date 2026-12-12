import { useEffect, useState } from 'react';
import { useMe } from '../PanelShell';
import { CategoriesSection } from './CategoriesSection';
import { PapersSection } from './PapersSection';
import { PortalSection } from './PortalSection';
import { ProfileSection } from './ProfileSection';
import { TeamSection } from './TeamSection';

const SECTIONS = [['foto', 'Sua foto'], ['portal', 'Portal'], ['editorias', 'Editorias'], ['equipe', 'Equipe'], ['jornais', 'Seus jornais']] as const;

export function Ajustes() {
  const { me } = useMe();
  const [current, setCurrent] = useState<string>('portal');
  const canEdit = me.user.role !== 'reporter';

  useEffect(() => {
    const io = new IntersectionObserver((entries) => entries.forEach((en) => en.isIntersecting && setCurrent(en.target.id)), { rootMargin: '-20% 0px -70% 0px' });
    document.querySelectorAll('.set-sec').forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [canEdit]);

  return (
    <main id="main" className="wrap">
      <div className="page-title"><div><p className="kicker">{me.newsroom.name}</p><h1 className="h-1">Ajustes</h1></div></div>
      {!canEdit ? (
        <div>
          <ProfileSection />
          <div className="empty"><h3>Os demais ajustes são da edição</h3><p>Repórteres escrevem na Mesa de pauta. Fale com a editoria para mudar o portal.</p></div>
        </div>
      ) : (
        <div className="set-grid">
          <nav className="set-nav" aria-label="Seções dos ajustes">
            {SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={current === id}>{label}</a>)}
          </nav>
          <div>
            <ProfileSection />
            <PortalSection />
            <CategoriesSection />
            <TeamSection />
            <PapersSection />
          </div>
        </div>
      )}
    </main>
  );
}
