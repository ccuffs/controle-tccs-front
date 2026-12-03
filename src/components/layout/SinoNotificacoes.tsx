import { useCallback, useState, type MouseEvent } from "react";
import { Badge, Popover } from "@mui/material";
import { useNavigate } from "react-router";
import { useNotificacoes } from "../../contexts/NotificacoesContext";
import { listarNotificacoes, marcarTodasLidas } from "../../services/notificacoes-service";
import type { Notificacao } from "../../types/notificacao";
import { ItemNotificacao } from "../notificacoes/ItemNotificacao";
import { useAbrirNotificacao } from "../notificacoes/useAbrirNotificacao";
import { Icon, PlainButton } from "../ui";
import type { Perfil } from "./navegacao";

const RECENTES = 8;

/** Sino do topo: contagem de não lidas e as notificações mais recentes. */
export function SinoNotificacoes({ perfil }: { perfil: Perfil | null }) {
	const navigate = useNavigate();
	const { nao_lidas, recarregar } = useNotificacoes();
	const [ancora, setAncora] = useState<HTMLElement | null>(null);
	const [lista, setLista] = useState<Notificacao[] | null>(null);
	const [erro, setErro] = useState<string | null>(null);

	const fechar = useCallback(() => setAncora(null), []);
	const abrirNotificacao = useAbrirNotificacao(fechar);

	const abrir = (event: MouseEvent<HTMLElement>) => {
		setAncora(event.currentTarget);
		setErro(null);
		listarNotificacoes(RECENTES)
			.then(setLista)
			.catch((e: Error) => setErro(e.message));
		recarregar();
	};

	const lerTodas = async () => {
		try {
			await marcarTodasLidas();
			const agora = new Date().toISOString();
			setLista((atual) => atual?.map((n) => ({ ...n, lida_em: n.lida_em ?? agora })) ?? atual);
			recarregar();
		} catch (e) {
			setErro((e as Error).message);
		}
	};

	const rotulo = nao_lidas > 0 ? `Notificações: ${nao_lidas} não lida${nao_lidas > 1 ? "s" : ""}` : "Notificações";

	return (
		<>
			<PlainButton className="icon-button sino" onClick={abrir} aria-label={rotulo} title={rotulo}>
				<Badge badgeContent={nao_lidas} max={99} color="warning" overlap="circular">
					<Icon name="notifications" />
				</Badge>
			</PlainButton>
			<Popover
				open={Boolean(ancora)}
				anchorEl={ancora}
				onClose={fechar}
				anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
				transformOrigin={{ vertical: "top", horizontal: "right" }}
				slotProps={{ paper: { className: "sino-painel" } }}
			>
				<div className="sino-cabecalho">
					<strong>Notificações</strong>
					{nao_lidas > 0 && (
						<PlainButton className="text-link" onClick={lerTodas}>
							Marcar todas como lidas
						</PlainButton>
					)}
				</div>
				<div className="sino-lista">
					{erro ? (
						<p className="sino-vazio">{erro}</p>
					) : lista === null ? (
						<p className="sino-vazio">Carregando…</p>
					) : lista.length === 0 ? (
						<p className="sino-vazio">Nenhuma notificação por enquanto.</p>
					) : (
						lista.map((n) => <ItemNotificacao key={n.id} notificacao={n} onAbrir={abrirNotificacao} />)
					)}
				</div>
				{perfil && (
					<PlainButton
						className="sino-rodape"
						onClick={() => {
							fechar();
							navigate(`/${perfil}/notificacoes`);
						}}
					>
						Ver todas as notificações
					</PlainButton>
				)}
			</Popover>
		</>
	);
}
