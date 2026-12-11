import { useEffect, useState } from 'react';
import { api } from '../panel/api';

export interface InviteInfo {
  email: string;
  newsroom: string;
  hasAccount: boolean;
}

/** Dados do convite (e-mail e jornal) para pré-preencher o cadastro; `null` sem convite ou se ele não vale mais. */
export function useInvite(token: string | null): InviteInfo | null {
  const [info, setInfo] = useState<InviteInfo | null>(null);
  useEffect(() => {
    if (!token) return;
    api.get<InviteInfo>(`/auth/invite/${encodeURIComponent(token)}`).then(setInfo, () => setInfo(null));
  }, [token]);
  return info;
}
