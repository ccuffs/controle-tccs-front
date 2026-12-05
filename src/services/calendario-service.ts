import axiosInstance from "../auth/axios";
import type { JanelaDefesa, OfertaTcc, PeriodoLetivo, PrazoEtapa } from "../types/calendario";
import { getErrorMessage } from "../utils/apiError";

/** Chamadas do Calendário do semestre (período letivo, ofertas, janela de defesas e prazos). */

type Chave = { ano: number; semestre: number; id_curso: number; fase: number };
const rota = (c: Chave) => `${c.ano}/${c.semestre}/${c.id_curso}/${c.fase}`;

async function chamar<T>(acao: () => Promise<T>, padrao: string): Promise<T> {
	try {
		return await acao();
	} catch (error) {
		throw new Error(getErrorMessage(error, padrao));
	}
}

export function listarPeriodos(): Promise<PeriodoLetivo[]> {
	return chamar(async () => (await axiosInstance.get<PeriodoLetivo[]>("/ano-semestre")) ?? [], "Erro ao buscar os períodos letivos");
}

export function criarPeriodo(dados: PeriodoLetivo): Promise<unknown> {
	const { ano, semestre, inicio, fim } = dados;
	return chamar(() => axiosInstance.post("/ano-semestre", { ano, semestre, inicio, fim }), "Não foi possível criar o período letivo");
}

export function atualizarPeriodo(ano: number, semestre: number, inicio: string, fim: string): Promise<unknown> {
	return chamar(() => axiosInstance.put(`/ano-semestre/${ano}/${semestre}`, { inicio, fim }), "Não foi possível salvar o período letivo");
}

export function listarOfertas(params: { ano: number; semestre: number; id_curso?: string }): Promise<OfertaTcc[]> {
	return chamar(
		async () => (await axiosInstance.get<{ ofertas: OfertaTcc[] }>("/ofertas-tcc", { params })).ofertas ?? [],
		"Erro ao buscar as ofertas",
	);
}

/** Vagas copiadas do período anterior ao abrir a oferta de TCC I. */
export interface VagasCopiadas {
	docentes: number;
	areas: number;
	temas: number;
	de: string;
}

export function abrirOferta(chave: Chave): Promise<{ vagasCopiadas?: VagasCopiadas }> {
	return chamar(
		async () => (await axiosInstance.post<{ vagasCopiadas?: VagasCopiadas }>("/ofertas-tcc", chave)) ?? {},
		"Não foi possível abrir a oferta",
	);
}

export function fecharOferta(chave: Chave): Promise<unknown> {
	return chamar(() => axiosInstance.delete(`/ofertas-tcc/${rota(chave)}`), "Não foi possível fechar a oferta");
}

export function listarJanelas(params: { ano: number; semestre: number; id_curso?: string }): Promise<JanelaDefesa[]> {
	return chamar(
		async () => (await axiosInstance.get<{ datasDefesa: JanelaDefesa[] }>("/datas-defesa", { params })).datasDefesa ?? [],
		"Erro ao buscar as datas de defesa",
	);
}

/** Cria ou altera a janela de defesas da oferta. */
export function salvarJanela(chave: Chave, inicio: string, fim: string, existe: boolean): Promise<unknown> {
	return chamar(
		() =>
			existe
				? axiosInstance.put(`/datas-defesa/${rota(chave)}`, { inicio, fim })
				: axiosInstance.post("/datas-defesa", { ...chave, inicio, fim }),
		"Não foi possível salvar as datas de defesa",
	);
}

export function removerJanela(chave: Chave): Promise<unknown> {
	return chamar(() => axiosInstance.delete(`/datas-defesa/${rota(chave)}`), "Não foi possível remover as datas de defesa");
}

export function listarPrazos(params: { ano?: number; semestre?: number; id_curso?: string | number; fase?: number }): Promise<PrazoEtapa[]> {
	return chamar(
		async () => (await axiosInstance.get<{ prazos: PrazoEtapa[] }>("/ofertas-tcc/prazos", { params })).prazos ?? [],
		"Erro ao buscar os prazos",
	);
}

/** Substitui os prazos da oferta (`data_limite: null` remove o prazo do marco). */
export function salvarPrazos(chave: Chave, prazos: { marco: string; data_limite: string | null }[]): Promise<unknown> {
	return chamar(() => axiosInstance.put(`/ofertas-tcc/${rota(chave)}/prazos`, { prazos }), "Não foi possível salvar os prazos");
}
