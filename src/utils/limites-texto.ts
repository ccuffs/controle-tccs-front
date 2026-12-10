/**
 * Tamanho máximo dos textos livres aceitos pela API (SEG-11). Espelho de
 * controle-tccs-api/src/common/limites-texto.ts: mantenha os dois iguais.
 * Alguns campos têm, na tela, um limite menor e próprio (mensagem do convite, parecer).
 */
export const LIMITES_TEXTO = {
	titulo: 500,
	tema: 5000,
	resumo: 20000,
	seminario_andamento: 10000,
	comentarios_tcc: 10000,
	mensagem_envio: 5000,
} as const;
