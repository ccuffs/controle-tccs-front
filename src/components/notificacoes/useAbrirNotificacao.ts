import { useCallback } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "../../contexts/AuthContext";
import { useNotificacoes } from "../../contexts/NotificacoesContext";
import { usePerfilAtual } from "../../hooks/usePerfilAtual";
import { marcarNotificacaoLida } from "../../services/notificacoes-service";
import type { Notificacao } from "../../types/notificacao";
import { linkNotificacao } from "../../utils/linkNotificacao";

/** Abre a notificação: marca como lida (sem esperar) e vai para a tela do link. */
export function useAbrirNotificacao(aoAbrir?: (n: Notificacao) => void) {
	const navigate = useNavigate();
	const { gruposUsuario } = useAuth();
	const perfil = usePerfilAtual();
	const { recarregar } = useNotificacoes();

	return useCallback(
		(n: Notificacao) => {
			if (!n.lida_em) {
				void marcarNotificacaoLida(n.id)
					.catch(() => {})
					.finally(recarregar);
			}
			aoAbrir?.(n);
			const destino = linkNotificacao(n, gruposUsuario, perfil);
			if (destino) navigate(destino);
		},
		[aoAbrir, gruposUsuario, navigate, perfil, recarregar],
	);
}
