import { describe, expect, it } from 'vitest';
import { type Ctx, clientIp } from '../../src/server/api/context';

const from = (headers: Record<string, string>): Ctx => ({ req: { header: (name: string) => headers[name] } }) as unknown as Ctx;

describe('clientIp', () => {
  it('prefere cf-connecting-ip', () => {
    expect(clientIp(from({ 'cf-connecting-ip': '203.0.113.7', 'x-forwarded-for': '198.51.100.1' }))).toBe('203.0.113.7');
  });

  it('usa a entrada mais à direita de x-forwarded-for, que o cliente não escolhe', () => {
    expect(clientIp(from({ 'x-forwarded-for': '1.2.3.4, 198.51.100.9 ' }))).toBe('198.51.100.9');
  });

  it('sem cabeçalho devolve local', () => {
    expect(clientIp(from({}))).toBe('local');
    expect(clientIp(from({ 'x-forwarded-for': ' ' }))).toBe('local');
  });
});
