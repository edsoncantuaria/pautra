import { PanelShell } from '../PanelShell';
import { Agenda } from './Agenda';

export default function AgendaApp() {
  return (
    <PanelShell page="agenda">
      <Agenda />
    </PanelShell>
  );
}
