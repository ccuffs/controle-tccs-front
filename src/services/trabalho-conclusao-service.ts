import axiosInstance from "../auth/axios";
import { getErrorMessage } from "../utils/apiError";
import type { PrazosJornada } from "../types/calendario";
import type { TrabalhoConclusao } from "../types/trabalho-conclusao";

/** 404 de uma API anterior à resposta "200 sem corpo" para quem ainda não tem TCC. */
const ehNaoEncontrado = (error: unknown) =>
	(error as { response?: { status?: number } })?.response?.status === 404;

// GET - Buscar trabalho de conclusão por discente (mais recente, qualquer semestre).
// Sem TCC, a API responde 200 sem corpo: devolve null.
export async function getTrabalhoConclusaoByDiscente(
	matricula: string,
): Promise<TrabalhoConclusao | null> {
	try {
		const response = await axiosInstance.get<TrabalhoConclusao | "">(
			`/trabalho-conclusao/discente/${matricula}`,
		);
		return response || null;
	} catch (error) {
		if (ehNaoEncontrado(error)) return null;
		console.error("Erro ao buscar trabalho de conclusão:", error);
		throw new Error(
			getErrorMessage(error, "Erro ao buscar trabalho de conclusão"),
		);
	}
}

// GET - Buscar trabalho de conclusão do discente na oferta/semestre atual (null se não houver)
export async function getTrabalhoConclusaoByDiscenteOfertaAtual(
	matricula: string,
): Promise<TrabalhoConclusao | null> {
	try {
		const response = await axiosInstance.get<TrabalhoConclusao | "">(
			`/trabalho-conclusao/discente/${matricula}/oferta-atual`,
		);
		return response || null;
	} catch (error: unknown) {
		if (ehNaoEncontrado(error)) return null;
		console.error(
			"Erro ao buscar trabalho de conclusão da oferta atual:",
			error,
		);
		throw new Error(
			getErrorMessage(
				error,
				"Erro ao buscar trabalho de conclusão da oferta atual",
			),
		);
	}
}

// GET - TCCs do próprio discente num período (a API restringe à matrícula de quem pede),
// com orientações e defesas (banca, datas e notas).
export async function getMeusTrabalhosNoPeriodo(periodo: {
	ano: number;
	semestre: number;
}): Promise<TrabalhoConclusao[]> {
	try {
		const response = await axiosInstance.get<{ trabalhos?: TrabalhoConclusao[] }>(
			`/trabalho-conclusao?ano=${periodo.ano}&semestre=${periodo.semestre}`,
		);
		return response.trabalhos || [];
	} catch (error) {
		console.error("Erro ao buscar trabalhos de conclusão do período:", error);
		throw new Error(
			getErrorMessage(error, "Erro ao buscar o TCC do período"),
		);
	}
}

// GET - Todos os TCCs do próprio discente (a API restringe à matrícula de quem pede)
export async function getMeusTrabalhos(): Promise<TrabalhoConclusao[]> {
	try {
		const response = await axiosInstance.get<{ trabalhos?: TrabalhoConclusao[] }>("/trabalho-conclusao");
		return response.trabalhos || [];
	} catch (error) {
		throw new Error(getErrorMessage(error, "Erro ao buscar seus TCCs"));
	}
}

// Exportação padrão
const trabalhoConclusaoService = {
	getTrabalhoConclusaoByDiscente,
	getTrabalhoConclusaoByDiscenteOfertaAtual,
	getMeusTrabalhosNoPeriodo,
	getMeusTrabalhos,
};

export default trabalhoConclusaoService;

/**
 * GET - Prazos da jornada do TCC: cada marco da fase com prazo, cumprimento e atraso, pela mesma
 * regra do acompanhamento e do dashboard. Mesmo acesso de GET /trabalho-conclusao/:id.
 */
export async function buscarPrazosTcc(id: number): Promise<PrazosJornada> {
	return axiosInstance.get<PrazosJornada>(`/trabalho-conclusao/${id}/prazos`);
}

/**
 * POST - Marca o TCC como desistente (orientador principal, coordenação ou admin). A API remove as
 * bancas futuras, devolve os horários dos docentes e encerra os convites de banca da fase.
 */
export async function marcarDesistencia(id: number, motivo?: string | null): Promise<void> {
	try {
		await axiosInstance.post(`/trabalho-conclusao/${id}/desistencia`, { motivo: motivo?.trim() || null });
	} catch (error) {
		throw new Error(getErrorMessage(error, "Erro ao marcar a desistência"));
	}
}

/** DELETE - Desfaz a desistência (bancas e convites encerrados não voltam). */
export async function desfazerDesistencia(id: number): Promise<void> {
	try {
		await axiosInstance.delete(`/trabalho-conclusao/${id}/desistencia`);
	} catch (error) {
		throw new Error(getErrorMessage(error, "Erro ao desfazer a desistência"));
	}
}
