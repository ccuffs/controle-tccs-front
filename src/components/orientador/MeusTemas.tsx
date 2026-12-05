import { useEffect, useMemo, useState } from "react";
import { Switch } from "@mui/material";
import { useDocenteAtual } from "../../hooks/useDocenteAtual";
import { useListaLocal } from "../../hooks/useListaLocal";
import { useModoExibicao } from "../../hooks/useModoExibicao";
import { rotuloPeriodo, usePeriodo, usePeriodoUnico } from "../../contexts/PeriodoContext";
import temasTccService, { type VagasDetalhadas } from "../../services/temas-tcc-service";
import type { OrientadorCurso } from "../../types/curso";
import type { AreaTcc, TemaTcc } from "../../types/tema-tcc";
import { getErrorMessage } from "../../utils/apiError";
import { campoVagas, lerVagasOpcional, origemVagas, textoVagas, vagasDoTema } from "../../utils/vagas";
import { VagasPorAreaTema } from "./VagasPorAreaTema";
import {
	Button,
	Card,
	ConfirmDialog,
	EmptyState,
	GroupedTable,
	Icon,
	Input,
	ModalDialog,
	PageHeader,
	RowActions,
	SegmentedControl,
	Select,
	StatusChip,
	Surface,
	Textarea,
	useNotice,
	type GroupedTableColumn,
	type GroupedTableGroup,
} from "../ui";

const NOVA_AREA = "__nova__";
const LIMITE_DESCRICAO = 600;

interface Formulario {
	id: number | null;
	area: string;
	novaArea: string;
	descricao: string;
	/** Limite próprio do tema no período ("" = segue a área ou o geral). */
	vagas: string;
}

const MODOS = ["agrupado", "lista"] as const;
const AREAS_POR_PAGINA = 8;

/** Grupo por área; o orientador só vê os próprios temas, então não há nível de docente (um subgrupo por área). */
type GrupoArea = GroupedTableGroup<TemaTcc, string, null>;

const comparar = (a: string, b: string) => a.localeCompare(b, "pt-BR");
const plural = (n: number, singular: string, varios: string) => `${n} ${n === 1 ? singular : varios}`;

function agruparPorArea(temas: TemaTcc[]): GrupoArea[] {
	const areas = new Map<number, TemaTcc[]>();
	for (const tema of temas) areas.set(tema.id_area_tcc, [...(areas.get(tema.id_area_tcc) ?? []), tema]);
	return [...areas]
		.map(([id, lista]) => ({
			key: id,
			data: lista[0]?.areaTcc?.descricao ?? "—",
			subgroups: [{ key: id, data: null, rows: [...lista].sort((a, b) => comparar(a.descricao, b.descricao)) }],
		}))
		.sort((a, b) => comparar(a.data, b.data));
}

const atualizadoEm = (iso?: string) =>
	iso ? `Atualizado em ${new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" })}` : "";

/** Oferta de temas do docente por curso (imagem meus_temas_novo_tema_orientador.png). */
export default function MeusTemas() {
	const notificar = useNotice();
	const { codigo } = useDocenteAtual();
	const { periodoEfetivo } = usePeriodo();
	usePeriodoUnico();

	const [cursos, setCursos] = useState<OrientadorCurso[]>([]);
	const [curso, setCurso] = useState("");
	const [temas, setTemas] = useState<TemaTcc[]>([]);
	const [areas, setAreas] = useState<AreaTcc[]>([]);
	const [vagas, setVagas] = useState("0");
	const [carregando, setCarregando] = useState(true);
	const [recarregar, setRecarregar] = useState(0);

	const [form, setForm] = useState<Formulario | null>(null);
	const [remover, setRemover] = useState<TemaTcc | null>(null);
	const [ocupado, setOcupado] = useState(false);
	const [modo, alterarModo] = useModoExibicao("meus_temas_modo", "agrupado", MODOS);
	const [detalhe, setDetalhe] = useState(false);

	useEffect(() => {
		if (!codigo) return;
		temasTccService
			.getCursosOrientador(codigo)
			.then((lista) => {
				setCursos(lista);
				setCurso((atual) => atual || (lista[0] ? String(lista[0].id_curso) : ""));
			})
			.catch((e) => notificar(getErrorMessage(e, "Erro ao carregar seus cursos"), "error"));
	}, [codigo, notificar]);

	useEffect(() => {
		if (!codigo || !curso) return;
		let ativo = true;
		setCarregando(true);
		Promise.all([
			temasTccService.getTemasPorCursoOrientador(codigo, Number(curso), periodoEfetivo),
			temasTccService.getAreasTccPorDocente(codigo),
		])
			.then(([listaTemas, listaAreas]) => {
				if (!ativo) return;
				setTemas(listaTemas);
				setAreas(listaAreas);
				setVagas(String(listaTemas[0]?.vagasOferta ?? 0));
			})
			.catch((e) => ativo && notificar(getErrorMessage(e, "Erro ao carregar seus temas"), "error"))
			.finally(() => ativo && setCarregando(false));
		return () => {
			ativo = false;
		};
	}, [codigo, curso, periodoEfetivo?.ano, periodoEfetivo?.semestre, recarregar, notificar]); // eslint-disable-line react-hooks/exhaustive-deps

	const ocupadas = temas[0]?.vagasOcupadas ?? 0;
	const geral = temas[0]?.vagasOferta ?? 0;
	const limitesProprios =
		temas.filter((t) => t.vagasTema != null).length + new Set(temas.filter((t) => t.vagasArea != null).map((t) => t.id_area_tcc)).size;

	const grupos = useMemo(() => agruparPorArea(temas), [temas]);
	const { visiveis: gruposVisiveis, pagina, setPagina } = useListaLocal(grupos, () => true, [grupos], AREAS_POR_PAGINA);

	const salvarVagas = async () => {
		const n = Number(vagas);
		if (!codigo || !Number.isInteger(n) || n < 0) {
			notificar("Informe um número de vagas válido.", "error");
			return;
		}
		setOcupado(true);
		try {
			await temasTccService.atualizarVagasOferta(codigo, Number(curso), n, periodoEfetivo);
			notificar("Vagas atualizadas.");
			setRecarregar((x) => x + 1);
		} catch (e) {
			notificar(getErrorMessage(e, "Não foi possível salvar as vagas."), "error");
		} finally {
			setOcupado(false);
		}
	};

	const salvarDetalhe = async (dados: VagasDetalhadas) => {
		if (!codigo) return;
		if (!dados.areas?.length && !dados.temas?.length) {
			setDetalhe(false);
			return;
		}
		setOcupado(true);
		try {
			await temasTccService.atualizarVagasOferta(codigo, Number(curso), dados, periodoEfetivo);
			notificar("Vagas por área e tema atualizadas.");
			setDetalhe(false);
			setRecarregar((x) => x + 1);
		} catch (e) {
			notificar(getErrorMessage(e, "Não foi possível salvar as vagas."), "error");
		} finally {
			setOcupado(false);
		}
	};

	const alternarAtivo = async (tema: TemaTcc, ativo: boolean) => {
		setTemas((lista) => lista.map((t) => (t.id === tema.id ? { ...t, ativo } : t)));
		try {
			await temasTccService.atualizarTemaTcc(tema.id, ativo);
		} catch (e) {
			setTemas((lista) => lista.map((t) => (t.id === tema.id ? { ...t, ativo: !ativo } : t)));
			notificar(getErrorMessage(e, "Não foi possível alterar o status do tema."), "error");
		}
	};

	const salvarTema = async () => {
		if (!form || !codigo) return;
		const criandoArea = form.area === NOVA_AREA;
		if (!form.descricao.trim() || (!form.area && !criandoArea) || (criandoArea && !form.novaArea.trim())) {
			notificar("Escolha a área e descreva o tema.", "error");
			return;
		}
		const vagasTema = lerVagasOpcional(form.vagas);
		if (vagasTema === undefined) {
			notificar("Vagas do tema: informe um número inteiro (0 ou mais) ou deixe vazio.", "error");
			return;
		}
		setOcupado(true);
		try {
			const idArea = criandoArea ? await temasTccService.criarAreaERetornarId(form.novaArea.trim(), codigo) : Number(form.area);
			const original = temas.find((t) => t.id === form.id);
			const dados = { descricao: form.descricao.trim(), id_area_tcc: idArea, codigo_docente: codigo, ativo: original?.ativo ?? true };
			let idTema = form.id;
			if (form.id) await temasTccService.editarTemaCompleto(form.id, dados);
			else idTema = (await temasTccService.criarTemaCompleto(dados))?.id ?? null;
			// Limite próprio do tema no período: só grava se mudou (vazio apaga).
			if (idTema && vagasTema !== (original?.vagasTema ?? null)) {
				await temasTccService.atualizarVagasOferta(
					codigo,
					Number(curso),
					{ temas: [{ id_tema_tcc: idTema, vagas: vagasTema }] },
					periodoEfetivo,
				);
			}
			notificar(form.id ? "Tema atualizado." : "Tema criado.");
			setForm(null);
			setRecarregar((x) => x + 1);
		} catch (e) {
			notificar(getErrorMessage(e, "Não foi possível salvar o tema."), "error");
		} finally {
			setOcupado(false);
		}
	};

	const confirmarRemocao = async () => {
		if (!remover) return;
		setOcupado(true);
		try {
			await temasTccService.deletarTemaTcc(remover.id);
			notificar("Tema removido.");
			setRemover(null);
			setRecarregar((x) => x + 1);
		} catch (e) {
			notificar(getErrorMessage(e, "Não foi possível remover o tema."), "error");
		} finally {
			setOcupado(false);
		}
	};

	const abrirEdicao = (t: TemaTcc) =>
		setForm({ id: t.id, area: String(t.id_area_tcc), novaArea: "", descricao: t.descricao, vagas: campoVagas(t.vagasTema) });
	const abrirNovo = () => setForm({ id: null, area: areas[0] ? String(areas[0].id) : "", novaArea: "", descricao: "", vagas: "" });

	const colunasAgrupadas: GroupedTableColumn<TemaTcc, string, null>[] = [
		{
			key: "area",
			header: "Área do TCC",
			level: "group",
			width: 240,
			render: (g) => {
				const total = g.subgroups.reduce((n, s) => n + s.rows.length, 0);
				const vagasArea = g.subgroups[0]?.rows[0]?.vagasArea;
				return (
					<div className="grupo-area">
						<StatusChip type="info">{g.data}</StatusChip>
						<span className="grupo-resumo">
							{plural(total, "tema", "temas")}
							{vagasArea != null && ` · área: ${textoVagas(vagasArea)}`}
						</span>
					</div>
				);
			},
		},
		{
			key: "descricao",
			header: "Descrição",
			level: "row",
			className: "description-cell",
			render: (t) => (
				<>
					{t.descricao}
					{t.updatedAt && <span className="cell-subtitle">{atualizadoEm(t.updatedAt)}</span>}
				</>
			),
		},
		{
			key: "vagas",
			header: "Vagas",
			level: "row",
			width: 120,
			render: (t) => (
				<>
					{textoVagas(vagasDoTema(t))}
					<span className="vagas-origem">{origemVagas(t)}</span>
				</>
			),
		},
		{
			key: "status",
			header: "Status",
			level: "row",
			width: 130,
			render: (t) => (
				<label className="tema-status-switch">
					<Switch
						checked={t.ativo}
						onChange={(_, marcado) => alternarAtivo(t, marcado)}
						color="primary"
						size="small"
						slotProps={{ input: { "aria-label": `Tema ativo: ${t.descricao}` } }}
					/>
					<span>{t.ativo ? "Ativo" : "Inativo"}</span>
				</label>
			),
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

	return (
		<>
			<PageHeader
				title="Meus temas"
				description="Gerencie sua oferta de orientação por curso."
				action={
					<Button icon="add" onClick={abrirNovo} disabled={!curso}>
						Novo tema
					</Button>
				}
			/>
			<div className="table-toolbar card">
				<label>
					<span>Curso</span>
					<Select value={curso} onChange={(e) => setCurso(e.target.value)}>
						{cursos.map((c) => (
							<option key={c.id_curso} value={String(c.id_curso)}>
								{c.curso?.nome ?? `Curso ${c.id_curso}`}
							</option>
						))}
					</Select>
				</label>
				<SegmentedControl
					label="Modo de exibição"
					value={modo}
					onChange={alterarModo}
					options={[
						{ value: "agrupado", label: "Agrupado por área", icon: "account_tree" },
						{ value: "lista", label: "Lista", icon: "view_agenda" },
					]}
				/>
			</div>
			<Surface className="card offer-card">
				<div>
					<span className="eyebrow">OFERTA DO DOCENTE</span>
					<h2>Vagas neste curso em {rotuloPeriodo(periodoEfetivo)}</h2>
					<p>
						Total de vagas restantes do docente (TCC I); áreas e temas podem ter limite próprio. Cada convite de orientação aceito diminui 1
						do geral e, se tiver tema, do tema e da área dele. Com 0, você atende por demanda, continua recebendo convites e decide em cada
						um. {ocupadas} {ocupadas === 1 ? "orientando" : "orientandos"} no período.
					</p>
				</div>
				<div className="offer-card-actions">
					<div className="vacancy-editor">
						<Input type="number" min={0} value={vagas} onChange={(e) => setVagas(e.target.value)} aria-label="Vagas" />
						<span>{Number(vagas) === 0 ? "vagas · por demanda" : Number(vagas) === 1 ? "vaga restante" : "vagas restantes"}</span>
						<Button variant="secondary" icon="save" onClick={salvarVagas} disabled={ocupado}>
							Salvar
						</Button>
					</div>
					<Button variant="secondary" icon="tune" onClick={() => setDetalhe(true)} disabled={!curso || temas.length === 0}>
						Vagas por área e tema{limitesProprios > 0 ? ` (${limitesProprios})` : ""}
					</Button>
				</div>
			</Surface>
			{modo === "agrupado" && temas.length > 0 && (
				<GroupedTable
					columns={colunasAgrupadas}
					groups={gruposVisiveis}
					getRowKey={(t) => t.id}
					totalGroups={grupos.length}
					page={pagina}
					pageSize={AREAS_POR_PAGINA}
					onPageChange={setPagina}
					summary={`${plural(grupos.length, "área", "áreas")} · ${plural(temas.length, "tema", "temas")}`}
					loading={carregando}
				/>
			)}
			<div className="theme-list">
				{modo === "lista" && temas.map((t) => (
					<Card className="card managed-theme" key={t.id}>
						<div className="theme-symbol">
							<Icon name="menu_book" />
						</div>
						<div className="managed-theme-content">
							<div>
								<span className="theme-area-label">ÁREA DO TCC</span>
								<StatusChip type="info">{t.areaTcc?.descricao ?? "—"}</StatusChip>
								<StatusChip type={t.ativo ? "success" : "neutral"}>{t.ativo ? "Ativo" : "Inativo"}</StatusChip>
							</div>
							<h2>{t.descricao}</h2>
							<small>{atualizadoEm(t.updatedAt)}</small>
						</div>
						<label className="switch-label">
							<Switch checked={t.ativo} onChange={(_, marcado) => alternarAtivo(t, marcado)} color="primary" />
							<span>{t.ativo ? "Ativo" : "Inativo"}</span>
						</label>
						<RowActions
							label="Ações do tema"
							onEdit={() => abrirEdicao(t)}
							onRemove={() => setRemover(t)}
						/>
					</Card>
				))}
				{!carregando && temas.length === 0 && (
					<Surface className="card">
						<EmptyState
							icon="menu_book"
							title="Nenhum tema cadastrado"
							text="Adicione temas para que os discentes encontrem sua oferta de orientação."
							action="Novo tema"
							onAction={abrirNovo}
						/>
					</Surface>
				)}
			</div>

			<ModalDialog
				open={Boolean(form)}
				onClose={() => setForm(null)}
				icon="menu_book"
				title={form?.id ? "Editar tema" : "Novo tema"}
				description="Adicione uma possibilidade de pesquisa à sua oferta."
				actions={
					<>
						<Button variant="secondary" onClick={() => setForm(null)} disabled={ocupado}>
							Cancelar
						</Button>
						<Button onClick={salvarTema} disabled={ocupado || (form?.area === NOVA_AREA && !form.novaArea.trim())}>
							Salvar tema
						</Button>
					</>
				}
			>
				{form && (
					<div className="form-stack">
						<label>
							<span>Área do TCC</span>
							<Select value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} displayEmpty>
								<option value="">Selecione…</option>
								{areas.map((a) => (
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
									onChange={(e) => setForm({ ...form, novaArea: e.target.value })}
									placeholder="Ex.: Computação Gráfica"
									error={!form.novaArea.trim()}
									helperText={!form.novaArea.trim() ? "Informe o nome da nova área." : "A área será criada ao salvar o tema."}
								/>
							</label>
						)}
						<label>
							<span>Vagas deste tema em {rotuloPeriodo(periodoEfetivo)} (opcional)</span>
							<Input
								type="number"
								min={0}
								value={form.vagas}
								placeholder="Vazio: segue a área ou o geral"
								onChange={(e) => setForm({ ...form, vagas: e.target.value })}
								error={lerVagasOpcional(form.vagas) === undefined}
								helperText="Limite próprio do tema; vale o menor entre tema, área e geral. 0 = por demanda."
							/>
						</label>
						<label>
							<span>Descrição</span>
							<Textarea
								rows={6}
								value={form.descricao}
								placeholder="Descreva o tema e possíveis recortes de pesquisa..."
								onChange={(e) => setForm({ ...form, descricao: e.target.value.slice(0, LIMITE_DESCRICAO) })}
							/>
							<small>
								{form.descricao.length} / {LIMITE_DESCRICAO}
							</small>
						</label>
					</div>
				)}
			</ModalDialog>

			<VagasPorAreaTema
				open={detalhe}
				onClose={() => setDetalhe(false)}
				temas={temas}
				geral={geral}
				periodo={rotuloPeriodo(periodoEfetivo)}
				ocupado={ocupado}
				onSalvar={salvarDetalhe}
			/>

			<ConfirmDialog
				open={Boolean(remover)}
				title="Remover tema"
				description={remover ? `Remover o tema "${remover.descricao}"? Esta ação não pode ser desfeita.` : ""}
				confirmLabel="Remover"
				busy={ocupado}
				onConfirm={confirmarRemocao}
				onClose={() => setRemover(null)}
			/>
		</>
	);
}
