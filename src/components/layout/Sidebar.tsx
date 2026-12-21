import { useState, type MouseEvent } from "react";
import { Divider, ListItemIcon, Menu, MenuItem } from "@mui/material";
import logoCurso from "../../assets/cc-logo-icon-bg-transparent.svg";
import { Avatar, Icon, PlainButton } from "../ui";
import { SeletorAparencia } from "../customs/SeletorAparencia";
import { caminhoDoItem, PERFIS, type ItemNavegacao, type Perfil } from "./navegacao";

interface SidebarProps {
	perfil: Perfil;
	/**
	 * Conta no rodapé da barra lateral (usuário → Perfil, Configurações e Sair). Hoje só no perfil
	 * Discente; os demais perfis mantêm o menu do avatar e o tema na barra superior.
	 */
	contaNaBarra: boolean;
	nomeUsuario: string;
	/** Perfis que o usuário pode assumir; a troca só aparece quando há mais de um. */
	perfisDisponiveis: Perfil[];
	itens: ItemNavegacao[];
	itemAtivo: string | null;
	recolhido: boolean;
	abertoMobile: boolean;
	badges?: Partial<Record<string, number>>;
	onNavegar: (caminho: string) => void;
	onFecharMobile: () => void;
	onAlternarRecolhido: () => void;
	onTrocarPerfil: (perfil: Perfil) => void;
	onSair: () => void;
}

export function Sidebar({
	perfil,
	contaNaBarra,
	nomeUsuario,
	perfisDisponiveis,
	itens,
	itemAtivo,
	recolhido,
	abertoMobile,
	badges = {},
	onNavegar,
	onFecharMobile,
	onAlternarRecolhido,
	onTrocarPerfil,
	onSair,
}: SidebarProps) {
	const [ancoraConfig, setAncoraConfig] = useState<HTMLElement | null>(null);
	const fecharConfig = () => setAncoraConfig(null);
	// O Perfil não é item do menu: abre-se pelo bloco do usuário. Só alguns perfis têm essa página;
	// nos outros o bloco é apenas informativo.
	const itemPerfil = itens.find((item) => item.id === "perfil");
	const itensMenu = contaNaBarra ? itens.filter((item) => item.id !== "perfil") : itens;

	const identidade = (
		<>
			<Avatar nome={nomeUsuario} />
			<span>
				<strong>{nomeUsuario}</strong>
				<small>{PERFIS[perfil].rotulo}</small>
			</span>
		</>
	);

	return (
		<aside className={`sidebar ${contaNaBarra ? "conta" : ""} ${recolhido ? "collapsed" : ""} ${abertoMobile ? "mobile-open" : ""}`}>
			<div className={`sidebar-brand ${contaNaBarra ? "conta" : ""}`}>
				{/* Discente: recolhida, a logo é o botão de expandir (vira o ícone ao passar o mouse ou focar). */}
				{contaNaBarra && recolhido ? (
					<PlainButton
						className="brand-expandir"
						onClick={onAlternarRecolhido}
						aria-label="Expandir menu"
						aria-expanded={false}
						title="Expandir menu"
					>
						<img className="sidebar-logo" src={logoCurso} alt="" />
						<Icon name="left_panel_open" />
					</PlainButton>
				) : (
					<img className="sidebar-logo" src={logoCurso} alt="Ciência da Computação" />
				)}
				<div>
					<strong>Sistema de Controles de TCCs</strong>
					<small>Ciência da Computação</small>
				</div>
				{contaNaBarra && !recolhido && (
					<PlainButton
						className="icon-button brand-recolher"
						onClick={onAlternarRecolhido}
						aria-label="Recolher menu"
						aria-expanded={true}
						title="Recolher menu"
					>
						<Icon name="left_panel_close" />
					</PlainButton>
				)}
				<PlainButton className="icon-button close-mobile" onClick={onFecharMobile} aria-label="Fechar menu">
					<Icon name="close" />
				</PlainButton>
			</div>
			<nav aria-label="Menu principal">
				{itensMenu.map((item, indice) => {
					const grupoAnterior = indice > 0 ? itensMenu[indice - 1]?.grupoMenu : undefined;
					const mostrarGrupo = item.grupoMenu && item.grupoMenu !== grupoAnterior;
					const ativo = item.id === itemAtivo;
					const badge = badges[item.id];
					return (
						<div key={item.id}>
							{mostrarGrupo && <span className="nav-group">{item.grupoMenu}</span>}
							<PlainButton
								className={ativo ? "active" : ""}
								aria-current={ativo ? "page" : undefined}
								onClick={() => onNavegar(caminhoDoItem(perfil, item))}
								title={recolhido ? item.rotulo : undefined}
							>
								<Icon name={item.icone} />
								<span>{item.rotulo}</span>
								{badge ? <em>{badge}</em> : null}
							</PlainButton>
						</div>
					);
				})}
			</nav>
			{!contaNaBarra && (
				<div className="sidebar-bottom">
					<PlainButton onClick={onSair}>
						<Icon name="logout" />
						<span>Sair</span>
					</PlainButton>
					<PlainButton className="collapse-button" onClick={onAlternarRecolhido}>
						<Icon name={recolhido ? "keyboard_double_arrow_right" : "keyboard_double_arrow_left"} />
						<span>Recolher menu</span>
					</PlainButton>
				</div>
			)}
			{contaNaBarra && (
				<>
					<div className="sidebar-bottom conta">
						{itemPerfil ? (
							<PlainButton
								className={`sidebar-user ${itemAtivo === "perfil" ? "active" : ""}`}
								aria-current={itemAtivo === "perfil" ? "page" : undefined}
								title="Meu perfil"
								aria-label={`Meu perfil: ${nomeUsuario}`}
								onClick={() => onNavegar(caminhoDoItem(perfil, itemPerfil))}
							>
								{identidade}
							</PlainButton>
						) : (
							<div className="sidebar-user" title={nomeUsuario}>
								{identidade}
							</div>
						)}
						<div className="conta-acoes">
							<PlainButton
								className={`conta-acao ${ancoraConfig ? "active" : ""}`}
								aria-label="Configurações"
								title="Configurações"
								aria-haspopup="menu"
								aria-expanded={Boolean(ancoraConfig)}
								onClick={(event: MouseEvent<HTMLElement>) => setAncoraConfig(event.currentTarget)}
							>
								<Icon name="settings" />
							</PlainButton>
							<PlainButton className="conta-acao" aria-label="Sair" title="Sair" onClick={onSair}>
								<Icon name="logout" />
							</PlainButton>
						</div>
					</div>
				</>
			)}
			<Menu
				anchorEl={ancoraConfig}
				open={Boolean(ancoraConfig)}
				onClose={fecharConfig}
				anchorOrigin={{ vertical: "top", horizontal: "right" }}
				transformOrigin={{ vertical: "bottom", horizontal: "left" }}
				slotProps={{ paper: { className: "config-menu" } }}
			>
				<div className="config-menu-label">Aparência</div>
				<div className="config-menu-segmentado">
					<SeletorAparencia />
				</div>
				{perfisDisponiveis.length > 1 && [
					<Divider key="divisor-perfil" />,
					<div key="rotulo-perfil" className="config-menu-label">
						Perfil
					</div>,
					...perfisDisponiveis.map((opcao) => (
						<MenuItem
							key={opcao}
							selected={opcao === perfil}
							onClick={() => {
								fecharConfig();
								onTrocarPerfil(opcao);
							}}
						>
							<ListItemIcon>
								<Icon name={opcao === perfil ? "radio_button_checked" : "radio_button_unchecked"} size={18} />
							</ListItemIcon>
							{PERFIS[opcao].rotulo}
						</MenuItem>
					)),
				]}
			</Menu>
		</aside>
	);
}
