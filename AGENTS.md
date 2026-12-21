# AGENTS.md

Front do **Controle TCCs** (UFFS): SPA em React 19 + React Router 7 (modo SPA, `ssr: false`) + MUI 7 + TypeScript, empacotada com Vite e servida por nginx. Consome a API `controle-tccs-api` (repositório separado).

Comunique-se em português (código, comentários, mensagens de commit e textos da interface também).

## Comandos

Gerenciador preferido: **yarn** (há `yarn.lock`). Com npm, use `npm install --legacy-peer-deps`.

```bash
yarn install
yarn start        # servidor de desenvolvimento em http://localhost:5173
yarn typecheck    # tsc --noEmit; deve passar sem erros antes de qualquer commit
yarn build        # build de produção em build/client
yarn serve        # pré-visualiza o build
```

Não há testes automatizados nem linter configurados. A verificação é o `typecheck` mais abrir a tela alterada no navegador.

## Configuração

- Copie `.env.example` para `.env`. `VITE_APP_API_URL` é a URL base da API **com o prefixo `/api`** (ex.: `http://localhost:5001/api`); os services chamam caminhos relativos como `/cursos`.
- Essa variável é lida em **tempo de build**. No Docker, ela também gera a CSP (`connect-src`) do nginx (`scripts/gerar-cabecalhos-nginx.mjs`); mudar a URL exige rebuild da imagem.
- Nunca commite `.env`.

## Estrutura (`src/`)

```
components/   telas e componentes, por perfil: discente/, orientador/, banca/, cadastros/,
              calendario/, defesas/, orientacoes/, visao-geral/, layout/, ui/ ...
  ui/         componentes de base do design (importar sempre de "../ui")
  App.tsx     todas as rotas (React Router, dentro do catchall.tsx)
contexts/     AuthContext, PeriodoContext, NotificacoesContext, ProtectedRoute
services/     chamadas HTTP, um arquivo por recurso (usam auth/axios.ts)
controllers/  regras puras de processamento/validação, sem React
hooks/        hooks de tela (useXxx), ligam services, controllers e estado
types/        interfaces dos dados da API
enums/        permissoes.ts (ids de grupos e permissões, iguais aos da API)
utils/        funções auxiliares (formatos, datas, erros de API)
auth/axios.ts instância do axios (baseURL, token, renovação)
```

Fluxo típico: componente → hook (`useXxx`) → service (HTTP) → `auth/axios.ts`.

## Convenções

- Prettier (`.prettierrc`): **tabs** (largura 4), aspas duplas, vírgula final em tudo. Siga o estilo do arquivo que editar.
- TypeScript `strict` e `noUncheckedIndexedAccess`: trate `undefined` em acessos a índices. Evite `any`.
- Services: uma função por chamada, tipando a resposta com `axiosInstance.get<T>()`. A instância já devolve `response.data`, então não use `.data` de novo. Em erro, lance `new Error(getErrorMessage(error, "mensagem"))`.
- Visual: use os componentes de `components/ui` e os tokens CSS (`var(--surface)`, `var(--border)` etc.). Não introduza outra biblioteca de UI, de ícones nem cores soltas. Detalhes em [DESIGN.md](./DESIGN.md).
- Textos de interface em português, com acentuação correta.
- O perfil Discente tem layout próprio (barra lateral, rolagem, seletores, cache): ele é ligado por `contaNaBarra` em `components/layout/AppLayout.tsx` e documentado em [DESIGN.md](./DESIGN.md#perfil-discente-layout-e-comportamento). Não mude o layout dos outros perfis sem combinar com quem os usa (professores).
- Permissões e perfis: ids em `enums/permissoes.ts`; menu e perfis em `components/layout/navegacao.ts`. Um item só aparece para quem pertence aos grupos indicados, e a API é quem realmente autoriza.
- Limites de tamanho de texto ficam em `utils/limites-texto.ts` e devem espelhar os da API.
- Comentários explicam o porquê, não o quê.

## Ao adicionar uma tela

1. Crie o componente na pasta do perfil em `components/`.
2. Registre a rota em `components/App.tsx` (dentro do `ExigirPerfil` do perfil) e o item em `navegacao.ts`.
3. Crie ou reuse o service e o tipo em `types/`.
4. Rode `yarn typecheck` e confira a tela no navegador, nos temas claro e escuro e em largura de celular.

## Rodando com a API

A API (`controle-tccs-api`) precisa estar de pé, com `npm run migrate` e `npx sequelize-cli db:seed:all` já executados. O seed cria usuários fictícios (`docente65` é admin, `discente01` é estudante) **sem senha**: com `LDAP_ENABLED=false` o login local exige `usuario.passwd` (hash bcrypt) preenchido no banco.

## Cuidados

- O build gera a CSP do nginx com hashes dos scripts inline; não adicione scripts inline ao `index.html` sem revisar `nginx-seguranca.conf`.
- `src/routes.ts` tem uma rota coringa única; a navegação real está em `components/App.tsx`.
- Não edite `build/` nem `.react-router/` (gerados).
