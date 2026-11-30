/** Cores e fontes do Open Teleprompter (design aprovado no Ciclo 1). */
export const C = {
  bg: '#0F1013',
  bgFundo: '#08090B',
  card: '#1B1D22',
  card2: '#25282F',
  campo: '#16181C',
  borda: '#2E3139',
  bordaForte: '#3A3D46',
  linha: '#22252B',
  texto: '#F3F2EE',
  textoSuave: '#E6E5E0',
  mudo: '#A3A6AE',
  apagado: '#6B6F78',
  destaque: '#FFC94A',
  destaqueClaro: '#FFE09A',
  destaqueFundo: '#3A3218',
  sobreDestaque: '#1A1404',
  gravar: '#CF3329',
  rec: '#FF5247',
  perigo: '#FF8A7A',
  ok: '#5BD69A',
  okFundo: '#173A2A',
  camera: '#2B2E33',
} as const;

export const F = {
  regular: 'Inter_400Regular',
  medio: 'Inter_500Medium',
  semi: 'Inter_600SemiBold',
  negrito: 'Inter_700Bold',
  titulo: 'SpaceGrotesk_700Bold',
} as const;

/** Cores das pastas, usadas em rodízio. */
export const CORES_PASTA = ['#6AA8FF', '#FF8A7A', '#5BD69A', '#C79BFF', '#FFC94A'] as const;
