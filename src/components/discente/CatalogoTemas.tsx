import { useEffect, useMemo, useState } from "react";
import { contemBusca } from "../../hooks/useListaLocal";
import { usePeriodo } from "../../contexts/PeriodoContext";
import temasTccService from "../../services/temas-tcc-service";
import type { TemaSugerido, TemaTcc } from "../../types/tema-tcc";
import { getErrorMessage } from "../../utils/apiError";
import { vagasDoTema } from "../../utils/vagas";
import { Avatar, Button, Card, EmptyState, Icon, Input, Select, StatusChip, Surface, useNotice, Realce } from "../ui";

const TODOS = "__todos__";

interface CatalogoTemasProps {
	idCurso: number | null;
	/** Desabilita "Convidar" (ex.: já existe convite de orientação ativo). */
	bloqueado?: boolean;
	/** Convida o docente do cartão; o tema vai junto no convite (o docente confirma no aceite). */
	onConvidar: (codigoDocente: string, tema: TemaSugerido) => void;
}

/**
 * Catálogo de temas ativos do curso com busca, filtros e "Convidar este orientador".
 * Usado na tela Temas disponíveis e na etapa "Escolher orientador e tema" do Meu TCC.
 */
export default function CatalogoTemas({ idCurso, bloqueado = false, onConvidar }: CatalogoTemasProps) {
	const notificar = useNotice();
	// Vagas do período do topo ("todos" → atual); a jornada do discente sempre está no período atual.
	const { periodoEfetivo } = usePeriodo();
	// Com os temas já em cache, a lista aparece na hora; a busca abaixo atualiza em segundo plano.
	const [temas, setTemas] = useState<TemaTcc[]>(() =>
		(idCurso ? (temasTccService.temasEmCache(idCurso, periodoEfetivo) ?? []) : []).filter((t) => t.ativo),
	);
	const [carregando, setCarregando] = useState(() => !idCurso || !temasTccService.temasEmCache(idCurso, periodoEfetivo));
	const [busca, setBusca] = useState("");
	const [area, setArea] = useState(TODOS);
	const [docente, setDocente] = useState(TODOS);

	useEffect(() => {
		if (!idCurso) {
			setCarregando(false);
			return;
		}
		let ativo = true;
		const emCache = temasTccService.temasEmCache(idCurso, periodoEfetivo);
		if (emCache) {
			setTemas(emCache.filter((t) => t.ativo));
			setCarregando(false);
		} else {
			setCarregando(true);
		}
		temasTccService
			.getTemasPorCurso(idCurso, periodoEfetivo)
			.then((lista) => ativo && setTemas(lista.filter((t) => t.ativo)))
			.catch((e) => ativo && notificar(getErrorMessage(e, "Erro ao carregar os temas"), "error"))
			.finally(() => ativo && setCarregando(false));
		return () => {
			ativo = false;
		};
	}, [idCurso, periodoEfetivo?.ano, periodoEfetivo?.semestre, notificar]); // eslint-disable-line react-hooks/exhaustive-deps

	const casaBusca = (t: TemaTcc) => contemBusca(busca, t.descricao, t.areaTcc?.descricao, t.docente?.nome);
	const casaArea = (t: TemaTcc) => area === TODOS || t.areaTcc?.descricao === area;
	const casaDocente = (t: TemaTcc) => docente === TODOS || t.codigo_docente === docente;
	// Cada filtro oferece só as opções que ainda têm temas com os outros filtros; a opção escolhida
	// continua na lista para o select não ficar com valor inválido.
	const areas = useMemo(() => {
		const lista = new Set(temas.filter((t) => casaBusca(t) && casaDocente(t)).map((t) => t.areaTcc?.descricao).filter((a): a is string => Boolean(a)));
		if (area !== TODOS) lista.add(area);
		return [...lista].sort();
	}, [temas, busca, docente, area]); // eslint-disable-line react-hooks/exhaustive-deps
	const docentes = useMemo(() => {
		const lista = new Map(temas.filter((t) => casaBusca(t) && casaArea(t)).map((t) => [t.codigo_docente, t.docente?.nome ?? t.codigo_docente]));
		if (docente !== TODOS && !lista.has(docente)) {
			const t = temas.find((x) => x.codigo_docente === docente);
			lista.set(docente, t?.docente?.nome ?? docente);
		}
		return [...lista.entries()].sort((a, b) => a[1].localeCompare(b[1]));
	}, [temas, busca, area, docente]); // eslint-disable-line react-hooks/exhaustive-deps
	const visiveis = temas.filter((t) => casaBusca(t) && casaArea(t) && casaDocente(t));

	return (
		<>
			<Surface className="catalog-tools card">
				<div className="search">
					<Icon name="search" />
					<Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por tema, área ou docente" />
				</div>
				<Select value={area} onChange={(e) => setArea(e.target.value)} aria-label="Área">
					<option value={TODOS}>Todas as áreas</option>
					{areas.map((a) => (
						<option key={a} value={a}>
							{a}
						</option>
					))}
				</Select>
				<Select value={docente} onChange={(e) => setDocente(e.target.value)} aria-label="Docente">
					<option value={TODOS}>Todos os docentes</option>
					{docentes.map(([codigo, nome]) => (
						<option key={codigo} value={codigo}>
							{nome}
						</option>
					))}
				</Select>
			</Surface>
			<div className="theme-grid">
				{visiveis.map((t) => {
					// Vagas restantes do tema: o nível mais específico (tema, área ou geral do docente) (cada convite aceito
					// diminui 1); com 0, o docente atende por demanda e decide em cada convite.
					const livres = vagasDoTema(t);
					const porDemanda = livres === 0;
					return (
						<Card className="card theme-card" key={t.id}>
							<div className="person-line">
								<Avatar nome={t.docente?.nome ?? t.codigo_docente} />
								<div>
									<strong>
										<Realce texto={t.docente?.nome ?? t.codigo_docente} busca={busca} />
									</strong>
									<span>
										<Icon name="school" size={14} /> Docente UFFS
									</span>
								</div>
							</div>
							<div className="theme-area">
								<span>ÁREA DO TCC</span>
								<StatusChip type="info">
									<Realce texto={t.areaTcc?.descricao ?? "—"} busca={busca} />
								</StatusChip>
							</div>
							<h2>
								<Realce texto={t.descricao} busca={busca} />
							</h2>
							<div className="vacancy">
								{porDemanda ? (
									<span>
										<Icon name="group" size={17} />
										Atende por demanda
									</span>
								) : (
									<>
										<span>
											<Icon name="group" size={17} />
											{livres} {livres === 1 ? "vaga" : "vagas"}
										</span>
										<span className={livres === 1 ? "last-vacancy" : ""}>{livres === 1 ? "Última vaga" : "Disponível"}</span>
									</>
								)}
							</div>
							{/* Como na tela anterior, a falta de vagas é informada mas não impede o convite. */}
							<Button
								variant="secondary"
								onClick={() => onConvidar(t.codigo_docente, { id: t.id, descricao: t.descricao, codigo_docente: t.codigo_docente })}
								disabled={bloqueado}
							>
								Convidar este orientador
							</Button>
						</Card>
					);
				})}
			</div>
			{!carregando && visiveis.length === 0 && (
				<Surface className="card">
					<EmptyState
						icon="menu_book"
						title={idCurso ? "Nenhum tema encontrado" : "Você não tem TCC na oferta atual"}
						text={idCurso ? "Tente outra busca ou limpe os filtros." : "Os temas aparecem quando você estiver matriculado em uma oferta de TCC."}
					/>
				</Surface>
			)}
		</>
	);
}
