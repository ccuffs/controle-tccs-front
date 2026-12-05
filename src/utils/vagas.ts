import type { TemaTcc } from "../types/tema-tcc";

/**
 * Vagas de orientação (restantes) em três níveis: geral do docente, área e tema. Área e tema são
 * limites opcionais (null = segue o nível de cima); vale o menor dos definidos e 0 = por demanda.
 */
export function vagasDisponiveis(geral: number, area: number | null | undefined, tema: number | null | undefined): number {
	return Math.max(0, Math.min(geral, area ?? Infinity, tema ?? Infinity));
}

/** Vagas disponíveis do tema como vieram da API (com fallback para o geral, em API antiga). */
export const vagasDoTema = (t: TemaTcc) => t.vagasDisponiveis ?? vagasDisponiveis(t.vagasOferta ?? 0, t.vagasArea, t.vagasTema);

/** De onde vem o número de vagas do tema: o nível mais específico que define o menor valor. */
export function origemVagas(t: TemaTcc): "do tema" | "da área" | "do geral" {
	const efetivo = vagasDoTema(t);
	if (t.vagasTema != null && t.vagasTema === efetivo) return "do tema";
	if (t.vagasArea != null && t.vagasArea === efetivo) return "da área";
	return "do geral";
}

/** "1 vaga" / "N vagas" / "por demanda". */
export const textoVagas = (n: number) => (n === 0 ? "por demanda" : n === 1 ? "1 vaga" : `${n} vagas`);

/** Campo opcional de vagas: "" = sem limite próprio (null); inteiro ≥ 0; undefined = inválido. */
export function lerVagasOpcional(texto: string): number | null | undefined {
	const t = texto.trim();
	if (t === "") return null;
	const n = Number(t);
	return Number.isInteger(n) && n >= 0 ? n : undefined;
}

export const campoVagas = (n: number | null | undefined) => (n == null ? "" : String(n));
