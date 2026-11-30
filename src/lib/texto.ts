/** Contas de texto e tempo usadas no editor e na gravação. */

export function contarPalavras(texto: string): number {
  const t = texto.trim();
  return t ? t.split(/\s+/).length : 0;
}

/** Velocidade 1–10 vira palavras por minuto. 4 ≈ 140 ppm (fala normal). */
export function palavrasPorMinuto(velocidade: number): number {
  return 80 + velocidade * 15;
}

/** Segundos para ler o texto na velocidade escolhida. */
export function segundosDeLeitura(texto: string, velocidade: number): number {
  return Math.round((contarPalavras(texto) / palavrasPorMinuto(velocidade)) * 60);
}

/** 270 → "4 min 30 s"; 42 → "42 s". */
export function formatarDuracao(segundos: number): string {
  const s = Math.max(0, Math.round(segundos));
  const min = Math.floor(s / 60);
  const resto = s % 60;
  if (min === 0) return `${resto} s`;
  if (resto === 0) return `${min} min`;
  return `${min} min ${resto} s`;
}

/** 42 → "00:42" (contador REC). */
export function formatarRelogio(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function plural(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`;
}

/** Busca sem diferenciar acento nem maiúscula. */
export function normalizar(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
