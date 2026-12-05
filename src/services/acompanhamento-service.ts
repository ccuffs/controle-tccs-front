import axiosInstance from "../auth/axios";
import { getErrorMessage } from "../utils/apiError";
import orientacaoController from "../controllers/orientacao-controller";
import orientacaoService from "./orientacao-service";
import type { FiltrosAcompanhamento, RespostaAcompanhamento } from "../types/acompanhamento";
import type { TrabalhoConclusao } from "../types/trabalho-conclusao";

export async function listarAcompanhamento(filtros: FiltrosAcompanhamento): Promise<RespostaAcompanhamento> {
	const params = new URLSearchParams();
	for (const [chave, valor] of Object.entries(filtros)) {
		if (valor !== undefined && valor !== null && valor !== "") params.set(chave, String(valor));
	}
	try {
		return await axiosInstance.get<RespostaAcompanhamento>(`/orientacoes/acompanhamento?${params.toString()}`);
	} catch (error) {
		throw new Error(getErrorMessage(error, "Erro ao carregar as orientações"));
	}
}

export async function obterTrabalho(idTcc: number): Promise<TrabalhoConclusao> {
	try {
		const resposta = await axiosInstance.get<{ trabalho: TrabalhoConclusao }>(`/trabalho-conclusao/${idTcc}`);
		return resposta.trabalho;
	} catch (error) {
		throw new Error(getErrorMessage(error, "Erro ao carregar o trabalho de conclusão"));
	}
}

interface TrocaOrientador {
	idTcc: number;
	fase: number;
	novoCodigo: string;
	atual: { codigo: string; idOrientacao: number } | null;
}

/**
 * Define ou troca o orientador de um TCC pela coordenação. Mesma sequência do
 * fluxo anterior (useOrientacao.handleSaveEdit): remove a orientação atual, registra
 * um convite de orientação já aceito para o novo docente e cria a nova orientação.
 */
export async function definirOrientador({ idTcc, fase, novoCodigo, atual }: TrocaOrientador): Promise<void> {
	if (atual?.codigo === novoCodigo) return;
	const convites = orientacaoController.filtrarConvitesOrientacao(await orientacaoService.getConvites({ id_tcc: idTcc }), fase);

	if (atual) await orientacaoService.deletarOrientacao(atual.idOrientacao);
	if (!novoCodigo) {
		// "Sem orientador" (a API já marcou o convite do orientador como recusado): no TCC I o discente
		// volta para "Escolher orientador e tema". Tema, título e resumo continuam gravados.
		if (atual && fase === 1) await orientacaoService.atualizarTrabalhoConclusao(idTcc, { etapa: 0 });
		return;
	}

	if (atual && convites.some((c) => c.codigo_docente === atual.codigo)) {
		await orientacaoService.deletarConvite(idTcc, atual.codigo, fase);
	}

	// Convite do novo docente: aceito, nada a fazer; pendente, a API o marca como aceito ao registrar a
	// orientação (e encerra os demais pendentes); recusado, dá lugar a um convite já aceito (a chave
	// do convite é TCC + docente + fase, então não dá para criar um segundo).
	const existente = convites.find((c) => c.codigo_docente === novoCodigo);
	const pendente = Boolean(existente && !existente.data_feedback);
	if (!existente?.aceito && !pendente) {
		if (existente) await orientacaoService.deletarConvite(idTcc, novoCodigo, fase);
		const mensagem = atual
			? `Alteração de orientação informada pelo professor do CCR de ${atual.codigo} para ${novoCodigo}`
			: "Informado pelo professor do CCR";
		await orientacaoService.criarConvite(orientacaoController.prepararConviteOrientacao(idTcc, fase, novoCodigo, mensagem, true));
	}
	await orientacaoService.criarOrientacao(orientacaoController.prepararOrientacao(novoCodigo, idTcc));
}

const acompanhamentoService = { listarAcompanhamento, obterTrabalho, definirOrientador };
export default acompanhamentoService;
