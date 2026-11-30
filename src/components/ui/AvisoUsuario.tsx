import { Tooltip } from "@mui/material";
import { Icon } from "./Icon";

const TEXTO =
	"Sem usuário no sistema: o ID UFFS não foi confirmado no LDAP (indisponível ou sem correspondência). É vinculado no primeiro login da pessoa, se o e-mail do cadastro for o mesmo do LDAP, ou ao salvar o cadastro com o ID UFFS.";

/** Ícone de aviso ao lado do nome de discente/docente ainda sem usuário (ID UFFS). */
export function AvisoUsuario({ idUsuario }: { idUsuario: string | null | undefined }) {
	if (idUsuario) return null;
	return (
		<Tooltip title={TEXTO} arrow placement="top">
			<span className="aviso-usuario" role="img" tabIndex={0} aria-label={TEXTO}>
				<Icon name="warning" size={16} />
			</span>
		</Tooltip>
	);
}
