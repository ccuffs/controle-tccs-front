import axios from "axios";
import axiosInstance from "../auth/axios";
import { getErrorMessage } from "./apiError";

/**
 * Baixa um arquivo da API com o token do usuário (CSV, iCalendar etc.) e o salva com `nomeArquivo`.
 * Em erro, a resposta vem como Blob: o JSON com a mensagem da API é lido dele.
 */
export async function baixarArquivo(caminho: string, nomeArquivo: string, mensagemErro: string): Promise<void> {
	let blob: Blob;
	try {
		blob = await axiosInstance.get<Blob>(caminho, { responseType: "blob", timeout: 60000 });
	} catch (error) {
		if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
			try {
				const texto = await error.response.data.text();
				error.response.data = texto;
			} catch {
				// sem corpo legível: fica a mensagem padrão
			}
		}
		throw new Error(getErrorMessage(error, mensagemErro));
	}
	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = nomeArquivo;
	document.body.appendChild(link);
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}
