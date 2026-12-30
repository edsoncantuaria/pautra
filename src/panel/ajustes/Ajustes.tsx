import { useState } from 'react';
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
          <div className="tabs set-nav" aria-label="Seções dos ajustes" role="tablist">
            {SECTIONS.map(([id, label]) => <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={current === id} onClick={() => setCurrent(id)}>{label}</button>)}
          </div>
          <div role="tabpanel" aria-labelledby={`tab-${current}`}>
            {current === 'foto' && <ProfileSection />}
            {current === 'portal' && <PortalSection />}
            {current === 'editorias' && <CategoriesSection />}
            {current === 'equipe' && <TeamSection />}
            {current === 'jornais' && <PapersSection />}
          </div>
        </div>
      )}
    </main>
  );
}
