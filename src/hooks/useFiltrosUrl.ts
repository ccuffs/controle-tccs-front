import { useLocation, useSearchParams } from "react-router";

/**
 * Filtros de uma tela guardados na URL (substituindo a entrada do histórico): voltar à tela, pelo
 * navegador ou pelo "Voltar" de outra, e recarregá-la mantêm os filtros. O estado da navegação
 * (a origem do "Voltar") é preservado.
 *
 * `mudar` recebe as chaves a alterar: texto grava (inclusive vazio), `null` remove.
 */
export function useFiltrosUrl() {
	const [params, setParams] = useSearchParams();
	const { state } = useLocation();
	const mudar = (mudancas: Record<string, string | null>) =>
		setParams(
			(atual) => {
				const novos = new URLSearchParams(atual);
				for (const [chave, valor] of Object.entries(mudancas)) {
					if (valor === null) novos.delete(chave);
					else novos.set(chave, valor);
				}
				return novos;
			},
			{ replace: true, state },
		);
	return [params, mudar] as const;
}
