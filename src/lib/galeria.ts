/** Salva o vídeo gravado na galeria, no álbum do app. */
import { Album, Asset, requestPermissionsAsync } from 'expo-media-library';

export const ALBUM = 'Open Teleprompter';

export async function pedirPermissaoGaleria(): Promise<boolean> {
  const r = await requestPermissionsAsync(true, ['video']);
  return r.granted;
}

export async function salvarNaGaleria(uri: string): Promise<void> {
  if (!(await pedirPermissaoGaleria())) throw new Error('sem-permissao');
  const album = await Album.get(ALBUM);
  if (album) await Asset.create(uri, album);
  else await Album.create(ALBUM, [uri]);
}
