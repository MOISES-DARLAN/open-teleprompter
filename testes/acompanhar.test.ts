// Testes da lógica de acompanhar a fala. Rodar: node --test testes/
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Acompanhador, chaveDe, tokenizar } from '../src/lib/acompanhar.ts';

const ROTEIRO =
  'Todo mês a gente sentava pra dividir as contas e sempre faltava alguma coisa. ' +
  'Aí eu resolvi testar um jeito diferente: em vez de anotar o que já gastou, você decide antes pra onde vai cada real. ' +
  'Funciona assim. Primeiro, você coloca a renda da casa. Depois, divide em metas: 50% pro essencial, 30% pro que é seu, 20% pro futuro. ' +
  'E o mais legal é que cada pessoa da família vê a mesma coisa.';

/** Simula o reconhecimento mandando a frase aos poucos (parciais), como no celular. */
function falar(a: Acompanhador, frase: string) {
  const ps = frase.split(' ');
  let r = { posicao: a.posicao, casou: false };
  for (let i = 1; i <= ps.length; i++) r = a.ouvir(ps.slice(0, i).join(' '));
  return r;
}

const indiceDepois = (a: Acompanhador, palavra: string, ocorrencia = 1) => {
  let n = 0;
  const i = a.palavras.findIndex((p) => p.chave === chaveDe(palavra) && ++n === ocorrencia);
  assert.ok(i >= 0, `palavra ${palavra} não está no roteiro`);
  return i + 1;
};

test('normaliza acento, pontuação, apelidos e números', () => {
  assert.equal(chaveDe('Mês,'), 'mes');
  assert.equal(chaveDe('pra'), 'para');
  assert.equal(chaveDe('Tá'), 'esta');
  assert.equal(chaveDe('cinquenta'), '50');
  assert.deepEqual(tokenizar('Olá, mundo!').map((p) => p.chave), ['ola', 'mundo']);
});

test('acompanha leitura normal do começo', () => {
  const a = new Acompanhador(ROTEIRO);
  falar(a, 'todo mês a gente sentava para dividir as contas');
  assert.equal(a.posicao, indiceDepois(a, 'contas'));
});

test('silêncio não mexe: a mesma transcrição repetida não anda', () => {
  const a = new Acompanhador(ROTEIRO);
  falar(a, 'todo mês a gente sentava');
  const antes = a.posicao;
  a.ouvir('todo mês a gente sentava');
  a.ouvir('todo mês a gente sentava');
  assert.equal(a.posicao, antes);
});

test('nova sessão do reconhecimento continua de onde estava', () => {
  const a = new Acompanhador(ROTEIRO);
  falar(a, 'todo mês a gente sentava pra dividir as contas');
  falar(a, 'e sempre faltava alguma coisa');
  assert.equal(a.posicao, indiceDepois(a, 'coisa'));
});

test('tolera palavras trocadas pelo reconhecimento', () => {
  const a = new Acompanhador(ROTEIRO);
  falar(a, 'todo mes agente sentava pra dividi as contas e sempre faltava');
  assert.equal(a.posicao, indiceDepois(a, 'faltava'));
});

test('números falados casam com dígitos e porcentagem', () => {
  const a = new Acompanhador(ROTEIRO);
  a.irPara(indiceDepois(a, 'metas'));
  falar(a, 'cinquenta por cento pro essencial trinta por cento pro que é seu');
  assert.equal(a.posicao, indiceDepois(a, 'seu'));
});

test('pular um trecho: salta para onde a pessoa está', () => {
  const a = new Acompanhador(ROTEIRO);
  falar(a, 'todo mês a gente sentava');
  falar(a, 'funciona assim primeiro você coloca a renda da casa');
  assert.equal(a.posicao, indiceDepois(a, 'casa'));
});

test('repetir uma frase: volta um pouco', () => {
  const a = new Acompanhador(ROTEIRO);
  falar(a, 'aí eu resolvi testar um jeito diferente em vez de anotar o que já gastou');
  falar(a, 'em vez de anotar o que já gastou');
  assert.equal(a.posicao, indiceDepois(a, 'gastou'));
  falar(a, 'você decide antes');
  assert.equal(a.posicao, indiceDepois(a, 'antes'));
});

test('improviso fora do roteiro não mexe e avisa que não casou', () => {
  const a = new Acompanhador(ROTEIRO);
  falar(a, 'todo mês a gente sentava');
  const antes = a.posicao;
  const r = falar(a, 'olha só galera deixa eu tomar uma água rapidinho');
  assert.equal(a.posicao, antes);
  assert.equal(r.casou, false);
});

test('palavra comum solta longe não faz pular', () => {
  const a = new Acompanhador(ROTEIRO);
  falar(a, 'todo mês');
  const antes = a.posicao;
  a.ouvir('coisa');
  assert.equal(a.posicao, antes);
});

test('depois de arrastar, procura a partir do novo ponto', () => {
  const a = new Acompanhador(ROTEIRO);
  a.irPara(indiceDepois(a, 'família') - 3);
  falar(a, 'da família vê a mesma coisa');
  assert.equal(a.posicao, a.total);
});
