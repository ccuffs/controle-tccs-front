import { useEffect, useMemo, useState } from "react";
import type { VagasDetalhadas } from "../../services/temas-tcc-service";
import type { TemaTcc } from "../../types/tema-tcc";
import { campoVagas, lerVagasOpcional, textoVagas } from "../../utils/vagas";
import { Button, Input, ModalDialog, StatusChip } from "../ui";

interface Props {
	open: boolean;
	onClose: () => void;
	/** Temas de um docente no curso/período (com vagasArea/vagasTema da API). */
	temas: TemaTcc[];
	/** Vagas gerais (restantes) do docente no período. */
	geral: number;
	periodo: string;
	ocupado?: boolean;
	/** Recebe só o que mudou (áreas e temas; null apaga o limite próprio). */
	onSalvar: (vagas: VagasDetalhadas) => void;
}

const chaveArea = (id: number) => `a${id}`;
const chaveTema = (id: number) => `t${id}`;

/**
 * Limites opcionais de vagas por área e por tema (abaixo do geral do docente). Campo vazio = segue o
 * nível de cima; vale o menor dos níveis e 0 = por demanda.
 */
export function VagasPorAreaTema({ open, onClose, temas, geral, periodo, ocupado, onSalvar }: Props) {
	const areas = useMemo(() => {
		const mapa = new Map<number, { id: number; descricao: string; vagas: number | null; temas: TemaTcc[] }>();
		for (const t of temas) {
			const area = mapa.get(t.id_area_tcc) ?? {
				id: t.id_area_tcc,
				descricao: t.areaTcc?.descricao ?? "—",
				vagas: t.vagasArea ?? null,
				temas: [],
			};
			area.temas.push(t);
			mapa.set(t.id_area_tcc, area);
		}
		return [...mapa.values()]
			.map((a) => ({ ...a, temas: a.temas.sort((x, y) => x.descricao.localeCompare(y.descricao, "pt-BR")) }))
			.sort((a, b) => a.descricao.localeCompare(b.descricao, "pt-BR"));
	}, [temas]);

	const originais = useMemo(() => {
		const valores: Record<string, string> = {};
		for (const a of areas) {
			valores[chaveArea(a.id)] = campoVagas(a.vagas);
			for (const t of a.temas) valores[chaveTema(t.id)] = campoVagas(t.vagasTema);
		}
		return valores;
	}, [areas]);

	const [valores, setValores] = useState<Record<string, string>>(originais);
	useEffect(() => {
		if (open) setValores(originais);
	}, [open, originais]);

	const valor = (chave: string) => lerVagasOpcional(valores[chave] ?? "");
	const invalido = Object.keys(valores).some((k) => valor(k) === undefined);

	const salvar = () => {
		const mudou = (k: string) => (valores[k] ?? "").trim() !== (originais[k] ?? "");
		const dados: VagasDetalhadas = {
			areas: areas.filter((a) => mudou(chaveArea(a.id))).map((a) => ({ id_area_tcc: a.id, vagas: valor(chaveArea(a.id)) ?? null })),
			temas: areas
				.flatMap((a) => a.temas)
				.filter((t) => mudou(chaveTema(t.id)))
				.map((t) => ({ id_tema_tcc: t.id, vagas: valor(chaveTema(t.id)) ?? null })),
		};
		onSalvar(dados);
	};

	/** Aviso quando o limite passa do nível de cima (vale o menor). */
	const ajuda = (n: number | null | undefined, acima: number, nomeAcima: string, vazio: string) => {
		if (n === undefined) return "Informe um número inteiro (0 ou mais) ou deixe vazio.";
		if (n === null) return `Vazio: ${vazio} (${textoVagas(acima)}).`;
		if (n > acima) return `Acima ${nomeAcima} (${acima}): valem ${textoVagas(acima)}.`;
		return n === 0 ? "Por demanda." : "";
	};

	const algumLimite = Object.keys(valores).some((k) => (valor(k) ?? 0) > 0);

	return (
		<ModalDialog
			open={open}
			onClose={onClose}
			icon="tune"
			title="Vagas por área e tema"
			description={`Limites opcionais em ${periodo}, dentro das ${textoVagas(geral)} gerais. Cada convite aceito desconta 1 do tema escolhido, da área dele e do geral; vale sempre o menor número.`}
			actions={
				<>
					<Button variant="secondary" onClick={onClose} disabled={ocupado}>
						Cancelar
					</Button>
					<Button icon="save" onClick={salvar} disabled={ocupado || invalido}>
						Salvar vagas
					</Button>
				</>
			}
		>
			<div className="vagas-detalhe">
				{geral === 0 && algumLimite && (
					<p className="vagas-detalhe-aviso" role="status">
						O geral está em 0 (por demanda): os limites por área e tema só valem até o geral. Aumente o geral na oferta do docente.
					</p>
				)}
				{areas.length === 0 && <p className="vagas-detalhe-vazio">Cadastre temas para definir vagas por área e tema.</p>}
				{areas.map((a) => {
					const nArea = valor(chaveArea(a.id));
					const tetoArea = Math.min(geral, nArea ?? Infinity);
					return (
						<section key={a.id} className="vagas-detalhe-area">
							<div className="vagas-detalhe-linha">
								<StatusChip type="info">{a.descricao}</StatusChip>
								<Input
									type="number"
									min={0}
									value={valores[chaveArea(a.id)] ?? ""}
									placeholder="—"
									onChange={(e) => setValores((v) => ({ ...v, [chaveArea(a.id)]: e.target.value }))}
									aria-label={`Vagas da área ${a.descricao}`}
									error={nArea === undefined}
									helperText={ajuda(nArea, geral, "do geral", "segue o geral")}
								/>
							</div>
							{a.temas.map((t) => {
								const nTema = valor(chaveTema(t.id));
								return (
									<div key={t.id} className="vagas-detalhe-linha vagas-detalhe-tema">
										<span>
											{t.descricao}
											{!t.ativo && <small> (inativo)</small>}
										</span>
										<Input
											type="number"
											min={0}
											value={valores[chaveTema(t.id)] ?? ""}
											placeholder="—"
											onChange={(e) => setValores((v) => ({ ...v, [chaveTema(t.id)]: e.target.value }))}
											aria-label={`Vagas do tema ${t.descricao}`}
											error={nTema === undefined}
											helperText={ajuda(
												nTema,
												tetoArea,
												nArea != null ? "da área" : "do geral",
												nArea != null ? "segue a área" : "segue o geral",
											)}
										/>
									</div>
								);
							})}
						</section>
					);
				})}
			</div>
		</ModalDialog>
	);
}
