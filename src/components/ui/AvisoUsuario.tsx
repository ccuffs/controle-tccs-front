import { Tooltip } from "@mui/material";
import { Icon } from "./Icon";

const TEXTOS = {
	sem_usuario:
		"Sem usuário no sistema: o ID UFFS não foi encontrado (LDAP indisponível ou sem correspondência). Edite o cadastro para informá-lo.",
	nao_confirmado:
		"ID UFFS não confirmado no LDAP: foi obtido do e-mail com o LDAP indisponível. É confirmado no primeiro login ou ao salvar o cadastro com o LDAP disponível; se estiver errado, corrija-o no cadastro.",
};

/**
 * Ícone de aviso ao lado do nome de discente/docente: sem usuário (ID UFFS) ou com ID
 * ainda não confirmado no LDAP.
 */
export function AvisoUsuario({ situacao }: { situacao: "sem_usuario" | "nao_confirmado" | "ok" }) {
	if (situacao === "ok") return null;
	const texto = TEXTOS[situacao];
	return (
		<Tooltip title={texto} arrow placement="top">
			<span className={`aviso-usuario ${situacao}`} role="img" tabIndex={0} aria-label={texto}>
				<Icon name={situacao === "sem_usuario" ? "warning" : "help"} size={16} />
			</span>
		</Tooltip>
	);
}
