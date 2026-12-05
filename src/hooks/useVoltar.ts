import { useLocation } from "react-router";

/**
 * Tela de onde se veio por um atalho: o botão "Voltar" da tela seguinte leva a `para` (com filtros
 * na URL) e restaura `estado` (o `state` que aquela tela tinha, encadeando as origens até o início).
 */
export interface Origem {
	para: string;
	rotulo: string;
	estado?: unknown;
}

/** Estado de navegação que leva a origem: `navigate(destino, { state: { voltar } })`. */
export interface EstadoComOrigem {
	voltar?: Origem;
	[chave: string]: unknown;
}

const comoEstado = (state: unknown): EstadoComOrigem =>
	state && typeof state === "object" ? (state as EstadoComOrigem) : {};

/** Estado atual da navegação (vazio se não houver). */
export function useEstadoNavegacao(): EstadoComOrigem {
	return comoEstado(useLocation().state);
}

/**
 * Estado a passar ao navegar por atalho a partir da tela atual. `extra` vai junto ao estado desta tela
 * (ex.: painel aberto) para ser restaurado na volta; `para` substitui a URL atual (ex.: filtros da tela).
 */
export function useOrigem(rotulo: string, opcoes: { extra?: Record<string, unknown>; para?: string } = {}) {
	const location = useLocation();
	const estado = { ...comoEstado(location.state), ...opcoes.extra };
	const voltar: Origem = {
		para: opcoes.para ?? `${location.pathname}${location.search}`,
		rotulo,
		estado: Object.keys(estado).length ? estado : undefined,
	};
	return { voltar };
}

/** Origem desta tela: a de quem a abriu por atalho ou, sem ela, `padrao`. */
export function useVoltar(padrao: Origem): Origem;
export function useVoltar(padrao?: Origem | null): Origem | null;
export function useVoltar(padrao: Origem | null = null): Origem | null {
	return useEstadoNavegacao().voltar ?? padrao;
}
