import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { ListItemText, Menu, MenuItem, TextField } from "@mui/material";
import { useLocation, useNavigate } from "react-router";
import { filtroComoTexto, usePeriodo } from "../../contexts/PeriodoContext";
import { useCursosCoordenacao } from "../../hooks/useCursosCoordenacao";
import { useDocenteAtual } from "../../hooks/useDocenteAtual";
import acompanhamentoService from "../../services/acompanhamento-service";
import type { FiltrosAcompanhamento, ItemAcompanhamento } from "../../types/acompanhamento";
import { Icon, PlainButton } from "../ui";
import type { Perfil } from "./navegacao";

interface SeletorDiscenteProps {
	perfil: Perfil;
	/** Tela de origem na URL ("orientacoes" ou "orientandos"). */
	tela: string;
	idTcc: number;
}

/** Acima disso, o menu ganha um campo de busca. */
const LIMITE_SEM_BUSCA = 8;
const POR_PAGINA = 100;

/** Todos os itens do acompanhamento para os filtros (a API pagina em até 100 por vez). */
async function carregarTodos(filtros: FiltrosAcompanhamento): Promise<ItemAcompanhamento[]> {
	const itens: ItemAcompanhamento[] = [];
	for (let pagina = 1; ; pagina++) {
		const r = await acompanhamentoService.listarAcompanhamento({ ...filtros, pagina, limite: POR_PAGINA });
		itens.push(...r.itens);
		if (r.itens.length === 0 || itens.length >= r.total) return itens;
	}
}

const rotuloFase = (fase: number) => (fase === 2 ? "TCC II" : "TCC I");
const normalizar = (texto: string) =>
	texto
		.normalize("NFD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase();

/**
 * Seletor do topo na jornada do discente vista pela equipe: lista os discentes do período
 * escolhido (orientandos, no perfil Orientador) e troca o TCC exibido.
 */
export function SeletorDiscente({ perfil, tela, idTcc }: SeletorDiscenteProps) {
	const navigate = useNavigate();
	// O estado da navegação leva a origem do "Voltar" da jornada: trocar de discente o mantém.
	const { search, state } = useLocation();
	const { filtro, carregando: carregandoPeriodos } = usePeriodo();
	const { ano, semestre, desde_ano, desde_semestre } = filtroComoTexto(filtro);
	const orientador = perfil === "orientador";
	const { codigo, carregando: carregandoDocente } = useDocenteAtual();
	// Coordenação/administração: mesmo curso escolhido na tela Orientações (vem na URL). A coordenação
	// fica sempre num dos próprios cursos; só o perfil Administrador pode ver todos.
	const { cursos, padrao, podeVerTodos } = useCursosCoordenacao();
	const cursoUrl = new URLSearchParams(search).get("curso") ?? "";
	const cursoPermitido = podeVerTodos || cursos.some((c) => String(c.id) === cursoUrl);
	const idCurso = orientador ? "" : cursoUrl && cursoPermitido ? cursoUrl : padrao;

	const [itens, setItens] = useState<ItemAcompanhamento[]>([]);
	const [carregando, setCarregando] = useState(true);
	const [ancora, setAncora] = useState<HTMLElement | null>(null);
	const [busca, setBusca] = useState("");

	const filtros = useMemo<FiltrosAcompanhamento>(
		() => ({ ano, semestre, desde_ano, desde_semestre, id_curso: idCurso, codigo_docente: orientador ? (codigo ?? "") : "" }),
		[ano, semestre, desde_ano, desde_semestre, idCurso, orientador, codigo],
	);
	const chave = JSON.stringify(filtros);

	// Filtros da última lista carregada: trocar o período troca de discente se o atual não estiver na nova lista.
	const chaveAnterior = useRef<string | null>(null);
	const idAtual = useRef(idTcc);
	idAtual.current = idTcc;

	useEffect(() => {
		// Espera os períodos (o filtro inicial ainda não é o definitivo) e, no orientador, o código do docente.
		if (carregandoPeriodos || (orientador && carregandoDocente)) return;
		let ativo = true;
		setCarregando(true);
		carregarTodos(filtros)
			.then((lista) => {
				if (!ativo) return;
				setItens(lista);
				const periodoMudou = chaveAnterior.current !== null && chaveAnterior.current !== chave;
				chaveAnterior.current = chave;
				const primeiro = lista[0];
				if (periodoMudou && primeiro && !lista.some((i) => i.id_tcc === idAtual.current)) {
					navigate(`/${perfil}/${tela}/tcc/${primeiro.id_tcc}${search}`, { replace: true, state });
				}
			})
			.catch(() => ativo && setItens([]))
			.finally(() => ativo && setCarregando(false));
		return () => {
			ativo = false;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [chave, carregandoDocente, carregandoPeriodos]);

	// Mesmo discente com mais de um TCC na lista (TCC I e II, ou vários períodos): o rótulo mostra período e fase.
	const repetidos = useMemo(() => {
		const contagem = new Map<string, number>();
		for (const i of itens) contagem.set(i.matricula, (contagem.get(i.matricula) ?? 0) + 1);
		return contagem;
	}, [itens]);
	const rotulo = (i: ItemAcompanhamento) =>
		(repetidos.get(i.matricula) ?? 0) > 1 ? `${i.nome} · ${i.periodo} · ${rotuloFase(i.fase)}` : i.nome;

	const atual = itens.find((i) => i.id_tcc === idTcc);
	const vazio = !carregando && itens.length === 0;
	const textoBotao = atual ? rotulo(atual) : carregando ? "Carregando…" : vazio ? "Nenhum discente no período" : "Selecione um discente";

	const termo = normalizar(busca.trim());
	const visiveis = termo ? itens.filter((i) => normalizar(`${i.nome} ${i.matricula}`).includes(termo)) : itens;

	const fechar = () => {
		setAncora(null);
		setBusca("");
	};
	const escolher = (i: ItemAcompanhamento) => {
		fechar();
		if (i.id_tcc !== idTcc) navigate(`/${perfil}/${tela}/tcc/${i.id_tcc}${search}`, { state });
	};

	return (
		<>
			<PlainButton
				className="period discente"
				onClick={(event: MouseEvent<HTMLElement>) => setAncora(event.currentTarget)}
				aria-label="Selecionar discente"
				title={atual ? `${atual.nome} (${atual.matricula})` : textoBotao}
				disabled={vazio || (carregando && itens.length === 0)}
			>
				<Icon name="person" />
				<span>
					<small>DISCENTE</small>
					<strong>{textoBotao}</strong>
				</span>
				<Icon name="expand_more" size={18} />
			</PlainButton>
			<Menu
				anchorEl={ancora}
				open={Boolean(ancora)}
				onClose={fechar}
				disableAutoFocusItem={itens.length > LIMITE_SEM_BUSCA}
				slotProps={{ paper: { style: { maxHeight: 440, width: 340 } } }}
			>
				{itens.length > LIMITE_SEM_BUSCA && (
					<li style={{ padding: "4px 12px 8px" }}>
						<TextField
							autoFocus
							fullWidth
							size="small"
							placeholder="Buscar por nome ou matrícula"
							value={busca}
							onChange={(e) => setBusca(e.target.value)}
							// O Menu usa as teclas para navegar entre os itens; a busca precisa delas.
							onKeyDown={(e: KeyboardEvent) => e.stopPropagation()}
						/>
					</li>
				)}
				{visiveis.map((i) => (
					<MenuItem key={i.id_tcc} selected={i.id_tcc === idTcc} onClick={() => escolher(i)}>
						<ListItemText
							primary={i.nome}
							secondary={`${i.matricula} · ${i.periodo} · ${rotuloFase(i.fase)}`}
							slotProps={{ primary: { noWrap: true, fontSize: 14 }, secondary: { noWrap: true, fontSize: 12 } }}
						/>
					</MenuItem>
				))}
				{visiveis.length === 0 && <MenuItem disabled>Nenhum discente encontrado</MenuItem>}
			</Menu>
		</>
	);
}
