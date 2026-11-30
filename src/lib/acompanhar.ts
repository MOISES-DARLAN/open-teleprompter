/**
 * Descobre em que ponto do roteiro a pessoa está, a partir do que o
 * reconhecimento de voz ouviu. Não depende de React nem do celular
 * (tem testes em testes/acompanhar.test.ts).
 */

export type Palavra = {
  /** Forma comparável: minúscula, sem acento, sem pontuação, com apelidos resolvidos. */
  chave: string;
  /** Posição no texto original (para pintar lido/não lido). */
  inicio: number;
  fim: number;
};

/** Apelidos comuns da fala → forma do texto. */
const APELIDOS: Record<string, string> = {
  pra: 'para', pro: 'para', pros: 'para', pras: 'para', prum: 'para', pruma: 'para',
  ta: 'esta', to: 'estou', tao: 'estao', tava: 'estava', tavam: 'estavam', tamo: 'estamos', tamos: 'estamos',
  ce: 'voce', vc: 'voce', vcs: 'voces', ces: 'voces', oce: 'voce',
  q: 'que', pq: 'porque', tb: 'tambem', tbm: 'tambem',
};

/** Números falados → dígitos (o reconhecimento às vezes escreve "50", às vezes "cinquenta"). */
const NUMEROS: Record<string, string> = {
  zero: '0', um: '1', uma: '1', dois: '2', duas: '2', tres: '3', quatro: '4', cinco: '5', seis: '6', sete: '7',
  oito: '8', nove: '9', dez: '10', onze: '11', doze: '12', treze: '13', quatorze: '14', catorze: '14', quinze: '15',
  dezesseis: '16', dezessete: '17', dezoito: '18', dezenove: '19', vinte: '20', trinta: '30', quarenta: '40',
  cinquenta: '50', sessenta: '60', setenta: '70', oitenta: '80', noventa: '90', cem: '100', mil: '1000',
};

export function chaveDe(bruta: string): string {
  const w = bruta
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return NUMEROS[w] ?? APELIDOS[w] ?? w;
}

/** Quebra o roteiro em palavras, guardando onde cada uma está no texto. */
export function tokenizar(texto: string): Palavra[] {
  const out: Palavra[] = [];
  const re = /[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto))) {
    const chave = chaveDe(m[0]);
    if (chave) out.push({ chave, inicio: m.index, fim: m.index + m[0].length });
  }
  return out;
}

/** Palavras ouvidas (transcrição) → chaves. "%" vira "por cento". */
export function chavesDaFala(transcricao: string): string[] {
  return transcricao
    .replace(/(\d)\s*%/g, '$1 por cento')
    .split(/\s+/)
    .map(chaveDe)
    .filter(Boolean);
}

function distancia(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  let ant = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const atual = [i];
    for (let j = 1; j <= n; j++) {
      atual[j] = Math.min(ant[j] + 1, atual[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    ant = atual;
  }
  return ant[n];
}

/** Quanto duas palavras se parecem (0 a 1). */
export function semelhanca(a: string, b: string): number {
  if (a === b) return 1;
  const menor = Math.min(a.length, b.length);
  if (menor < 3) return 0;
  // plural / gênero / conjugação próxima: "meta" × "metas", "dividir" × "divide"
  if ((a.startsWith(b) || b.startsWith(a)) && Math.abs(a.length - b.length) <= 2) return 0.8;
  const d = distancia(a, b);
  if (menor >= 4 && d === 1) return 0.75;
  if (menor >= 7 && d === 2) return 0.6;
  return 0;
}

export type Resultado = {
  /** Índice da próxima palavra a ser dita (as anteriores já foram faladas). */
  posicao: number;
  /** A fala recente bateu com o roteiro? */
  casou: boolean;
};

type Opcoes = {
  /** Quantas palavras ouvidas por último entram na comparação. */
  cauda?: number;
  /** Quantas palavras para trás aceita voltar (repetiu uma frase). */
  janelaTras?: number;
  /** Quantas palavras para frente procura (pulou um trecho). */
  janelaFrente?: number;
};

/**
 * Guarda a posição atual e a atualiza a cada transcrição parcial.
 * A comparação é um alinhamento local (palavras ouvidas × trecho do roteiro em volta da posição),
 * tolerante a palavras perdidas ou trocadas pelo reconhecimento.
 */
export class Acompanhador {
  readonly palavras: Palavra[];
  posicao = 0;
  private cauda: number;
  private janelaTras: number;
  private janelaFrente: number;

  constructor(texto: string, opcoes: Opcoes = {}) {
    this.palavras = tokenizar(texto);
    this.cauda = opcoes.cauda ?? 6;
    this.janelaTras = opcoes.janelaTras ?? 25;
    this.janelaFrente = opcoes.janelaFrente ?? 60;
  }

  get total(): number {
    return this.palavras.length;
  }

  /** Arrastou o texto: passa a procurar a partir daqui. */
  irPara(posicao: number): void {
    this.posicao = Math.max(0, Math.min(this.total, posicao));
  }

  /** Recebe a transcrição (parcial ou final) da fala atual. */
  ouvir(transcricao: string): Resultado {
    const fala = chavesDaFala(transcricao).slice(-this.cauda);
    if (!fala.length || !this.total) return { posicao: this.posicao, casou: false };

    const ini = Math.max(0, this.posicao - this.janelaTras);
    const fim = Math.min(this.total, this.posicao + this.janelaFrente);
    const trecho = this.palavras.slice(ini, fim).map((p) => p.chave);
    const n = fala.length;
    const m = trecho.length;

    // Alinhamento local: H[i][j] = melhor pontuação terminando em fala[i-1] × trecho[j-1].
    const ACERTO = 2;
    const ERRO = -1.5;
    const PULO_FALA = -1; // palavra ouvida que não está no texto
    const PULO_TEXTO = -0.6; // palavra do texto que o reconhecimento perdeu
    let ant = new Array<number>(m + 1).fill(0);
    let acertosAnt = new Array<number>(m + 1).fill(0);
    let melhor = { pontos: 0, j: -1, acertos: 0 };
    for (let i = 1; i <= n; i++) {
      const atual = new Array<number>(m + 1).fill(0);
      const acertos = new Array<number>(m + 1).fill(0);
      for (let j = 1; j <= m; j++) {
        const s = semelhanca(fala[i - 1], trecho[j - 1]);
        const diag = ant[j - 1] + (s > 0 ? ACERTO * s : ERRO);
        const cima = ant[j] + PULO_FALA;
        const esq = atual[j - 1] + PULO_TEXTO;
        let v = 0;
        let a = 0;
        if (diag >= cima && diag >= esq && diag > 0) {
          v = diag;
          a = acertosAnt[j - 1] + (s > 0 ? 1 : 0);
        } else if (cima >= esq && cima > 0) {
          v = cima;
          a = acertosAnt[j];
        } else if (esq > 0) {
          v = esq;
          a = acertos[j - 1];
        }
        atual[j] = v;
        acertos[j] = a;
      }
      // Só vale o alinhamento que chega na última palavra ouvida (ou na penúltima,
      // porque a última de uma transcrição parcial costuma vir errada).
      if (i >= n - 1) {
        for (let j = 1; j <= m; j++) {
          if (!acertos[j]) continue;
          const alvo = ini + j; // posição seguinte à palavra casada
          const salto = alvo - this.posicao;
          // Prefere ficar perto: andar para frente é barato, voltar é caro.
          const custo = salto >= 0 ? salto * 0.03 : -salto * 0.12;
          const pontos = atual[j] - custo - (i === n - 1 ? 0.8 : 0);
          if (pontos > melhor.pontos) melhor = { pontos, j: alvo, acertos: acertos[j] };
        }
      }
      ant = atual;
      acertosAnt = acertos;
    }

    if (melhor.j < 0) return { posicao: this.posicao, casou: false };
    const salto = melhor.j - this.posicao;
    // Exige mais certeza para saltos grandes ou para voltar.
    const precisa = salto < 0 ? 3 : salto > 12 ? 3 : n === 1 ? 1 : 2;
    if (melhor.acertos < precisa) return { posicao: this.posicao, casou: false };
    // Uma palavra solta só avança se for a próxima esperada (ou quase).
    if (melhor.acertos === 1 && (salto < 0 || salto > 3)) return { posicao: this.posicao, casou: false };

    this.posicao = melhor.j;
    return { posicao: this.posicao, casou: true };
  }
}
