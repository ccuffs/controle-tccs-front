import { useEffect, useState } from "react";
import { rotuloPeriodo, usePeriodoUnico } from "../../contexts/PeriodoContext";
import { useTccDiscente } from "../../hooks/useTccDiscente";
import axiosInstance from "../../auth/axios";
import orientacaoService from "../../services/orientacao-service";
import type { Convite } from "../../types/convite";
import type { TemaSugerido } from "../../types/tema-tcc";
import type { TrabalhoConclusao } from "../../types/trabalho-conclusao";
import { getErrorMessage } from "../../utils/apiError";
import ConviteOrientadorModal from "../modulo-dicente/ConviteOrientadorModal";
import { Icon, PageHeader, Surface, useNotice } from "../ui";
import CatalogoTemas from "./CatalogoTemas";

/** Catálogo de temas do curso do discente (protótipo: Catalog em design/App.tsx). */
export default function TemasDisponiveis() {
	const notificar = useNotice();
	const { tcc, recarregar, consulta, carregando } = useTccDiscente();
	usePeriodoUnico();
	const [convites, setConvites] = useState<Convite[]>([]);
	const [convidar, setConvidar] = useState<string | null>(null);
	const [temaConvite, setTemaConvite] = useState<TemaSugerido | null>(null);
	/** Orientador cadastrado no TCC (inclusive sem convite, ex.: registrado pela coordenação). */
	const [orientadorRegistrado, setOrientadorRegistrado] = useState<string | null>(null);
	/** Id do TCC cujos convites e orientações já foram consultados (as duas buscas terminaram, com ou sem erro). */
	const [verificadoTcc, setVerificadoTcc] = useState<number | null>(null);

	useEffect(() => {
		if (!tcc) return;
		let ativo = true;
		const buscaConvites = orientacaoService
			.getConvites({ id_tcc: tcc.id })
			.then((listaConvites) => {
				if (ativo) setConvites(listaConvites);
			})
			.catch((e) => ativo && notificar(getErrorMessage(e, "Erro ao carregar os temas"), "error"));
		// O TCC do discente vem sem as orientações: busca-as pelo id, como a jornada do Meu TCC.
		const buscaOrientacoes = axiosInstance
			.get<{ trabalho?: TrabalhoConclusao }>(`/trabalho-conclusao/${tcc.id}`)
			.then((resp) => {
				const principal = (resp?.trabalho?.orientacoes ?? resp?.trabalho?.Orientacoes ?? []).find((o) => o.orientador);
				if (ativo) setOrientadorRegistrado(principal ? (principal.docente?.nome ?? principal.codigo_docente) : null);
			})
			.catch(() => ativo && setOrientadorRegistrado(null));
		void Promise.allSettled([buscaConvites, buscaOrientacoes]).then(() => ativo && setVerificadoTcc(tcc.id));
		return () => {
			ativo = false;
		};
	}, [tcc, notificar]);

	const conviteOrientacao = convites.find((c) => c.orientacao && Number(c.fase) === Number(tcc?.fase) && !(c.data_feedback && !c.aceito)) ?? null;
	// Orientador cadastrado prevalece sobre um convite pendente (mesma regra do Meu TCC).
	const orientador = orientadorRegistrado ?? (conviteOrientacao?.aceito ? (conviteOrientacao.docente?.nome ?? conviteOrientacao.codigo_docente) : null);

	// O aviso do orientador e o catálogo aparecem juntos, depois das buscas: se o aviso chegasse depois,
	// empurraria o catálogo para baixo.
	const pronto = !carregando && (!tcc || verificadoTcc === tcc.id);

	return (
		<>
			<PageHeader
				// Enquanto o TCC carrega, a linha fica reservada (espaço em branco): sem isso o título descia quando ela chegava.
				eyebrow={tcc ? (tcc.fase === 2 ? "TCC (TCC II)" : "PROJETO (TCC I)") : "\u00a0"}
				title="Escolha um tema"
				description="Encontre uma área de interesse e convide o docente para sua orientação."
			/>
			{consulta && (
				<div className="inline-banner" role="status" style={{ margin: "0 0 16px", alignItems: "center" }}>
					<Icon name="visibility" size={18} />
					<span>
						Você está consultando {rotuloPeriodo(consulta)}: as vagas mostradas são desse período e os convites só podem ser enviados no
						período atual.
					</span>
				</div>
			)}
			{pronto && (orientador || conviteOrientacao) && (
				<Surface className="card" style={{ padding: 14, marginBottom: 14 }}>
					<span className="meta-line" style={{ marginTop: 0 }}>
						<Icon name={orientador ? "check_circle" : "hourglass_top"} size={16} />
						{orientador
							? `Seu orientador: ${orientador}.`
							: `Convite enviado para ${conviteOrientacao?.docente?.nome ?? conviteOrientacao?.codigo_docente}, aguardando resposta.`}
					</span>
				</Surface>
			)}
			{pronto && (
				<CatalogoTemas
					idCurso={tcc?.id_curso ?? null}
					bloqueado={Boolean(orientador) || Boolean(conviteOrientacao) || !tcc || Boolean(consulta)}
					onConvidar={(codigo, tema) => {
						setTemaConvite(tema);
						setConvidar(codigo);
					}}
				/>
			)}
			{tcc && (
				<ConviteOrientadorModal
					open={Boolean(convidar)}
					onClose={() => setConvidar(null)}
					idTcc={tcc.id}
					idCurso={tcc.id_curso}
					fase={tcc.fase}
					orientadorInicial={convidar ?? undefined}
					temaInicial={temaConvite}
					onConviteEnviado={() => {
						setConvidar(null);
						notificar("Convite enviado.");
						recarregar();
					}}
				/>
			)}
		</>
	);
}
