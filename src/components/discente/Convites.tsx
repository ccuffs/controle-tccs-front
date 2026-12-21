import { useEffect, useState } from "react";
import { Tab, Tabs } from "@mui/material";
import { rotuloPeriodo, usePeriodo } from "../../contexts/PeriodoContext";
import { useNotificacoes } from "../../contexts/NotificacoesContext";
import { useTccDiscente } from "../../hooks/useTccDiscente";
import orientacaoService from "../../services/orientacao-service";
import type { Convite } from "../../types/convite";
import { getErrorMessage } from "../../utils/apiError";
import { CONVITE_ENCERRADO_COORDENACAO, dataEvento, motivoEncerramento, situacaoConvite } from "../../utils/formatos";
import { Avatar, Button, Card, ConfirmDialog, EmptyState, Icon, PageHeader, PhaseChip, StatusChip, Surface, useNotice } from "../ui";

type Aba = "pendentes" | "respondidos" | "todos";
const pendente = (c: Convite) => c.data_feedback === null;
const maisRecentesPrimeiro = (lista: Convite[]) => [...lista].sort((a, b) => b.data_envio.localeCompare(a.data_envio));

/** Convites enviados pelo discente (protótipo: Invites com `student` em design/App.tsx). */
export default function ConvitesDiscente() {
	const notificar = useNotice();
	const { tcc, carregando, consulta } = useTccDiscente();
	const { todos } = usePeriodo();
	const [convites, setConvites] = useState<Convite[]>([]);
	const [aba, setAba] = useState<Aba>("todos");
	const [cancelar, setCancelar] = useState<Convite | null>(null);
	const [ocupado, setOcupado] = useState(false);
	const [recarregar, setRecarregar] = useState(0);
	// Quando um docente aceita ou recusa um convite, a API cria uma notificação para o discente: a mudança na
	// contagem de não lidas (consultada a cada 60 s) dispara uma nova busca, mesmo com a página aberta.
	const { nao_lidas } = useNotificacoes();
	// Voltar para a aba (ou para a janela) também busca de novo.
	const [voltouParaAba, setVoltouParaAba] = useState(0);
	useEffect(() => {
		const aoVoltar = () => document.visibilityState === "visible" && setVoltouParaAba((x) => x + 1);
		document.addEventListener("visibilitychange", aoVoltar);
		window.addEventListener("focus", aoVoltar);
		return () => {
			document.removeEventListener("visibilitychange", aoVoltar);
			window.removeEventListener("focus", aoVoltar);
		};
	}, []);

	// Só convites sem resposta do TCC atual (fora do modo consulta) podem ser cancelados.
	const cancelavel = (c: Convite) => pendente(c) && !consulta && Boolean(tcc) && c.id_tcc === tcc?.id;

	const confirmarCancelamento = async () => {
		if (!cancelar) return;
		setOcupado(true);
		try {
			await orientacaoService.deletarConvite(cancelar.id_tcc, cancelar.codigo_docente, cancelar.fase);
			notificar("Convite cancelado.");
			setCancelar(null);
			setRecarregar((x) => x + 1);
		} catch (e) {
			notificar(getErrorMessage(e, "Não foi possível cancelar o convite."), "error");
		} finally {
			setOcupado(false);
		}
	};

	useEffect(() => {
		// "Todos os períodos": sem id_tcc, a API devolve os convites de todos os TCCs do discente.
		if (!todos && !tcc) {
			setConvites([]);
			return;
		}
		let ativo = true;
		const filtro = todos ? {} : { id_tcc: tcc?.id };
		// Mostra o que já está em cache na hora; a busca abaixo roda sempre e corrige o que tiver mudado.
		const emCache = orientacaoService.convitesEmCache(filtro);
		if (emCache) setConvites(maisRecentesPrimeiro(emCache));
		orientacaoService
			.getConvites(filtro)
			.then((lista) => ativo && setConvites(maisRecentesPrimeiro(lista)))
			.catch((e) => ativo && notificar(getErrorMessage(e, "Erro ao carregar seus convites"), "error"));
		return () => {
			ativo = false;
		};
	}, [tcc, todos, notificar, recarregar, nao_lidas, voltouParaAba]);

	// Com convite aguardando resposta, busca de novo a cada 60 s (só com a página visível). Não depende das
	// notificações: elas podem já ter sido lidas em outro lugar (outra aba, celular) e não mudar a contagem.
	const temPendente = convites.some(pendente);
	useEffect(() => {
		if (!temPendente) return;
		const intervalo = window.setInterval(() => {
			if (document.visibilityState === "visible") setVoltouParaAba((x) => x + 1);
		}, 60_000);
		return () => window.clearInterval(intervalo);
	}, [temPendente]);

	const contagem = { pendentes: convites.filter(pendente).length, respondidos: convites.filter((c) => !pendente(c)).length, todos: convites.length };
	const visiveis = convites.filter((c) => (aba === "todos" ? true : aba === "pendentes" ? pendente(c) : !pendente(c)));

	return (
		<>
			<PageHeader title="Meus convites" description="Acompanhe as respostas de orientação e banca." />
			<Tabs className="segments" value={aba} onChange={(_, v: Aba) => setAba(v)}>
				<Tab value="pendentes" label={`Pendentes · ${contagem.pendentes}`} />
				<Tab value="respondidos" label={`Respondidos · ${contagem.respondidos}`} />
				<Tab value="todos" label={`Todos · ${contagem.todos}`} />
			</Tabs>
			<div className="invite-list">
				{visiveis.map((c) => {
					const nome = c.docente?.nome ?? c.codigo_docente;
					return (
						<Card className="card invite-card" key={`${c.codigo_docente}-${c.fase}-${c.orientacao}-${c.data_envio}`}>
							<Avatar nome={nome} />
							<div className="invite-content">
								<div className="invite-name">
									<div>
										<h2>{nome}</h2>
										<span>{c.docente?.email ?? ""}</span>
									</div>
									<span className="invite-date">Enviado em {dataEvento(c.data_envio)}</span>
								</div>
								<div className="chips">
									<StatusChip type="neutral">
										<Icon name={c.orientacao ? "handshake" : "groups"} size={15} />
										{c.orientacao ? "Orientação" : "Banca"}
									</StatusChip>
									<PhaseChip fase={c.fase} />
									{todos && c.trabalhoConclusao?.ano && (
										<StatusChip type="neutral">{`${c.trabalhoConclusao.ano}/${c.trabalhoConclusao.semestre}`}</StatusChip>
									)}
								</div>
								{c.mensagem_envio && <blockquote>“{c.mensagem_envio}”</blockquote>}
								<div className="status-line">
									<span className={`status-dot ${!pendente(c) && c.aceito ? "success-dot" : ""}`} />
									{pendente(c)
										? "Aguardando resposta do docente"
										: c.mensagem_feedback === CONVITE_ENCERRADO_COORDENACAO
											? `Encerrado pela coordenação em ${dataEvento(c.data_feedback)}, sem resposta do docente`
											: situacaoConvite(c) === "encerrado"
												? `Encerrado ${motivoEncerramento(c)} em ${dataEvento(c.data_feedback)}`
												: `${c.aceito ? "Aceito" : "Recusado"} pelo docente em ${dataEvento(c.data_feedback)}`}
									{!pendente(c) && c.mensagem_feedback && !motivoEncerramento(c) ? ` · ${c.mensagem_feedback}` : ""}
								</div>
								{cancelavel(c) && (
									<div className="invite-actions">
										<Button variant="secondary" icon="close" onClick={() => setCancelar(c)}>
											Cancelar convite
										</Button>
									</div>
								)}
							</div>
						</Card>
					);
				})}
				{!carregando && visiveis.length === 0 && (
					<Surface className="card">
						<EmptyState
							icon="inbox"
							title="Nenhum convite"
							text={
								consulta
									? tcc
										? `Nenhum convite no seu TCC de ${rotuloPeriodo(consulta)}.`
										: `Você não tinha TCC em ${rotuloPeriodo(consulta)}.`
									: todos || tcc
										? "Os convites de orientação e de banca que você enviar aparecem aqui."
										: "Você não tem TCC na oferta atual."
							}
						/>
					</Surface>
				)}
			</div>

			<ConfirmDialog
				open={Boolean(cancelar)}
				title="Cancelar convite"
				description={
					cancelar
						? `Cancelar o convite de ${cancelar.orientacao ? "orientação" : "banca"} enviado a ${cancelar.docente?.nome ?? cancelar.codigo_docente}? O docente deixa de vê-lo e você pode convidar outra pessoa.`
						: ""
				}
				confirmLabel="Cancelar convite"
				busy={ocupado}
				onConfirm={confirmarCancelamento}
				onClose={() => setCancelar(null)}
			/>
		</>
	);
}
