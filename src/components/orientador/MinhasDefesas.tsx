import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { Tab, Tabs } from "@mui/material";
import { usePeriodo } from "../../contexts/PeriodoContext";
import { useDocenteAtual } from "../../hooks/useDocenteAtual";
import { useFiltrosUrl } from "../../hooks/useFiltrosUrl";
import { usePerfilAtual } from "../../hooks/usePerfilAtual";
import { useOrigem, useVoltar } from "../../hooks/useVoltar";
import acompanhamentoService from "../../services/acompanhamento-service";
import { abrirAta } from "../../services/defesas-acoes";
import visaoGeralService from "../../services/visao-geral-service";
import type { ItemAcompanhamento } from "../../types/acompanhamento";
import type { DefesaAgenda } from "../../types/dashboard";
import type { Docente } from "../../types/docente";
import { getErrorMessage } from "../../utils/apiError";
import AgendaPublicaDialog from "../defesas/AgendaPublicaDialog";
import AgendamentoDialog from "../defesas/AgendamentoDialog";
import { chaveAvaliacao } from "../defesas/DefenseDetailDrawer";
import DefenseList from "../defesas/DefenseList";
import { useAgoraParede } from "../../hooks/useAgoraParede";
import { horarioPassou } from "../../utils/prazos";
import { Button, FilterBar, FilterField, Icon, PageHeader, Select, useNotice } from "../ui";

type Quando = "proximas" | "realizadas" | "todas";
const TODOS = "__todos__";
/** Lista vazia estável: o diálogo reinicia o formulário quando `trabalhos` muda. */
const SEM_TRABALHOS: ItemAcompanhamento[] = [];
const SEM_CURSOS: NonNullable<Docente["cursosAgenda"]> = [];


const VAZIO_AGENDA: Record<Quando, { titulo: string; texto: string }> = {
	proximas: { titulo: "Nenhuma próxima defesa", texto: "Não há defesas futuras agendadas no período selecionado." },
	realizadas: { titulo: "Nenhuma defesa realizada", texto: "Ainda não houve defesas no período selecionado." },
	todas: { titulo: "Nenhuma defesa", texto: "Não há defesas agendadas no período selecionado." },
};

const VAZIO: Record<Quando, { titulo: string; texto: string }> = {
	proximas: {
		titulo: "Nenhuma próxima defesa",
		texto: "Não há defesas futuras no período selecionado. Veja as realizadas ou todas as defesas.",
	},
	realizadas: { titulo: "Nenhuma defesa realizada", texto: "Ainda não houve defesas suas no período selecionado." },
	todas: { titulo: "Nenhuma defesa", texto: "Você não participa de defesas no período selecionado." },
};

/**
 * Agenda das defesas de que o docente participa ("Minhas defesas" do Início), nos perfis
 * Orientador e Banca: como orientador e como membro de banca, de qualquer curso e fase.
 *
 * Com `agendaGeral` (perfil Orientador, "Ver agenda completa"): todas as defesas dos cursos do
 * docente. As de outros orientadores abrem só para consulta (sem editar, sem notas); nas suas,
 * as ações são as mesmas de "Minhas defesas".
 */
export default function MinhasDefesas({ agendaGeral = false }: { agendaGeral?: boolean }) {
	const navigate = useNavigate();
	const notificar = useNotice();
	const voltar = useVoltar();
	const origem = useOrigem(agendaGeral ? "Agenda de defesas" : "Minhas defesas");
	const perfil = usePerfilAtual() ?? "orientador";
	const ehOrientador = perfil === "orientador";
	const { filtro, escolha, periodoEfetivo } = usePeriodo();
	const { docente, codigo } = useDocenteAtual();

	// Filtros na URL: voltar a esta tela ou recarregá-la os mantém.
	const [params, mudarFiltros] = useFiltrosUrl();
	const quando = (["realizadas", "todas"].includes(params.get("quando") ?? "") ? params.get("quando") : "proximas") as Quando;
	const fase = params.get("fase") ?? "";
	const papel = ehOrientador ? (params.get("papel") ?? "") : "";
	const orientador = agendaGeral ? (params.get("orientador") ?? "") : "";

	const [defesas, setDefesas] = useState<DefesaAgenda[]>([]);
	const [carregando, setCarregando] = useState(true);
	const [recarregar, setRecarregar] = useState(0);
	const [editar, setEditar] = useState<DefesaAgenda | null>(null);
	/** "Agendar defesa": orientandos do período sem defesa marcada (null = diálogo fechado). */
	const [agendar, setAgendar] = useState<ItemAcompanhamento[] | null>(null);
	const [abrindoAgendar, setAbrindoAgendar] = useState(false);
	const [compartilhar, setCompartilhar] = useState(false);
	/** Cursos do docente (orientador ou banca) para o link da agenda pública. */
	const cursosAgenda = docente?.cursosAgenda ?? SEM_CURSOS;

	/**
	 * Abre o agendamento com os orientandos do período (o escolhido ou, com "Todos", o atual) que
	 * ainda não têm defesa na fase, como no Início.
	 */
	const abrirAgendar = async () => {
		if (!codigo || !periodoEfetivo) return;
		const { ano, semestre } = periodoEfetivo;
		setAbrindoAgendar(true);
		try {
			const [acompanhamento, doPeriodo] = await Promise.all([
				acompanhamentoService.listarAcompanhamento({ ano: String(ano), semestre: String(semestre), codigo_docente: codigo, limite: 100 }),
				visaoGeralService.defesas({ ano, semestre, codigo_docente: codigo }),
			]);
			setAgendar(
				acompanhamento.itens.filter(
					(o) => o.orientador?.codigo === codigo && !doPeriodo.itens.some((d) => d.id_tcc === o.id_tcc && d.fase === o.fase),
				),
			);
		} catch (e) {
			notificar(getErrorMessage(e, "Erro ao carregar seus orientandos"), "error");
		} finally {
			setAbrindoAgendar(false);
		}
	};
	// Estável: o diálogo reinicia o formulário quando `orientadorFixo` muda.
	const orientadorFixo = useMemo(() => (codigo ? { codigo, nome: docente?.nome ?? undefined } : undefined), [codigo, docente?.nome]);
	const fecharDialogo = () => {
		setEditar(null);
		setAgendar(null);
	};

	useEffect(() => {
		if (!codigo || !escolha) return;
		let ativo = true;
		setCarregando(true);
		visaoGeralService
			// Histórico: o período é atribuído pela data da defesa; sem ano/semestre ("todos"), traz todas.
			.defesas({ ...filtro, codigo_docente: codigo }, { incluir_historico: true, agenda_geral: agendaGeral || undefined })
			.then((r) => ativo && setDefesas(r.itens))
			.catch((e) => {
				if (!ativo) return;
				setDefesas([]);
				notificar(getErrorMessage(e, "Erro ao carregar as defesas"), "error");
			})
			.finally(() => ativo && setCarregando(false));
		return () => {
			ativo = false;
		};
	}, [filtro, escolha, codigo, recarregar, notificar, agendaGeral]);

	// Orientadores presentes na agenda (filtro da agenda completa).
	const orientadores = useMemo(
		() =>
			[...new Set(defesas.map((d) => d.orientador).filter(Boolean))].sort((a, b) =>
				a.localeCompare(b, "pt", { sensitivity: "base" }),
			),
		[defesas],
	);

	const filtradas = useMemo(
		() =>
			defesas.filter(
				(d) =>
					(!fase || String(d.fase) === fase) &&
					(!orientador || d.orientador === orientador) &&
					(!papel || (papel === "nenhum" ? !d.papel_docente : d.papel_docente === papel)),
			),
		[defesas, fase, papel, orientador],
	);

	// A defesa passa a "realizada" assim que o horário dela passa (hora de Chapecó), como no Início.
	const agoraParede = useAgoraParede();
	const { proximas, realizadas } = useMemo(
		() => ({
			// A API ordena por data crescente: próximas da mais cedo à mais tarde, realizadas da mais recente.
			proximas: filtradas.filter((d) => !horarioPassou(d.data, d.hora, agoraParede)),
			realizadas: filtradas.filter((d) => horarioPassou(d.data, d.hora, agoraParede)).reverse(),
		}),
		[filtradas, agoraParede],
	);

	const visiveis = quando === "proximas" ? proximas : quando === "realizadas" ? realizadas : filtradas;
	const contagem = (n: number) => (carregando ? "—" : n);

	return (
		<>
			<PageHeader
				voltar={voltar}
				title={agendaGeral ? "Agenda de defesas" : "Minhas defesas"}
				description={
					agendaGeral
						? "Todas as defesas do curso. As de outros orientadores ficam disponíveis apenas para consulta."
						: ehOrientador
							? "Defesas de que você participa como orientador ou membro de banca."
							: "Defesas das bancas de que você participa."
				}
				action={
					ehOrientador && (
						<>
							{agendaGeral ? (
								<Button variant="secondary" icon="co_present" onClick={() => navigate("/orientador/defesas", { state: origem })}>
									Minhas defesas
								</Button>
							) : (
								<Button variant="secondary" icon="calendar_month" onClick={() => navigate("/orientador/defesas/agenda", { state: origem })}>
									Ver agenda completa
								</Button>
							)}
							<Button
								variant="secondary"
								icon="share"
								onClick={() => setCompartilhar(true)}
								disabled={cursosAgenda.length === 0}
								title={cursosAgenda.length === 0 ? "Você não está vinculado a nenhum curso" : undefined}
							>
								Agenda pública
							</Button>
							<Button icon="calendar_add_on" onClick={abrirAgendar} disabled={abrindoAgendar || !codigo || !periodoEfetivo}>
								Agendar defesa
							</Button>
						</>
					)
				}
			/>
			<Tabs className="segments" value={quando} onChange={(_, v: Quando) => mudarFiltros({ quando: v === "proximas" ? null : v })}>
				<Tab value="proximas" label={`Próximas · ${contagem(proximas.length)}`} />
				<Tab value="realizadas" label={`Realizadas · ${contagem(realizadas.length)}`} />
				<Tab value="todas" label={`Todas · ${contagem(filtradas.length)}`} />
			</Tabs>
			<FilterBar onClear={() => mudarFiltros({ fase: null, papel: null, orientador: null })}>
				<FilterField label="Fase">
					<Select value={fase || TODOS} onChange={(e) => mudarFiltros({ fase: e.target.value === TODOS ? null : e.target.value })}>
						<option value={TODOS}>Todas as fases</option>
						<option value="1">Projeto (TCC I)</option>
						<option value="2">TCC (TCC II)</option>
					</Select>
				</FilterField>
				{agendaGeral && (
					<FilterField label="Orientador">
						<Select
							value={orientador || TODOS}
							onChange={(e) => mudarFiltros({ orientador: e.target.value === TODOS ? null : e.target.value })}
						>
							<option value={TODOS}>Todos os orientadores</option>
							{orientadores.map((nome) => (
								<option key={nome} value={nome}>
									{nome}
								</option>
							))}
						</Select>
					</FilterField>
				)}
				{ehOrientador && (
					<FilterField label="Participação">
						<Select value={papel || TODOS} onChange={(e) => mudarFiltros({ papel: e.target.value === TODOS ? null : e.target.value })}>
							<option value={TODOS}>{agendaGeral ? "Todas as defesas" : "Orientador e avaliador"}</option>
							<option value="orientador">{agendaGeral ? "Sou orientador" : "Orientador"}</option>
							<option value="avaliador">{agendaGeral ? "Sou avaliador" : "Avaliador"}</option>
							{agendaGeral && <option value="nenhum">Não participo</option>}
						</Select>
					</FilterField>
				)}
			</FilterBar>

			<DefenseList
				defesas={visiveis}
				titulo={quando === "proximas" ? "Próximas defesas" : quando === "realizadas" ? "Defesas realizadas" : "Todas as defesas"}
				subtitulo={carregando ? "Carregando…" : `${visiveis.length} ${visiveis.length === 1 ? "defesa" : "defesas"}`}
				modoDocente
				carregando={carregando}
				vazio={(agendaGeral ? VAZIO_AGENDA : VAZIO)[quando]}
				restrito={(d) => agendaGeral && !d.papel_docente}
				extraDetalhe={(d) =>
					!d.papel_docente && (
						<section className="drawer-section">
							<div className="readonly-box">
								<Icon name="visibility" />
								<span>Defesa de outro orientador: disponível apenas para consulta.</span>
							</div>
						</section>
					)
				}
				acoesDetalhe={(d, fechar) =>
					!d.papel_docente ? (
						<Button variant="secondary" onClick={fechar}>
							Fechar
						</Button>
					) : d.papel_docente === "orientador" ? (
						<>
							<Button
								variant="secondary"
								icon="edit_calendar"
								onClick={() => {
									fechar();
									setEditar(d);
								}}
							>
								Editar
							</Button>
							<Button
								variant="secondary"
								icon="picture_as_pdf"
								onClick={() => abrirAta(d.id_tcc, d.fase, d.local).catch((e) => notificar(getErrorMessage(e, "Erro ao gerar a ata."), "error"))}
							>
								Gerar ata
							</Button>
						</>
					) : (
						<>
							<Button variant="secondary" onClick={fechar}>
								Fechar
							</Button>
							{/* Ramo do avaliador: só o orientador registra notas, então é sempre consulta. */}
							<Button
								icon="fact_check"
								onClick={() => navigate(`/${perfil}/avaliacoes`, { state: { ...origem, avaliar: chaveAvaliacao(d) } })}
							>
								Ver avaliação
							</Button>
						</>
					)
				}
			/>

			{ehOrientador && <AgendaPublicaDialog open={compartilhar} onClose={() => setCompartilhar(false)} cursos={cursosAgenda} />}

			{ehOrientador && (
				<AgendamentoDialog
					open={Boolean(editar) || agendar !== null}
					defesa={editar}
					trabalhos={agendar ?? SEM_TRABALHOS}
					orientadorFixo={orientadorFixo}
					onClose={fecharDialogo}
					onSalvo={() => {
						fecharDialogo();
						setRecarregar((x) => x + 1);
					}}
				/>
			)}
		</>
	);
}
