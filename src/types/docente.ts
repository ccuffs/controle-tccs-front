import type { Curso } from "./curso";

export interface Docente {
	codigo: string;
	email: string;
	nome: string | null;
	sala: number | null;
	siape: number | null;
	externo: boolean;
	instituicao: string | null;
	id_usuario: string | null;
	/** `id_confirmado` false: ID UFFS obtido do e-mail sem confirmação no LDAP. */
	usuario?: { id_confirmado: boolean } | null;
	cursos?: Curso[];
	cursosOrientacao?: Curso[];
}
