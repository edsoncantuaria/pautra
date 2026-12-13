import { type CSSProperties, useRef, useState } from 'react';
import { Button } from '../../ui/Button';
import { InfoTip } from '../../ui/InfoTip';
import { ApiError, api } from '../api';
import { type Draft, coverUrl } from './draft';

const MAX_BYTES = 8 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface Props {
  draft: Draft;
  onChange: (patch: Partial<Draft>) => void;
}

/** Foto de capa: envio, ponto focal (recorte 3:2 do portal), legenda, crédito e descrição para leitores de tela. */
export function CoverField({ draft, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const url = coverUrl(draft);
  const focal = { '--fx': `${draft.focalX}%`, '--fy': `${draft.focalY}%` } as CSSProperties;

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
      const { key } = await api.upload<{ key: string }>('/media', form);
      onChange({ photoKey: key, focalX: 50, focalY: 50 });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível enviar a foto.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const pick = (e: React.MouseEvent<HTMLDivElement>): void => {
    if (!url) return;
    const box = e.currentTarget.getBoundingClientRect();
    onChange({ focalX: Math.round(((e.clientX - box.left) / box.width) * 100), focalY: Math.round(((e.clientY - box.top) / box.height) * 100) });
  };

  const slider = (key: 'focalX' | 'focalY', label: string, id: string) => (
    <div className="focal-row">
      <label htmlFor={id}>{label}</label>
      <input type="range" id={id} min={0} max={100} step={1} value={draft[key]} onChange={(e) => onChange({ [key]: Number(e.target.value) })} />
      <output htmlFor={id}>{draft[key]}%</output>
    </div>
  );

  return (
    <div className="field cover">
      <span className="lab" id="lab-cover">Foto de capa</span>
      <div className="cover-box" role="group" aria-labelledby="lab-cover">
        <div className="crop">
          <div className="crop-frame" onClick={pick} data-testid="crop-frame">
            <div className="cover-thumb">
              {url ? <div className="ph" style={focal}><img src={url} alt="" /></div> : <div className="cover-none">Sem foto de capa</div>}
            </div>
            {url && <i className="crop-pt" style={{ left: `${draft.focalX}%`, top: `${draft.focalY}%` }} aria-hidden="true" />}
          </div>
          <p className="crop-tag">Recorte 3:2 do portal</p>
        </div>
        <div className="cover-ctl">
          <p className="meta" id="cover-name">{url ? 'Foto enviada' : 'Sem foto'}</p>
          <div className="cover-btns">
            <Button variant="secondary" small loading={busy} onClick={() => input.current?.click()}>{url ? 'Trocar foto' : 'Enviar foto'}</Button>
            {url && <Button variant="secondary" small onClick={() => onChange({ photoKey: null, photoAlt: '', photoCaption: '', photoCredit: '' })}>Tirar foto</Button>}
          </div>
          <input ref={input} type="file" accept={TYPES.join(',')} hidden onChange={(e) => void upload(e.target.files?.[0])} aria-label="Arquivo da foto" />
          {error && <p className="err on" role="alert">{error}</p>}
          <fieldset className="focal" disabled={!url}>
            <legend className="lab">Enquadramento <InfoTip text="O ponto marcado é o que não pode ser cortado: o portal, o app e a capa centram o recorte 3:2 nele." label="Como funciona o enquadramento" /></legend>
            {slider('focalX', 'Horizontal', 'f-fx')}
            {slider('focalY', 'Vertical', 'f-fy')}
            <p className="hint">Toque na foto para marcar o que não pode ser cortado.</p>
          </fieldset>
        </div>
      </div>
      <div className="field" style={{ marginTop: 12, marginBottom: 0 }}>
        <label htmlFor="f-alt">Descrição da foto (para leitores de tela)</label>
        <input className="input" id="f-alt" maxLength={200} value={draft.photoAlt} disabled={!url} onChange={(e) => onChange({ photoAlt: e.target.value })} placeholder="O que se vê na imagem" autoComplete="off" />
      </div>
      <div className="ed-grid2" style={{ marginTop: 12 }}>
        <div className="field" style={{ marginBottom: 0 }}>
          <div className="lab-row"><label htmlFor="f-cap">Legenda</label><span className="count" aria-hidden="true">{draft.photoCaption.length}/140</span></div>
          <input className="input" id="f-cap" maxLength={140} value={draft.photoCaption} disabled={!url} onChange={(e) => onChange({ photoCaption: e.target.value })} placeholder="O que a foto mostra" autoComplete="off" />
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <div className="lab-row"><label htmlFor="f-credit">Crédito</label><span className="count" aria-hidden="true">{draft.photoCredit.length}/60</span></div>
          <input className="input" id="f-credit" maxLength={60} value={draft.photoCredit} disabled={!url} onChange={(e) => onChange({ photoCredit: e.target.value })} placeholder="Nome de quem fez a foto" autoComplete="off" />
        </div>
      </div>
    </div>
  );
}
