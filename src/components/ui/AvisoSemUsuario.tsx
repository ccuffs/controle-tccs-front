import { Tooltip } from "@mui/material";
import { Icon } from "./Icon";

const TEXTO =
	"Sem usuário no sistema: o ID UFFS não foi encontrado (LDAP indisponível ou sem correspondência). Edite o cadastro para informá-lo.";

/** Ícone de aviso ao lado do nome de discente/docente que ainda não tem usuário (ID UFFS). */
export function AvisoSemUsuario() {
	return (
		<Tooltip title={TEXTO} arrow placement="top">
			<span className="aviso-sem-usuario" role="img" tabIndex={0} aria-label={TEXTO}>
				<Icon name="warning" size={16} />
			</span>
		</Tooltip>
	);
}
