import axiosInstance from "../auth/axios";
import { getErrorMessage } from "../utils/apiError";
import type { BancaCurso } from "../types/curso";
import type { ResultadoUsuario } from "./usuarios-service";

// GET - Docentes de banca do curso (banca_curso)
export async function getBancaPorCurso(idCurso: number): Promise<BancaCurso[]> {
	try {
		const response = await axiosInstance.get<{ docentesBanca: BancaCurso[] }>(`/banca-curso/curso/${idCurso}`);
		return response.docentesBanca || [];
	} catch (error) {
		console.error("Erro ao buscar docentes de banca:", error);
		throw new Error(getErrorMessage(error, "Erro ao buscar docentes de banca"));
	}
}

// POST - Vincular docente como banca do curso (grupo BANCA no usuário)
export async function createBancaCurso(data: { codigo_docente: string; id_curso: number }): Promise<ResultadoUsuario> {
	try {
		return await axiosInstance.post<ResultadoUsuario>("/banca-curso", { formData: data });
	} catch (error) {
		console.error("Erro ao vincular banca:", error);
		throw error;
	}
}

// DELETE - Remover vínculo de banca
/** `removerGrupo`: tira também o grupo de banca do usuário (a API recusa se ainda for banca em outro curso). */
export async function deleteBancaCurso(idCurso: number | string, codigoDocente: string, removerGrupo = false): Promise<unknown> {
	try {
		return await axiosInstance.delete(`/banca-curso/${idCurso}/${encodeURIComponent(codigoDocente)}`, {
			params: removerGrupo ? { removerGrupo: true } : undefined,
		});
	} catch (error) {
		console.error("Erro ao remover vínculo de banca:", error);
		throw error;
	}
}

const bancaCursoService = { getBancaPorCurso, createBancaCurso, deleteBancaCurso };

export default bancaCursoService;
