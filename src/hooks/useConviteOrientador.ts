import { useState, useEffect } from "react";
import conviteOrientadorService from "../services/convite-orientador-service";
import conviteOrientadorController from "../controllers/convite-orientador-controller";
import type { Docente } from "../types/docente";
import type { Convite } from "../types/convite";
import type { TemaSugerido } from "../types/tema-tcc";

interface UseConviteOrientadorParams {
	open: boolean;
	idCurso: number | string;
	idTcc: number;
	conviteExistente?: Convite | null;
	fase?: number;
	onConviteEnviado?: () => void;
	onClose: () => void;
	/** Docente já escolhido ao abrir (ex.: a partir do catálogo de temas). */
	orientadorInicial?: string;
	/** Tema escolhido no catálogo; vai no convite enquanto o docente dele estiver selecionado. */
	temaInicial?: TemaSugerido | null;
}

/**
 * Hook customizado para gerenciar convites de orientação
 */
export function useConviteOrientador({
	open,
	idCurso,
	idTcc,
	conviteExistente = null,
	fase = 1,
	onConviteEnviado,
	onClose,
	orientadorInicial,
	temaInicial = null,
}: UseConviteOrientadorParams) {
	// Estados de dados
	const [orientadores, setOrientadores] = useState<Docente[]>([]);
	const [orientadorSelecionado, setOrientadorSelecionado] = useState("");
	const [mensagem, setMensagem] = useState("");
	const [tema, setTema] = useState<TemaSugerido | null>(null);
	// O tema só acompanha o convite do docente dele (trocar de docente o descarta).
	const temaDoConvite = tema && tema.codigo_docente === orientadorSelecionado ? tema : null;

	// Estados de UI
	const [loading, setLoading] = useState(false);
	const [loadingOrientadores, setLoadingOrientadores] = useState(false);
	const [error, setError] = useState("");

	// Processar convite existente
	const conviteProcessado =
		conviteOrientadorController.processarConviteExistente(conviteExistente);
	const modoVisualizacao =
		conviteOrientadorController.isModoVisualizacao(conviteExistente);

	// Carregar orientadores quando o modal abrir
	useEffect(() => {
		if (open && idCurso) {
			carregarOrientadores();
			if (conviteExistente) {
				setOrientadorSelecionado(conviteExistente.codigo_docente);
				setMensagem(conviteExistente.mensagem_envio || "");
			} else if (orientadorInicial) {
				setOrientadorSelecionado(orientadorInicial);
				setTema(temaInicial);
			}
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [open, conviteExistente, idCurso]);

	// Carregar orientadores via API
	async function carregarOrientadores() {
		try {
			setLoadingOrientadores(true);
			const docentes =
				await conviteOrientadorService.getOrientadoresPorCurso(
					Number(idCurso),
				);
			setOrientadores(docentes);
		} catch (error) {
			console.error("Erro ao carregar orientadores do curso:", error);
			setError(error instanceof Error ? error.message : "");
		} finally {
			setLoadingOrientadores(false);
		}
	}

	// Handler para enviar convite
	async function handleEnviarConvite() {
		// Validação
		const validacao =
			conviteOrientadorController.validarOrientadorSelecionado(
				orientadorSelecionado,
			);

		if (!validacao.valido) {
			setError(validacao.erro ?? "");
			return;
		}

		try {
			setLoading(true);
			setError("");

			// Preparar dados do convite
			const dadosConvite =
				conviteOrientadorController.prepararDadosConviteOrientacao(
					idTcc,
					orientadorSelecionado,
					mensagem,
					fase,
					temaDoConvite?.id,
				);

			// Enviar convite via service
			await conviteOrientadorService.enviarConviteOrientacao(
				dadosConvite,
			);

			// Callback de sucesso
			if (onConviteEnviado) {
				onConviteEnviado();
			}

			handleClose();
		} catch (error) {
			console.error("Erro ao enviar convite:", error);
			setError(error instanceof Error ? error.message : "");
		} finally {
			setLoading(false);
		}
	}

	// Handler para fechar modal
	function handleClose() {
		setOrientadorSelecionado("");
		setMensagem("");
		setTema(null);
		setError("");
		onClose();
	}

	return {
		// Estados de dados
		orientadores,
		orientadorSelecionado,
		setOrientadorSelecionado,
		mensagem,
		setMensagem,
		/** Tema que vai no convite (null = sem tema). */
		tema: temaDoConvite,
		removerTema: () => setTema(null),

		// Estados de UI
		loading,
		loadingOrientadores,
		error,

		// Dados processados
		conviteProcessado,
		modoVisualizacao,

		// Handlers
		handleEnviarConvite,
		handleClose,
	};
}
