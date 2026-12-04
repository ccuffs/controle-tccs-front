import { inicioDoPerfil, itensVisiveis, perfisDoUsuario, type Perfil } from "../components/layout/navegacao";
import type { Notificacao } from "../types/notificacao";
import type { Grupo } from "../types/usuario";

/** Perfis do front em que cada perfil da notificação abre, em ordem de preferência. */
const PERFIS_DESTINO: Record<Notificacao["perfil"], Perfil[]> = {
	docente: ["orientador", "banca"],
	discente: ["discente"],
	coordenacao: ["coordenacao", "administracao"],
};

/**
 * Endereço da notificação: no perfil atual, se ele servir; senão, no primeiro perfil compatível
 * do usuário. Se a tela não existir no perfil (ex.: "Meus orientandos" para quem só é banca),
 * abre o início do perfil. Null quando o usuário não tem perfil compatível.
 */
export function linkNotificacao(n: Pick<Notificacao, "perfil" | "link">, grupos: Grupo[], perfilAtual: Perfil | null): string | null {
	const meus = perfisDoUsuario(grupos);
	const candidatos = (PERFIS_DESTINO[n.perfil] ?? []).filter((p) => meus.includes(p));
	const perfil = perfilAtual && candidatos.includes(perfilAtual) ? perfilAtual : candidatos[0];
	if (!perfil) return null;
	const caminho = (n.link ?? "").replace(/^\/+/, "");
	const item = itensVisiveis(perfil, grupos).find((i) => caminho === i.caminho || caminho.startsWith(`${i.caminho}/`));
	return item ? `/${perfil}/${caminho}` : inicioDoPerfil(perfil, grupos);
}

/** "agora", "há 5 min", "há 3 h", "ontem", "12/11". */
export function quandoNotificacao(iso: string, agora = new Date()): string {
	const d = new Date(iso);
	const min = Math.floor((agora.getTime() - d.getTime()) / 60_000);
	if (min < 1) return "agora";
	if (min < 60) return `há ${min} min`;
	if (min < 24 * 60 && d.toDateString() === agora.toDateString()) return `há ${Math.floor(min / 60)} h`;
	const ontem = new Date(agora.getTime() - 24 * 60 * 60 * 1000);
	if (d.toDateString() === ontem.toDateString()) return "ontem";
	return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: d.getFullYear() === agora.getFullYear() ? undefined : "numeric" });
}

/** Ícone por tipo de notificação. */
export function iconeNotificacao(tipo: string): string {
	if (tipo.startsWith("convite")) return "mail";
	if (tipo.startsWith("orientacao")) return "handshake";
	if (tipo === "defesa") return "event";
	if (tipo === "banca") return "groups";
	if (tipo === "resultado") return "verified";
	if (tipo === "lembrete") return "notifications_active";
	return "notifications";
}
