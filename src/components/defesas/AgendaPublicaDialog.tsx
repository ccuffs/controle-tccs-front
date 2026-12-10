import { useEffect, useState } from "react";
import { nomeCurso } from "../../hooks/useCursosCoordenacao";
import type { Curso } from "../../types/curso";
import { Button, Input, ModalDialog, Select, useNotice } from "../ui";

type CursoAgenda = Pick<Curso, "id" | "nome" | "codigo">;

/** Link da agenda pública (sem login) de um curso. */
export function linkAgendaPublica(idCurso: string | number): string {
	return new URL(`/agenda-defesas/${idCurso}`, window.location.origin).toString();
}

/**
 * Pop-up "Agenda pública de defesas": link do curso para abrir ou copiar. Com mais de um curso em
 * `cursos`, mostra a escolha do curso (perfil Orientador); a Coordenação passa só o curso do filtro.
 */
export default function AgendaPublicaDialog({
	open,
	onClose,
	cursos,
	idCurso,
}: {
	open: boolean;
	onClose: () => void;
	cursos: CursoAgenda[];
	/** Curso escolhido ao abrir (padrão: o primeiro da lista). */
	idCurso?: string;
}) {
	const notificar = useNotice();
	const [escolhido, setEscolhido] = useState("");
	useEffect(() => {
		if (open) setEscolhido(idCurso || (cursos[0] ? String(cursos[0].id) : ""));
	}, [open, idCurso, cursos]);

	const link = escolhido ? linkAgendaPublica(escolhido) : "";
	const copiarLink = async () => {
		try {
			await navigator.clipboard.writeText(link);
			notificar("Link copiado.");
		} catch {
			notificar("Não foi possível copiar. Selecione o link e copie manualmente.", "warning");
		}
	};

	return (
		<ModalDialog
			open={open}
			onClose={onClose}
			icon="share"
			title="Agenda pública de defesas"
			description="Qualquer pessoa com o link vê as defesas do curso (discente, título, orientador, banca, data e local), sem notas e sem precisar entrar no sistema."
			actions={
				<>
					<Button variant="secondary" icon="open_in_new" disabled={!link} onClick={() => window.open(link, "_blank", "noopener")}>
						Abrir
					</Button>
					<Button icon="content_copy" disabled={!link} onClick={copiarLink}>
						Copiar link
					</Button>
				</>
			}
		>
			<div className="form-grid dialog-form" style={{ marginTop: 16 }}>
				{cursos.length > 1 && (
					<label className="full">
						<span>Curso</span>
						<Select value={escolhido} onChange={(e) => setEscolhido(e.target.value)}>
							{cursos.map((c) => (
								<option key={c.id} value={String(c.id)}>
									{nomeCurso(c)}
								</option>
							))}
						</Select>
					</label>
				)}
				<label className="full">
					<span>Link</span>
					<Input value={link} readOnly onFocus={(e) => e.target.select()} />
				</label>
			</div>
		</ModalDialog>
	);
}
