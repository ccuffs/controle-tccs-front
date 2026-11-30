import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { Tab, Tabs } from "@mui/material";
import { usePeriodo } from "../../contexts/PeriodoContext";
import { useDocenteAtual } from "../../hooks/useDocenteAtual";
import { useFiltrosUrl } from "../../hooks/useFiltrosUrl";
import { usePerfilAtual } from "../../hooks/usePerfilAtual";
import { useOrigem, useVoltar } from "../../hooks/useVoltar";
import { abrirAta } from "../../services/defesas-acoes";
import visaoGeralService from "../../services/visao-geral-service";
import type { DefesaAgenda } from "../../types/dashboard";
import { getErrorMessage } from "../../utils/apiError";
import AgendamentoDialog from "../defesas/AgendamentoDialog";
import DefenseList from "../defesas/DefenseList";
import { Button, FilterBar, FilterField, PageHeader, Select, useNotice } from "../ui";

type Quando = "proximas" | "realizadas" | "todas";
const TODOS = "__todos__";

/** Data/hora da defesa (horário local gravado como UTC) → instante local equivalente. */
const instante = (d: DefesaAgenda) => new Date(`${d.data}T${d.hora}:00`).getTime();
/** Mesma tolerância do Início: a defesa em andamento (até 2 horas) ainda conta como próxima. */
const TOLERANCIA = 2 * 60 * 60 * 1000;

const VAZIO: Record<Quando, { titulo: string; texto: string }> = {
	proximas: {
		titulo: "Nenhuma próxima defesa",
		texto: "Não há defesas futuras no período selecionado. Veja as realizadas ou todas as defesas.",
	},
	realizadas: { titulo: "Nenhuma defesa realizada", texto: "Ainda não houve defesas suas no período selecionado." },
	todas: { titulo: "Nenhuma defesa", texto: "Você não participa de defesas no período selecionado." },
};

/**
 * Agenda das defesas de que o docente participa ("Ver agenda completa" do Início), nos perfis
 * Orientador e Banca: como orientador e como membro de banca, de qualquer curso e fase.
 */
export default function MinhasDefesas() {
	const navigate = useNavigate();
	const notificar = useNotice();
	const voltar = useVoltar();
	const origem = useOrigem("Minhas defesas");
	const perfil = usePerfilAtual() ?? "orientador";
	const ehOrientador = perfil === "orientador";
	const { filtro, escolha } = usePeriodo();
	const { docente, codigo } = useDocenteAtual();

	// Filtros na URL: voltar a esta tela ou recarregá-la os mantém.
	const [params, mudarFiltros] = useFiltrosUrl();
	const quando = (["realizadas", "todas"].includes(params.get("quando") ?? "") ? params.get("quando") : "proximas") as Quando;
	const fase = params.get("fase") ?? "";
	const papel = ehOrientador ? (params.get("papel") ?? "") : "";

	const [defesas, setDefesas] = useState<DefesaAgenda[]>([]);
	const [carregando, setCarregando] = useState(true);
	const [recarregar, setRecarregar] = useState(0);
	const [editar, setEditar] = useState<DefesaAgenda | null>(null);

	useEffect(() => {
		if (!codigo || !escolha) return;
		let ativo = true;
		setCarregando(true);
		visaoGeralService
			// Histórico: o período é atribuído pela data da defesa; sem ano/semestre ("todos"), traz todas.
			.defesas({ ...filtro, codigo_docente: codigo }, { incluir_historico: true })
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
	}, [filtro, escolha, codigo, recarregar, notificar]);

	const filtradas = useMemo(
		() =>
			defesas.filter(
				(d) => (!fase || String(d.fase) === fase) && (!papel || d.papel_docente === papel),
			),
		[defesas, fase, papel],
	);

	const { proximas, realizadas } = useMemo(() => {
		const limite = Date.now() - TOLERANCIA;
		return {
			// A API ordena por data crescente: próximas da mais cedo à mais tarde, realizadas da mais recente.
			proximas: filtradas.filter((d) => instante(d) >= limite),
			realizadas: filtradas.filter((d) => instante(d) < limite).reverse(),
		};
	}, [filtradas]);

	const visiveis = quando === "proximas" ? proximas : quando === "realizadas" ? realizadas : filtradas;
	const contagem = (n: number) => (carregando ? "—" : n);

	return (
		<>
			<PageHeader
				voltar={voltar}
				title="Minhas defesas"
				description={
					ehOrientador
						? "Defesas de que você participa como orientador ou membro de banca."
						: "Defesas das bancas de que você participa."
				}
			/>
			<Tabs className="segments" value={quando} onChange={(_, v: Quando) => mudarFiltros({ quando: v === "proximas" ? null : v })}>
				<Tab value="proximas" label={`Próximas · ${contagem(proximas.length)}`} />
				<Tab value="realizadas" label={`Realizadas · ${contagem(realizadas.length)}`} />
				<Tab value="todas" label={`Todas · ${contagem(filtradas.length)}`} />
			</Tabs>
			<FilterBar onClear={() => mudarFiltros({ fase: null, papel: null })}>
				<FilterField label="Fase">
					<Select value={fase || TODOS} onChange={(e) => mudarFiltros({ fase: e.target.value === TODOS ? null : e.target.value })}>
						<option value={TODOS}>Todas as fases</option>
						<option value="1">Projeto (TCC I)</option>
						<option value="2">TCC (TCC II)</option>
					</Select>
				</FilterField>
				{ehOrientador && (
					<FilterField label="Participação">
						<Select value={papel || TODOS} onChange={(e) => mudarFiltros({ papel: e.target.value === TODOS ? null : e.target.value })}>
							<option value={TODOS}>Orientador e avaliador</option>
							<option value="orientador">Orientador</option>
							<option value="avaliador">Avaliador</option>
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
				vazio={VAZIO[quando]}
				acoesDetalhe={(d, fechar) =>
					d.papel_docente === "orientador" ? (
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
							<Button icon="fact_check" onClick={() => navigate(`/${perfil}/avaliacoes`, { state: origem })}>
								{ehOrientador ? "Registrar avaliação" : "Ver avaliação"}
							</Button>
						</>
					)
				}
			/>

			{ehOrientador && (
				<AgendamentoDialog
					open={Boolean(editar)}
					defesa={editar}
					trabalhos={[]}
					orientadorFixo={codigo ? { codigo, nome: docente?.nome ?? undefined } : undefined}
					onClose={() => setEditar(null)}
					onSalvo={() => {
						setEditar(null);
						setRecarregar((x) => x + 1);
					}}
				/>
			)}
		</>
	);
}
