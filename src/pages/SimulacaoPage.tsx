import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { AvisoServicos } from '../components/mapa/AvisoServicos'
import { CAMADAS } from '../components/mapa/escalas'
import { EstadoMapa } from '../components/mapa/EstadoMapa'
import { MapaSetores } from '../components/mapa/MapaSetores'
import { camadasDaSimulacao } from '../components/simulacao/camadasSimulacao'
import { ComparacaoCenarios } from '../components/simulacao/ComparacaoCenarios'
import { EseCenario } from '../components/simulacao/EseCenario'
import { camadasComparacao } from '../components/simulacao/comparacao'
import { errosDaApi, formatar, type ErrosCenario } from '../components/simulacao/cenario'
import { DetalheSetorSimulado } from '../components/simulacao/DetalheSetorSimulado'
import { FormularioCenario } from '../components/simulacao/FormularioCenario'
import { Ajuda } from '../components/simulacao/Glossario'
import { piorDia, ResultadoSimulacao } from '../components/simulacao/ResultadoSimulacao'
import { useDados, type EstadoDados } from '../hooks/useDados'
import { ApiError, api } from '../services'
import type { CenarioSimulacao, Servico, SetoresGeoJson, SetorSimulado, SimulacaoDetalhe } from '../types'

const REFUGIOS_RESUMO = { TODOS: 'todos os refúgios', PUBLICOS: 'só os refúgios públicos', NENHUM: 'nenhum refúgio' } as const

/** Para que serve a aba e como usar, em três passos (aberto até a primeira simulação). */
function ComoFunciona() {
  return (
    <>
      <p>
        Escolha uma onda de calor, a equipe das UBS e os refúgios abertos. O ThermoCity repete a busca ativa dia a dia sobre uma cópia
        da cidade e mostra quantos idosos ficariam sem ligação, e onde.
      </p>
      <ol className="passos-simulacao">
        <li>
          <strong>Escolha o cenário</strong>
          <span>Uma pergunta pronta ou o seu próprio cenário, no painel à esquerda.</span>
        </li>
        <li>
          <strong>Leia o resultado</strong>
          <span>A resposta numa frase, a linha do tempo e o mapa dia a dia.</span>
        </li>
        <li>
          <strong>Compare</strong>
          <span>No “E se…?”, mude uma coisa (refúgios, equipe ou calor) e veja a diferença.</span>
        </li>
      </ol>
      <p className="nota-campo">Cenário hipotético com pessoas fictícias: nada aqui altera os dados reais.</p>
    </>
  )
}

interface Props {
  setores: EstadoDados<SetoresGeoJson>
  servicos: EstadoDados<Servico[]>
}

/**
 * Aba “Simulação”: o gestor monta um cenário (onda de calor, refúgios, agentes), roda no motor da
 * base territorial e vê o resultado no mapa (dia a dia) e na linha do tempo. Nada disso altera os dados reais.
 */
export function SimulacaoPage({ setores, servicos }: Props) {
  const [selecionado, setSelecionado] = useState<string | null>(null)
  const modelos = useDados(api.modelosOndaCalor)
  const [enviando, setEnviando] = useState(false)
  const [erroEnvio, setErroEnvio] = useState<string | null>(null)
  const [errosApi, setErrosApi] = useState<ErrosCenario>({})
  const [resultado, setResultado] = useState<SimulacaoDetalhe | null>(null)
  // depois de simular, o formulário vira um resumo de uma linha e o mapa ganha a largura toda
  const [editando, setEditando] = useState(true)
  const resultadoRef = useRef<HTMLDivElement>(null)

  // resultado por setor, um dia de cada vez (GET /simulacoes/{id}?dia=N), guardado conforme é visto
  const [dia, setDia] = useState(1)
  const [setoresPorDia, setSetoresPorDia] = useState<Record<number, SetorSimulado[]>>({})
  const [carregandoDia, setCarregandoDia] = useState(false)
  const [erroDia, setErroDia] = useState<string | null>(null)

  const distritos = useMemo(
    () => [...new Set(setores.dados?.features.map((f) => f.properties.distrito).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [setores.dados],
  )

  // comparação A × B (PBI 115): pinta o mapa com a diferença por setor no dia escolhido
  const [comparacao, setComparacao] = useState<{ a: SimulacaoDetalhe; b: SimulacaoDetalhe; dia: number } | null>(null)
  // "E se…?": roda o cenário B e pede a comparação com o resultado na tela
  const [pedidoComparacao, setPedidoComparacao] = useState<{ a: number; b: number; chave: number } | null>(null)
  const [enviandoB, setEnviandoB] = useState(false)
  const [erroB, setErroB] = useState<string | null>(null)
  const simularVariante = async (cenarioB: CenarioSimulacao) => {
    if (!resultado) return
    setEnviandoB(true)
    setErroB(null)
    try {
      const criada = await api.criarSimulacao(cenarioB)
      setPedidoComparacao({ a: resultado.id, b: criada.id, chave: Date.now() })
    } catch (e) {
      setErroB(e instanceof Error ? e.message : 'Não foi possível rodar o cenário B')
    } finally {
      setEnviandoB(false)
    }
  }
  const aoComparar = useCallback((c: { a: SimulacaoDetalhe; b: SimulacaoDetalhe; dia: number } | null) => setComparacao(c), [])

  const doDia = useMemo(() => new Map((setoresPorDia[dia] ?? []).map((s) => [s.codigoSetor, s])), [setoresPorDia, dia])
  const camadas = useMemo(
    () => ({
      ...(comparacao ? camadasComparacao(comparacao.a, comparacao.b, comparacao.dia) : {}),
      ...(resultado ? camadasDaSimulacao(doDia) : {}),
      ...CAMADAS,
    }),
    [resultado, doDia, comparacao],
  )
  const chaveComparacao = comparacao ? `cmp-${comparacao.a.id}-${comparacao.b.id}` : null
  const diaAtual = resultado?.dias.find((d) => d.dia === dia)

  const simular = async (cenario: CenarioSimulacao) => {
    setEnviando(true)
    setErroEnvio(null)
    setErrosApi({})
    try {
      const criada = await api.criarSimulacao(cenario)
      const detalhe = await api.simulacao(criada.id, 1)
      // o mapa abre no pior dia (mais pessoas sem contato), não no dia 1, que costuma estar vazio
      const pior = piorDia(detalhe.dias)?.dia ?? 1
      const setoresDoPior = pior === 1 ? detalhe.setores : (await api.simulacao(criada.id, pior)).setores
      setResultado(detalhe)
      setDia(pior)
      const vistos: Record<number, SetorSimulado[]> = { 1: detalhe.setores }
      vistos[pior] = setoresDoPior
      setSetoresPorDia(vistos)
      setErroDia(null)
      setEditando(false)
      requestAnimationFrame(() => {
        resultadoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        resultadoRef.current?.querySelector<HTMLElement>('.resultado-simulacao')?.focus({ preventScroll: true })
      })
    } catch (e) {
      if (e instanceof ApiError && e.status === 400) setErrosApi(errosDaApi(e.detalhes))
      setErroEnvio(e instanceof Error ? e.message : 'Não foi possível rodar a simulação')
    } finally {
      setEnviando(false)
    }
  }

  const verDia = async (novo: number) => {
    if (!resultado) return
    setDia(novo)
    setErroDia(null)
    if (setoresPorDia[novo]) return
    setCarregandoDia(true)
    try {
      const detalhe = await api.simulacao(resultado.id, novo)
      setSetoresPorDia((atual) => ({ ...atual, [novo]: detalhe.setores }))
    } catch (e) {
      setErroDia(e instanceof Error ? e.message : 'Erro ao carregar o dia')
    } finally {
      setCarregandoDia(false)
    }
  }

  const linhasDica = resultado
    ? (p: { codigo: string }) => {
        const s = doDia.get(p.codigo)
        return s ? [`Dia ${dia}: ${s.pessoasNaLista} na lista, ${s.pendentes} sem contato`, `Sem refúgio a até 800 m: ${s.semRefugio800m}`] : []
      }
    : undefined
  const setorSel = setores.dados?.features.find((f) => f.id === selecionado)?.properties
  const recolhido = Boolean(resultado) && !editando

  const seletorDia = resultado && (
    <div className="seletor-dia" role="group" aria-label="Dia mostrado no mapa">
      <button type="button" className="botao-icone" onClick={() => verDia(dia - 1)} disabled={dia <= 1} aria-label="Dia anterior">
        ‹
      </button>
      <label>
        <span className="sr-only">Dia</span>
        <select value={dia} onChange={(e) => verDia(Number(e.target.value))}>
          {resultado.dias.map((d) => (
            <option key={d.dia} value={d.dia}>
              Dia {d.dia} · NC{d.nivel} · {formatar(d.icMaxC)} °C
            </option>
          ))}
        </select>
      </label>
      <button type="button" className="botao-icone" onClick={() => verDia(dia + 1)} disabled={dia >= resultado.dias.length} aria-label="Próximo dia">
        ›
      </button>
      <span className="seletor-dia-status" aria-live="polite">
        {carregandoDia ? 'carregando…' : erroDia ? `erro: ${erroDia}` : diaAtual ? `${diaAtual.pendentes ?? 0} sem contato` : ''}
      </span>
    </div>
  )

  /** O que o mapa está mostrando agora, em uma frase: a camada muda sozinha ao simular e ao comparar. */
  const avisoMapa = ({ id, titulo }: { id: string; titulo: string }): ReactNode => {
    let frase: ReactNode
    if (id.startsWith('dif') && comparacao) {
      frase = (
        <>
          <strong>Comparação A × B no dia {comparacao.dia}.</strong> Cinza-azulado: o cenário B fica melhor que o A naquele setor; laranja: fica pior.
        </>
      )
    } else if (id === 'semContato') {
      frase = (
        <>
          <strong>Resultado do dia {dia}:</strong> quantos idosos de cada setor ficariam sem ligação. Quanto mais escuro, mais gente esperando.
        </>
      )
    } else if (id === 'semRefugio') {
      frase = (
        <>
          <strong>Resultado do dia {dia}:</strong> idosos da lista que moram a mais de 800 m de um refúgio aberto.
        </>
      )
    } else if (id === 'icEstimado') {
      frase = (
        <>
          <strong>Dia {dia}:</strong> calor estimado de cada setor, combinando a onda com o calor da superfície (fator k).
        </>
      )
    } else if (resultado) {
      frase = (
        <>
          <strong>A cidade hoje:</strong> {titulo.toLowerCase()}. Para ver o resultado da simulação, escolha outra camada.
        </>
      )
    } else {
      frase = (
        <>
          <strong>A cidade hoje:</strong> {titulo.toLowerCase()}. Ao simular, o mapa passa a mostrar o resultado do cenário, dia a dia.
        </>
      )
    }
    return (
      <>
        <span className="mapa-aviso-texto">{frase}</span>
        {seletorDia}
      </>
    )
  }

  return (
    <div className="pagina-simulacao">
      {resultado ? (
        <details className="cartao intro-simulacao">
          <summary>Como funciona a simulação · cenário hipotético, não altera os dados reais</summary>
          <ComoFunciona />
        </details>
      ) : (
        <section className="cartao intro-simulacao" aria-labelledby="titulo-intro">
          <h2 id="titulo-intro">
            Simulação: as equipes dariam conta de uma onda de calor? <Ajuda termo="buscaAtiva" rotulo="busca ativa" />
          </h2>
          <ComoFunciona />
        </section>
      )}
      <div className={`grade-simulacao${recolhido ? ' grade-recolhida' : ''}`}>
        <section className="cartao painel-cenario" aria-labelledby="titulo-cenario">
          {recolhido && resultado && (
            <div className="resumo-cenario">
              <div>
                <h2 id="titulo-cenario">Cenário simulado: {resultado.nome}</h2>
                <p className="nota-campo">
                  {resultado.dias.length} dias, pico de {formatar(Math.max(...resultado.dias.map((d) => d.icMaxC)))} °C ·{' '}
                  {resultado.cenario.agentesPorUbs} agente(s) × {resultado.cenario.contatosPorAgenteDia} ligações por UBS ·{' '}
                  {REFUGIOS_RESUMO[resultado.cenario.refugios]} · {resultado.cenario.distrito ? `distrito ${resultado.cenario.distrito}` : 'cidade toda'}
                </p>
              </div>
              <button type="button" className="botao-secundario" onClick={() => setEditando(true)}>
                Editar o cenário
              </button>
            </div>
          )}
          <div hidden={recolhido}>
          <header className="cartao-cabecalho">
            <h2 id={recolhido ? undefined : 'titulo-cenario'}>Cenário</h2>
            {resultado && (
              <button type="button" className="botao-link" onClick={() => setEditando(false)}>
                Recolher
              </button>
            )}
          </header>
          <FormularioCenario
            modelos={modelos}
            distritos={distritos}
            enviando={enviando}
            errosApi={errosApi}
            onSimular={simular}
            totalUbs={servicos.dados?.filter((s) => s.tipo === 'UBS').length || undefined}
          />
          {erroEnvio && (
            <p className="nota estado-erro" role="alert">
              A simulação não foi enviada: {erroEnvio}
            </p>
          )}
          </div>
        </section>
        <div className="cartao cartao-mapa">
          <EstadoMapa carregando={setores.carregando} erro={setores.erro} onTentarDeNovo={setores.recarregar} />
          {setores.dados && !setores.carregando && (
            <AvisoServicos erro={servicos.erro} carregando={servicos.carregando} onTentarDeNovo={servicos.recarregar} />
          )}
          {setores.dados && !setores.carregando && (
            <MapaSetores
              key={chaveComparacao ?? (resultado ? `sim-${resultado.id}` : 'territorio')}
              setores={setores.dados.features}
              servicos={servicos.dados ?? []}
              selecionado={selecionado}
              onSelecionar={setSelecionado}
              selo={
                comparacao
                  ? `A nº ${comparacao.a.id} × B nº ${comparacao.b.id} · dia ${comparacao.dia}`
                  : resultado
                    ? `Simulação nº ${resultado.id} · dia ${dia}`
                    : 'Simulação · cenário hipotético'
              }
              camadas={camadas}
              camadaInicial={comparacao ? 'difSemContato' : resultado ? 'semContato' : 'calor'}
              linhasDica={linhasDica}
              aviso={avisoMapa}
            />
          )}
          {resultado && setorSel && (
            <DetalheSetorSimulado
              setor={setorSel}
              dia={dia}
              dados={doDia.get(setorSel.codigo)}
              carregando={carregandoDia && !setoresPorDia[dia]}
              onFechar={() => setSelecionado(null)}
            />
          )}
        </div>
      </div>
      <div ref={resultadoRef}>{resultado && <ResultadoSimulacao simulacao={resultado} diaSelecionado={dia} onDia={verDia} />}</div>
      {resultado && <EseCenario key={resultado.id} base={resultado} enviando={enviandoB} erro={erroB} onSimular={simularVariante} />}
      {setores.dados && (
        <ComparacaoCenarios
          setores={setores.dados.features}
          simulacaoAtual={resultado?.id ?? null}
          onComparacao={aoComparar}
          pedido={pedidoComparacao}
        />
      )}
    </div>
  )
}
