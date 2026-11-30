import { useState } from "react";

/**
 * Modo de exibição de uma tela (ex.: "agrupado" | "lista"), guardado no localStorage em `chave`.
 * Valor guardado desconhecido, ou localStorage indisponível, cai no `padrao`.
 */
export function useModoExibicao<M extends string>(chave: string, padrao: M, modos: readonly M[]): [M, (modo: M) => void] {
	const [modo, setModo] = useState<M>(() => {
		try {
			const guardado = localStorage.getItem(chave);
			return modos.find((m) => m === guardado) ?? padrao;
		} catch {
			return padrao;
		}
	});

	const alterar = (novo: M) => {
		setModo(novo);
		try {
			localStorage.setItem(chave, novo);
		} catch {
			// Sem localStorage (navegação privada etc.): a escolha vale só nesta visita.
		}
	};

	return [modo, alterar];
}
