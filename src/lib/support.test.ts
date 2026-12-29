import { expect, it } from 'vitest';

import { isElite } from './elite';
import { pixCode, pixKey } from './pix';
import { formatMoney, goalProgress, parseMoney, parseSupport } from './support';

const KEY = '123e4567-e12b-12d1-a456-426655440000';

it('o código Pix é igual ao exemplo do manual do Banco Central', () => {
  expect(pixCode({ key: KEY, name: 'Fulano de Tal', city: 'BRASILIA', cents: null }))
    .toBe('00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D');
});

it('o código leva o valor, a mensagem e só letras simples, sem passar do tamanho', () => {
  const code = pixCode({ key: KEY, name: 'João da Conceição Araújo Júnior', city: 'São José dos Campos', cents: 990, message: '@ana' });
  expect(code).toContain('0204@ana');
  expect(code).toContain('54049.90');
  expect(code).toContain('5924Joao da Conceicao Araujo');
  expect(code).toContain('6015Sao Jose dos Ca');
  // Uma chave comprida deixa menos espaço, ou nenhum, para a mensagem.
  const long = pixCode({ key: `${'a'.repeat(60)}@exemplo.com.br`, name: 'A', city: 'B', cents: null, message: '@ana' });
  expect(long).not.toContain('@ana');
});

it('a chave aceita os tipos que podem ficar públicos e recusa CPF', () => {
  expect(pixKey(` ${KEY.toUpperCase()} `)).toBe(KEY);
  expect(pixKey('Apoio@Exemplo.com')).toBe('apoio@exemplo.com');
  expect(pixKey('+55 (11) 91234-5678')).toBe('+5511912345678');
  expect(pixKey('12.345.678/0001-95')).toBe('12345678000195');
  for (const bad of ['123.456.789-09', '12345678909', '11912345678', 'abc', '']) expect(pixKey(bad)).toBeNull();
});

it('o dinheiro completa uma meta de cada vez', () => {
  const goals = [100, 300, 200].map((cents) => ({ title: 'a', detail: '', cents }));
  expect(goalProgress({ goals, raisedCents: 250 }).map((g) => [g.gotCents, g.done])).toEqual([[100, true], [150, false], [0, false]]);
  expect(goalProgress({ goals, raisedCents: 9999 }).every((g) => g.done)).toBe(true);
});

it('lê e escreve valores em reais', () => {
  expect(['9,90', 'R$ 1.500', '20', '20,5', '1500'].map(parseMoney)).toEqual([990, 150000, 2000, 2050, 150000]);
  expect(['', '9.90', '-5', 'abc', '1,999', '999999999'].map(parseMoney)).toEqual([null, null, null, null, null, null]);
  expect([990, 150000, 0].map(formatMoney)).toEqual(['R$ 9,90', 'R$ 1.500', 'R$ 0']);
});

it('a página só é guardada completa', () => {
  const page = { open: true, key: KEY, name: 'Ana', city: 'Recife', raisedCents: 0, goals: [{ title: 'Loja', detail: '', cents: 100 }] };
  expect(parseSupport(page)).toEqual(page);
  for (const bad of [null, { ...page, key: '12345678909' }, { ...page, name: '' }, { ...page, raisedCents: -1 }, { ...page, goals: [{ title: '', detail: '', cents: 1 }] }, { ...page, goals: [null] }]) expect(parseSupport(bad)).toBeNull();
});

it('a Elite dada tem data para acabar; a do Pelotão II, não', () => {
  const now = new Date('2026-12-29T12:00:00Z');
  expect(isElite(0, '2027-03-29T12:00:00.000Z', now)).toBe(true);
  expect(isElite(0, '2026-12-29T11:00:00.000Z', now)).toBe(false);
  expect(isElite(10, null, now)).toBe(true);
});
