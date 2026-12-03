import { useEffect, useState } from "react";
import { useNotificacoes } from "../../contexts/NotificacoesContext";
import { listarNotificacoes, marcarTodasLidas } from "../../services/notificacoes-service";
import type { Notificacao } from "../../types/notificacao";
import { ItemNotificacao } from "../notificacoes/ItemNotificacao";
import { useAbrirNotificacao } from "../notificacoes/useAbrirNotificacao";
import { Button, Card, EmptyState, PageHeader, SegmentedControl, useNotice } from "../ui";

type Filtro = "todas" | "nao_lidas";
const LIMITE = 100;

/** Todas as notificações do usuário (as mesmas em qualquer perfil). */
export default function Notificacoes() {
	const notificar = useNotice();
	const { nao_lidas, recarregar } = useNotificacoes();
	const abrir = useAbrirNotificacao();
	const [filtro, setFiltro] = useState<Filtro>("todas");
	const [lista, setLista] = useState<Notificacao[]>([]);
	const [carregando, setCarregando] = useState(true);
	const [versao, setVersao] = useState(0);

	useEffect(() => {
		let ativo = true;
		setCarregando(true);
		listarNotificacoes(LIMITE, filtro === "nao_lidas")
			.then((l) => ativo && setLista(l))
			.catch((e: Error) => ativo && notificar(e.message, "error"))
			.finally(() => ativo && setCarregando(false));
		return () => {
			ativo = false;
		};
	}, [filtro, versao, notificar]);

	// Chegou notificação nova (contagem mudou): atualiza a lista.
	useEffect(() => setVersao((v) => v + 1), [nao_lidas]);

	const lerTodas = async () => {
		try {
			await marcarTodasLidas();
			recarregar();
			setVersao((v) => v + 1);
		} catch (e) {
			notificar((e as Error).message, "error");
		}
	};

	return (
		<>
			<PageHeader
				title="Notificações"
				description="Convites, orientações, defesas, resultados e lembretes da coordenação. As lidas ficam guardadas por 90 dias."
				action={
					<Button variant="secondary" icon="done_all" onClick={lerTodas} disabled={nao_lidas === 0}>
						Marcar todas como lidas
					</Button>
				}
			/>
			<SegmentedControl
				label="Mostrar"
				value={filtro}
				onChange={setFiltro}
				options={[
					{ value: "todas", label: "Todas" },
					{ value: "nao_lidas", label: `Não lidas${nao_lidas ? ` · ${nao_lidas}` : ""}` },
				]}
				className="notificacoes-filtro"
			/>
			<Card className="card notificacoes-pagina">
				{carregando && lista.length === 0 ? (
					<p className="sino-vazio">Carregando…</p>
				) : lista.length === 0 ? (
					<EmptyState
						icon="notifications_off"
						title={filtro === "nao_lidas" ? "Nenhuma notificação não lida" : "Nenhuma notificação"}
						text="Avisos sobre convites, orientações e defesas aparecem aqui."
					/>
				) : (
					lista.map((n) => <ItemNotificacao key={n.id} notificacao={n} onAbrir={abrir} />)
				)}
			</Card>
		</>
	);
}
