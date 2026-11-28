import type { Curso } from "../types/curso";
import type { DicentePayload } from "../services/dicentes-service";

export interface DicenteFormData {
	matricula: string | number;
	nome: string;
	email: string;
	/** ID UFFS (usuário); vazio = deixar a API obter pelo e-mail/LDAP. */
	id_usuario?: string;
}

interface ValidacaoResultado {
	isValid: boolean;
	message?: string;
}

/**
 * Prepara os dados de um dicente para edição
 */
export function prepareEditData(data: Partial<DicenteFormData>): DicenteFormData {
	return {
		matricula: data.matricula ?? "",
		nome: data.nome || "",
		email: data.email || "",
	};
}

/**
 * Valida os dados do formulário
 */
export function validateFormData(
	formData: Partial<DicenteFormData>,
	isEditing: boolean,
): ValidacaoResultado {
	const errors: string[] = [];

	if (!formData.matricula && !isEditing) {
		errors.push("Matrícula é obrigatória");
	}
	if (!formData.nome) errors.push("Nome é obrigatório");
	if (!formData.email) errors.push("Email é obrigatório");

	// Validação básica de email
	if (formData.email && !formData.email.includes("@")) {
		errors.push("Email inválido");
	}

	if (errors.length > 0) {
		return {
			isValid: false,
			message: `Por favor, preencha todos os campos obrigatórios: ${errors.join(", ")}!`,
		};
	}

	return { isValid: true };
}

/**
 * Prepara os dados para envio à API na criação (a API valida a matrícula como texto).
 */
export function prepareDataForCreate(
	formData: DicenteFormData,
	idCurso?: number,
): DicentePayload {
	return {
		matricula: String(formData.matricula).trim(),
		nome: formData.nome.trim(),
		email: formData.email.trim(),
		...(formData.id_usuario?.trim() ? { id_usuario: formData.id_usuario.trim() } : {}),
		...(idCurso ? { id_curso: idCurso } : {}),
	};
}

/**
 * Prepara os dados para envio à API na edição. `id_usuario` só é enviado enquanto o
 * discente não tem usuário (a API ignora a troca de um usuário já vinculado).
 */
export function prepareDataForUpdate(
	formData: DicenteFormData,
	idCurso?: number,
): Partial<DicentePayload> {
	return {
		nome: formData.nome.trim(),
		email: formData.email.trim(),
		...(formData.id_usuario?.trim() ? { id_usuario: formData.id_usuario.trim() } : {}),
		...(idCurso ? { id_curso: idCurso } : {}),
	};
}

/**
 * Formata a contagem de dicentes para exibição
 */
export function formatDicentesCount(count: number): string {
	return `${count} dicente${count !== 1 ? "s" : ""} encontrado${
		count !== 1 ? "s" : ""
	}`;
}

/**
 * Encontra um curso pelo ID na lista de cursos
 */
export function findCursoById(
	cursos: Curso[],
	cursoId: number,
): Curso | null {
	return cursos.find((c) => c.id === cursoId) || null;
}

// Exportação padrão
const dicentesController = {
	prepareEditData,
	validateFormData,
	prepareDataForCreate,
	prepareDataForUpdate,
	formatDicentesCount,
	findCursoById,
};

export default dicentesController;
