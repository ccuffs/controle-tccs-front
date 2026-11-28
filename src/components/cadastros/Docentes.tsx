import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Checkbox } from "@mui/material";
import { nomeCurso, useCursosCoordenacao } from "../../hooks/useCursosCoordenacao";
import { usePerfilAtual } from "../../hooks/usePerfilAtual";
import { contemBusca, useListaLocal } from "../../hooks/useListaLocal";
import bancaCursoService from "../../services/banca-curso-service";
import docentesService, { type PapelDocente } from "../../services/docentes-service";
import orientadoresService from "../../services/orientadores-service";
import { situacaoUsuario, type ResultadoUsuario } from "../../services/usuarios-service";
import type { Docente } from "../../types/docente";
import { getErrorMessage } from "../../utils/apiError";
import {
	Avatar,
	AvisoUsuario,
	Button,
	CampoUsuario,
	ConfirmDialog,
	DataTable,
	Input,
	PageHeader,
	Realce,
	RowActions,
	Select,
	SideDrawer,
	StatusChip,
	TableToolbar,
	useNotice,
	type DataTableColumn,
} from "../ui";

const TODOS = "__todos__";
/** Docente fictício usado como marcador provisório ("Aguardando professor"); não pode ser vinculado. */
const DOCENTE_PROVISORIO = "sem.professor";

const PAPEIS: { id: PapelDocente; rotulo: string }[] = [
	{ id: "orientador", rotulo: "Orientador" },
	{ id: "banca", rotulo: "Banca" },
];
const rotuloPapel = (papel: PapelDocente) => PAPEIS.find((p) => p.id === papel)?.rotulo ?? papel;

type Modo = "vincular" | "novo" | "editar";

interface Formulario {
	codigo: string;
	siape: string;
	nome: string;
	email: string;
	sala: string;
	curso: string;
	docenteVincular: string;
	id_usuario: string;
	papeis: Record<PapelDocente, boolean>;
}

const FORM_VAZIO: Formulario = {
	codigo: "",
	siape: "",
	nome: "",
	email: "",
	sala: "",
	curso: "",
	docenteVincular: "",
	id_usuario: "",
	papeis: { orientador: true, banca: false },
};

/** Cursos em que o docente tem cada papel (orientadores_curso e banca_curso). */
type Vinculos = Map<string, Record<PapelDocente, Set<number>>>;

const numeroOuNulo = (valor: string) => (valor.trim() === "" ? null : Number(valor));
const papeisEscolhidos = (papeis: Record<PapelDocente, boolean>) => PAPEIS.map((p) => p.id).filter((id) => papeis[id]);

/** Docentes do curso com papel de orientador e/ou banca; o vínculo é feito com docentes do curso (docente_curso). */
export default function Docentes() {
	const notificar = useNotice();
	// Código do docente: só no perfil Administrador, abaixo do nome (no Coordenador não aparece).
	const ehAdministracao = usePerfilAtual() === "administracao";
	const { cursos, padrao, podeVerTodos } = useCursosCoordenacao();

	const [curso, setCurso] = useState<string | null>(null);
	// null = padrão do perfil: Coordenador começa em Orientador; Administrador, em Todos os papéis.
	const [papelFiltro, setPapelFiltro] = useState<PapelDocente | "" | null>(null);
	const papelEfetivo: PapelDocente | "" = papelFiltro ?? (ehAdministracao ? "" : "orientador");
	const [busca, setBusca] = useState("");

	const [docentes, setDocentes] = useState<Docente[]>([]);
	const [vinculos, setVinculos] = useState<Vinculos>(new Map());
	const [carregando, setCarregando] = useState(true);
	const [recarregar, setRecarregar] = useState(0);

	// `temUsuario`: o docente já tem usuário confirmado, então o campo Usuário fica travado.
	// `naoConfirmado`: tem usuário, mas o ID não foi confirmado no LDAP (pode ser corrigido).
	const [drawer, setDrawer] = useState<{ modo: Modo; dados: Formulario; temUsuario: boolean; naoConfirmado: boolean } | null>(
		null,
	);
	const [salvando, setSalvando] = useState(false);
	const [desvincular, setDesvincular] = useState<{ docente: Docente; papel: PapelDocente } | null>(null);
	const [removerGrupo, setRemoverGrupo] = useState(false);
	const [erroDesvinculo, setErroDesvinculo] = useState<string | null>(null);

	const cursoEfetivo = curso ?? padrao;

	useEffect(() => {
		if (cursos.length === 0) return;
		let ativo = true;
		setCarregando(true);
		Promise.all([
			docentesService.getDocentes(),
			Promise.all(cursos.map((c) => orientadoresService.getOrientadoresPorCurso(c.id).catch(() => []))),
			Promise.all(cursos.map((c) => bancaCursoService.getBancaPorCurso(c.id).catch(() => []))),
		])
			.then(([lista, orientadores, bancas]) => {
				if (!ativo) return;
				const mapa: Vinculos = new Map();
				const adicionar = (codigo: string, papel: PapelDocente, idCurso: number) => {
					if (!mapa.has(codigo)) mapa.set(codigo, { orientador: new Set(), banca: new Set() });
					mapa.get(codigo)?.[papel].add(Number(idCurso));
				};
				orientadores.flat().forEach((o) => adicionar(o.codigo_docente, "orientador", o.id_curso));
				bancas.flat().forEach((b) => adicionar(b.codigo_docente, "banca", b.id_curso));
				setDocentes((lista ?? []).filter((d) => !d.externo));
				setVinculos(mapa);
			})
			.catch((e) => ativo && notificar(getErrorMessage(e, "Erro ao carregar docentes"), "error"))
			.finally(() => ativo && setCarregando(false));
		return () => {
			ativo = false;
		};
	}, [cursos, recarregar, notificar]);

	/** Papéis do docente no curso filtrado (ou em qualquer curso, com "Todos os cursos"). */
	const papeisDe = useCallback(
		(codigo: string, idCurso: string = cursoEfetivo): PapelDocente[] => {
			const doDocente = vinculos.get(codigo);
			if (!doDocente) return [];
			return PAPEIS.map((p) => p.id).filter((papel) =>
				idCurso ? doDocente[papel].has(Number(idCurso)) : doDocente[papel].size > 0,
			);
		},
		[vinculos, cursoEfetivo],
	);

	const listados = useMemo(
		() =>
			docentes.filter((d) => {
				const papeis = papeisDe(d.codigo);
				return papelEfetivo ? papeis.includes(papelEfetivo) : papeis.length > 0;
			}),
		[docentes, papeisDe, papelEfetivo],
	);

	const { filtrados, visiveis, pagina, setPagina, porPagina } = useListaLocal(
		listados,
		(d) => contemBusca(busca, d.nome, ehAdministracao ? d.codigo : null, d.siape, d.email),
		[busca, listados, ehAdministracao],
	);

	/** Docentes do curso escolhido no drawer (docente_curso) que ainda não têm algum dos papéis escolhidos nele. */
	const cursoVinculo = drawer?.dados.curso ?? "";
	const papeisVinculo = drawer ? papeisEscolhidos(drawer.dados.papeis) : [];
	const chavePapeis = papeisVinculo.join(",");
	const vinculaveis = useMemo(
		() =>
			cursoVinculo && chavePapeis
				? docentes.filter((d) => {
						if (d.codigo === DOCENTE_PROVISORIO) return false;
						if (!(d.cursos ?? []).some((c) => String(c.id) === cursoVinculo)) return false;
						const atuais = papeisDe(d.codigo, cursoVinculo);
						return chavePapeis.split(",").some((p) => !atuais.includes(p as PapelDocente));
					})
				: [],
		[docentes, papeisDe, cursoVinculo, chavePapeis],
	);

	const limparFiltros = () => {
		setBusca("");
		setCurso(null);
		setPapelFiltro(null);
	};

	const abrir = (modo: Modo, docente?: Docente) =>
		setDrawer({
			modo,
			temUsuario: docente ? situacaoUsuario(docente) === "ok" : false,
			naoConfirmado: docente ? situacaoUsuario(docente) === "nao_confirmado" : false,
			dados: docente
				? {
						...FORM_VAZIO,
						codigo: docente.codigo,
						siape: docente.siape ? String(docente.siape) : "",
						nome: docente.nome ?? "",
						email: docente.email ?? "",
						sala: docente.sala ? String(docente.sala) : "",
						curso: cursoEfetivo,
						id_usuario: docente.id_usuario ?? "",
					}
				: { ...FORM_VAZIO, curso: cursoEfetivo || (cursos[0] ? String(cursos[0].id) : "") },
		});

	// Trocar o curso limpa o docente escolhido, pois a lista de docentes depende do curso.
	const alterar = (campo: Exclude<keyof Formulario, "papeis">) => (valor: string) =>
		setDrawer((atual) =>
			atual
				? {
						...atual,
						dados: { ...atual.dados, [campo]: valor, ...(campo === "curso" ? { docenteVincular: "" } : {}) },
					}
				: atual,
		);

	const alternarPapel = (papel: PapelDocente, marcado: boolean) =>
		setDrawer((atual) =>
			atual ? { ...atual, dados: { ...atual.dados, papeis: { ...atual.dados.papeis, [papel]: marcado } } } : atual,
		);

	/** Mensagem final: sucesso ou, se o docente ficou sem usuário, o aviso da API. */
	const concluir = (sucesso: string, resultados: (ResultadoUsuario | undefined)[]) => {
		const aviso = resultados.find((r) => r?.aviso)?.aviso;
		if (aviso) notificar(`${sucesso} ${aviso}`, "warning");
		else notificar(sucesso);
	};

	const salvar = async () => {
		if (!drawer) return;
		const { modo, dados } = drawer;
		const papeis = papeisEscolhidos(dados.papeis);
		if (modo !== "editar" && papeis.length === 0) {
			notificar("Escolha ao menos um papel: orientador ou banca.", "error");
			return;
		}
		if (modo === "vincular" && (!dados.docenteVincular || !dados.curso)) {
			notificar("Selecione o docente e o curso.", "error");
			return;
		}
		if (modo !== "vincular" && (!dados.codigo.trim() || !dados.nome.trim() || !dados.email.includes("@"))) {
			notificar("Preencha código, nome e um e-mail válido.", "error");
			return;
		}
		if ([dados.siape, dados.sala].some((v) => v.trim() !== "" && Number.isNaN(Number(v)))) {
			notificar("SIAPE e sala devem ser numéricos.", "error");
			return;
		}
		setSalvando(true);
		try {
			if (modo === "vincular") {
				const idCurso = Number(dados.curso);
				const atuais = papeisDe(dados.docenteVincular, dados.curso);
				const novos = papeis.filter((p) => !atuais.includes(p));
				const resultados: ResultadoUsuario[] = [];
				for (const papel of novos) {
					const vinculo = { codigo_docente: dados.docenteVincular, id_curso: idCurso };
					resultados.push(
						papel === "orientador"
							? await orientadoresService.createOrientacao(vinculo)
							: await bancaCursoService.createBancaCurso(vinculo),
					);
				}
				concluir(`Docente vinculado como ${novos.map(rotuloPapel).join(" e ").toLowerCase()}.`, resultados);
			} else {
				const idUsuario = drawer.temUsuario ? "" : dados.id_usuario.trim();
				const payload = {
					codigo: dados.codigo.trim(),
					nome: dados.nome.trim(),
					email: dados.email.trim(),
					siape: numeroOuNulo(dados.siape),
					sala: numeroOuNulo(dados.sala),
					...(idUsuario ? { id_usuario: idUsuario } : {}),
				};
				if (modo === "novo") {
					const resultado = await docentesService.createDocente({ ...payload, papeis, id_curso: Number(dados.curso) });
					concluir(`Docente cadastrado e vinculado como ${papeis.map(rotuloPapel).join(" e ").toLowerCase()}.`, [resultado]);
				} else {
					const resultado = await docentesService.updateDocente(payload);
					concluir("Docente atualizado com sucesso.", [resultado]);
				}
			}
			setDrawer(null);
			setRecarregar((x) => x + 1);
		} catch (e) {
			notificar(getErrorMessage(e, "Não foi possível salvar."), "error");
			// Num vínculo duplo, o primeiro papel pode ter sido gravado: recarrega para refletir.
			setRecarregar((x) => x + 1);
		} finally {
			setSalvando(false);
		}
	};

	const abrirDesvinculo = (docente: Docente | null) => {
		setDesvincular(docente ? { docente, papel: papeisDe(docente.codigo)[0] ?? "orientador" } : null);
		setRemoverGrupo(false);
		setErroDesvinculo(null);
	};

	const confirmarDesvinculo = async () => {
		if (!desvincular || !cursoEfetivo) return;
		const { docente, papel } = desvincular;
		setSalvando(true);
		setErroDesvinculo(null);
		try {
			if (papel === "orientador") await orientadoresService.deleteOrientacao(cursoEfetivo, docente.codigo, removerGrupo);
			else await bancaCursoService.deleteBancaCurso(cursoEfetivo, docente.codigo, removerGrupo);
			const rotulo = rotuloPapel(papel).toLowerCase();
			notificar(removerGrupo ? `Vínculo e grupo de ${rotulo} removidos.` : `Vínculo de ${rotulo} removido.`);
			abrirDesvinculo(null);
			setRecarregar((x) => x + 1);
		} catch (e) {
			// Mantém o diálogo aberto com o motivo (ex.: orientações ativas).
			setErroDesvinculo(getErrorMessage(e, "Não foi possível remover o vínculo."));
		} finally {
			setSalvando(false);
		}
	};

	const colunas: DataTableColumn<Docente>[] = [
		{
			key: "nome",
			header: "Nome",
			render: (d) => (
				<div className="table-person">
					<Avatar nome={d.nome ?? d.codigo} size="small" />
					<div>
						<strong>
							<Realce texto={d.nome ?? d.codigo} busca={busca} />
						</strong>
						<AvisoUsuario situacao={situacaoUsuario(d)} />
						{ehAdministracao && (
							<small className="cell-subtitle mono">
								<Realce texto={d.codigo} busca={busca} />
							</small>
						)}
					</div>
				</div>
			),
		},
		{ key: "siape", header: "SIAPE", className: "mono", render: (d) => <Realce texto={d.siape ?? "—"} busca={busca} /> },
		{ key: "email", header: "E-mail", render: (d) => <Realce texto={d.email} busca={busca} /> },
		{
			key: "papel",
			header: "Papel",
			render: (d) => (
				<span className="chips-papel">
					{papeisDe(d.codigo).map((papel) => (
						<StatusChip key={papel} type={papel === "orientador" ? "info" : "neutral"}>
							{rotuloPapel(papel)}
						</StatusChip>
					))}
				</span>
			),
		},
		{
			key: "acoes",
			header: "Ações",
			srOnlyHeader: true,
			render: (d) => (
				<RowActions
					label={`Ações de ${d.nome ?? d.codigo}`}
					onEdit={() => abrir("editar", d)}
					onRemove={cursoEfetivo ? () => abrirDesvinculo(d) : undefined}
					removeLabel="Remover vínculo"
				/>
			),
		},
	];

	const cursoSelecionado = cursos.find((c) => String(c.id) === cursoEfetivo);
	const nOrientadores = listados.filter((d) => papeisDe(d.codigo).includes("orientador")).length;
	const nBanca = listados.filter((d) => papeisDe(d.codigo).includes("banca")).length;
	const titulo =
		drawer?.modo === "editar" ? "Editar docente" : drawer?.modo === "novo" ? "Cadastrar novo docente" : "Vincular docente";
	const rotuloSalvar =
		drawer?.modo === "novo" ? "Cadastrar e vincular" : drawer?.modo === "vincular" ? "Vincular docente" : "Salvar alterações";

	const seletorCurso = (rotulo: string) =>
		drawer && (
			<label>
				<span>{rotulo}</span>
				<Select value={drawer.dados.curso} onChange={(e) => alterar("curso")(e.target.value)}>
					{cursos.map((c) => (
						<option key={c.id} value={String(c.id)}>
							{nomeCurso(c)}
						</option>
					))}
				</Select>
			</label>
		);

	const seletorPapeis = () =>
		drawer && (
			<div className="full campo-papeis">
				<span className="field-label">Papel no curso</span>
				<div className="papeis-docente" role="group" aria-label="Papel no curso">
					{PAPEIS.map((p) => (
						<label key={p.id}>
							<Checkbox
								size="small"
								checked={drawer.dados.papeis[p.id]}
								onChange={(_, marcado) => alternarPapel(p.id, marcado)}
							/>
							{p.rotulo}
						</label>
					))}
				</div>
			</div>
		);

	const papeisDesvinculo = desvincular ? papeisDe(desvincular.docente.codigo) : [];
	const rotuloDesvinculo = desvincular ? rotuloPapel(desvincular.papel).toLowerCase() : "";

	return (
		<>
			<PageHeader
				title="Docentes"
				description={
					carregando
						? "Carregando…"
						: `${nOrientadores} ${nOrientadores === 1 ? "orientador" : "orientadores"} e ${nBanca} ${nBanca === 1 ? "docente" : "docentes"} de banca ${cursoSelecionado ? `em ${nomeCurso(cursoSelecionado)}` : "nos cursos"}.`
				}
				action={
					<Button icon="add" onClick={() => abrir("vincular")}>
						Vincular docente
					</Button>
				}
			/>
			<TableToolbar
				search={busca}
				onSearchChange={setBusca}
				searchPlaceholder={ehAdministracao ? "Buscar por nome, SIAPE ou código" : "Buscar por nome ou SIAPE"}
			>
				<Select
					value={cursoEfetivo || TODOS}
					onChange={(e) => setCurso(e.target.value === TODOS ? "" : e.target.value)}
					aria-label="Filtrar por curso"
				>
					{podeVerTodos && cursos.length !== 1 && <option value={TODOS}>Todos os cursos</option>}
					{cursos.map((c) => (
						<option key={c.id} value={String(c.id)}>
							{nomeCurso(c)}
						</option>
					))}
				</Select>
				<Select
					value={papelEfetivo || TODOS}
					onChange={(e) => setPapelFiltro(e.target.value === TODOS ? "" : (e.target.value as PapelDocente))}
					aria-label="Filtrar por papel"
				>
					<option value={TODOS}>Todos os papéis</option>
					{PAPEIS.map((p) => (
						<option key={p.id} value={p.id}>
							{p.rotulo}
						</option>
					))}
				</Select>
			</TableToolbar>
			<DataTable
				tableClassName="primeira-coluna-livre"
				columns={colunas}
				rows={visiveis}
				getRowKey={(d) => d.codigo}
				total={filtrados.length}
				page={pagina}
				pageSize={porPagina}
				onPageChange={setPagina}
				loading={carregando}
				onClearFilters={limparFiltros}
			/>

			<SideDrawer
				open={Boolean(drawer)}
				onClose={() => setDrawer(null)}
				eyebrow="CADASTRO"
				title={titulo}
				footer={
					<>
						<Button
							variant="secondary"
							onClick={() => (drawer?.modo === "novo" ? alterarModo("vincular") : setDrawer(null))}
							disabled={salvando}
						>
							{drawer?.modo === "novo" ? "Voltar" : "Cancelar"}
						</Button>
						<Button onClick={salvar} disabled={salvando}>
							{rotuloSalvar}
						</Button>
					</>
				}
			>
				{drawer?.modo === "vincular" && (
					<section className="drawer-section">
						<h3>Vincular docente ao curso</h3>
						<p className="section-description">
							Selecione um docente já cadastrado para torná-lo orientador e/ou membro de banca neste curso.
						</p>
						<div className="form-stack">
							{seletorPapeis()}
							<label>
								<span>Docente</span>
								<Select value={drawer.dados.docenteVincular} onChange={(e) => alterar("docenteVincular")(e.target.value)} displayEmpty>
									<option value="">
										{vinculaveis.length === 0 ? "Nenhum docente do curso disponível" : "Selecione…"}
									</option>
									{vinculaveis.map((d) => (
										<option key={d.codigo} value={d.codigo}>
											{`${d.nome ?? d.codigo}${d.siape ? ` · SIAPE ${d.siape}` : ""}`}
										</option>
									))}
								</Select>
							</label>
							{seletorCurso("Curso")}
						</div>
						<Alert severity="info">
							O vínculo não altera os dados cadastrais do docente. O usuário dele recebe o grupo do papel escolhido.
						</Alert>
						<div className="alternative-action">
							<span>O docente ainda não está cadastrado?</span>
							<Button variant="secondary" icon="person_add" onClick={() => alterarModo("novo")}>
								Cadastrar novo docente
							</Button>
						</div>
					</section>
				)}
				{(drawer?.modo === "novo" || drawer?.modo === "editar") && (
					<section className="drawer-section">
						<h3>{drawer.modo === "novo" ? "Dados do novo docente" : "Dados do docente"}</h3>
						{drawer.modo === "novo" && (
							<p className="section-description">
								Cadastre os dados institucionais. Ao concluir, o docente também será vinculado ao curso selecionado.
							</p>
						)}
						<div className="form-grid">
							<label>
								<span>Código</span>
								<Input
									value={drawer.dados.codigo}
									onChange={(e) => alterar("codigo")(e.target.value)}
									readOnly={drawer.modo === "editar"}
									placeholder="ID UFFS do docente"
								/>
								{drawer.modo === "editar" && <small>Não pode ser alterado.</small>}
							</label>
							<label>
								<span>SIAPE</span>
								<Input
									value={drawer.dados.siape}
									onChange={(e) => alterar("siape")(e.target.value)}
									placeholder="7 dígitos"
									inputMode="numeric"
								/>
							</label>
							<label className="full">
								<span>Nome completo</span>
								<Input value={drawer.dados.nome} onChange={(e) => alterar("nome")(e.target.value)} placeholder="Nome do docente" />
							</label>
							<label className="full">
								<span>E-mail institucional</span>
								<Input
									type="email"
									value={drawer.dados.email}
									onChange={(e) => alterar("email")(e.target.value)}
									placeholder="nome@uffs.edu.br"
								/>
							</label>
							<CampoUsuario
								valor={drawer.dados.id_usuario}
								onChange={alterar("id_usuario")}
								bloqueado={drawer.temUsuario}
								naoConfirmado={drawer.naoConfirmado}
								email={drawer.dados.email}
								nome={drawer.dados.nome}
								tipo="docente"
							/>
							<label>
								<span>Sala</span>
								<Input
									value={drawer.dados.sala}
									onChange={(e) => alterar("sala")(e.target.value)}
									placeholder="Ex.: 214"
									inputMode="numeric"
								/>
							</label>
							{drawer.modo === "novo" && seletorCurso("Curso para vínculo")}
							{drawer.modo === "novo" && seletorPapeis()}
						</div>
						{drawer.modo === "novo" && (
							<Alert severity="info">
								O docente será cadastrado com os papéis escolhidos neste curso, e o usuário dele receberá os grupos
								correspondentes.
							</Alert>
						)}
					</section>
				)}
			</SideDrawer>

			<ConfirmDialog
				open={Boolean(desvincular)}
				title="Remover vínculo"
				description={
					desvincular && cursoSelecionado
						? `${desvincular.docente.nome ?? desvincular.docente.codigo} deixará de ser ${rotuloDesvinculo} em ${nomeCurso(cursoSelecionado)}. O cadastro do docente é mantido.`
						: ""
				}
				confirmLabel="Remover vínculo"
				busy={salvando}
				onConfirm={confirmarDesvinculo}
				onClose={() => abrirDesvinculo(null)}
			>
				{papeisDesvinculo.length > 1 && desvincular && (
					<label className="confirm-select">
						<span>Papel a remover</span>
						<Select
							value={desvincular.papel}
							onChange={(e) => {
								setDesvincular({ ...desvincular, papel: e.target.value as PapelDocente });
								setErroDesvinculo(null);
							}}
							disabled={salvando}
						>
							{papeisDesvinculo.map((p) => (
								<option key={p} value={p}>
									{rotuloPapel(p)}
								</option>
							))}
						</Select>
					</label>
				)}
				<label className="confirm-option">
					<Checkbox
						checked={removerGrupo}
						onChange={(_, marcado) => {
							setRemoverGrupo(marcado);
							setErroDesvinculo(null);
						}}
						disabled={salvando}
						size="small"
					/>
					<span>
						<strong>Remover também o grupo de {rotuloDesvinculo}</strong>
						<small>
							{desvincular?.papel === "banca"
								? "O docente perde as permissões de banca no sistema. Só é possível sem vínculo de banca em outro curso."
								: "O docente perde as permissões de orientador no sistema. Só é possível sem orientações ativas e sem vínculo em outro curso."}
						</small>
					</span>
				</label>
				{erroDesvinculo && <Alert severity="error">{erroDesvinculo}</Alert>}
			</ConfirmDialog>
		</>
	);

	function alterarModo(modo: Modo) {
		setDrawer((atual) => (atual ? { ...atual, modo } : atual));
	}
}
