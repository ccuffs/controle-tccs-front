/** Perfil em que o link da notificação abre ("docente" vale para Orientador e Banca). */
export type PerfilNotificacao = "docente" | "discente" | "coordenacao";

export interface Notificacao {
	id: number;
	tipo: string;
	titulo: string;
	texto: string | null;
	perfil: PerfilNotificacao;
	/** Caminho dentro do perfil (ex.: "convites"). */
	link: string | null;
	id_tcc: number | null;
	lida_em: string | null;
	createdAt: string;
}

export interface ContagemNotificacoes {
	nao_lidas: number;
	/** Convites de orientação e banca sem resposta do docente (período atual em diante). */
	convites_pendentes: number;
}

export interface ResultadoLembrete {
	total: number;
	enviados: number;
	sem_acesso: number;
	ja_lembrados: number;
}
