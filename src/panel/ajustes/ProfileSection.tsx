import { useRef, useState } from 'react';
import { Button } from '../../ui/Button';
import { Avatar } from '../../ui/Avatar';
import { useToast } from '../../ui/Toasts';
import { ApiError, api } from '../api';
import { useMe } from '../PanelShell';

const MAX_BYTES = 8 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Foto do autor: aparece na assinatura das matérias, na equipe e no cabeçalho. Sem foto, iniciais próprias. */
export function ProfileSection() {
  const { me, refresh } = useMe();
  const notify = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const url = me.user.photoUrl;

  const upload = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    if (!TYPES.includes(file.type) || file.size > MAX_BYTES) {
      setError('Escolha uma imagem JPG, PNG ou WebP de até 8 MB.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const form = new FormData();
      form.set('photo', file);
      await api.upload('/me/photo', form);
      await refresh();
      notify('Foto atualizada. Ela já aparece nas suas assinaturas.');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível enviar a foto.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const remove = async (): Promise<void> => {
    setBusy(true);
    try {
      await api.del('/me/photo');
      await refresh();
      notify('Foto removida. Suas iniciais voltam para a assinatura.');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível remover a foto.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="set-sec" id="foto" aria-labelledby="h-foto">
      <h2 id="h-foto">Sua foto</h2>
      <div className="profile-photo">
        <Avatar name={me.user.name} photoUrl={url} size={72} />
        <div>
          <p className="meta" style={{ marginBottom: 8 }}>{url ? 'Foto enviada — aparece na assinatura das suas matérias.' : 'Sem foto: a assinatura mostra suas iniciais.'}</p>
          <div className="cover-btns">
            <Button variant="secondary" small loading={busy} onClick={() => input.current?.click()}>{url ? 'Trocar foto' : 'Enviar foto'}</Button>
            {url && <Button variant="secondary" small disabled={busy} onClick={() => void remove()}>Remover</Button>}
          </div>
          <input ref={input} type="file" accept={TYPES.join(',')} hidden onChange={(e) => void upload(e.target.files?.[0])} aria-label="Arquivo da sua foto" />
          {error && <p className="err on" role="alert" style={{ marginTop: 8 }}>{error}</p>}
        </div>
      </div>
    </section>
  );
}
