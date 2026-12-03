import { useEffect, useState } from "react";
import { useParams } from "react-router";
import axios from "axios";
import logoCurso from "../../assets/cc-logo-bg-transparent.svg";
import logoUffs from "../../assets/uffs_logo.png";
import { useFiltrosUrl } from "../../hooks/useFiltrosUrl";
import { buscarAgendaPublica } from "../../services/agenda-publica-service";
import type { AgendaDefesasPublicaCurso } from "../../types/dashboard";
import GradeAgendaDefesas from "../defesas/GradeAgendaDefesas";
import { Card, EmptyState, Select } from "../ui";

const ERROS = {
	nao_encontrada: { icon: "link_off", title: "Agenda não encontrada", text: "Confira o link recebido: o curso informado não existe." },
	// A API limita as consultas por IP (60 por minuto).
	limite: { icon: "hourglass_top", title: "Muitas consultas seguidas", text: "Aguarde um minuto e recarregue a página." },
	falha: { icon: "cloud_off", title: "Não foi possível carregar a agenda", text: "Tente novamente em alguns instantes." },
};

/**
 * Agenda de defesas de um curso sem login (/agenda-defesas/:idCurso), para divulgação por link.
 * Mesma grade da agenda do discente. Período e fase ficam na URL (?ano=&semestre=&fase=), para o
 * link poder apontar para um período; sem eles, abre no período atual.
 */
export default function AgendaDefesasPublica() {
	const { idCurso = "" } = useParams();
	const [params, mudarFiltros] = useFiltrosUrl();
	const ano = params.get("ano") ?? "";
	const semestre = params.get("semestre") ?? "";
	const fase = params.get("fase") ?? "";

	const [agenda, setAgenda] = useState<AgendaDefesasPublicaCurso | null>(null);
	const [carregando, setCarregando] = useState(true);
	const [erro, setErro] = useState<"nao_encontrada" | "limite" | "falha" | null>(null);

	useEffect(() => {
		let ativo = true;
		setCarregando(true);
		buscarAgendaPublica(idCurso, { ano, semestre, fase })
			.then((r) => {
				if (!ativo) return;
				setAgenda(r);
				setErro(null);
			})
			.catch((e) => {
				if (!ativo) return;
				setAgenda(null);
				const status = axios.isAxiosError(e) ? e.response?.status : undefined;
				setErro(status === 404 || status === 400 ? "nao_encontrada" : status === 429 ? "limite" : "falha");
			})
			.finally(() => ativo && setCarregando(false));
		return () => {
			ativo = false;
		};
	}, [idCurso, ano, semestre, fase]);

	useEffect(() => {
		document.title = agenda?.curso.nome ? `Agenda de defesas · ${agenda.curso.nome}` : "Agenda de defesas";
	}, [agenda?.curso.nome]);

	const periodoAtual = agenda ? `${agenda.ano}-${agenda.semestre}` : "";

	return (
		<div className="public-page">
			<header className="topbar public-topbar">
				<img className="public-logo" src={logoCurso} alt="Ciência da Computação" />
				<div className="public-brand">
					<span className="eyebrow">SISTEMA DE CONTROLES DE TCCs</span>
					<strong>
						{agenda?.curso.nome ? (
							<>
								<span className="public-titulo-prefixo">Agenda de defesas · </span>
								{agenda.curso.nome}
							</>
						) : carregando ? (
							"Carregando…"
						) : (
							"Agenda de defesas"
						)}
					</strong>
				</div>
				<img className="public-logo public-logo-uffs" src={logoUffs} alt="Universidade Federal da Fronteira Sul" />
			</header>
			<main className="content">
				{erro ? (
					<Card className="card">
						<EmptyState {...ERROS[erro]} />
					</Card>
				) : (
					<GradeAgendaDefesas
						defesas={agenda?.itens ?? []}
						carregando={carregando}
						fase={fase}
						onFase={(f) => mudarFiltros({ fase: f || null })}
						descricao={`Defesas agendadas${agenda?.curso.nome ? ` no curso de ${agenda.curso.nome}` : ""}. Passe o mouse (ou toque) sobre uma defesa para ver o orientador e a banca.`}
						ferramentas={
							agenda && (
								<Select
									className="seletor-periodo"
									aria-label="Período"
									value={periodoAtual}
									onChange={(e) => {
										const [a, s] = e.target.value.split("-");
										mudarFiltros({ ano: a ?? null, semestre: s ?? null });
									}}
								>
									{agenda.periodos.map((p) => (
										<option key={`${p.ano}-${p.semestre}`} value={`${p.ano}-${p.semestre}`}>
											{`${p.ano}/${p.semestre}`}
										</option>
									))}
								</Select>
							)
						}
						textoVazio="Não há defesas agendadas no curso para o período e a fase selecionados."
					/>
				)}
			</main>
		</div>
	);
}
