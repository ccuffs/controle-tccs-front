import type { Notificacao } from "../../types/notificacao";
import { iconeNotificacao, quandoNotificacao } from "../../utils/linkNotificacao";
import { Icon, PlainButton } from "../ui";

interface Props {
	notificacao: Notificacao;
	onAbrir: (n: Notificacao) => void;
}

/** Linha de notificação (sino do topo e página Notificações). */
export function ItemNotificacao({ notificacao: n, onAbrir }: Props) {
	const naoLida = !n.lida_em;
	return (
		<PlainButton className={`notificacao-item${naoLida ? " nao-lida" : ""}`} onClick={() => onAbrir(n)}>
			<span className="notificacao-icone">
				<Icon name={iconeNotificacao(n.tipo)} size={18} />
			</span>
			<span className="notificacao-corpo">
				<strong>{n.titulo}</strong>
				{n.texto && <small>{n.texto}</small>}
				<time dateTime={n.createdAt} title={new Date(n.createdAt).toLocaleString("pt-BR")}>
					{quandoNotificacao(n.createdAt)}
				</time>
			</span>
			{naoLida && <span className="notificacao-ponto" aria-label="Não lida" />}
		</PlainButton>
	);
}
