import axiosInstance from "../auth/axios";
import { getErrorMessage } from "../utils/apiError";
import type { Dicente } from "../types/dicente";
import type { ResultadoUsuario } from "./usuarios-service";

export interface DicentePayload {
	matricula: string | number;
	nome: string;
	email: string;
	/** ID UFFS; só é aceito enquanto o discente não tem usuário. */
	id_usuario?: string;
	/** Curso vinculado ao usuário (usuario_curso). A API valida como inteiro. */
	id_curso?: number;
}

// GET - Buscar dicente por ID de usuário
export async function getDicenteByUsuario(
	usuarioId: string,
): Promise<Dicente> {
	try {
		const response = await axiosInstance.get<Dicente>(
			`/dicentes/usuario/${usuarioId}`,
		);
		return response;
	} catch (error) {
		console.error("Erro ao buscar dicente por usuário:", error);
		throw new Error(getErrorMessage(error, "Erro ao buscar dicente"));
	}
}

// GET - Buscar todos os dicentes
export async function getDicentes(): Promise<Dicente[]> {
	try {
		const response = await axiosInstance.get<{ dicentes: Dicente[] }>(
			"/dicentes",
		);
		return response.dicentes || [];
	} catch (error) {
		console.error("Erro ao buscar dicentes:", error);
		throw new Error(getErrorMessage(error, "Erro ao buscar dicentes"));
	}
}

// POST - Criar novo dicente
/** Discente com os TCCs que atendem aos filtros (quando há filtros de período/curso). */
export interface DicenteComTccs extends Dicente {
	trabalhosConclusao?: { id: number; ano: number; semestre: number; id_curso: number; fase: number }[];
}

// GET - Discentes com TCC no período/curso informados (sem filtros: todos os discentes)
export async function getDicentesFiltrados(filtros: {
	ano?: number;
	semestre?: number;
	desde_ano?: number;
	desde_semestre?: number;
	id_curso?: string;
}): Promise<DicenteComTccs[]> {
	const params = new URLSearchParams();
	if (filtros.desde_ano) params.set("desde_ano", String(filtros.desde_ano));
	if (filtros.desde_semestre) params.set("desde_semestre", String(filtros.desde_semestre));
	if (filtros.ano) params.set("ano", String(filtros.ano));
	if (filtros.semestre) params.set("semestre", String(filtros.semestre));
	if (filtros.id_curso) params.set("id_curso", filtros.id_curso);
	const query = params.toString();
	try {
		const response = await axiosInstance.get<{ dicentes: DicenteComTccs[] }>(`/dicentes${query ? `?${query}` : ""}`);
		return response.dicentes || [];
	} catch (error) {
		console.error("Erro ao buscar dicentes:", error);
		throw new Error(getErrorMessage(error, "Erro ao buscar discentes"));
	}
}

export async function createDicente(
	data: DicentePayload,
): Promise<ResultadoUsuario> {
	try {
		return await axiosInstance.post<ResultadoUsuario>("/dicentes", { formData: data });
	} catch (error) {
		console.error("Erro ao criar dicente:", error);
		throw error;
	}
}

// PUT - Atualizar dicente existente
export async function updateDicente(
	matricula: string,
	data: Partial<DicentePayload>,
): Promise<ResultadoUsuario> {
	try {
		return await axiosInstance.put<ResultadoUsuario>(`/dicentes/${matricula}`, { formData: data });
	} catch (error) {
		console.error("Erro ao atualizar dicente:", error);
		throw error;
	}
}

/** TCC do período e orientação para um discente já cadastrado. */
export interface OrientacaoDicentePayload {
	ano: number;
	semestre: number;
	fase: number;
	id_curso: number;
	codigo_docente: string;
}

// POST - Criar TCC + orientação para o discente
export async function criarOrientacao(matricula: string, data: OrientacaoDicentePayload): Promise<{ status?: string }> {
	try {
		return await axiosInstance.post<{ status?: string }>(`/dicentes/${encodeURIComponent(matricula)}/orientacao`, {
			formData: data,
		});
	} catch (error) {
		console.error("Erro ao criar orientação do dicente:", error);
		throw error;
	}
}

// DELETE - Remover dicente
export async function deleteDicente(matricula: string): Promise<unknown> {
	try {
		const response = await axiosInstance.delete<{ data: unknown }>(
			`/dicentes/${matricula}`,
		);
		return response.data;
	} catch (error) {
		console.error("Erro ao deletar dicente:", error);
		throw error;
	}
}

// Exportação padrão para manter compatibilidade
const dicentesService = {
	getDicentesFiltrados,
	getDicenteByUsuario,
	getDicentes,
	createDicente,
	updateDicente,
	deleteDicente,
	criarOrientacao,
};

export default dicentesService;
