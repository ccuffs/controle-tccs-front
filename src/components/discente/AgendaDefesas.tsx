import { useEffect, useState } from "react";
import { usePeriodo } from "../../contexts/PeriodoContext";
import visaoGeralService from "../../services/visao-geral-service";
import type { DefesaAgendaPublica } from "../../types/dashboard";
import { getErrorMessage } from "../../utils/apiError";
import GradeAgendaDefesas from "../defesas/GradeAgendaDefesas";
import { AvisoPeriodoUnico, useNotice } from "../ui";

/** Agenda de defesas do curso para o discente (grade semanal, só consulta; destaca a própria defesa). */
export default function AgendaDefesas() {
	const notificar = useNotice();
	const { periodoEfetivo: periodo } = usePeriodo();
	const [defesas, setDefesas] = useState<DefesaAgendaPublica[]>([]);
	const [carregando, setCarregando] = useState(true);
	const [fase, setFase] = useState("");

	useEffect(() => {
		if (!periodo) return;
		let ativo = true;
		setCarregando(true);
		visaoGeralService
			.agendaDefesas({ ano: periodo.ano, semestre: periodo.semestre, fase: fase || undefined })
			.then((r) => ativo && setDefesas(r.itens))
			.catch((e) => {
				if (!ativo) return;
				setDefesas([]);
				notificar(getErrorMessage(e, "Erro ao carregar a agenda de defesas"), "error");
			})
			.finally(() => ativo && setCarregando(false));
		return () => {
			ativo = false;
		};
	}, [periodo?.ano, periodo?.semestre, fase, notificar]); // eslint-disable-line react-hooks/exhaustive-deps

	return (
		<GradeAgendaDefesas
			defesas={defesas}
			carregando={carregando}
			fase={fase}
			onFase={setFase}
			descricao="Defesas agendadas no curso. Passe o mouse (ou toque) sobre uma defesa para ver o orientador e a banca."
			aviso={<AvisoPeriodoUnico />}
			textoVazio="Não há defesas agendadas no curso para o período e a fase selecionados."
		/>
	);
}
