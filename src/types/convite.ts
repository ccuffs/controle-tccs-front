import type { Docente } from "./docente";
import type { TemaTcc } from "./tema-tcc";
import type { TrabalhoConclusao } from "./trabalho-conclusao";

export interface Convite {
	id_tcc: number;
	codigo_docente: string;
	fase: number;
	data_envio: string;
	mensagem_envio: string;
	data_feedback: string | null;
	aceito: boolean;
	mensagem_feedback: string;
	orientacao: boolean;
	/** Tema sugerido pelo discente (confirmado ou trocado pelo docente no aceite). */
	id_tema_tcc?: number | null;
	temaTcc?: Pick<TemaTcc, "id" | "descricao" | "id_area_tcc" | "ativo" | "areaTcc"> | null;
	trabalhoConclusao?: TrabalhoConclusao;
	docente?: Docente;
}
