import { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { usePerfilAtual } from "./usePerfilAtual";
import cursosService from "../services/cursos-service";
import type { Curso } from "../types/curso";

/**
 * Cursos que a tela pode filtrar, pelo perfil da URL (não pelo grupo): o perfil Administrador vê
 * todos e pode escolher "Todos os cursos"; a Coordenação vê só os cursos vinculados ao usuário e
 * fica sempre num curso deles (`padrao` = o primeiro), sem a opção "Todos os cursos".
 */
export function useCursosCoordenacao() {
	const { usuario } = useAuth();
	const ehAdmin = usePerfilAtual() === "administracao";
	// Coordenação: os cursos já vêm do login (evita uma 1ª renderização sem curso).
	const [cursos, setCursos] = useState<Curso[]>(() => (ehAdmin ? [] : (usuario?.cursos ?? [])));
	const [carregando, setCarregando] = useState(true);

	useEffect(() => {
		let ativo = true;
		(async () => {
			setCarregando(true);
			try {
				const lista = ehAdmin ? await cursosService.getCursos() : (usuario?.cursos ?? []);
				if (ativo) setCursos(lista ?? []);
			} catch {
				if (ativo) setCursos(usuario?.cursos ?? []);
			} finally {
				if (ativo) setCarregando(false);
			}
		})();
		return () => {
			ativo = false;
		};
	}, [ehAdmin, usuario]);

	// Coordenação sem curso vinculado: um id que não existe, para nenhuma tela listar dados de todos os cursos.
	const padrao = ehAdmin ? (cursos.length === 1 && cursos[0] ? String(cursos[0].id) : "") : cursos[0] ? String(cursos[0].id) : SEM_CURSO;
	return { cursos, padrao, carregando, podeVerTodos: ehAdmin };
}

/** Valor de curso da coordenação sem curso vinculado (não corresponde a nenhum curso). */
export const SEM_CURSO = "-1";

export function nomeCurso(curso: Pick<Curso, "nome" | "codigo">): string {
	return curso.nome ?? `Curso ${curso.codigo ?? ""}`.trim();
}
