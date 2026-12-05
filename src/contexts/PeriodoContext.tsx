import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
	type ReactNode,
} from "react";
import { useLocation } from "react-router";
import { perfilPermitidoDaUrl } from "../components/layout/navegacao";
import dashboardService from "../services/dashboard-service";
import trabalhoConclusaoService from "../services/trabalho-conclusao-service";
import type { AnoSemestre } from "../types/dashboard";
import { useAuth } from "./AuthContext";

/**
 * Primeiro período visível nos perfis Coordenador, Orientador e Banca: os anteriores
 * não aparecem no seletor e "Todos os períodos" significa "a partir deste".
 */
export const PRIMEIRO_PERIODO_EQUIPE: AnoSemestre = { ano: 2026, semestre: 1 };

/** Escolha do seletor do topo: um período específico ou todos. */
export type EscolhaPeriodo = AnoSemestre | "todos";

/**
 * Filtro de período para listagens. Com "Todos os períodos" fica vazio (Administrador e discente) ou
 * traz só o limite inferior desde_ano/desde_semestre (docentes, coordenação e banca).
 */
export interface FiltroPeriodo {
	ano?: number;
	semestre?: number;
	desde_ano?: number;
	desde_semestre?: number;
}

interface PeriodoContextValue {
	/** Períodos que o usuário pode escolher no perfil atual, do mais recente ao mais antigo. */
	periodos: AnoSemestre[];
	/** Período letivo atual segundo a API (/ano-semestre/atual). */
	atual: AnoSemestre | null;
	/**
	 * Escolha do seletor do topo (padrão: atual). Numa tela de um período só, "todos" aparece
	 * como o período atual.
	 */
	escolha: EscolhaPeriodo | null;
	/** O seletor oferece "Todos os períodos" (não oferece nas telas de um período só). */
	permiteTodos: boolean;
	/** "Todos os períodos" está selecionado. */
	todos: boolean;
	/** Para listagens: { ano, semestre } do período escolhido; com "todos", {} ou o limite "desde". */
	filtro: FiltroPeriodo;
	/**
	 * Para telas que mostram um único período (painéis, grade, vagas, importação):
	 * o período escolhido ou, com "todos", o atual.
	 */
	periodoEfetivo: AnoSemestre | null;
	selecionar: (escolha: EscolhaPeriodo) => void;
	/** Marca a tela aberta como de um período só (ver usePeriodoUnico); devolve a função que desfaz. */
	registrarPeriodoUnico: () => () => void;
	/** Busca de novo os períodos letivos (ex.: depois de criar ou editar um no Calendário do semestre). */
	recarregar: () => void;
	carregando: boolean;
}

const PeriodoContext = createContext<PeriodoContextValue>({
	periodos: [],
	atual: null,
	escolha: null,
	permiteTodos: true,
	todos: false,
	filtro: {},
	periodoEfetivo: null,
	selecionar: () => {},
	registrarPeriodoUnico: () => () => {},
	recarregar: () => {},
	carregando: true,
});

/**
 * A escolha vale para a sessão (sobrevive a recarregar a página), mas cada sessão nova
 * começa no período atual, para ninguém ficar num período antigo sem perceber.
 */
const CHAVE_STORAGE = "periodo_selecionado";

function lerPreferencia(): EscolhaPeriodo | null {
	try {
		const bruto = sessionStorage.getItem(CHAVE_STORAGE);
		if (!bruto) return null;
		const valor = JSON.parse(bruto) as Partial<AnoSemestre> | string;
		if (valor === "todos") return "todos";
		return typeof valor === "object" && typeof valor.ano === "number" && typeof valor.semestre === "number"
			? { ano: valor.ano, semestre: valor.semestre }
			: null;
	} catch {
		return null;
	}
}

function salvarPreferencia(escolha: EscolhaPeriodo) {
	try {
		sessionStorage.setItem(CHAVE_STORAGE, JSON.stringify(escolha));
	} catch {
		// preferência apenas de conveniência; ignora falha de storage
	}
}

export const mesmoPeriodo = (a: AnoSemestre | null | undefined, b: AnoSemestre | null | undefined) =>
	Boolean(a && b && a.ano === b.ano && a.semestre === b.semestre);

const naoAnterior = (p: AnoSemestre, limite: AnoSemestre) =>
	p.ano > limite.ano || (p.ano === limite.ano && p.semestre >= limite.semestre);

const decrescente = (a: AnoSemestre, b: AnoSemestre) => b.ano - a.ano || b.semestre - a.semestre;

/**
 * Quem vê quais períodos (pelo perfil da URL, não pelos grupos: um admin no perfil Coordenador
 * ou Orientador vê o mesmo que os demais):
 * - "livre": perfil Administrador, todos os períodos;
 * - "discente": só os períodos em que o aluno tem TCC, mais o atual (onde a jornada acontece);
 * - "equipe": docentes, coordenação e banca, de PRIMEIRO_PERIODO_EQUIPE em diante.
 */
type Restricao = "livre" | "discente" | "equipe";

export function PeriodoProvider({ children }: { children: ReactNode }) {
	const { isAuthenticated, gruposUsuario } = useAuth();
	const { pathname } = useLocation();
	// Rota de um perfil que o usuário não tem: vale como "equipe" até a guarda redirecionar
	// (sem buscar, por exemplo, os TCCs do discente com o token de um docente).
	const perfil = perfilPermitidoDaUrl(pathname, gruposUsuario);
	const restricao: Restricao = perfil === "administracao" ? "livre" : perfil === "discente" ? "discente" : "equipe";

	const [todosPeriodos, setTodosPeriodos] = useState<AnoSemestre[]>([]);
	const [periodosDoAluno, setPeriodosDoAluno] = useState<AnoSemestre[]>([]);
	const [atual, setAtual] = useState<AnoSemestre | null>(null);
	const [escolha, setEscolha] = useState<EscolhaPeriodo | null>(null);
	const [carregando, setCarregando] = useState(true);
	const [versao, setVersao] = useState(0);
	const recarregar = useCallback(() => setVersao((v) => v + 1), []);

	useEffect(() => {
		if (!isAuthenticated) return;
		let cancelado = false;
		(async () => {
			// Recarregar (versao > 0) não volta ao estado "carregando": a tela atual continua visível.
			if (versao === 0) setCarregando(true);
			try {
				const [lista, periodoAtual] = await Promise.all([
					dashboardService.getAnoSemestres(),
					dashboardService.getAnoSemestreAtual(),
				]);
				if (cancelado) return;
				const ordenados = [...lista]
					.map((p) => ({ ano: Number(p.ano), semestre: Number(p.semestre) }))
					.sort(decrescente);
				const atualNormalizado = { ano: Number(periodoAtual.ano), semestre: Number(periodoAtual.semestre) };
				const preferido = lerPreferencia();
				setTodosPeriodos(ordenados);
				setAtual(atualNormalizado);
				// Validada contra os períodos do perfil em `escolhaValida` (abaixo). Ao recarregar,
				// mantém a escolha que já estava na tela.
				setEscolha((anterior) => anterior ?? preferido ?? atualNormalizado);
			} catch (error) {
				console.error("Erro ao carregar períodos letivos:", error);
			} finally {
				if (!cancelado) setCarregando(false);
			}
		})();
		return () => {
			cancelado = true;
		};
	}, [isAuthenticated, versao]);

	// Discente: períodos dos próprios TCCs (a API restringe a listagem à matrícula de quem pede).
	useEffect(() => {
		if (!isAuthenticated || restricao !== "discente") return;
		let cancelado = false;
		trabalhoConclusaoService
			.getMeusTrabalhos()
			.then((lista) => {
				if (cancelado) return;
				const unicos = new Map(lista.map((t) => [`${t.ano}/${t.semestre}`, { ano: Number(t.ano), semestre: Number(t.semestre) }]));
				setPeriodosDoAluno([...unicos.values()]);
			})
			.catch(() => !cancelado && setPeriodosDoAluno([]));
		return () => {
			cancelado = true;
		};
	}, [isAuthenticated, restricao]);

	const periodos = useMemo(() => {
		if (restricao === "livre") return todosPeriodos;
		if (restricao === "equipe") return todosPeriodos.filter((p) => naoAnterior(p, PRIMEIRO_PERIODO_EQUIPE));
		const lista = [...periodosDoAluno];
		if (atual && !lista.some((p) => mesmoPeriodo(p, atual))) lista.push(atual);
		return lista.sort(decrescente);
	}, [restricao, todosPeriodos, periodosDoAluno, atual]);

	// Escolha fora dos períodos do perfil (ex.: preferência de outro perfil) volta ao atual.
	const escolhaValida = useMemo<EscolhaPeriodo | null>(() => {
		if (!escolha || escolha === "todos") return escolha;
		if (periodos.some((p) => mesmoPeriodo(p, escolha))) return escolha;
		if (atual && periodos.some((p) => mesmoPeriodo(p, atual))) return atual;
		return periodos[0] ?? atual;
	}, [escolha, periodos, atual]);

	const selecionar = useCallback((nova: EscolhaPeriodo) => {
		setEscolha(nova);
		salvarPreferencia(nova);
	}, []);

	// Ao trocar de perfil (ex.: Coordenador → Orientador), o seletor volta ao período atual.
	// Navegar dentro do mesmo perfil ou recarregar a página mantém a escolha.
	const perfilAnterior = useRef(perfil);
	useEffect(() => {
		if (!perfil) return;
		const anterior = perfilAnterior.current;
		perfilAnterior.current = perfil;
		if (anterior && anterior !== perfil && atual) selecionar(atual);
	}, [perfil, atual, selecionar]);

	// Telas de um período só (painéis, grade, vagas…) abertas agora: o seletor esconde "Todos os
	// períodos" e, se essa for a escolha, a tela usa o período atual. A escolha "todos" continua
	// guardada e volta a valer nas listagens.
	const [telasPeriodoUnico, setTelasPeriodoUnico] = useState(0);
	const registrarPeriodoUnico = useCallback(() => {
		setTelasPeriodoUnico((n) => n + 1);
		return () => setTelasPeriodoUnico((n) => n - 1);
	}, []);
	const permiteTodos = telasPeriodoUnico === 0;
	const escolhaEfetiva = escolhaValida === "todos" && !permiteTodos ? atual : escolhaValida;

	const todos = escolhaEfetiva === "todos";
	const especifico = escolhaEfetiva && escolhaEfetiva !== "todos" ? escolhaEfetiva : null;
	// Objeto estável enquanto os valores não mudam (telas usam o filtro como dependência de efeitos).
	const filtro = useMemo<FiltroPeriodo>(
		() =>
			especifico
				? { ano: especifico.ano, semestre: especifico.semestre }
				: restricao === "equipe"
					? { desde_ano: PRIMEIRO_PERIODO_EQUIPE.ano, desde_semestre: PRIMEIRO_PERIODO_EQUIPE.semestre }
					: {},
		[especifico?.ano, especifico?.semestre, restricao], // eslint-disable-line react-hooks/exhaustive-deps
	);

	const valor = useMemo<PeriodoContextValue>(() => {
		return {
			periodos,
			atual,
			escolha: escolhaEfetiva,
			permiteTodos,
			todos,
			filtro,
			periodoEfetivo: todos ? atual : especifico,
			selecionar,
			registrarPeriodoUnico,
			recarregar,
			carregando,
		};
	}, [
		periodos,
		atual,
		escolhaEfetiva,
		permiteTodos,
		todos,
		especifico,
		filtro,
		selecionar,
		registrarPeriodoUnico,
		recarregar,
		carregando,
	]);

	return <PeriodoContext.Provider value={valor}>{children}</PeriodoContext.Provider>;
}

export const usePeriodo = () => useContext(PeriodoContext);

/**
 * Para telas que mostram um único período (painéis, grade, vagas…): enquanto a tela está aberta,
 * o seletor do topo não oferece "Todos os períodos" e, se essa era a escolha, mostra o período atual.
 * `ativo` permite ligar só enquanto algo está aberto (ex.: um diálogo sempre montado).
 */
export function usePeriodoUnico(ativo = true) {
	const { registrarPeriodoUnico } = useContext(PeriodoContext);
	// Antes da pintura: o seletor não chega a mostrar "Todos" nesta tela.
	useLayoutEffect(() => (ativo ? registrarPeriodoUnico() : undefined), [ativo, registrarPeriodoUnico]);
}

export function rotuloPeriodo(periodo: EscolhaPeriodo | null | undefined): string {
	if (periodo === "todos") return "Todos";
	return periodo ? `${periodo.ano}/${periodo.semestre}` : "—";
}

/** O filtro como texto (para serviços que recebem strings); campos ausentes viram "". */
export function filtroComoTexto(filtro: FiltroPeriodo): {
	ano: string;
	semestre: string;
	desde_ano: string;
	desde_semestre: string;
} {
	const texto = (v?: number) => (v ? String(v) : "");
	return {
		ano: texto(filtro.ano),
		semestre: texto(filtro.semestre),
		desde_ano: texto(filtro.desde_ano),
		desde_semestre: texto(filtro.desde_semestre),
	};
}
