import type { Article, ArticleStatus } from '../server/content/types';
import type { Category } from '../server/content/categories';
import type { MirrorSlot } from '../server/content/slots';
import type { Member } from '../server/content/team';
import type { PushOverview } from '../server/push/service';

export type { Article, ArticleStatus, Category, MirrorSlot, Member, PushOverview };

export const SLOT_LABELS: Record<string, string> = {
  manchete: 'Manchete',
  d1: 'Destaque 1',
  d2: 'Destaque 2',
  c1: 'Coluna 1',
  c2: 'Coluna 2',
  c3: 'Coluna 3',
  c4: 'Coluna 4',
};

export interface Me {
  user: { id: string; name: string; email: string; role: 'owner' | 'editor' | 'reporter'; photoUrl: string | null };
  newsroom: { id: string; slug: string; name: string; tagline: string; locale: 'pt-BR' | 'en' | 'es'; cacheTtl: number };
  newsrooms: { id: string; slug: string; name: string }[];
  publishedToday: number;
}

export const ROLE_LABEL = { owner: 'dona(o)', editor: 'editor(a)', reporter: 'repórter' } as const;
