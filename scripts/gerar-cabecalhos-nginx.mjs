// Gera os cabeçalhos de segurança do nginx (SEG-18) a partir do build, no Dockerfile:
//   node scripts/gerar-cabecalhos-nginx.mjs build/client/index.html nginx-seguranca.conf > seguranca.conf
// - script-src: o sha256 de cada script inline do index.html (o SPA do React Router gera alguns,
//   como window.__reactRouterContext). Sem os hashes, a CSP bloquearia o próprio app; com eles,
//   não é preciso 'unsafe-inline' em scripts. Os hashes mudam a cada build, por isso são gerados aqui.
// - connect-src: a origem da API (VITE_APP_API_URL), lida dos .env como o Vite faz no build.
// O modelo (nginx-seguranca.conf) tem os marcadores __SCRIPT_SRC__ e __CONNECT_SRC__.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { loadEnv } from "vite";

const [arqIndex, arqModelo] = process.argv.slice(2);
if (!arqIndex || !arqModelo) {
	console.error("uso: node scripts/gerar-cabecalhos-nginx.mjs <index.html> <modelo>");
	process.exit(1);
}

const html = readFileSync(arqIndex, "utf8");
const hashes = [];
for (const [, atributos, conteudo] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
	if (/\bsrc\s*=/i.test(atributos)) continue;
	hashes.push(`'sha256-${createHash("sha256").update(conteudo, "utf8").digest("base64")}'`);
}

const { VITE_APP_API_URL: urlApi = "" } = loadEnv("production", process.cwd(), "VITE_");
let origemApi = "";
try {
	// URL absoluta: libera a origem dela. Relativa (/api): a própria 'self' já cobre.
	origemApi = urlApi ? new URL(urlApi).origin : "";
} catch {
	origemApi = "";
}
if (!origemApi && !urlApi.startsWith("/")) {
	console.error(`VITE_APP_API_URL ausente ou inválida ("${urlApi}"): a CSP não teria a origem da API.`);
	process.exit(1);
}

const scriptSrc = ["'self'", ...new Set(hashes)].join(" ");
const connectSrc = ["'self'", origemApi].filter(Boolean).join(" ");
process.stdout.write(readFileSync(arqModelo, "utf8").replaceAll("__SCRIPT_SRC__", scriptSrc).replaceAll("__CONNECT_SRC__", connectSrc));
console.error(`[cabeçalhos] ${hashes.length} script(s) inline com hash; connect-src ${connectSrc}`);
