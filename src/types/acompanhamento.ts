import type { PrazoTcc } from "./calendario";
import type { PendenciaTcc } from "./dashboard";

export interface DocenteOrientacao {
	id_orientacao: number;
	codigo: string;
	nome: string;
}

export interface ItemAcompanhamento {
	id_tcc: number;
	matricula: string;
	nome: string;
	email: string | null;
	id_curso: number;
	ano: number;
	semestre: number;
	periodo: string;
	fase: number;
	fase_label: string;
	etapa: number;
	etapa_label: string;
	progresso: number;
	aprovado: boolean;
	/** TCC marcado como desistente (sem pendências nem atrasos). */
	desistente?: boolean;
	desistente_em?: string | null;
	motivo_desistencia?: string | null;
	tema: string | null;
	titulo: string | null;
	resumo: string | null;
	orientador: DocenteOrientacao | null;
	coorientadores: DocenteOrientacao[];
	nota_media: number | null;
	pendencias: PendenciaTcc[];
	/** Etapas com prazo vencido (Calendário do semestre; só no período atual). */
	atrasos?: PrazoTcc[];
	/** Próximo prazo ainda em aberto. */
	proximo_prazo?: PrazoTcc | null;
}

export interface RespostaAcompanhamento {
	pagina: number;
	limite: number;
	total: number;
	total_paginas: number;
	codigo_docente?: string;
	itens: ItemAcompanhamento[];
}

export interface FiltrosAcompanhamento {
	q?: string;
	id_curso?: string;
	ano?: string;
	semestre?: string;
	/** "A partir de": opção "Todos os períodos" restrita. */
	desde_ano?: string;
	desde_semestre?: string;
	fase?: string;
	codigo_docente?: string;
	/** "true": só TCCs com orientador principal. */
	com_orientador?: "true";
	/** "true": só TCCs sem defesa com data na fase atual. */
	sem_defesa?: "true";
	/** Situação do TCC (padrão: todos). */
	situacao?: "ativos" | "desistentes" | "todos";
	pagina?: number;
	limite?: number;
}
