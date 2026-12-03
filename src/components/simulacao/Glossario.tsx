import { useId, useState } from 'react'

/** Explicações curtas dos termos técnicos da simulação (uma frase cada). */
export const GLOSSARIO = {
  nc: 'Nível de calor do dia, de NC1 (normal) a NC5 (emergência), calculado pelo índice de calor máximo. A partir do NC3 começa a busca ativa: as UBS ligam para os idosos da lista.',
  ic: 'Índice de calor: a temperatura que o corpo sente, juntando temperatura do ar e umidade. É ele que define o nível de calor do dia.',
  a707: 'Estação automática do INMET em Presidente Prudente (código A707). As ondas prontas partem de dias reais medidos por ela.',
  extrapolacao: 'Dia mais quente do que qualquer um que a estação A707 já registrou. O motor calcula, mas é um cenário fora da experiência real da cidade.',
  buscaAtiva: 'Em vez de esperar o idoso procurar a UBS, a equipe liga para ele. A lista do dia cresce com o nível de calor (NC3: 70+ em áreas mais vulneráveis; NC5: todos os idosos).',
  semContato: 'Idosos da lista que a equipe não conseguiu ligar naquele dia por falta de tempo. Eles passam para a frente da fila do dia seguinte.',
  refugio800m: 'Idosos da lista que moram a mais de 800 m, em linha reta, do refúgio aberto mais próximo: mais de 10 minutos a pé, uma caminhada difícil para um idoso num dia de calor extremo.',
  refugios: 'Lugares frescos e abertos ao público para onde o idoso pode ir. Públicos: já funcionam hoje (bibliotecas, centros culturais, shoppings). Potenciais: poderiam abrir (templos, centros comunitários).',
  fatorK: 'Quanto o calor da superfície de cada setor (medido por satélite) pesa no calor estimado do bairro. Só muda a camada "IC estimado" do mapa; não muda a lista nem os contatos. Padrão: 0,25.',
  piorDia: 'O dia da simulação em que mais idosos ficariam sem ligação.',
} as const

export type TermoGlossario = keyof typeof GLOSSARIO

/** Botão "i" com a explicação do termo: aparece ao passar o mouse, ao focar com o teclado ou ao tocar. */
export function Ajuda({ termo, rotulo }: { termo: TermoGlossario; rotulo?: string }) {
  const id = useId()
  const [fixo, setFixo] = useState(false)
  return (
    <span className={`ajuda${fixo ? ' ajuda-aberta' : ''}`}>
      <button
        type="button"
        className="ajuda-botao"
        aria-label={`O que é ${rotulo ?? 'isto'}?`}
        aria-describedby={id}
        aria-expanded={fixo}
        onClick={(e) => {
          e.preventDefault()
          setFixo((f) => !f)
        }}
        onBlur={() => setFixo(false)}
      >
        i
      </button>
      <span role="tooltip" id={id} className="ajuda-texto">
        {GLOSSARIO[termo]}
      </span>
    </span>
  )
}
