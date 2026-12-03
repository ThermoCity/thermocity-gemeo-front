import type { Servico } from '../../types'

/** Grupo usado para colorir os pontos do mapa (a categoria vem da base territorial: TMC_SERVICO.CATEGORIA). */
export type GrupoServico =
  | 'ubs'
  | 'templo'
  | 'biblioteca'
  | 'shopping'
  | 'cultural'
  | 'comunitario'
  | 'assistencia'
  | 'outro'

export interface DefinicaoGrupo {
  rotulo: string
  cor: string
}

/** Cores frias ou bem saturadas, para não se confundirem com a escala laranja/marrom de calor dos setores. */
export const GRUPOS_SERVICO: Record<GrupoServico, DefinicaoGrupo> = {
  ubs: { rotulo: 'UBS', cor: '#1d2f36' },
  templo: { rotulo: 'Templo religioso', cor: '#7e57c2' },
  biblioteca: { rotulo: 'Biblioteca', cor: '#1e88e5' },
  shopping: { rotulo: 'Shopping', cor: '#00897b' },
  cultural: { rotulo: 'Centro cultural', cor: '#d81b60' },
  comunitario: { rotulo: 'Centro comunitário / social', cor: '#43a047' },
  assistencia: { rotulo: 'Assistência social', cor: '#f9a825' },
  outro: { rotulo: 'Outro', cor: '#757575' },
}

/** Ordem da legenda. */
export const ORDEM_GRUPOS: GrupoServico[] = ['ubs', 'templo', 'biblioteca', 'shopping', 'cultural', 'comunitario', 'assistencia', 'outro']

const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function grupoDoServico(s: Pick<Servico, 'tipo' | 'categoria'>): GrupoServico {
  if (s.tipo === 'UBS') return 'ubs'
  const c = semAcento(s.categoria ?? '')
  if (c.includes('templo') || c.includes('relig')) return 'templo'
  if (c.includes('biblioteca')) return 'biblioteca'
  if (c.includes('shopping')) return 'shopping'
  if (c.includes('cultural')) return 'cultural'
  if (c.includes('comunitario') || c.includes('centro social')) return 'comunitario'
  if (c.includes('assistencia')) return 'assistencia'
  return 'outro'
}
