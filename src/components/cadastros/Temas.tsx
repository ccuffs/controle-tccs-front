import { useEffect, useMemo, useState } from "react";
import { nomeCurso, useCursosCoordenacao } from "../../hooks/useCursosCoordenacao";
import { contemBusca, useListaLocal } from "../../hooks/useListaLocal";
import { useModoExibicao } from "../../hooks/useModoExibicao";
import { rotuloPeriodo, usePeriodo, usePeriodoUnico } from "../../contexts/PeriodoContext";
import temasTccService, { type VagasDetalhadas } from "../../services/temas-tcc-service";
import type { OrientadorCurso } from "../../types/curso";
import type { AreaTcc, TemaTcc } from "../../types/tema-tcc";
import { getErrorMessage } from "../../utils/apiError";
import { campoVagas, lerVagasOpcional, origemVagas, textoVagas as textoVagasTema, vagasDoTema } from "../../utils/vagas";
import {
	AdvancedFilters,
	Avatar,
	Button,
	ConfirmDialog,
	DataTable,
	FilterField,
	GroupedTable,
	Input,
	PageHeader,
	Realce,
	RowActions,
	SegmentedControl,
	Select,
	SideDrawer,
	StatusChip,
	TableToolbar,
	Textarea,
	useNotice,
	type DataTableColumn,
	type GroupedTableColumn,
	type GroupedTableGroup,
} from "../ui";

const NOVA_AREA = "__nova__";

const MODOS = ["agrupado", "lista"] as const;
const DOCENTES_POR_PAGINA = 8;

interface DadosDocente {
	nome: string;
	/** Vagas gerais do docente no curso e período (áreas e temas podem ter limite próprio). */
	vagasOferta: number;
	vagasOcupadas: number;
	/** Temas do docente no curso (sem filtros), para a legenda das vagas. */
	totalTemas: number;
}

type GrupoDocente = GroupedTableGroup<TemaTcc, DadosDocente, string>;

const plural = (n: number, singular: string, varios: string) => `${n} ${n === 1 ? singular : varios}`;
const comparar = (a: string, b: string) => a.localeCompare(b, "pt-BR");

/** Agrupa os temas (já filtrados) por docente e, dentro dele, por área; tudo em ordem alfabética. */
function agruparPorDocente(filtrados: TemaTcc[], todos: TemaTcc[]): GrupoDocente[] {
	const docentes = new Map<string, Map<number, TemaTcc[]>>();
	for (const tema of filtrados) {
		const areas = docentes.get(tema.codigo_docente) ?? new Map<number, TemaTcc[]>();
		docentes.set(tema.codigo_docente, areas);
		areas.set(tema.id_area_tcc, [...(areas.get(tema.id_area_tcc) ?? []), tema]);
	}
	return [...docentes].map(([codigo, areas]): GrupoDocente => {
		const primeiro = [...areas.values()][0]![0]!;
		return {
			key: codigo,
			data: {
				nome: primeiro.docente?.nome ?? codigo,
				vagasOferta: primeiro.vagasOferta ?? 0,
				vagasOcupadas: primeiro.vagasOcupadas ?? 0,
				totalTemas: todos.filter((t) => t.codigo_docente === codigo).length,
			},
			subgroups: [...areas]
				.map(([id, lista]) => ({
					key: id,
					data: lista[0]?.areaTcc?.descricao ?? "—",
					rows: [...lista].sort((a, b) => comparar(a.descricao, b.descricao)),
				}))
				.sort((a, b) => comparar(a.data, b.data)),
		};
	}).sort((a, b) => comparar(a.data.nome, b.data.nome));
}

interface Formulario {
	id: number | null;
	docente: string;
	area: string;
	novaArea: string;
	descricao: string;
	ativo: boolean;
	vagas: string;
	vagasOriginais: number;
	/** Limites próprios da área e do tema no período ("" = segue o nível de cima). */
	vagasArea: string;
	vagasAreaOriginal: string;
	vagasTema: string;
	vagasTemaOriginal: string;
}

/** Temas de TCC por docente e curso (imagem temas_coordenador.png). */
/** Dica das vagas: o número cadastrado já é o que resta (cada aceite diminui 1). */
const TITULO_VAGAS = "Orientandos no período e vagas restantes do docente (cada convite aceito diminui 1; com 0, atende por demanda)";

/** "2 ocupadas · 3 vagas restantes" ou "2 ocupadas · por demanda". */
function textoVagas(ocupadas: number, restantes: number): string {
	const base = `${ocupadas} ${ocupadas === 1 ? "ocupada" : "ocupadas"}`;
	return restantes > 0 ? `${base} · ${restantes} ${restantes === 1 ? "vaga restante" : "vagas restantes"}` : `${base} · por demanda`;
}

export default function Temas() {
	const notificar = useNotice();
	const { cursos, padrao } = useCursosCoordenacao();
	const { periodoEfetivo } = usePeriodo();
	usePeriodoUnico();

	const [curso, setCurso] = useState<string | null>(null);
	const [busca, setBusca] = useState("");
	const [filtrosAbertos, setFiltrosAbertos] = useState(false);
	const [status, setStatus] = useState<"todos" | "ativos" | "inativos">("todos");
	const [modo, alterarModo] = useModoExibicao("temas_modo", "agrupado", MODOS);

	const [temas, setTemas] = useState<TemaTcc[]>([]);
	const [orientadores, setOrientadores] = useState<OrientadorCurso[]>([]);
	const [areas, setAreas] = useState<AreaTcc[]>([]);
	const [carregando, setCarregando] = useState(true);
	const [recarregar, setRecarregar] = useState(0);

	const [form, setForm] = useState<Formulario | null>(null);
	const [salvando, setSalvando] = useState(false);
	const [remover, setRemover] = useState<TemaTcc | null>(null);

	// Temas são sempre de um curso: sem curso escolhido, usa o único/primeiro disponível.
	const cursoEfetivo = curso || padrao || (cursos[0] ? String(cursos[0].id) : "");

	useEffect(() => {
		if (!cursoEfetivo) return;
		let ativo = true;
		setCarregando(true);
		Promise.all([
			temasTccService.getTemasPorCurso(Number(cursoEfetivo), periodoEfetivo),
			temasTccService.getDocentesOrientadoresPorCurso(Number(cursoEfetivo)),
		])
			.then(([listaTemas, listaOrientadores]) => {
				if (!ativo) return;
				setTemas(listaTemas);
				setOrientadores(listaOrientadores);
			})
			.catch((e) => ativo && notificar(getErrorMessage(e, "Erro ao carregar temas"), "error"))
			.finally(() => ativo && setCarregando(false));
		return () => {
			ativo = false;
		};
	}, [cursoEfetivo, periodoEfetivo?.ano, periodoEfetivo?.semestre, recarregar, notificar]); // eslint-disable-line react-hooks/exhaustive-deps

	// Áreas pertencem ao docente escolhido no formulário.
	const docenteForm = form?.docente ?? "";
	useEffect(() => {
		if (!docenteForm) {
			setAreas([]);
			return;
		}
		let ativo = true;
		temasTccService
			.getAreasTccPorDocente(docenteForm)
			.then((lista) => ativo && setAreas(lista))
			.catch(() => ativo && setAreas([]));
		return () => {
			ativo = false;
		};
	}, [docenteForm]);

	const { filtrados, visiveis, pagina, setPagina, porPagina } = useListaLocal(
		temas,
		(t) =>
			contemBusca(busca, t.descricao, t.areaTcc?.descricao, t.docente?.nome) &&
			(status === "todos" || (status === "ativos" ? t.ativo : !t.ativo)),
		[busca, status, temas],
	);

	// Modo agrupado: os mesmos temas filtrados (a busca pelo nome do docente ou da área já traz
	// todos os temas do grupo), paginados por docente.
	const grupos = useMemo(() => agruparPorDocente(filtrados, temas), [filtrados, temas]);
	const {
		visiveis: gruposVisiveis,
		pagina: paginaGrupos,
		setPagina: setPaginaGrupos,
	} = useListaLocal(grupos, () => true, [grupos], DOCENTES_POR_PAGINA);

	const limparFiltros = () => {
		setBusca("");
		setStatus("todos");
	};

	const vagasDoDocente = (codigo: string) => temas.find((t) => t.codigo_docente === codigo)?.vagasOferta ?? 0;
	const vagasDaArea = (idArea: string) => campoVagas(temas.find((t) => String(t.id_area_tcc) === idArea)?.vagasArea);

	const abrirNovo = () => {
		// Sem docente pré-selecionado: as vagas aparecem quando o docente for escolhido.
		setForm({
			id: null,
			docente: "",
			area: "",
			novaArea: "",
			descricao: "",
			ativo: true,
			vagas: "0",
			vagasOriginais: 0,
			vagasArea: "",
			vagasAreaOriginal: "",
			vagasTema: "",
			vagasTemaOriginal: "",
		});
	};

	const abrirEdicao = (t: TemaTcc) =>
		setForm({
			id: t.id,
			docente: t.codigo_docente,
			area: String(t.id_area_tcc),
			novaArea: "",
			descricao: t.descricao,
			ativo: t.ativo,
			vagas: String(t.vagasOferta ?? 0),
			vagasOriginais: t.vagasOferta ?? 0,
			vagasArea: campoVagas(t.vagasArea),
			vagasAreaOriginal: campoVagas(t.vagasArea),
			vagasTema: campoVagas(t.vagasTema),
			vagasTemaOriginal: campoVagas(t.vagasTema),
		});

	const alterar = <K extends keyof Formulario>(campo: K, valor: Formulario[K]) =>
		setForm((atual) => {
			if (!atual) return atual;
			const novo = { ...atual, [campo]: valor };
			if (campo === "docente") {
				const vagas = vagasDoDocente(String(valor));
				Object.assign(novo, { area: "", vagas: String(vagas), vagasOriginais: vagas, vagasArea: "", vagasAreaOriginal: "" });
			}
			if (campo === "area") {
				const daArea = valor === NOVA_AREA ? "" : vagasDaArea(String(valor));
				Object.assign(novo, { vagasArea: daArea, vagasAreaOriginal: daArea });
			}
			return novo;
		});

	const salvar = async () => {
		if (!form) return;
		const criandoArea = form.area === NOVA_AREA;
		if (!form.docente || !form.descricao.trim() || (!form.area && !criandoArea) || (criandoArea && !form.novaArea.trim())) {
			notificar("Preencha docente, área e descrição.", "error");
			return;
		}
		const vagas = Number(form.vagas);
		const vagasArea = lerVagasOpcional(form.vagasArea);
		const vagasTema = lerVagasOpcional(form.vagasTema);
		if (!Number.isInteger(vagas) || vagas < 0 || vagasArea === undefined || vagasTema === undefined) {
			notificar("Informe números de vagas válidos (inteiros, 0 ou mais; área e tema podem ficar vazios).", "error");
			return;
		}
		setSalvando(true);
		try {
			const idArea = criandoArea
				? await temasTccService.criarAreaERetornarId(form.novaArea.trim(), form.docente)
				: Number(form.area);
			const dados = { descricao: form.descricao.trim(), id_area_tcc: idArea, codigo_docente: form.docente, ativo: form.ativo };
			let idTema = form.id;
			if (form.id) await temasTccService.editarTemaCompleto(form.id, dados);
			else idTema = (await temasTccService.criarTemaCompleto(dados))?.id ?? null;
			// Só o que mudou: geral do docente, limite da área e limite do tema (vazio apaga o limite).
			const mudancas: VagasDetalhadas = {};
			if (vagas !== form.vagasOriginais) mudancas.vagas = vagas;
			if (form.vagasArea.trim() !== form.vagasAreaOriginal) mudancas.areas = [{ id_area_tcc: idArea, vagas: vagasArea }];
			if (idTema && form.vagasTema.trim() !== form.vagasTemaOriginal) mudancas.temas = [{ id_tema_tcc: idTema, vagas: vagasTema }];
			if (Object.keys(mudancas).length > 0) {
				await temasTccService.atualizarVagasOferta(form.docente, Number(cursoEfetivo), mudancas, periodoEfetivo);
			}
			notificar(form.id ? "Tema atualizado." : "Tema criado.");
			setForm(null);
			setRecarregar((x) => x + 1);
		} catch (e) {
			notificar(getErrorMessage(e, "Não foi possível salvar o tema."), "error");
		} finally {
			setSalvando(false);
		}
	};

	const confirmarRemocao = async () => {
		if (!remover) return;
		setSalvando(true);
		try {
			await temasTccService.deletarTemaTcc(remover.id);
			notificar("Tema removido.");
			setRemover(null);
			setRecarregar((x) => x + 1);
		} catch (e) {
			notificar(getErrorMessage(e, "Não foi possível remover o tema."), "error");
		} finally {
			setSalvando(false);
		}
	};

	// Enquanto as áreas do docente carregam, mantém a área atual do tema como opção.
	const areaAtual = temas.find((t) => String(t.id_area_tcc) === form?.area)?.areaTcc;
	const opcoesArea = areaAtual && !areas.some((a) => a.id === areaAtual.id) ? [areaAtual, ...areas] : areas;

	const colunas: DataTableColumn<TemaTcc>[] = [
		{
			key: "docente",
			header: "Docente",
			render: (t) => (
				<strong>
					<Realce texto={t.docente?.nome ?? t.codigo_docente} busca={busca} />
				</strong>
			),
		},
		{ key: "area", header: "Área do TCC", render: (t) => (
				<StatusChip type="info">
					<Realce texto={t.areaTcc?.descricao ?? "—"} busca={busca} />
				</StatusChip>
			),
		},
		{ key: "descricao", header: "Descrição", className: "description-cell", render: (t) => <Realce texto={t.descricao} busca={busca} /> },
		{
			key: "status",
			header: "Status",
			render: (t) => <StatusChip type={t.ativo ? "success" : "neutral"}>{t.ativo ? "Ativo" : "Inativo"}</StatusChip>,
		},
		{
			key: "vagas",
			header: "Vagas",
			render: (t) => (
				<>
					<strong title={TITULO_VAGAS}>{textoVagasTema(vagasDoTema(t))}</strong>
					<span className="vagas-origem">
						{origemVagas(t)} · {textoVagas(t.vagasOcupadas ?? 0, t.vagasOferta ?? 0)}
					</span>
				</>
			),
		},
		{
			key: "acoes",
			header: "Ações",
			srOnlyHeader: true,
			render: (t) => <RowActions label="Ações do tema" onEdit={() => abrirEdicao(t)} onRemove={() => setRemover(t)} />,
		},
	];

	const colunasAgrupadas: GroupedTableColumn<TemaTcc, DadosDocente, string>[] = [
		{
			key: "docente",
			header: "Docente",
			level: "group",
			width: 210,
			render: (g) => {
				const temasVisiveis = g.subgroups.reduce((n, s) => n + s.rows.length, 0);
				return (
					<div className="grupo-docente">
						<Avatar nome={g.data.nome} size="small" />
						<div>
							<strong>
								<Realce texto={g.data.nome} busca={busca} />
							</strong>
							<span className="grupo-resumo">
								{plural(g.subgroups.length, "área", "áreas")} · {plural(temasVisiveis, "tema", "temas")}
							</span>
						</div>
					</div>
				);
			},
		},
		{
			key: "area",
			header: "Área do TCC",
			level: "subgroup",
			width: 190,
			render: (s) => (
				<div className="grupo-area">
					<StatusChip type="info">
						<Realce texto={s.data} busca={busca} />
					</StatusChip>
					{(s.rows.length > 1 || s.rows[0]?.vagasArea != null) && (
						<span className="grupo-resumo">
							{s.rows.length > 1 && plural(s.rows.length, "tema", "temas")}
							{s.rows.length > 1 && s.rows[0]?.vagasArea != null && " · "}
							{s.rows[0]?.vagasArea != null && `área: ${textoVagasTema(s.rows[0].vagasArea)}`}
						</span>
					)}
				</div>
			),
		},
		{
			key: "descricao",
			header: "Descrição",
			level: "row",
			className: "description-cell",
			render: (t) => <Realce texto={t.descricao} busca={busca} />,
		},
		{
			key: "vagasTema",
			header: "Vagas",
			level: "row",
			width: 100,
			render: (t) => (
				<>
					{textoVagasTema(vagasDoTema(t))}
					<span className="vagas-origem">{origemVagas(t)}</span>
				</>
			),
		},
		{
			key: "status",
			header: "Status",
			level: "row",
			width: 90,
			render: (t) => <StatusChip type={t.ativo ? "success" : "neutral"}>{t.ativo ? "Ativo" : "Inativo"}</StatusChip>,
		},
		{
			key: "vagas",
			header: "Vagas do docente",
			level: "group",
			width: 170,
			render: (g) => {
				// As vagas cadastradas já são as restantes; com 0, o docente atende por demanda.
				const { vagasOcupadas: ocupadas, vagasOferta: restantes, totalTemas } = g.data;
				const largura = restantes > 0 ? Math.min(100, (ocupadas / (ocupadas + restantes)) * 100) : 0;
				return (
					<div className="vagas-docente" title={TITULO_VAGAS}>
						<strong>{`${ocupadas} ${ocupadas === 1 ? "ocupada" : "ocupadas"}`}</strong>
						{restantes > 0 && (
							<div className="mini-progress" aria-hidden="true">
								<i style={{ width: `${largura}%` }} />
							</div>
						)}
						<span>
							{restantes > 0 ? `${restantes} ${restantes === 1 ? "vaga restante" : "vagas restantes"}` : "por demanda"}
							{totalTemas > 1 && <span className="vagas-compartilhadas"> · total do docente</span>}
						</span>
					</div>
				);
			},
		},
		{
			key: "acoes",
			header: "Ações",
			level: "row",
			actions: true,
			width: 56,
			render: (t) => <RowActions label="Ações do tema" onEdit={() => abrirEdicao(t)} onRemove={() => setRemover(t)} />,
		},
	];

	const totalTemasFiltrados = filtrados.length;

	return (
		<>
			<PageHeader
				title="Temas"
				description="Ofertas de temas por docente e curso."
				action={
					<Button icon="add" onClick={abrirNovo} disabled={orientadores.length === 0}>
						Novo tema
					</Button>
				}
			/>
			<TableToolbar
				search={busca}
				onSearchChange={setBusca}
				searchPlaceholder="Buscar por área, descrição ou docente"
				filterCount={status === "todos" ? 0 : 1}
				filtersOpen={filtrosAbertos}
				onToggleFilters={() => setFiltrosAbertos((x) => !x)}
			>
				<Select value={cursoEfetivo} onChange={(e) => setCurso(e.target.value)} aria-label="Filtrar por curso">
					{cursos.map((c) => (
						<option key={c.id} value={String(c.id)}>
							{nomeCurso(c)}
						</option>
					))}
				</Select>
				<SegmentedControl
					label="Modo de exibição"
					value={modo}
					onChange={alterarModo}
					options={[
						{ value: "agrupado", label: "Agrupado por docente", icon: "account_tree" },
						{ value: "lista", label: "Lista", icon: "view_list" },
					]}
				/>
			</TableToolbar>
			{filtrosAbertos && (
				<AdvancedFilters resultCount={filtrados.length} onClear={limparFiltros}>
					<FilterField label="Status">
						<Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
							<option value="todos">Todos</option>
							<option value="ativos">Ativos</option>
							<option value="inativos">Inativos</option>
						</Select>
					</FilterField>
				</AdvancedFilters>
			)}
			{modo === "agrupado" ? (
				<GroupedTable
					columns={colunasAgrupadas}
					groups={gruposVisiveis}
					getRowKey={(t) => t.id}
					totalGroups={grupos.length}
					page={paginaGrupos}
					pageSize={DOCENTES_POR_PAGINA}
					onPageChange={setPaginaGrupos}
					summary={`${plural(grupos.length, "docente", "docentes")} · ${plural(totalTemasFiltrados, "tema", "temas")}`}
					loading={carregando}
					onClearFilters={limparFiltros}
				/>
			) : (
				<DataTable
					columns={colunas}
					rows={visiveis}
					getRowKey={(t) => t.id}
					total={filtrados.length}
					page={pagina}
					pageSize={porPagina}
					onPageChange={setPagina}
					loading={carregando}
					onClearFilters={limparFiltros}
				/>
			)}

			<SideDrawer
				open={Boolean(form)}
				onClose={() => setForm(null)}
				eyebrow="CADASTRO"
				title={form?.id ? "Editar tema" : "Novo tema"}
				footer={
					<>
						<Button variant="secondary" onClick={() => setForm(null)} disabled={salvando}>
							Cancelar
						</Button>
						<Button
							onClick={salvar}
							disabled={salvando || (form?.area === NOVA_AREA && !form.novaArea.trim())}
						>
							{form?.id ? "Salvar alterações" : "Criar tema"}
						</Button>
					</>
				}
			>
				{form && (
					<section className="drawer-section">
						<h3>Informações do tema</h3>
						<div className="form-stack">
							<label>
								<span>Docente</span>
								<Select value={form.docente} onChange={(e) => alterar("docente", e.target.value)} disabled={Boolean(form.id)} displayEmpty>
									<option value="">Selecione…</option>
									{orientadores.map((o) => (
										<option key={o.codigo_docente} value={o.codigo_docente}>
											{o.docente?.nome ?? o.codigo_docente}
										</option>
									))}
								</Select>
							</label>
							<label>
								<span>Área do TCC</span>
								<Select value={form.area} onChange={(e) => alterar("area", e.target.value)} displayEmpty>
									<option value="">Selecione…</option>
									{opcoesArea.map((a) => (
										<option key={a.id} value={String(a.id)}>
											{a.descricao}
										</option>
									))}
									<option value={NOVA_AREA}>+ Criar nova área</option>
								</Select>
							</label>
							{form.area === NOVA_AREA && (
								<label className="new-area-field">
									<span>Nome da nova área</span>
									<Input
										autoFocus
										value={form.novaArea}
										onChange={(e) => alterar("novaArea", e.target.value)}
										placeholder="Ex.: Computação Gráfica"
										error={!form.novaArea.trim()}
										helperText={!form.novaArea.trim() ? "Informe o nome da nova área." : "A área será criada ao salvar o tema."}
									/>
								</label>
							)}
							<label>
								<span>Descrição do tema</span>
								<Textarea rows={6} value={form.descricao} onChange={(e) => alterar("descricao", e.target.value)} />
							</label>
							<label>
								<span>Status</span>
								<Select value={form.ativo ? "ativo" : "inativo"} onChange={(e) => alterar("ativo", e.target.value === "ativo")}>
									<option value="ativo">Ativo</option>
									<option value="inativo">Inativo</option>
								</Select>
							</label>
							<label>
								<span>Vagas restantes do docente em {rotuloPeriodo(periodoEfetivo)}</span>
								<Input type="number" min={0} value={form.vagas} onChange={(e) => alterar("vagas", e.target.value)} disabled={!form.docente} />
								<small>Vale para temas e áreas sem número próprio (TCC I). Cada convite de orientação aceito diminui 1; com 0, ele atende por demanda e decide em cada convite.</small>
							</label>
							<label>
								<span>Vagas da área (opcional)</span>
								<Input
									type="number"
									min={0}
									value={form.vagasArea}
									placeholder="Vazio: segue o geral"
									onChange={(e) => alterar("vagasArea", e.target.value)}
									disabled={!form.docente || !form.area}
									error={lerVagasOpcional(form.vagasArea) === undefined}
								/>
								<small>Vale para os temas desta área sem número próprio; prevalece sobre o geral.</small>
							</label>
							<label>
								<span>Vagas deste tema (opcional)</span>
								<Input
									type="number"
									min={0}
									value={form.vagasTema}
									placeholder="Vazio: segue a área ou o geral"
									onChange={(e) => alterar("vagasTema", e.target.value)}
									disabled={!form.docente}
									error={lerVagasOpcional(form.vagasTema) === undefined}
								/>
								<small>O número do tema prevalece sobre o da área e o geral; o aceite de um convite com este tema desconta dos três.</small>
							</label>
						</div>
					</section>
				)}
			</SideDrawer>

			<ConfirmDialog
				open={Boolean(remover)}
				title="Remover tema"
				description={remover ? `Remover o tema "${remover.descricao}"? Esta ação não pode ser desfeita.` : ""}
				confirmLabel="Remover"
				busy={salvando}
				onConfirm={confirmarRemocao}
				onClose={() => setRemover(null)}
			/>
		</>
	);
}
