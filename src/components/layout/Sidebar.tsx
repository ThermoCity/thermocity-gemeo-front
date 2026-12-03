import icone from '../../assets/thermocity-icone.png'
import { config } from '../../config/env'

/**
 * Barra superior azul: marca, seção atual e usuário.
 * Sem login (VITE_SEM_LOGIN=true) o usuário é fictício, então o bloco de usuário e o "Sair" ficam ocultos.
 */
export function Sidebar({ usuario, onSair }: { usuario: string; onSair: () => void }) {
  return (
    <aside className="sidebar">
      <div className="marca">
        <img src={icone} alt="" className="marca-icone" />
        <span className="marca-nome">
          <b>THERMO</b>
          <span>city</span>
        </span>
        <span className="marca-slogan">O calor é invisível, o cuidado não</span>
      </div>

      <nav className="menu" aria-label="Seções do painel">
        <span className="menu-item ativo" aria-current="page">
          Gêmeo digital
        </span>
      </nav>

      {config.loginObrigatorio && (
        <div className="sidebar-rodape">
          <span className="sidebar-usuario">{usuario}</span>
          <span className="sidebar-papel">Gestor de saúde</span>
          <button type="button" className="sidebar-sair" onClick={onSair}>
            Sair
          </button>
        </div>
      )}
    </aside>
  )
}
