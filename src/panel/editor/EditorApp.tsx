import { PanelShell } from '../PanelShell';
import { Editor } from './Editor';

export default function EditorApp({ id }: { id: string | null }) {
  return (
    <PanelShell page="editor">
      <Editor id={id} />
    </PanelShell>
  );
}
