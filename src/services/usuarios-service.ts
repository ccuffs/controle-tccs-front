import axiosInstance from "../auth/axios";

export type TipoPessoa = "discente" | "docente";

/** Origem do ID UFFS ou motivo de não tê-lo encontrado (mesmos valores da API). */
export type MotivoIdUffs =
	| "existente"
	| "informado"
	| "email"
	| "ldap"
	| "nao_existe_ldap"
	| "nao_encontrado"
	| "ambiguo"
	| "ldap_indisponivel"
	| "em_uso";

/** Resposta de criação/edição de discente ou docente: usuário vinculado e, sem ele, o aviso. */
export interface ResultadoUsuario {
	id_usuario?: string | null;
	/** false: ID obtido do e-mail, mas o LDAP estava indisponível para confirmá-lo. */
	id_confirmado?: boolean;
	aviso?: string;
}

/** Situação do usuário de um discente/docente: sem usuário, ID não confirmado no LDAP ou ok. */
export function situacaoUsuario(registro: {
	id_usuario: string | null;
	usuario?: { id_confirmado: boolean } | null;
}): "sem_usuario" | "nao_confirmado" | "ok" {
	if (!registro.id_usuario) return "sem_usuario";
	return registro.usuario?.id_confirmado === false ? "nao_confirmado" : "ok";
}

const DOMINIO_ID_UFFS: Record<TipoPessoa, string> = {
	docente: "@uffs.edu.br",
	discente: "@estudante.uffs.edu.br",
};

/** ID UFFS a partir do e-mail institucional (parte antes do "@"), ou null. */
export function idUffsPeloEmail(email: string, tipo: TipoPessoa): string | null {
	const valor = email.trim().toLowerCase();
	const dominio = DOMINIO_ID_UFFS[tipo];
	if (!valor.endsWith(dominio)) return null;
	const id = valor.slice(0, -dominio.length);
	return id && !id.includes("@") ? id : null;
}

export const MENSAGEM_MOTIVO: Partial<Record<MotivoIdUffs, string>> = {
	ldap_indisponivel: "O LDAP está indisponível no momento. Informe o ID UFFS manualmente ou tente mais tarde.",
	nao_encontrado: "ID UFFS não encontrado no LDAP para este e-mail ou nome.",
	ambiguo: "Há mais de uma pessoa com este nome no LDAP. Informe o ID UFFS manualmente.",
};

/** Sugere o ID UFFS pelo e-mail institucional ou buscando no LDAP (e-mail e nome). */
export async function buscarIdUffs(params: {
	email: string;
	nome: string;
	tipo: TipoPessoa;
}): Promise<{ id_usuario: string | null; motivo: MotivoIdUffs; confirmado: boolean }> {
	return axiosInstance.get<{ id_usuario: string | null; motivo: MotivoIdUffs; confirmado: boolean }>("/usuarios/id-uffs", {
		params,
	});
}

const usuariosService = { buscarIdUffs, idUffsPeloEmail };

export default usuariosService;
