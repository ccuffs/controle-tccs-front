import {
	useState,
	useEffect,
	useRef,
	useImperativeHandle,
	type Ref,
} from "react";
import { useAuth } from "../contexts/AuthContext";
import disponibilidadeBancaService from "../services/disponibilidade-banca-service";
import disponibilidadeBancaController, { type MapaBloqueios } from "../controllers/disponibilidade-banca-controller";
import visaoGeralService from "../services/visao-geral-service";
import { ehApenasBanca } from "../components/layout/navegacao";
import type { GradeDisponibilidade } from "../types/defesa";
import type { BancaCurso, OrientadorCurso } from "../types/curso";

type MapaDisponibilidades = Record<string, boolean>;

/** Controle exposto pela tela de disponibilidade para bloquear a saída com alterações não salvas. */
export interface GerenciarDisponibilidadeHandle {
	hasUnsavedChanges: () => boolean;
	confirmNavigation: () => boolean;
}

/**
 * Coordenação (perfis Coordenador e Administrador): os cursos vêm de fora (os da coordenação), a
 * grade é sempre de um docente escolhido e só para consulta.
 */
export interface OpcoesCoordenacao {
	cursos: { id: number | string; nome?: string | null }[];
}

export function useGerenciarDisponibilidadeBanca(
	ref: Ref<GerenciarDisponibilidadeHandle>,
	coordenacao?: OpcoesCoordenacao,
) {
	const { usuario, gruposUsuario } = useAuth();
	const modoCoordenacao = Boolean(coordenacao);

	/** Mesma regra do perfil Banca: os cursos vêm de banca_curso, não de orientadores_curso. */
	const isBanca = ehApenasBanca(gruposUsuario ?? []);

	const [loading, setLoading] = useState(false);
	const [error, setError] = useState("");
	const [success, setSuccess] = useState("");
	const [cursos, setCursos] = useState<unknown[]>([]);
	const [cursoSelecionado, setCursoSelecionado] = useState<string | number>(
		"",
	);
	const [ano, setAno] = useState<string | number>(
		disponibilidadeBancaController.getAnoSemestreAtual().ano,
	);
	const [semestre, setSemestre] = useState<string | number>(
		disponibilidadeBancaController.getAnoSemestreAtual().semestre,
	);
	const [fase, setFase] = useState<string | number>(1);
	/** Docente cuja grade é consultada (outro orientador ou banca do curso); null = a própria, editável. */
	const [docenteConsulta, setDocenteConsulta] = useState<string | null>(null);
	const somenteLeitura = modoCoordenacao || (docenteConsulta !== null && docenteConsulta !== usuario?.id);
	/** Última busca da grade: respostas de buscas anteriores (outro docente, curso ou fase) são descartadas. */
	const ultimaBusca = useRef(0);
	const [grade, setGrade] = useState<GradeDisponibilidade | null>(null);
	const [disponibilidades, setDisponibilidades] = useState<MapaDisponibilidades>(
		{},
	);
	const [disponibilidadesOriginais, setDisponibilidadesOriginais] =
		useState<MapaDisponibilidades>({});
	const [bloqueados, setBloqueados] = useState<MapaBloqueios>(new Map());
	const [rows, setRows] = useState<ReturnType<typeof disponibilidadeBancaController.gerarRowsDataGrid>>(
		[],
	);
	const [showConfirmDialog, setShowConfirmDialog] = useState(false);
	const [pendingNavigation, setPendingNavigation] = useState<string | null>(
		null,
	);

	// Calcular número de alterações
	const calcularNumeroAlteracoes = () => {
		return disponibilidadeBancaController.calcularNumeroAlteracoes(
			disponibilidades,
			disponibilidadesOriginais,
		);
	};

	// Expor métodos para o componente pai
	useImperativeHandle(ref, () => ({
		hasUnsavedChanges: () => {
			return calcularNumeroAlteracoes() > 0;
		},
		confirmNavigation: () => {
			const alteracoes = calcularNumeroAlteracoes();
			if (alteracoes > 0) {
				setShowConfirmDialog(true);
				return false;
			}
			return true;
		},
	}));

	// Buscar cursos do orientador
	useEffect(() => {
		if (!modoCoordenacao) getCursosOrientador();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	// Coordenação: cursos da coordenação; mantém o escolhido se ainda estiver na lista.
	const cursosCoordenacao = coordenacao?.cursos;
	useEffect(() => {
		if (!cursosCoordenacao) return;
		setCursos(cursosCoordenacao);
		setCursoSelecionado((atual) =>
			cursosCoordenacao.some((c) => String(c.id) === String(atual)) ? atual : (cursosCoordenacao[0]?.id ?? ""),
		);
	}, [cursosCoordenacao]);

	// Buscar grade quando filtros mudarem (na coordenação, só com um docente escolhido)
	useEffect(() => {
		if (cursoSelecionado && (!modoCoordenacao || docenteConsulta)) {
			buscarGradeDisponibilidade();
		} else {
			setGrade(null);
			setRows([]);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [cursoSelecionado, ano, semestre, fase, docenteConsulta]);

	// Gerar linhas para o DataGrid
	useEffect(() => {
		const novasRows = disponibilidadeBancaController.gerarRowsDataGrid(
			grade,
			disponibilidades,
			bloqueados,
		);
		setRows(novasRows);
	}, [grade, disponibilidades, bloqueados]);

	// Gerenciar aviso de navegação
	useEffect(() => {
		const handleBeforeUnload = (event: BeforeUnloadEvent) => {
			const alteracoes = calcularNumeroAlteracoes();
			if (alteracoes > 0) {
				event.preventDefault();
				event.returnValue =
					"Você tem alterações não sincronizadas. Deseja realmente sair?";
				return "Você tem alterações não sincronizadas. Deseja realmente sair?";
			}
		};

		window.addEventListener("beforeunload", handleBeforeUnload);

		return () => {
			window.removeEventListener("beforeunload", handleBeforeUnload);
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [disponibilidades, disponibilidadesOriginais]);

	// Interceptar navegação
	useEffect(() => {
		const handleLinkClick = (event: MouseEvent) => {
			const target = (event.target as HTMLElement).closest("a");
			if (
				target &&
				target.href &&
				!target.href.includes("#") &&
				!target.closest('[role="tabpanel"]')
			) {
				const alteracoes = calcularNumeroAlteracoes();
				if (alteracoes > 0) {
					event.preventDefault();
					setPendingNavigation(target.href);
					setShowConfirmDialog(true);
				}
			}
		};

		const handleNavbarClick = (event: MouseEvent) => {
			const listItemButton = (event.target as HTMLElement).closest(
				'[role="button"]',
			);
			if (listItemButton && listItemButton.closest(".MuiDrawer-paper")) {
				const alteracoes = calcularNumeroAlteracoes();
				if (alteracoes > 0) {
					event.preventDefault();
					event.stopPropagation();
					event.stopImmediatePropagation();
					setShowConfirmDialog(true);
				}
			}
		};

		const handleTitleClick = (event: MouseEvent) => {
			const titleElement = (event.target as HTMLElement).closest(
				'[data-testid="system-title"]',
			);
			if (titleElement) {
				const alteracoes = calcularNumeroAlteracoes();
				if (alteracoes > 0) {
					event.preventDefault();
					event.stopPropagation();
					event.stopImmediatePropagation();
					setShowConfirmDialog(true);
				}
			}
		};

		document.addEventListener("click", handleLinkClick);
		document.addEventListener("click", handleNavbarClick, true);
		document.addEventListener("click", handleTitleClick, true);

		return () => {
			document.removeEventListener("click", handleLinkClick);
			document.removeEventListener("click", handleNavbarClick, true);
			document.removeEventListener("click", handleTitleClick, true);
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [disponibilidades, disponibilidadesOriginais]);

	async function getCursosOrientador() {
		try {
			const codigoDocente = usuario?.id;
			if (!codigoDocente) {
				setCursos([]);
				return;
			}
			const cursosDocente: (OrientadorCurso | BancaCurso)[] = isBanca
				? await disponibilidadeBancaService.getCursosBanca(codigoDocente)
				: await disponibilidadeBancaService.getCursosOrientador(codigoDocente);
			const cursosExtraidos =
				disponibilidadeBancaController.extrairCursos(cursosDocente);
			setCursos(cursosExtraidos);

			if (cursosDocente.length === 1) {
				setCursoSelecionado(cursosDocente[0]?.curso?.id ?? "");
			}
		} catch (error) {
			setCursos([]);
			setError(error instanceof Error ? error.message : "");
		}
	}

	async function buscarGradeDisponibilidade() {
		if (!cursoSelecionado) return;
		const busca = ++ultimaBusca.current;
		const atual = () => busca === ultimaBusca.current;

		try {
			setLoading(true);
			setError("");

			const codigoDocente = docenteConsulta && somenteLeitura ? docenteConsulta : (usuario?.id ?? "");

			// Buscar ofertas
			const ofertas = await disponibilidadeBancaService.getOfertasTcc({
				ano,
				semestre,
				id_curso: cursoSelecionado,
				fase,
			});

			if (!atual()) return;
			if (ofertas && ofertas.length > 0) {
				const oferta = ofertas[0];
				if (!oferta) return;

				// Buscar grade
				const gradeData =
					await disponibilidadeBancaService.getGradeDisponibilidade(
						codigoDocente,
						oferta.ano,
						oferta.semestre,
						oferta.id_curso,
						oferta.fase,
					);

				if (!atual()) return;
				if (gradeData) {
					setGrade(gradeData);

					// Converter disponibilidades
					const disponibilidadesMap =
						disponibilidadeBancaController.converterDisponibilidadesParaMapa(
							gradeData.disponibilidades,
						);

					// Inicializar todas as disponibilidades
					const todasDisponibilidades =
						disponibilidadeBancaController.inicializarTodasDisponibilidades(
							gradeData.horarios,
							gradeData.datas,
							disponibilidadesMap,
						);

					setDisponibilidades(todasDisponibilidades);
					setDisponibilidadesOriginais({ ...todasDisponibilidades });

					// Defesas do docente no período (como orientador ou banca), de qualquer curso/fase:
					// GET /dashboard/defesas-agendadas já traz discente, título, local e banca.
					try {
						// Em consulta, a agenda completa filtrada pelo docente consultado (a API só aceita o próprio código).
						const { itens: defesas } = somenteLeitura
							? await visaoGeralService.defesas(
									{ ano: Number(oferta.ano), semestre: Number(oferta.semestre), id_curso: String(oferta.id_curso) },
									{ agenda_geral: true, codigo_participante: codigoDocente },
								)
							: await visaoGeralService.defesas({
									ano: Number(oferta.ano),
									semestre: Number(oferta.semestre),
									codigo_docente: codigoDocente,
								});

						if (!atual()) return;
						const novosBloqueados =
							disponibilidadeBancaController.processarDefesasParaBloqueios(
								defesas,
							);
						setBloqueados(novosBloqueados);

						// Consulta: nada é gravado (a limpeza abaixo é da própria grade).
						if (somenteLeitura) return;

						// Remover disponibilidades bloqueadas do banco
						try {
							const existentesBloqueados =
								disponibilidadeBancaController.filtrarDisponibilidadesBloqueadas(
									gradeData.disponibilidades || [],
									novosBloqueados,
								);

							if (existentesBloqueados.length > 0) {
								await Promise.allSettled(
									existentesBloqueados.map((d) =>
										disponibilidadeBancaService.removerDisponibilidade(
											oferta.ano,
											oferta.semestre,
											oferta.id_curso,
											oferta.fase,
											codigoDocente,
											d.data_defesa,
											d.hora_defesa,
										),
									),
								);

								// Atualizar localmente (também o estado salvo: a limpeza já foi gravada)
								const desmarcar = (prev: MapaDisponibilidades) => {
									const copia = { ...prev };
									existentesBloqueados.forEach((d) => {
										copia[
											`${d.data_defesa}-${d.hora_defesa}`
										] = false;
									});
									return copia;
								};
								setDisponibilidades(desmarcar);
								setDisponibilidadesOriginais(desmarcar);
							}
						} catch (eDel) {
							// Ignora falhas de limpeza
						}
					} catch (e) {
						if (atual()) setBloqueados(new Map());
					}
				}
			} else {
				setGrade(null);
				setError(
					"Nenhuma oferta encontrada para os critérios selecionados",
				);
			}
		} catch (error) {
			if (!atual()) return;
			console.error("Erro ao buscar grade de disponibilidade:", error);
			setError(
				error instanceof Error
					? error.message
					: "Erro ao carregar grade de disponibilidade",
			);
			setGrade(null);
			setBloqueados(new Map());
		} finally {
			if (atual()) setLoading(false);
		}
	}

	function handleCheckboxChange(data: string, hora: string, checked: boolean) {
		if (!cursoSelecionado || somenteLeitura) return;

		const keyBloq = `${data}-${hora}`;
		if (disponibilidadeBancaController.isSlotBloqueado(bloqueados, keyBloq))
			return;

		const key = `${data}-${hora}`;
		setDisponibilidades((prev) => ({
			...prev,
			[key]: checked,
		}));
	}

	function handleHeaderClick(data: string) {
		if (!cursoSelecionado || !grade || somenteLeitura) return;

		const novasDisponibilidades =
			disponibilidadeBancaController.alternarSelecaoData(
				data,
				grade,
				disponibilidades,
				bloqueados,
			);

		setDisponibilidades(novasDisponibilidades);
	}

	async function sincronizarDisponibilidades() {
		if (somenteLeitura) return;
		if (!cursoSelecionado || !ano || !semestre) {
			setError(
				"Selecione curso, ano, semestre e fase antes de sincronizar",
			);
			return;
		}

		try {
			setLoading(true);
			setError("");

			const codigoDocente = usuario?.id ?? "";

			// Buscar oferta
			const ofertas = await disponibilidadeBancaService.getOfertasTcc({
				ano,
				semestre,
				id_curso: cursoSelecionado,
				fase,
			});

			if (ofertas && ofertas.length > 0) {
				// Preparar disponibilidades para envio
				const disponibilidadesParaEnviar =
					disponibilidadeBancaController.prepararDisponibilidadesParaEnvio(
						grade,
						disponibilidades,
						bloqueados,
						ano,
						semestre,
						cursoSelecionado,
						fase,
						codigoDocente,
					);

				// Sincronizar
				await disponibilidadeBancaService.sincronizarDisponibilidades(
					disponibilidadesParaEnviar,
				);

				// Atualizar estado original
				setDisponibilidadesOriginais({ ...disponibilidades });

				setSuccess("Disponibilidades sincronizadas com sucesso!");
				setTimeout(() => setSuccess(""), 3000);
			} else {
				setError(
					"Nenhuma oferta encontrada para os critérios selecionados",
				);
			}
		} catch (error) {
			console.error("Erro ao sincronizar disponibilidades:", error);
			setError(
				error instanceof Error
					? error.message
					: "Erro ao sincronizar disponibilidades",
			);
		} finally {
			setLoading(false);
		}
	}

	/** Volta a grade ao último estado salvo, sem recarregar a página. */
	function descartarAlteracoes() {
		setDisponibilidades({ ...disponibilidadesOriginais });
	}

	function handleConfirmNavigation() {
		setShowConfirmDialog(false);
		if (pendingNavigation) {
			window.location.href = pendingNavigation;
			setPendingNavigation(null);
		}
	}

	function handleCancelNavigation() {
		setShowConfirmDialog(false);
		setPendingNavigation(null);
	}

	async function handleSincronizarESair() {
		await sincronizarDisponibilidades();
		setShowConfirmDialog(false);
		if (pendingNavigation) {
			window.location.href = pendingNavigation;
			setPendingNavigation(null);
		}
	}

	return {
		// Estados de filtros
		cursos,
		cursoSelecionado,
		setCursoSelecionado,
		ano,
		setAno,
		semestre,
		setSemestre,
		fase,
		setFase,
		docenteConsulta,
		setDocenteConsulta,
		somenteLeitura,
		/** Busca a grade de novo (ex.: depois de editar ou cancelar uma defesa). */
		recarregar: buscarGradeDisponibilidade,
		// Estados de dados
		grade,
		disponibilidades,
		bloqueados,
		rows,
		// Estados de UI
		loading,
		error,
		success,
		showConfirmDialog,
		// Funções
		calcularNumeroAlteracoes,
		handleCheckboxChange,
		handleHeaderClick,
		sincronizarDisponibilidades,
		descartarAlteracoes,
		handleConfirmNavigation,
		handleCancelNavigation,
		handleSincronizarESair,
	};
}
