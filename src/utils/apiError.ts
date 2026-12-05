import axios from "axios";

interface ApiErrorPayload {
	message?: string | string[];
}

/** Mensagens técnicas do axios que não servem para o usuário (ex.: "Request failed with status code 404"). */
const MENSAGEM_TECNICA = /^Request failed with status code \d+$/;

/** Extrai `message` da resposta: objeto JSON, texto com JSON (respostas pedidas como texto) ou lista. */
function mensagemDaResposta(dados: unknown): string | null {
	let payload = dados;
	if (typeof payload === "string") {
		try {
			payload = JSON.parse(payload);
		} catch {
			return null;
		}
	}
	const mensagem = (payload as ApiErrorPayload | null)?.message;
	if (Array.isArray(mensagem)) return mensagem.filter(Boolean).join(" ") || null;
	return typeof mensagem === "string" && mensagem.trim() ? mensagem : null;
}

/**
 * Mensagem de erro para exibir: a da API quando houver, senão a do erro, senão `fallback`.
 * Mensagens técnicas do axios dão lugar ao `fallback`; falha de rede vira um texto em português.
 */
export function getErrorMessage(error: unknown, fallback: string): string {
	if (axios.isAxiosError<ApiErrorPayload>(error)) {
		const daApi = mensagemDaResposta(error.response?.data);
		if (daApi) return daApi;
		if (!error.response && error.code !== "ERR_CANCELED") return "Não foi possível falar com o servidor. Verifique a conexão e tente novamente.";
		return error.message && !MENSAGEM_TECNICA.test(error.message) ? error.message : fallback;
	}

	if (error instanceof Error) {
		return error.message && !MENSAGEM_TECNICA.test(error.message) ? error.message : fallback;
	}

	return fallback;
}
