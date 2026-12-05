import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { mesmoPeriodo, rotuloPeriodo, usePeriodo, usePeriodoUnico } from "../../contexts/PeriodoContext";
import { Permissoes } from "../../enums/permissoes";
import { useFiltrosUrl } from "../../hooks/useFiltrosUrl";
import { nomeCurso, useCursosCoordenacao } from "../../hooks/useCursosCoordenacao";
import { useVoltar } from "../../hooks/useVoltar";
import {
	abrirOferta,
	fecharOferta,
	listarJanelas,
	listarOfertas,
	listarPeriodos,
	listarPrazos,
} from "../../services/calendario-service";
import type { JanelaDefesa, OfertaTcc, PeriodoLetivo, PrazoEtapa } from "../../types/calendario";
import { getErrorMessage } from "../../utils/apiError";
import { dataBr, diaMes } from "../../utils/formatos";
import { hojeIso, marcosDaFase, rotuloMarco } from "../../utils/prazos";
import {
	Button,
	ConfirmDialog,
	DataTable,
	FilterBar,
	FilterField,
	Icon,
	PageHeader,
	PhaseChip,
	Select,
	StatusChip,
	Surface,
	useNotice,
	type DataTableColumn,
	type StatusTone,
} from "../ui";
import PainelOferta, { type OfertaSelecionada } from "./PainelOferta";
import PainelPeriodo from "./PainelPeriodo";

const TODOS = "__todos__";

interface Linha {
	chave: string;
	id_curso: number;
	nomeCurso: string;
	fase: number;
	oferta: OfertaTcc | null;
	janela: JanelaDefesa | null;
	prazos: PrazoEtapa[];
}

const chaveOferta = (o: { id_curso: number; fase: number }) => `${o.id_curso}-${o.fase}`;

function situacaoPeriodo(p: PeriodoLetivo, hoje: string): { texto: string; tom: StatusTone } {
	if (hoje < p.inicio.slice(0, 10)) return { texto: "Futuro", tom: "info" };
	if (hoje > p.fim.slice(0, 10)) return { texto: "Encerrado", tom: "neutral" };
	return { texto: "Em andamento", tom: "success" };
}

/** Próximo período depois do mais recente cadastrado (sugestão para "Novo período"). */
function proximoPeriodo(periodos: PeriodoLetivo[]): { ano: number; semestre: number } {
	const ultimo = [...periodos].sort((a, b) => b.ano - a.ano || b.semestre - a.semestre)[0];
	if (!ultimo) return { ano: new Date().getFullYear(), semestre: 1 };
	return ultimo.semestre === 1 ? { ano: ultimo.ano, semestre: 2 } : { ano: ultimo.ano + 1, semestre: 1 };
}

/**
 * Calendário do semestre (coordenação e administrador): período letivo, ofertas por curso e fase,
 * datas de defesa e prazos de cada etapa. O período vem do seletor do topo.
 */
export default function CalendarioSemestre() {
	const notificar = useNotice();
	const voltar = useVoltar();
	const { periodoEfetivo, recarregar: recarregarPeriodos, selecionar } = usePeriodo();
	usePeriodoUnico();
	const { cursos, padrao, podeVerTodos } = useCursosCoordenacao();
	// O período letivo vale para todos os cursos: só o administrador cria e edita (a API recusa os demais).
	const { gruposUsuario } = useAuth();
	const ehAdministrador = gruposUsuario.some((g) => g.id === Permissoes.GRUPOS.ADMIN);
	const [params, mudarFiltros] = useFiltrosUrl();
	const curso = params.get("curso");
	const cursoEfetivo = curso ?? padrao;

	const [periodos, setPeriodos] = useState<PeriodoLetivo[]>([]);
	const [ofertas, setOfertas] = useState<OfertaTcc[]>([]);
	const [janelas, setJanelas] = useState<JanelaDefesa[]>([]);
	const [prazos, setPrazos] = useState<PrazoEtapa[]>([]);
	const [carregando, setCarregando] = useState(true);
	const [versao, setVersao] = useState(0);
	const recarregar = useCallback(() => setVersao((v) => v + 1), []);

	const [painelPeriodo, setPainelPeriodo] = useState<{ periodo: PeriodoLetivo | null } | null>(null);
	const [configurar, setConfigurar] = useState<OfertaSelecionada | null>(null);
	const [confirmar, setConfirmar] = useState<{ linha: Linha; acao: "abrir" | "fechar" } | null>(null);
	const [ocupado, setOcupado] = useState(false);

	useEffect(() => {
		if (!periodoEfetivo) return;
		let ativo = true;
		setCarregando(true);
		const filtro = { ano: periodoEfetivo.ano, semestre: periodoEfetivo.semestre, id_curso: cursoEfetivo || undefined };
		Promise.all([listarPeriodos(), listarOfertas(filtro), listarJanelas(filtro), listarPrazos(filtro)])
			.then(([p, o, j, pr]) => {
				if (!ativo) return;
				setPeriodos(p);
				setOfertas(o);
				setJanelas(j);
				setPrazos(pr);
			})
			.catch((e) => ativo && notificar(getErrorMessage(e, "Erro ao carregar o calendário."), "error"))
			.finally(() => ativo && setCarregando(false));
		return () => {
			ativo = false;
		};
	}, [periodoEfetivo, cursoEfetivo, versao, notificar]);

	const hoje = hojeIso();
	const periodo = periodos.find((p) => mesmoPeriodo(p, periodoEfetivo)) ?? null;
	const situacao = periodo ? situacaoPeriodo(periodo, hoje) : null;
	// Período encerrado não recebe oferta nova (a API também recusa).
	const encerrado = Boolean(periodo) && hoje > (periodo?.fim.slice(0, 10) ?? "");

	const linhas = useMemo<Linha[]>(() => {
		const visiveis = cursoEfetivo ? cursos.filter((c) => String(c.id) === cursoEfetivo) : cursos;
		const porOferta = new Map(ofertas.map((o) => [chaveOferta(o), o]));
		const porJanela = new Map(janelas.map((j) => [chaveOferta(j), j]));
		return visiveis.flatMap((c) =>
			[1, 2].map((fase) => {
				const k = chaveOferta({ id_curso: c.id, fase });
				return {
					chave: k,
					id_curso: c.id,
					nomeCurso: nomeCurso(c),
					fase,
					oferta: porOferta.get(k) ?? null,
					janela: porJanela.get(k) ?? null,
					prazos: prazos.filter((p) => p.id_curso === c.id && p.fase === fase),
				};
			}),
		);
	}, [cursos, cursoEfetivo, ofertas, janelas, prazos]);

	const executar = async () => {
		if (!confirmar || !periodoEfetivo) return;
		const { linha, acao } = confirmar;
		const chave = { ano: periodoEfetivo.ano, semestre: periodoEfetivo.semestre, id_curso: linha.id_curso, fase: linha.fase };
		setOcupado(true);
		try {
			if (acao === "abrir") {
				const { vagasCopiadas: v } = await abrirOferta(chave);
				const total = v ? v.docentes + v.areas + v.temas : 0;
				notificar(
					v && total > 0
						? `Oferta aberta. Vagas de ${v.de} copiadas: ${v.docentes} ${v.docentes === 1 ? "docente" : "docentes"}, ${v.areas} ${v.areas === 1 ? "área" : "áreas"}, ${v.temas} ${v.temas === 1 ? "tema" : "temas"}.`
						: "Oferta aberta.",
				);
			} else {
				await fecharOferta(chave);
				notificar("Oferta fechada.");
			}
			setConfirmar(null);
			recarregar();
		} catch (e) {
			notificar(getErrorMessage(e, "Não foi possível alterar a oferta."), "error");
		} finally {
			setOcupado(false);
		}
	};

	const abrirConfiguracao = (l: Linha) =>
		periodoEfetivo &&
		setConfigurar({
			ano: periodoEfetivo.ano,
			semestre: periodoEfetivo.semestre,
			id_curso: l.id_curso,
			fase: l.fase,
			nomeCurso: l.nomeCurso,
			janela: l.janela,
			prazos: l.prazos,
		});

	const colunas: DataTableColumn<Linha>[] = [
		{ key: "curso", header: "Curso", render: (l) => <strong>{l.nomeCurso}</strong> },
		{ key: "fase", header: "Fase", render: (l) => <PhaseChip fase={l.fase} /> },
		{
			key: "oferta",
			header: "Oferta",
			render: (l) => (l.oferta ? <StatusChip type="success">Aberta</StatusChip> : <StatusChip type="neutral">Não aberta</StatusChip>),
		},
		{
			key: "janela",
			header: "Datas de defesa",
			render: (l) =>
				!l.oferta ? (
					"—"
				) : l.janela?.inicio && l.janela.fim ? (
					`${dataBr(l.janela.inicio)} a ${dataBr(l.janela.fim)}`
				) : (
					<StatusChip type="warning">Não definidas</StatusChip>
				),
		},
		{
			key: "prazos",
			header: "Prazos",
			render: (l) => {
				if (!l.oferta) return "—";
				const total = marcosDaFase(l.fase).length;
				if (l.prazos.length === 0) return <span className="muted-text">Nenhum definido</span>;
				const proximo = [...l.prazos].sort((a, b) => a.data_limite.localeCompare(b.data_limite)).find((p) => p.data_limite >= hoje);
				return (
					<div className="vagas-docente">
						<strong>{`${l.prazos.length} de ${total}`}</strong>
						<span>{proximo ? `Próximo: ${rotuloMarco(l.fase, proximo.marco)}, ${diaMes(proximo.data_limite)}` : "Todos vencidos"}</span>
					</div>
				);
			},
		},
		{
			key: "acoes",
			header: "Ações",
			srOnlyHeader: true,
			render: (l) =>
				l.oferta ? (
					<div className="card-title-actions">
						<Button variant="secondary" icon="tune" onClick={() => abrirConfiguracao(l)}>
							Configurar
						</Button>
						<Button variant="tertiary" onClick={() => setConfirmar({ linha: l, acao: "fechar" })}>
							Fechar
						</Button>
					</div>
				) : (
					<div className="card-title-actions">
						<Button variant="secondary" icon="add" onClick={() => setConfirmar({ linha: l, acao: "abrir" })} disabled={!periodo || encerrado}>
							Abrir oferta
						</Button>
					</div>
				),
		},
	];

	const rotulo = rotuloPeriodo(periodoEfetivo);
	const faseTexto = (fase: number) => (fase === 2 ? "TCC (TCC II)" : "Projeto (TCC I)");

	return (
		<>
			<PageHeader
				eyebrow="GESTÃO"
				title="Calendário do semestre"
				description="Período letivo, ofertas de cada curso e fase, datas de defesa e prazos das etapas."
				voltar={voltar}
				action={
					ehAdministrador && (
						<Button icon="add" onClick={() => setPainelPeriodo({ periodo: null })}>
							Novo período
						</Button>
					)
				}
			/>

			{cursos.length > 1 && (
				<FilterBar onClear={() => mudarFiltros({ curso: null })}>
					<FilterField label="Curso">
						<Select value={cursoEfetivo || TODOS} onChange={(e) => mudarFiltros({ curso: e.target.value === TODOS ? "" : e.target.value })}>
							{podeVerTodos && cursos.length !== 1 && <option value={TODOS}>Todos os cursos</option>}
							{cursos.map((c) => (
								<option key={c.id} value={String(c.id)}>
									{nomeCurso(c)}
								</option>
							))}
						</Select>
					</FilterField>
				</FilterBar>
			)}

			<Surface component="section" className="card periodo-letivo">
				<div className="section-heading">
					<div>
						<span className="section-icon">
							<Icon name="event" />
						</span>
						<div>
							<h2>Período letivo {rotulo}</h2>
							<p>
								{periodo
									? `${dataBr(periodo.inicio)} a ${dataBr(periodo.fim)}`
									: carregando
										? "Carregando…"
										: "Período não encontrado."}
							</p>
							{encerrado && <p className="muted-text">Período encerrado: não é possível abrir novas ofertas.</p>}
						</div>
						{situacao && <StatusChip type={situacao.tom}>{situacao.texto}</StatusChip>}
					</div>
					{periodo && ehAdministrador && (
						<Button variant="secondary" icon="edit" onClick={() => setPainelPeriodo({ periodo })}>
							Editar datas
						</Button>
					)}
				</div>
			</Surface>

			<DataTable
				title="Ofertas do período"
				columns={colunas}
				rows={linhas}
				getRowKey={(l) => l.chave}
				loading={carregando}
				pageSize={Math.max(linhas.length, 1)}
				rotuloTotal={["oferta", "ofertas"]}
				cartoesNoCelular={["curso", "fase", "oferta", "janela", "prazos", "acoes"]}
			/>

			<PainelPeriodo
				open={Boolean(painelPeriodo)}
				periodo={painelPeriodo?.periodo ?? null}
				sugestao={proximoPeriodo(periodos)}
				onClose={() => setPainelPeriodo(null)}
				onSalvo={(p, criado) => {
					setPainelPeriodo(null);
					recarregarPeriodos();
					if (criado) selecionar({ ano: p.ano, semestre: p.semestre });
					recarregar();
				}}
			/>

			<PainelOferta
				oferta={configurar}
				periodo={periodo}
				onClose={() => setConfigurar(null)}
				onSalvo={() => {
					setConfigurar(null);
					recarregar();
				}}
			/>

			<ConfirmDialog
				open={Boolean(confirmar)}
				danger={confirmar?.acao === "fechar"}
				title={confirmar?.acao === "fechar" ? "Fechar oferta" : "Abrir oferta"}
				description={
					!confirmar
						? ""
						: confirmar.acao === "fechar"
							? `Fechar a oferta de ${faseTexto(confirmar.linha.fase)} de ${confirmar.linha.nomeCurso} em ${rotulo}? As datas de defesa e os prazos dela também serão removidos.${
									(confirmar.linha.oferta?.vagasCadastradas ?? 0) > 0
										? confirmar.linha.oferta?.vagasCadastradas === 1
											? " O registro de vagas de orientação cadastrado também será apagado."
											: ` Os ${confirmar.linha.oferta?.vagasCadastradas} registros de vagas de orientação (geral, áreas e temas) também serão apagados.`
										: ""
								} Só é possível fechar ofertas sem TCCs e sem disponibilidades de banca.`
							: `Abrir a oferta de ${faseTexto(confirmar.linha.fase)} de ${confirmar.linha.nomeCurso} em ${rotulo}? Os discentes do curso passam a poder iniciar o TCC nesta fase e período.${
									confirmar.linha.fase === 1 ? " As vagas de orientação do período anterior (geral, áreas e temas) serão copiadas." : ""
								}`
				}
				confirmLabel={confirmar?.acao === "fechar" ? "Fechar oferta" : "Abrir oferta"}
				busy={ocupado}
				onConfirm={executar}
				onClose={() => setConfirmar(null)}
			/>
		</>
	);
}
