import type { Docente } from "./docente";

export interface AreaTcc {
	id: number;
	descricao: string;
	codigo_docente: string;
	docente?: Docente;
}

export interface OfertaTcc {
	ano: number;
	semestre: number;
	id_curso: number;
	fase: number;
}

export interface TemaTcc {
	id: number;
	descricao: string;
	id_area_tcc: number;
	codigo_docente: string;
	ativo: boolean;
	areaTcc?: AreaTcc;
	docente?: Docente;
	/** Vagas restantes do docente no curso/período (geral). */
	vagasOferta?: number;
	vagasOcupadas?: number;
	/** Limite próprio da área no período; null = segue o geral. */
	vagasArea?: number | null;
	/** Limite próprio do tema no período; null = segue a área (ou o geral). */
	vagasTema?: number | null;
	/** Vagas disponíveis do tema: o menor dos níveis definidos (0 = por demanda). */
	vagasDisponiveis?: number;
	updatedAt?: string;
}

/** Tema escolhido no catálogo para acompanhar o convite de orientação. */
export interface TemaSugerido {
	id: number;
	descricao: string;
	codigo_docente: string;
}
