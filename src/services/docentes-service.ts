import axiosInstance from "../auth/axios";
import { getErrorMessage } from "../utils/apiError";
import type { Docente } from "../types/docente";
import type { ResultadoUsuario } from "./usuarios-service";

export type PapelDocente = "orientador" | "banca";

export interface DocentePayload {
	codigo: string;
	email: string;
	nome: string;
	sala?: number | string | null;
	siape?: number | string | null;
	/** Curso dos papéis (A API valida como inteiro). */
	id_curso?: number;
	/** Papéis no curso: orientador (orientadores_curso) e/ou banca (banca_curso). */
	papeis?: PapelDocente[];
	/** ID UFFS; só é aceito enquanto o docente não tem usuário. */
	id_usuario?: string;
}

// GET - Buscar todos os docentes
export async function getDocentes(): Promise<Docente[]> {
	try {
		const response = await axiosInstance.get<{ docentes: Docente[] }>(
			"/docentes",
		);
		return response.docentes || [];
	} catch (error) {
		console.error("Erro ao buscar docentes:", error);
		throw new Error(getErrorMessage(error, "Erro ao buscar docentes"));
	}
}

// POST - Criar novo docente
export async function createDocente(
	data: DocentePayload,
): Promise<ResultadoUsuario> {
	try {
		return await axiosInstance.post<ResultadoUsuario>("/docentes", { formData: data });
	} catch (error) {
		console.error("Erro ao criar docente:", error);
		throw error;
	}
}

// PUT - Atualizar docente (codigo identifica o registro)
export async function updateDocente(data: Partial<DocentePayload> & { codigo: string }): Promise<ResultadoUsuario> {
	try {
		return await axiosInstance.put<ResultadoUsuario>("/docentes", { formData: data });
	} catch (error) {
		console.error("Erro ao atualizar docente:", error);
		throw error;
	}
}

// Exportação padrão para manter compatibilidade
const docentesService = {
	updateDocente,
	getDocentes,
	createDocente,
};

export default docentesService;
