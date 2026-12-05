import { useCallback, useState } from "react";
import { Outlet, useLocation, useMatch, useNavigate } from "react-router";
import { useAuth } from "../../contexts/AuthContext";
import { useNotificacoes } from "../../contexts/NotificacoesContext";
import { usePeriodo } from "../../contexts/PeriodoContext";
import { useThemeContext } from "../customs/CustomThemeProvider";
import { BottomNav } from "./BottomNav";
import { SeletorDiscente } from "./SeletorDiscente";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { useNotice } from "../ui";
import { destinoAoTrocarPerfil, itensVisiveis, perfilDaUrl, PERFIS, perfisDoUsuario, tituloDaSubtela, type Perfil } from "./navegacao";

const CHAVE_RECOLHIDO = "menu_recolhido";

function lerRecolhido(): boolean {
	try {
		return localStorage.getItem(CHAVE_RECOLHIDO) === "true";
	} catch {
		return false;
	}
}

const ehTelaEstreita = () => typeof window !== "undefined" && window.matchMedia("(max-width: 800px)").matches;

/** Casca do app: menu lateral, barra superior e conteúdo da rota. */
export default function AppLayout() {
	const { usuario, gruposUsuario, logout } = useAuth();
	const { periodos, escolha, permiteTodos, selecionar } = usePeriodo();
	const { mode, toggleTheme } = useThemeContext();
	const navigate = useNavigate();
	const { pathname } = useLocation();
	const notificar = useNotice();
	const { convites_pendentes } = useNotificacoes();

	const [recolhido, setRecolhido] = useState(lerRecolhido);
	const [abertoMobile, setAbertoMobile] = useState(false);

	const perfil = perfilDaUrl(pathname);
	const perfis = perfisDoUsuario(gruposUsuario);
	const itens = perfil ? itensVisiveis(perfil, gruposUsuario) : [];
	const segmento = pathname.split("/")[2] ?? "";
	const itemAtivo = itens.find((item) => item.caminho === segmento) ?? null;
	// Jornada do discente vista pela equipe: seletor de discente ao lado do período. Só para quem
	// tem o perfil da URL: antes do redirecionamento da guarda, ele chamaria a API desse perfil.
	const jornada = useMatch("/:perfil/:tela/tcc/:idTcc");
	const idTccJornada = Number(jornada?.params.idTcc);

	const navegar = useCallback(
		(caminho: string) => {
			navigate(caminho);
			setAbertoMobile(false);
			window.scrollTo({ top: 0, behavior: "smooth" });
		},
		[navigate],
	);

	const alternarRecolhido = useCallback(() => {
		setRecolhido((atual) => {
			try {
				localStorage.setItem(CHAVE_RECOLHIDO, String(!atual));
			} catch {
				// preferência apenas de conveniência
			}
			return !atual;
		});
	}, []);

	/** Troca de perfil: fica na mesma tela quando ela existe no novo perfil e avisa a mudança. */
	const trocarPerfil = (novo: Perfil) => {
		if (novo === perfil) return;
		const destino = destinoAoTrocarPerfil(perfil, novo, segmento, gruposUsuario);
		if (!destino) return;
		navegar(destino.caminho);
		const rotulo = PERFIS[novo].rotulo;
		notificar(
			destino.mesmaTela
				? `Agora você está no perfil ${rotulo}, na mesma tela (${destino.mesmaTela.rotulo}).`
				: `Agora você está no perfil ${rotulo}.`,
			"info",
		);
	};

	return (
		<div className="app">
			{perfil && (
				<Sidebar
					perfil={perfil}
					itens={itens}
					itemAtivo={itemAtivo?.id ?? null}
					recolhido={recolhido}
					abertoMobile={abertoMobile}
					onNavegar={navegar}
					onFecharMobile={() => setAbertoMobile(false)}
					onAlternarRecolhido={alternarRecolhido}
					badges={convites_pendentes ? { convites: convites_pendentes } : undefined}
					onSair={logout}
				/>
			)}
			{abertoMobile && <div className="mobile-scrim" onClick={() => setAbertoMobile(false)} />}
			<div className="app-main" style={perfil ? undefined : { marginLeft: 0 }}>
				<Topbar
					tituloPagina={
						tituloDaSubtela(pathname) ?? itemAtivo?.rotulo ?? (segmento === "notificacoes" ? "Notificações" : "Gestão de TCCs")
					}
					nomeUsuario={usuario?.nome ?? usuario?.id ?? ""}
					perfil={perfil}
					perfisDisponiveis={perfis}
					periodos={periodos}
					periodoSelecionado={escolha}
					permiteTodos={permiteTodos}
					seletorExtra={
						perfil && perfis.includes(perfil) && jornada?.params.tela && Number.isInteger(idTccJornada) ? (
							<SeletorDiscente perfil={perfil} tela={jornada.params.tela} idTcc={idTccJornada} />
						) : undefined
					}
					escuro={mode === "dark"}
					onAbrirMenu={() => (ehTelaEstreita() ? setAbertoMobile(true) : alternarRecolhido())}
					onSelecionarPeriodo={selecionar}
					onAlternarTema={toggleTheme}
					onTrocarPerfil={trocarPerfil}
					onSair={logout}
				/>
				<main className="content">
					{/* Trocar de perfil remonta a tela: telas compartilhadas (ex.: Disponibilidade) não herdam o estado do perfil anterior. */}
					<Outlet key={perfil ?? ""} />
				</main>
			</div>
			{perfil === "discente" && (
				<BottomNav perfil={perfil} itens={itens} itemAtivo={itemAtivo?.id ?? null} onNavegar={navegar} />
			)}
		</div>
	);
}
