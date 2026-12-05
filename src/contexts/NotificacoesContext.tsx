import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { contarNotificacoes } from "../services/notificacoes-service";
import type { ContagemNotificacoes } from "../types/notificacao";
import { useAuth } from "./AuthContext";

/** Intervalo da consulta da contagem, só com a aba visível. */
const INTERVALO_MS = 60_000;

interface NotificacoesValor extends ContagemNotificacoes {
	/** Atualiza a contagem agora (ex.: depois de responder um convite ou ler uma notificação). */
	recarregar: () => void;
}

const VAZIO: ContagemNotificacoes = { nao_lidas: 0, convites_pendentes: 0 };
const NotificacoesContext = createContext<NotificacoesValor | null>(null);

/** Contagem de notificações não lidas e de convites pendentes, consultada a cada minuto e ao voltar à aba. */
export function NotificacoesProvider({ children }: { children: ReactNode }) {
	const { token } = useAuth();
	const [contagem, setContagem] = useState<ContagemNotificacoes>(VAZIO);

	const recarregar = useCallback(() => {
		if (!localStorage.getItem("auth_token")) return;
		contarNotificacoes()
			.then((c) => setContagem((atual) => (atual.nao_lidas === c.nao_lidas && atual.convites_pendentes === c.convites_pendentes ? atual : c)))
			.catch(() => {
				// Sem contagem: o sino continua funcionando ao abrir.
			});
	}, []);

	useEffect(() => {
		if (!token) {
			setContagem(VAZIO);
			return;
		}
		recarregar();
		const visivel = () => document.visibilityState === "visible";
		const intervalo = window.setInterval(() => visivel() && recarregar(), INTERVALO_MS);
		const aoVoltar = () => visivel() && recarregar();
		document.addEventListener("visibilitychange", aoVoltar);
		window.addEventListener("focus", aoVoltar);
		return () => {
			window.clearInterval(intervalo);
			document.removeEventListener("visibilitychange", aoVoltar);
			window.removeEventListener("focus", aoVoltar);
		};
	}, [token, recarregar]);

	const valor = useMemo(() => ({ ...contagem, recarregar }), [contagem, recarregar]);
	return <NotificacoesContext.Provider value={valor}>{children}</NotificacoesContext.Provider>;
}

/** Fora do provider (ex.: telas públicas) devolve contagem zerada. */
export function useNotificacoes(): NotificacoesValor {
	return useContext(NotificacoesContext) ?? { ...VAZIO, recarregar: () => {} };
}
