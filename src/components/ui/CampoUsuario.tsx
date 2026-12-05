import { useEffect, useRef, useState } from "react";
import { getErrorMessage } from "../../utils/apiError";
import usuariosService, { MENSAGEM_MOTIVO, idUffsPeloEmail, type TipoPessoa } from "../../services/usuarios-service";
import { Button } from "./Button";
import { Input } from "./fields";
import { useNotice } from "./Notice";

interface CampoUsuarioProps {
	valor: string;
	onChange: (valor: string) => void;
	/** O registro já tem usuário: o campo só é exibido (não pode ser alterado). */
	bloqueado: boolean;
	email: string;
	nome: string;
	tipo: TipoPessoa;
}

/**
 * Campo "Usuário (ID UFFS)" dos drawers de cadastro. Enquanto vazio (ou com o valor
 * sugerido), acompanha o e-mail institucional (@uffs.edu.br / @estudante.uffs.edu.br);
 * "Buscar no LDAP" procura pelo e-mail e pelo nome.
 */
export function CampoUsuario({ valor, onChange, bloqueado, email, nome, tipo }: CampoUsuarioProps) {
	const notificar = useNotice();
	const [buscando, setBuscando] = useState(false);
	const sugerido = useRef<string | null>(null);

	// Preenche a partir do e-mail sem sobrescrever o que foi digitado à mão.
	useEffect(() => {
		if (bloqueado) return;
		const doEmail = idUffsPeloEmail(email, tipo);
		if (valor === "" || valor === sugerido.current) {
			sugerido.current = doEmail;
			if ((doEmail ?? "") !== valor) onChange(doEmail ?? "");
		}
		// `valor`/`onChange` ficam de fora: só reage à mudança do e-mail.
	}, [email, tipo, bloqueado]);

	const buscar = async () => {
		if (!email.trim() && !nome.trim()) {
			notificar("Preencha o e-mail ou o nome para buscar no LDAP.", "warning");
			return;
		}
		setBuscando(true);
		try {
			const { id_usuario, motivo } = await usuariosService.buscarIdUffs({ email: email.trim(), nome: nome.trim(), tipo });
			if (id_usuario) {
				sugerido.current = id_usuario;
				onChange(id_usuario);
				notificar(`ID UFFS encontrado no LDAP: ${id_usuario}.`);
			} else {
				notificar(MENSAGEM_MOTIVO[motivo] ?? "ID UFFS não encontrado.", "warning");
			}
		} catch (e) {
			notificar(getErrorMessage(e, "Não foi possível buscar no LDAP."), "error");
		} finally {
			setBuscando(false);
		}
	};

	return (
		<label className="full">
			<span>Usuário (ID UFFS)</span>
			<div className="campo-com-acao">
				<Input
					value={valor}
					onChange={(e) => onChange(e.target.value.trim())}
					disabled={bloqueado}
					placeholder="Ex.: nome.sobrenome"
					autoComplete="off"
				/>
				{!bloqueado && (
					<Button variant="secondary" icon="person_search" onClick={buscar} disabled={buscando}>
						{buscando ? "Buscando…" : "Buscar no LDAP"}
					</Button>
				)}
			</div>
			<small>
				{bloqueado
					? "Usuário já vinculado; não pode ser alterado."
					: tipo === "discente"
						? "Preenchido pelo e-mail institucional e confirmado no LDAP ao salvar. Com o LDAP indisponível, o usuário é criado com este ID sem confirmação; a senha do login local é o próprio ID."
						: "Preenchido pelo e-mail institucional e confirmado no LDAP ao salvar. Sem confirmação (LDAP indisponível ou ID não encontrado), o cadastro é salvo sem usuário."}
			</small>
		</label>
	);
}
