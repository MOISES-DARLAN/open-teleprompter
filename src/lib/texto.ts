export function contarPalavras(texto: string): number {
  const t = texto.trim();
  return t ? t.split(/\s+/).length : 0;
}

export function palavrasPorMinuto(velocidade: number): number {
  return 80 + velocidade * 15;
}

export function segundosDeLeitura(texto: string, velocidade: number): number {
  return Math.round((contarPalavras(texto) / palavrasPorMinuto(velocidade)) * 60);
}

export function formatarDuracao(segundos: number): string {
  const s = Math.max(0, Math.round(segundos));
  const min = Math.floor(s / 60);
  const resto = s % 60;
  if (min === 0) return `${resto} s`;
  if (resto === 0) return `${min} min`;
  return `${min} min ${resto} s`;
}

export function formatarRelogio(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function plural(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`;
}

export function normalizar(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
