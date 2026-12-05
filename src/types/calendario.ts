/** Período letivo (`/ano-semestre`), com datas AAAA-MM-DD. */
export interface PeriodoLetivo {
	ano: number;
	semestre: number;
	inicio: string;
	fim: string;
	publicado?: boolean | null;
}

/** Oferta de TCC: curso e fase abertos num período. */
export interface OfertaTcc {
	ano: number;
	semestre: number;
	id_curso: number;
	fase: number;
	curso?: { id: number; nome: string | null; codigo: number | string | null };
	/** TCC I: registros de vagas de orientação (geral, áreas e temas), apagados junto ao fechar. */
	vagasCadastradas?: number;
}

/** Janela (período) de defesas da oferta (`/datas-defesa`). */
export interface JanelaDefesa {
	ano: number;
	semestre: number;
	id_curso: number;
	fase: number;
	inicio: string | null;
	fim: string | null;
}

export type MarcoPrazo =
	| "CONVITE_ORIENTADOR"
	| "TEMA_TITULO_RESUMO"
	| "CONVITE_BANCA"
	| "AGENDAMENTO_DEFESA"
	| "SEMINARIO"
	| "ENTREGA_FINAL";

/** Prazo de uma etapa (marco) da oferta (`/ofertas-tcc/prazos`). */
export interface PrazoEtapa {
	ano: number;
	semestre: number;
	id_curso: number;
	fase: number;
	marco: MarcoPrazo;
	data_limite: string;
}

/** Prazo de um marco calculado para um TCC (atrasos e próximo prazo no acompanhamento). */
export interface PrazoTcc {
	marco: MarcoPrazo;
	rotulo: string;
	data_limite: string;
}

/** Situação de um marco da fase do TCC, calculada pela API (`/trabalho-conclusao/:id/prazos`). */
export interface MarcoTcc {
	marco: MarcoPrazo;
	rotulo: string;
	/** Prazo cadastrado (AAAA-MM-DD); null sem prazo ou fora do período atual. */
	data_limite: string | null;
	/** Cumprido pela evidência (campos, banca, defesa) ou pela aprovação da fase. */
	cumprido: boolean;
	/** Prazo vencido sem o marco cumprido (mesma regra da coordenação e do orientador). */
	atrasado: boolean;
}

/** Prazos da jornada de um TCC. */
export interface PrazosJornada {
	marcos: MarcoTcc[];
	proximo_prazo: PrazoTcc | null;
}
