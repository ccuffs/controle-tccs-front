import { useEffect, useState } from "react";
import { Alert } from "@mui/material";
import { useLocation, useNavigate } from "react-router";
import { usePerfilAtual } from "../../hooks/usePerfilAtual";
import { useEstadoNavegacao, useOrigem } from "../../hooks/useVoltar";
import convitesService from "../../services/convites-service";
import {
	lembrarDocentesSemDisponibilidade,
	lembrarEstudantesSemConviteBanca,
	textoLembrete,
} from "../../services/notificacoes-service";
import orientacaoService from "../../services/orientacao-service";
import type { FiltrosPainel } from "../../services/visao-geral-service";
import type { Convite } from "../../types/convite";
import type { DocenteSemDisponibilidade, EstudantePendenteBanca, EtapaAtrasadaItem } from "../../types/dashboard";
import { getErrorMessage } from "../../utils/apiError";
import { CONVITE_ENCERRADO_COORDENACAO, dataEvento, diaMes } from "../../utils/formatos";
import {
	ActionIconButton,
	Avatar,
	Button,
	ConfirmDialog,
	EmptyState,
	FilterField,
	Icon,
	PhaseChip,
	PlainButton,
	Select,
	SideDrawer,
	StatusChip,
	Surface,
	useNotice,
} from "../ui";

const DIA = 24 * 60 * 60 * 1000;

type Painel = "estudantes" | "docentes" | "convites" | "atrasados";
const PAINEIS: Painel[] = ["estudantes", "docentes", "convites", "atrasados"];
const TITULOS: Record<Painel, string> = {
	estudantes: "Discentes sem convite de banca",
	docentes: "Docentes sem disponibilidade",
	convites: "Convites sem resposta",
	atrasados: "Discentes com etapa atrasada",
};

interface RequerAtencaoProps {
	estudantes: EstudantePendenteBanca[];
	docentes: DocenteSemDisponibilidade[];
	/** Discentes com etapa atrasada pelos prazos do Calendário do semestre. */
	atrasados: EtapaAtrasadaItem[];
	/** Convites pendentes há mais de `diasPendencia` dias (orientação + banca). */
	convitesAntigos: number;
	diasPendencia: number;
	/** Filtros da Visão geral (período, curso e fase), usados na lista de convites. */
	filtros: FiltrosPainel | null;
	/** Chamado depois de encerrar convites, para atualizar os números da tela. */
	onAlterado: () => void;
}

const diasParado = (c: Convite) => Math.max(0, Math.floor((Date.now() - new Date(c.data_envio).getTime()) / DIA));

/** Bloco "Requer atenção" da Visão geral e o painel lateral com as listas. */
export default function RequerAtencao({
	estudantes,
	docentes,
	atrasados,
	convitesAntigos,
	diasPendencia,
	filtros,
	onAlterado,
}: RequerAtencaoProps) {
	const notificar = useNotice();
	const navigate = useNavigate();
	// Coordenador ou Administrador (mesmas telas): os atalhos ficam no perfil em que se está.
	const perfil = usePerfilAtual() ?? "coordenacao";
	const location = useLocation();
	const estadoNav = useEstadoNavegacao();
	// Ao voltar de uma tela aberta pelo painel, ele reabre (o painel aberto vai na origem).
	const [aberto, setAberto] = useState<Painel | null>(() =>
		PAINEIS.includes(estadoNav.atencao as Painel) ? (estadoNav.atencao as Painel) : null,
	);

	// Painel "Convites sem resposta": carregado ao abrir, com os filtros da tela.
	const [dias, setDias] = useState(String(diasPendencia));
	const [tipo, setTipo] = useState<"" | "true" | "false">("");
	const [convites, setConvites] = useState<Convite[] | null>(null);
	const [versao, setVersao] = useState(0);
	const [encerrar, setEncerrar] = useState<Convite | null>(null);
	const [ocupado, setOcupado] = useState(false);
	/** Lembrete em envio: "todos" ou o código/matrícula da linha. */
	const [lembrando, setLembrando] = useState<string | null>(null);

	/** Avisa no sistema (sino) os docentes ou discentes da lista; a API recalcula a lista e limita a um aviso a cada 20 h. */
	const lembrar = async (alvo: "docentes" | "estudantes", ids?: string[]) => {
		if (!filtros) return;
		setLembrando(ids?.[0] ?? "todos");
		try {
			const r =
				alvo === "docentes"
					? await lembrarDocentesSemDisponibilidade(filtros, ids)
					: await lembrarEstudantesSemConviteBanca(filtros, ids);
			notificar(
				textoLembrete(r, alvo === "docentes" ? ["docente", "docentes"] : ["discente", "discentes"]),
				r.enviados > 0 ? "success" : "info",
			);
		} catch (e) {
			notificar(getErrorMessage(e, "Não foi possível enviar o lembrete"), "error");
		} finally {
			setLembrando(null);
		}
	};
	const chaveFiltros = JSON.stringify(filtros);

	useEffect(() => {
		if (aberto !== "convites" || !filtros) return;
		let ativo = true;
		setConvites(null);
		orientacaoService
			.getConvites({
				pendente: "true",
				dias_pendencia: dias === "0" ? undefined : dias,
				orientacao: tipo || undefined,
				ano: filtros.ano,
				semestre: filtros.semestre,
				id_curso: filtros.id_curso || undefined,
				fase: filtros.fase || undefined,
			})
			.then((lista) => ativo && setConvites([...lista].sort((a, b) => a.data_envio.localeCompare(b.data_envio))))
			.catch((e) => {
				if (!ativo) return;
				setConvites([]);
				notificar(getErrorMessage(e, "Erro ao carregar os convites."), "error");
			});
		return () => {
			ativo = false;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [aberto, chaveFiltros, dias, tipo, versao]);

	const confirmarEncerramento = async () => {
		if (!encerrar) return;
		setOcupado(true);
		try {
			await convitesService.responderConvite(
				encerrar.id_tcc,
				encerrar.codigo_docente,
				encerrar.fase,
				false,
				CONVITE_ENCERRADO_COORDENACAO,
			);
			notificar("Convite encerrado. O discente já pode convidar outro docente.");
			setEncerrar(null);
			setVersao((v) => v + 1);
			onAlterado();
		} catch (e) {
			notificar(getErrorMessage(e, "Não foi possível encerrar o convite."), "error");
		} finally {
			setOcupado(false);
		}
	};
	const origem = useOrigem("Visão geral", { extra: { atencao: aberto ?? undefined } });
	const fechar = () => {
		setAberto(null);
		// Tira o painel do estado da página para ele não reabrir ao recarregar.
		if (estadoNav.atencao) {
			navigate({ pathname: location.pathname, search: location.search }, { replace: true, state: { ...estadoNav, atencao: undefined } });
		}
	};
	const prazoMaisProximo = estudantes
		.map((e) => e.prazo)
		.filter((p): p is string => Boolean(p))
		.sort()[0];

	return (
		<>
			<Surface component="section" className="attention card">
				<div className="section-heading">
					<div>
						<span className="section-icon amber">
							<Icon name="notifications_active" />
						</span>
						<div>
							<h2>Requer atenção</h2>
							<p>Pendências que podem impactar o andamento do período.</p>
						</div>
					</div>
					<PlainButton onClick={() => navigate(`/${perfil}/orientacoes`, { state: origem })}>
						Ver todas <Icon name="arrow_forward" size={17} />
					</PlainButton>
				</div>
				<div className="attention-grid">
					{/* O cartão inteiro abre a lista com o mouse; pelo teclado, a seta. */}
					<div className="attention-item clicavel" onClick={() => setAberto("estudantes")}>
						<span className="count amber-bg">{estudantes.length}</span>
						<div>
							<strong>Discentes sem convite de banca</strong>
							<p>{prazoMaisProximo ? `Defesas a partir de ${diaMes(prazoMaisProximo)}` : "Já na etapa de convite da banca"}</p>
						</div>
						<ActionIconButton
							className="icon-button"
							aria-label="Ver discentes sem convite de banca"
							onClick={(e) => {
								e.stopPropagation();
								setAberto("estudantes");
							}}
						>
							<Icon name="chevron_right" />
						</ActionIconButton>
					</div>
					<div className="attention-item clicavel" onClick={() => setAberto("docentes")}>
						<span className="count red-bg">{docentes.length}</span>
						<div>
							<strong>Docentes sem disponibilidade</strong>
							<p>Ainda não informaram horários</p>
						</div>
						<ActionIconButton
							className="icon-button"
							aria-label="Ver docentes sem disponibilidade"
							onClick={(e) => {
								e.stopPropagation();
								setAberto("docentes");
							}}
						>
							<Icon name="chevron_right" />
						</ActionIconButton>
					</div>
					<div className="attention-item clicavel" onClick={() => setAberto("convites")}>
						<span className="count amber-bg">{convitesAntigos}</span>
						<div>
							<strong>Convites sem resposta</strong>
							<p>{`Enviados há mais de ${diasPendencia} dias`}</p>
						</div>
						<ActionIconButton
							className="icon-button"
							aria-label="Ver convites sem resposta"
							onClick={(e) => {
								e.stopPropagation();
								setAberto("convites");
							}}
						>
							<Icon name="chevron_right" />
						</ActionIconButton>
					</div>
					<div className="attention-item clicavel" onClick={() => setAberto("atrasados")}>
						<span className="count red-bg">{atrasados.length}</span>
						<div>
							<strong>Discentes com etapa atrasada</strong>
							<p>Prazos do Calendário do semestre</p>
						</div>
						<ActionIconButton
							className="icon-button"
							aria-label="Ver discentes com etapa atrasada"
							onClick={(e) => {
								e.stopPropagation();
								setAberto("atrasados");
							}}
						>
							<Icon name="chevron_right" />
						</ActionIconButton>
					</div>
				</div>
			</Surface>

			<SideDrawer
				open={Boolean(aberto)}
				onClose={fechar}
				eyebrow="REQUER ATENÇÃO"
				title={aberto ? TITULOS[aberto] : ""}
				className="attention-drawer"
				footer={
					(aberto === "docentes" && docentes.length > 0) || (aberto === "estudantes" && estudantes.length > 0) ? (
						<>
							<Button variant="secondary" onClick={fechar}>
								Fechar
							</Button>
							<span title="Aviso no sistema (sino do topo); cada pessoa recebe no máximo um a cada 20 h">
								<Button icon="send" disabled={lembrando !== null || !filtros} onClick={() => lembrar(aberto)}>
									{lembrando === "todos" ? "Enviando…" : "Lembrar todos"}
								</Button>
							</span>
						</>
					) : undefined
				}
			>
				<Alert severity={aberto === "docentes" || aberto === "atrasados" ? "error" : "warning"}>
					{aberto === "estudantes"
						? "Estes discentes já possuem orientação, mas ainda não enviaram os dois convites de banca."
						: aberto === "atrasados"
							? "Etapas com prazo vencido no Calendário do semestre e ainda não cumpridas. Os prazos só sinalizam o atraso; nada é bloqueado."
							: aberto === "convites"
							? "Convites que o docente ainda não respondeu. Encerrar marca o convite como recusado (“Encerrado pela coordenação”) e libera o discente para convidar outra pessoa."
							: "Estes docentes ainda não informaram horários disponíveis para bancas no período."}
				</Alert>
				{aberto === "convites" && (
					<div className="attention-filters">
						<FilterField label="Enviados há">
							<Select value={dias} onChange={(e) => setDias(e.target.value)}>
								<option value={String(diasPendencia)}>{`Mais de ${diasPendencia} dias`}</option>
								{diasPendencia !== 10 && <option value="10">Mais de 10 dias</option>}
								{diasPendencia !== 15 && <option value="15">Mais de 15 dias</option>}
								<option value="0">Qualquer data</option>
							</Select>
						</FilterField>
						<FilterField label="Tipo">
							<Select value={tipo || "todos"} onChange={(e) => setTipo(e.target.value === "todos" ? "" : (e.target.value as "true" | "false"))}>
								<option value="todos">Orientação e banca</option>
								<option value="true">Orientação</option>
								<option value="false">Banca</option>
							</Select>
						</FilterField>
					</div>
				)}
				<div className="attention-detail-list">
					{aberto === "estudantes" &&
						estudantes.map((e) => (
							<Surface className="attention-detail-row" key={e.id_tcc}>
								<Avatar nome={e.nome} size="small" />
								<div>
									<strong>{e.nome}</strong>
									<span className="mono">
										{e.matricula} · {e.etapa_label}
									</span>
									<small>
										<Icon name="schedule" size={13} />
										{e.pendencia.descricao}
										{e.prazo_convite ? ` · prazo ${diaMes(e.prazo_convite)}` : ""}
										{e.prazo ? ` · defesas a partir de ${diaMes(e.prazo)}` : ""}
									</small>
								</div>
								<ActionIconButton
									className="icon-button bordered lembrar"
									aria-label={`Lembrar ${e.nome}`}
									title="Lembrar (aviso no sistema)"
									disabled={lembrando !== null || !filtros}
									onClick={() => lembrar("estudantes", [e.matricula])}
								>
									<Icon name="send" size={17} />
								</ActionIconButton>
								<Button
									variant="tertiary"
									onClick={() => navigate(`/${perfil}/orientacoes?q=${encodeURIComponent(e.matricula)}`, { state: origem })}
								>
									Ver orientação
								</Button>
							</Surface>
						))}
					{aberto === "atrasados" &&
						atrasados.map((a) => (
							<Surface className="attention-detail-row" key={a.id_tcc}>
								<Avatar nome={a.nome} size="small" />
								<div>
									<strong>{a.nome}</strong>
									<span className="mono">
										{a.matricula} · {a.etapa_label}
										{a.orientador ? ` · ${a.orientador}` : ""}
									</span>
									{a.atrasos.map((x) => (
										<small key={x.marco}>
											<Icon name="schedule" size={13} />
											{`${x.rotulo} · prazo ${diaMes(x.data_limite)}`}
										</small>
									))}
								</div>
								<PhaseChip fase={a.fase} />
								<Button
									variant="tertiary"
									onClick={() => navigate(`/${perfil}/orientacoes?q=${encodeURIComponent(a.matricula)}`, { state: origem })}
								>
									Ver orientação
								</Button>
							</Surface>
						))}
					{aberto === "atrasados" && atrasados.length === 0 && (
						<EmptyState icon="event_available" title="Nenhuma etapa atrasada" text="Não há etapas com prazo vencido com estes filtros." />
					)}
					{aberto === "docentes" &&
						docentes.map((d) => (
							<Surface className="attention-detail-row" key={d.codigo_docente}>
								<Avatar nome={d.nome} size="small" />
								<div>
									<strong>{d.nome}</strong>
									<span>{d.siape ? `SIAPE ${d.siape}` : "SIAPE não informado"}</span>
									<small>{d.email ?? d.codigo_docente}</small>
								</div>
								<Button
									variant="secondary"
									icon="send"
									disabled={lembrando !== null || !filtros}
									onClick={() => lembrar("docentes", [d.codigo_docente])}
								>
									{lembrando === d.codigo_docente ? "Enviando…" : "Lembrar"}
								</Button>
							</Surface>
						))}
					{aberto === "convites" &&
						convites?.map((c) => {
							const discente = c.trabalhoConclusao?.dicente?.nome ?? c.trabalhoConclusao?.matricula ?? "Discente";
							const docente = c.docente?.nome ?? c.codigo_docente;
							return (
								<Surface className="attention-detail-row" key={`${c.id_tcc}-${c.codigo_docente}-${c.fase}`}>
									<Avatar nome={discente} size="small" />
									<div>
										<strong>{discente}</strong>
										<span>
											{c.orientacao ? "Orientação" : "Banca"} · {docente}
										</span>
										<small>
											<Icon name="schedule" size={13} />
											{`Enviado em ${dataEvento(c.data_envio)} · parado há ${diasParado(c)} ${diasParado(c) === 1 ? "dia" : "dias"}`}
										</small>
									</div>
									<PhaseChip fase={c.fase} />
									<Button variant="secondary" icon="block" onClick={() => setEncerrar(c)}>
										Encerrar
									</Button>
								</Surface>
							);
						})}
					{aberto === "convites" && convites === null && <StatusChip type="neutral">Carregando…</StatusChip>}
					{aberto === "convites" && convites?.length === 0 && (
						<EmptyState icon="mark_email_read" title="Nenhum convite parado" text="Não há convites sem resposta com estes filtros." />
					)}
				</div>
			</SideDrawer>

			<ConfirmDialog
				open={Boolean(encerrar)}
				title="Encerrar convite"
				description={
					encerrar
						? `Encerrar o convite de ${encerrar.orientacao ? "orientação" : "banca"} de ${encerrar.trabalhoConclusao?.dicente?.nome ?? "discente"} para ${encerrar.docente?.nome ?? encerrar.codigo_docente}? Ele fica como recusado (“${CONVITE_ENCERRADO_COORDENACAO}”) e o discente poderá convidar outra pessoa.`
						: ""
				}
				confirmLabel="Encerrar convite"
				busy={ocupado}
				onConfirm={confirmarEncerramento}
				onClose={() => setEncerrar(null)}
			/>
		</>
	);
}
