import { useEffect, useState } from "react";
import { filtroComoTexto, usePeriodo } from "../../contexts/PeriodoContext";
import { useDocenteAtual } from "../../hooks/useDocenteAtual";
import { useOrigem } from "../../hooks/useVoltar";
import acompanhamentoService from "../../services/acompanhamento-service";
import orientacaoService from "../../services/orientacao-service";
import type { ItemAcompanhamento } from "../../types/acompanhamento";
import { getErrorMessage } from "../../utils/apiError";
import { detalheAtrasos, textoAtrasos } from "../../utils/prazos";
import { opcoesEtapa } from "../../utils/etapas";
import { LIMITES_TEXTO } from "../../utils/limites-texto";
import AcaoDesistencia, { ChipDesistente, dataDesistencia } from "../orientacoes/AcaoDesistencia";
import {
	Button,
	DataTable,
	Input,
	ModalDialog,
	PageHeader,
	PhaseChip,
	Select,
	StatusChip,
	TableToolbar,
	Textarea,
	useNotice,
	type DataTableColumn,
	Realce,
} from "../ui";

const POR_PAGINA = 10;
const LIMITE_RESUMO = 1500;

interface Edicao {
	etapa: number;
	tema: string;
	titulo: string;
	resumo: string;
}

/** Orientandos do docente (imagens Meus_orientandos_orientador.png e meus_orientandos_editar.png). */
export default function MeusOrientandos() {
	const origem = useOrigem("Meus orientandos");
	const notificar = useNotice();
	const { filtro } = usePeriodo();
	const { ano, semestre, desde_ano, desde_semestre } = filtroComoTexto(filtro);
	const { codigo } = useDocenteAtual();

	const [busca, setBusca] = useState("");
	const [buscaAplicada, setBuscaAplicada] = useState("");
	const [pagina, setPagina] = useState(1);
	const [resposta, setResposta] = useState<{ total: number; itens: ItemAcompanhamento[] }>({ total: 0, itens: [] });
	const [carregando, setCarregando] = useState(true);
	const [recarregar, setRecarregar] = useState(0);

	const [aberto, setAberto] = useState<ItemAcompanhamento | null>(null);
	const [edicao, setEdicao] = useState<Edicao | null>(null);
	const [salvando, setSalvando] = useState(false);

	useEffect(() => {
		const t = setTimeout(() => setBuscaAplicada(busca), 350);
		return () => clearTimeout(t);
	}, [busca]);
	useEffect(() => setPagina(1), [buscaAplicada, ano, semestre]);

	useEffect(() => {
		if (!codigo) return;
		let ativo = true;
		setCarregando(true);
		acompanhamentoService
			.listarAcompanhamento({ q: buscaAplicada, ano, semestre, desde_ano, desde_semestre, codigo_docente: codigo, pagina, limite: POR_PAGINA })
			.then((r) => ativo && setResposta({ total: r.total, itens: r.itens }))
			.catch((e) => ativo && notificar(getErrorMessage(e, "Erro ao carregar orientandos"), "error"))
			.finally(() => ativo && setCarregando(false));
		return () => {
			ativo = false;
		};
	}, [codigo, buscaAplicada, ano, semestre, desde_ano, desde_semestre, pagina, recarregar, notificar]);

	const abrir = (item: ItemAcompanhamento) => {
		setAberto(item);
		setEdicao(null);
	};

	const iniciarEdicao = () =>
		aberto &&
		setEdicao({ etapa: aberto.etapa, tema: aberto.tema ?? "", titulo: aberto.titulo ?? "", resumo: aberto.resumo ?? "" });

	const salvar = async () => {
		if (!aberto || !edicao) return;
		setSalvando(true);
		try {
			await orientacaoService.atualizarTrabalhoConclusao(aberto.id_tcc, edicao);
			notificar("Orientação salva.");
			setAberto(null);
			setEdicao(null);
			setRecarregar((x) => x + 1);
		} catch (e) {
			notificar(getErrorMessage(e, "Não foi possível salvar a orientação."), "error");
		} finally {
			setSalvando(false);
		}
	};

	const colunas: DataTableColumn<ItemAcompanhamento>[] = [
		{
			key: "discente",
			header: "Discente",
			render: (i) => (
				<>
					<strong>
						<Realce texto={i.nome} busca={buscaAplicada} />
					</strong>
					<small className="cell-subtitle mono">
						<Realce texto={i.matricula} busca={buscaAplicada} />
					</small>
				</>
			),
		},
		{ key: "fase", header: "Fase", render: (i) => <PhaseChip fase={i.fase} /> },
		{
			key: "etapa",
			header: "Etapa",
			render: (i) => (
				<div className="progress-cell">
					<div className="mini-progress">
						<i style={{ width: `${i.progresso}%` }} />
					</div>
					<span>{i.etapa_label}</span>
				</div>
			),
		},
		{ key: "periodo", header: "Período", render: (i) => i.periodo },
		{
			key: "pendencia",
			header: "Pendência",
			render: (i) =>
				i.desistente ? (
					<ChipDesistente desistenteEm={i.desistente_em} motivo={i.motivo_desistencia} />
				) : i.pendencias.length || i.atrasos?.length ? (
					<div className="chips-coluna">
						{i.atrasos?.length ? (
							<span title={detalheAtrasos(i.atrasos)}>
								<StatusChip type="danger">{textoAtrasos(i.atrasos)}</StatusChip>
							</span>
						) : null}
						{i.pendencias.length > 0 && (
							<StatusChip type="warning">{i.pendencias.map((p) => p.descricao).join(" · ")}</StatusChip>
						)}
					</div>
				) : (
					<StatusChip type="success">Em dia</StatusChip>
				),
		},
		{
			key: "acao",
			header: "Ação",
			render: (i) => (
				<div style={{ display: "flex", gap: 4 }}>
					<Button variant="tertiary" className="compact" onClick={() => abrir(i)}>
						Ver orientação
					</Button>
					{/* Jornada do TCC como o discente a vê (somente leitura). */}
					<Button variant="tertiary" className="compact" to={`/orientador/orientandos/tcc/${i.id_tcc}`} state={origem}>
						Ver jornada
					</Button>
				</div>
			),
		},
	];

	return (
		<>
			<PageHeader title="Meus orientandos" description="Acompanhe os trabalhos sob sua orientação no período selecionado." />
			<TableToolbar search={busca} onSearchChange={setBusca} searchPlaceholder="Buscar por nome ou matrícula" />
			<DataTable
				columns={colunas}
				rows={resposta.itens}
				getRowKey={(i) => i.id_tcc}
				total={resposta.total}
				page={pagina}
				pageSize={POR_PAGINA}
				onPageChange={setPagina}
				loading={carregando}
				onClearFilters={() => setBusca("")}
				cartoesNoCelular={["discente", "fase", "etapa", "pendencia", "acao"]}
			/>

			<ModalDialog
				open={Boolean(aberto)}
				onClose={() => setAberto(null)}
				icon={edicao ? "edit_note" : "school"}
				title={edicao ? "Editar orientação" : (aberto?.nome ?? "")}
				description={
					aberto &&
					(edicao ? (
						<>
							{aberto.nome} · <PhaseChip fase={aberto.fase} />
						</>
					) : (
						`${aberto.matricula} · ${aberto.periodo}`
					))
				}
				actions={
					edicao ? (
						<>
							<Button variant="secondary" onClick={() => setEdicao(null)} disabled={salvando}>
								Voltar
							</Button>
							<Button icon="save" onClick={salvar} disabled={salvando}>
								Salvar orientação
							</Button>
						</>
					) : (
						<>
							{/* Só o orientador principal marca a desistência (a API recusa o coorientador). */}
							{aberto && !aberto.aprovado && aberto.orientador?.codigo === codigo && (
								<AcaoDesistencia
									idTcc={aberto.id_tcc}
									nome={aberto.nome}
									desistente={Boolean(aberto.desistente)}
									onAlterado={() => {
										setAberto(null);
										setRecarregar((x) => x + 1);
									}}
								/>
							)}
							<Button variant="secondary" onClick={() => setAberto(null)}>
								Fechar
							</Button>
							<Button icon="edit" onClick={iniciarEdicao}>
								Editar orientação
							</Button>
						</>
					)
				}
			>
				{aberto && !edicao && (
					<>
						{aberto.desistente && (
							// O chip é um <div>: não pode ficar dentro de <p>.
							<div className="desistencia-resumo">
								<StatusChip type="neutral">Desistente</StatusChip>
								<span>
									desde {dataDesistencia(aberto.desistente_em)}
									{aberto.motivo_desistencia ? ` · ${aberto.motivo_desistencia}` : ""}
								</span>
							</div>
						)}
						<div className="orientation-dialog-data">
							<div>
								<span>Fase</span>
								<PhaseChip fase={aberto.fase} />
							</div>
							<div>
								<span>Etapa atual</span>
								<strong>{aberto.etapa_label}</strong>
							</div>
							<div>
								<span>Progresso</span>
								<strong>{aberto.progresso}%</strong>
							</div>
						</div>
						<div className="orientation-content-preview">
							<div>
								<span>Tema</span>
								<strong>{aberto.tema || "—"}</strong>
							</div>
							<div>
								<span>Título</span>
								<strong>{aberto.titulo || "—"}</strong>
							</div>
							<div>
								<span>Resumo</span>
								<p>{aberto.resumo || "—"}</p>
							</div>
						</div>
					</>
				)}
				{aberto && edicao && (
					<div className="form-stack">
						<label>
							<span>Etapa</span>
							<Select value={String(edicao.etapa)} onChange={(e) => setEdicao({ ...edicao, etapa: Number(e.target.value) })}>
								{opcoesEtapa(aberto.fase).map((o) => (
									<option key={o.valor} value={String(o.valor)}>
										{o.rotulo}
									</option>
								))}
							</Select>
						</label>
						<label>
							<span>Tema</span>
							<Input value={edicao.tema} onChange={(e) => setEdicao({ ...edicao, tema: e.target.value })} maxLength={LIMITES_TEXTO.tema} />
						</label>
						<label>
							<span>Título</span>
							<Input value={edicao.titulo} onChange={(e) => setEdicao({ ...edicao, titulo: e.target.value })} maxLength={LIMITES_TEXTO.titulo} />
						</label>
						<label>
							<span>Resumo</span>
							<Textarea
								rows={6}
								value={edicao.resumo}
								onChange={(e) => setEdicao({ ...edicao, resumo: e.target.value.slice(0, LIMITE_RESUMO) })}
							/>
							<small>
								{edicao.resumo.length} / {LIMITE_RESUMO.toLocaleString("pt-BR")}
							</small>
						</label>
					</div>
				)}
			</ModalDialog>
		</>
	);
}
