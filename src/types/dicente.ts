export interface Dicente {
	matricula: string;
	nome: string;
	email: string;
	id_usuario: string | null;
	/** `id_confirmado` false: ID UFFS obtido do e-mail sem confirmação no LDAP. */
	usuario?: { id_confirmado: boolean } | null;
}
