# Design do Controle TCCs (front)

Guia visual e de interface do front. Os valores abaixo vêm do código: tokens CSS em `src/index.css`, tema MUI em `src/hooks/useMuiTheme.ts` e componentes em `src/components/ui/`. Se houver divergência, o código manda; atualize este arquivo junto com a mudança.

A página `/administracao/design-system` (`src/components/paginas/DesignSystem.tsx`, só para o perfil Administrador) mostra os componentes de `ui/` renderizados.

## Princípios

- **Sóbrio e institucional.** Interface de trabalho para coordenação, orientadores, bancas e discentes: densidade média, pouca decoração, texto em português.
- **Uma fonte de verdade.** Cores, bordas e sombras vêm dos tokens CSS (`var(--…)`). Evite cores soltas em componentes.
- **Claro e escuro.** Todo componente precisa funcionar nos dois temas.
- **Responsivo.** Menu lateral no desktop e navegação inferior (`BottomNav`) no celular.

## Paleta de cores

Os tokens ficam em `src/index.css`: `:root` define o tema claro e `.dark` (classe no `<html>`) sobrescreve o que muda no escuro. O que `.dark` não redefine **continua com o valor do tema claro**. A paleta do MUI (`useMuiTheme.ts`) espelha esses valores; ao mudar um token, mude os dois.

Os contrastes abaixo são a razão WCAG sobre `--surface` do próprio tema (calculada a partir dos hex). Mínimos: **4,5:1 para texto** e **3:1 para ícones e bordas de controles**.

### Modo claro

Superfícies: `--bg` `#f5f4f6` (página), `--surface` `#ffffff` (cartões, topbar, diálogos), `--surface-2` `#faf9fb` (campos, hover, áreas rebaixadas).

| Token | Hex | Contraste | Uso |
|---|---|---|---|
| `--text` | `#1d1b1b` | 17,2 | texto principal |
| `--muted` | `#686565` | 5,8 | texto secundário |
| `--subtle` | `#8b8787` | 3,6 | legendas e ajuda; **só texto auxiliar grande, nunca texto de leitura** |
| `--teal-600` | `#20707c` | 5,7 | cor primária: botões, links, foco, ícones de destaque |
| `--teal-700` / `--teal-800` | `#185b68` / `#174a55` | maior que 7 | hover e texto sobre fundo teal claro |
| `--orange` | `#fdae16` | 1,9 | **só preenchimento** (indicador do item ativo, contadores); não use como cor de texto ou ícone |
| `--success` | `#23845c` | 4,6 | sucesso (fundo `--success-bg` `#e9f7f0`) |
| `--warning` | `#9a6208` | 5,1 | atenção (fundo `--warning-bg` `#fff5dd`) |
| `--danger` | `#b9363f` | 5,7 | erro e ações destrutivas (fundo `--danger-bg` `#fff0f1`) |
| `--info` | `#286fa8` | 5,3 | informação (fundo `--info-bg` `#edf6ff`) |
| `--border` | `#e5e1e2` | 1,3 | divisórias e bordas de cartões (decorativas) |
| `--border-strong` | `#d4cfd0` | 1,5 | bordas de campos |

### Modo escuro

Superfícies: `--bg` `#101617`, `--surface` `#182123`, `--surface-2` `#202a2c`. Sem sombra (`--shadow: none`): a separação vem das bordas.

| Token | Hex | Contraste | Observação |
|---|---|---|---|
| `--text` | `#f4f5f4` | 15,0 | texto principal |
| `--muted` | `#aeb7b7` | 8,0 | texto secundário |
| `--subtle` | `#879393` | 5,2 | legendas e ajuda |
| `--teal-300` | `#70c8b7` | 8,3 | **cor de destaque no escuro**: texto, links e ícones |
| `--orange` | `#fdae16` | 8,8 | no escuro serve também como texto e ícone |
| `--border` | `#2d3a3c` | 1,4 | divisórias (decorativas) |
| `--border-strong` | `#405052` | 1,9 | bordas de campos |
| `--success-bg` / `--warning-bg` / `--danger-bg` / `--info-bg` | `#17372c` / `#3b2e14` / `#3b2023` / `#193246` | n/a | fundos de estado redefinidos para o escuro |

#### Tokens de texto e ícone (`-fg`)

`--teal-600`, `--success`, `--warning`, `--danger` e `--info` **não mudam no escuro** porque também são cor de **fundo** (botão primário, botão de perigo, pontos de status), sempre com texto branco por cima. Sobre as superfícies escuras eles têm só 2,6 a 3,5:1, então não servem como cor de texto ou ícone.

Para texto e ícone, use os tokens `-fg`, que no escuro são claros:

| Token | Claro | Escuro | Contraste no escuro (`--surface` / `--surface-2`) | Substitui, em `color` |
|---|---|---|---|---|
| `--primary-fg` | `#20707c` | `#70c8b7` | 8,3 / 7,4 | `--teal-600` |
| `--success-fg` | `#23845c` | `#5bcf9a` | 8,5 / 7,6 | `--success` |
| `--warning-fg` | `#9a6208` | `#eab04e` | 8,5 / 7,6 | `--warning` |
| `--danger-fg` | `#b9363f` | `#f58a91` | 7,0 / 6,3 | `--danger` |
| `--info-fg` | `#286fa8` | `#8fc8f1` | 9,1 / 8,2 | `--info` |

Regras:

- **`color:` (texto e ícones)** → `var(--primary-fg)`, `var(--danger-fg)` etc. Nunca `var(--teal-600)` ou `var(--danger)`.
- **`background`** (botão, ponto, barra) → os tokens originais (`--teal-600`, `--danger`...), com texto branco.
- **Botões do MUI sem fundo** (variantes `text` e `outlined` primárias) já usam `--primary-fg` pelo tema (`useMuiTheme.ts`). O `primary.main` do MUI (`#20707c`) só vale para botões preenchidos.
- Num tema (claro ou escuro) o valor `-fg` é o mesmo que o token original no claro, então nada muda no tema claro.
- Estado novo? Se precisar de uma cor de texto para outro tom, crie o par (`--x` e `--x-fg`) em `:root` e em `.dark`.

Como conferir: abra a tela no tema escuro e veja se algum texto ou ícone aparece apagado; ou meça o contraste das cores calculadas de cada elemento contra o fundo (mínimo 3:1 para ícones, 4,5:1 para texto). As telas do aluno (Meu TCC, Temas, Convites, Agenda e Perfil) foram verificadas assim, sem nenhuma falha.

## Ícones e SVGs

- **Ícones da interface**: Material Symbols Rounded (pacote `material-symbols`), sempre pelo componente `Icon` (`<Icon name="space_dashboard" size={20} />`); não use outra biblioteca de ícones. São uma fonte e herdam `currentColor`. A cor sai do elemento pai, então a regra de contraste acima vale para eles: no escuro, use `--primary-fg`, `--text` ou `--muted`, e os tokens `-fg` para estados; nunca `--teal-600` nem `--success`/`--warning`/`--danger`/`--info` como cor de ícone. Mínimo de 3:1 contra o fundo.
- **SVGs inline** devem usar `fill="currentColor"` ou `stroke="currentColor"` (ou `var(--token)` via CSS), para acompanhar o tema. Cores fixas no arquivo não mudam com o tema.
- **SVGs importados como imagem** (`<img src={logo}>`) não herdam cor nenhuma. Se o desenho precisar de variação por tema, mantenha duas versões do arquivo e escolha pela classe `.dark`, ou garanta que o fundo onde ele aparece seja sempre o mesmo.
- **Logos do curso** (`cc-logo-icon-bg-transparent.svg`, `cc-logo-bg-transparent.svg`): usam `#71C9B8`, `#FCAE17` e `#C7C8D1` (a versão completa também usa branco). Aparecem apenas sobre o fundo fixo `#123f48` (barra lateral, painel do login e cabeçalho da agenda pública), com contraste de 5,9 a 6,9, bom nos dois temas. **Não os coloque sobre `--surface` ou `--bg` claros**: ali o contraste cai para 1,7 a 2,0.
- Antes de usar uma cor em ícone, confira o contraste nos dois temas (a razão deve ser de pelo menos 3:1).

## Tipografia

- Família: **Inter Variable** (pacote `@fontsource-variable/inter`), com `system-ui` como reserva.
- Corpo: 14px, `line-height` 1.5.
- `h1` 30px (espaçamento −0,025em), `h2` 18px, `h3` 15px.
- Botões: sem caixa alta, peso 600, 13px.
- Campos: 14px; em telas até 520px, 16px (abaixo disso o Safari do iPhone dá zoom ao focar).
- Texto de ajuda de campo: 9px, cor `--subtle`.

## Forma, espaço e elevação

- Raio: 8px em botões e campos, 12px (`--radius`) em cartões, 14px em diálogos, pílula (999px) em chips.
- Altura mínima de botão e campo: 40px.
- Sombra (`--shadow`) muito leve no claro; sem sombra no escuro (a separação vem da borda).
- Barra lateral: 248px (68px recolhida). Topbar: 68px, fixa no topo.

## Componentes (`src/components/ui`)

Importe sempre do índice (`import { Button, Card } from "../ui"`). Antes de criar um componente novo, procure aqui.

- **Ações:** `Button` (variantes `primary`, `secondary`, `tertiary`, `danger`; aceita `to` para virar link), `ActionIconButton`, `PlainButton`, `RowActions`, `BotaoVoltar`.
- **Formulário:** `Input`, `Textarea`, `Select`, `FilterBar`/`FilterField`, `SaveBar`, `SegmentedControl`, `CampoUsuario`.
- **Estrutura:** `PageHeader`, `Card`, `Surface`, `EmptyState`.
- **Dados:** `DataTable`, `GroupedTable`, `TableToolbar`/`AdvancedFilters`, `KpiCard`, `RankingChart`, `DateTile`, `Avatar`.
- **Status:** `StatusChip`, `PhaseChip` (tons de `StatusTone`), `AvisoUsuario`.
- **Sobreposições:** `ModalDialog`, `ConfirmDialog`, `SideDrawer`, `NoticeProvider`/`useNotice` (avisos rápidos).

## Padrões de tela

- **Perfis.** A navegação depende do perfil do usuário (`coordenacao`, `orientador`, `banca`, `discente`, `administracao`), definido em `src/components/layout/navegacao.ts`. Cada item tem rótulo, ícone e grupo do menu em caixa alta (por exemplo, `GESTÃO`, `ACOMPANHAMENTO`).
- **Cabeçalho.** Toda página começa com `PageHeader`.
- **Listas.** Barra de filtros no topo, `DataTable` ou `GroupedTable` abaixo; estado vazio com `EmptyState`.
- **Confirmações.** Ação destrutiva sempre passa por `ConfirmDialog`.
- **Retorno ao usuário.** Sucesso e erro de ações aparecem por `useNotice`; erros de API usam `getErrorMessage` (`src/utils/apiError.ts`).
- **Busca.** Filtros de texto ignoram acentos (`busca-sem-acento` na API; `Realce` destaca o trecho encontrado).

## Perfil Discente: layout e comportamento

O perfil **Discente** tem um layout próprio, revisto com estudantes em mente. **Os demais perfis (coordenação, orientador, banca, administração) mantêm o layout original**: decisões de design que mudam a experiência dos professores ficam de fora até serem combinadas com eles. Tudo abaixo vale só para o Discente.

Como isso é ligado no código:

- `AppLayout.tsx`: `const contaNaBarra = perfil === "discente"`. É a única chave; ela vai para `Sidebar` e `Topbar` (prop `contaNaBarra`), liga `useRolagemDosPopups` e o `MenuAbaixoContext` dos seletores.
- No DOM: `.sidebar.conta`, `.sidebar-brand.conta`, `.sidebar-bottom.conta` e `.topbar.conta-na-barra`. O CSS do Discente usa esses seletores (ou `html:has(.sidebar.conta)` para o que fica fora da barra, como popups em portal).
- Nunca estilize o Discente mexendo nas regras genéricas (`.sidebar`, `.topbar`, `.MuiMenu-paper`...): isso mudaria os outros perfis.

### Barra lateral

| Parte | Expandida (248 px) | Recolhida (68 px) |
|---|---|---|
| Cabeçalho (68 px, a mesma altura da barra superior: as linhas divisórias se alinham) | logo 32 px, título em 2 linhas, botão de recolher (`left_panel_close`) à direita | a logo é o botão de expandir: ao passar o mouse ou focar, vira o ícone `left_panel_open` |
| Navegação | itens de 40 px com 4 px entre eles (sem esse espaço, o destaque do ativo e o do hover se fundiam); sem item "Perfil" | só ícones, com `title` |
| Rodapé | uma linha: usuário (avatar 32 px, nome e perfil; leva ao Perfil) + ícones ⚙ Configurações e ⎋ Sair | avatar, ⚙ e ⎋ empilhados |

- **Eixos fixos.** Logo, ícones do menu e avatar ficam com o centro em x = 34 px nos dois estados (o centro da barra recolhida). Na expandida, o botão de recolher e o Sair ficam no mesmo eixo da direita. Nada desses elementos se move ao recolher/expandir: a barra só corta ou revela os textos (`white-space: nowrap`, `overflow-x: hidden`). Centralizar os ícones no estado recolhido fazia-os irem ao meio da barra larga e voltarem.
- **Transição** de 300 ms `ease-in-out` na largura da barra e na margem do conteúdo. ⚙ e Sair trocam de linha para coluna: em vez de saltar, somem durante a transição e reaparecem no lugar com fade de 180 ms após 300 ms. Sem animação com `prefers-reduced-motion`.
- **Recolher**: no desktop, pelo botão do cabeçalho (padrão "toggle no cabeçalho da barra", escolhido entre cinco versões: hambúrguer, seta na borda, ambos, toggle no cabeçalho, logo como botão). O hambúrguer da barra superior só aparece de 521 a 800 px, onde abre a gaveta; ali o botão de recolher some e fica o X de fechar. Os dois botões têm `aria-label` que alterna ("Recolher menu" / "Expandir menu") e `aria-expanded`.
- **Configurações** (⚙) abre um menu com a aparência (Sistema / Claro / Escuro, `SeletorAparencia`; Sistema é o padrão e acompanha o aparelho na hora) e, para quem tem mais de um perfil, a troca de perfil. Sair fica fora desse menu.

### Celular

- **Até 520 px, a bandeja inferior é a única navegação**: sem ☰ nem gaveta, que repetiam os mesmos destinos. Aparência, troca de perfil e Sair ficam num cartão no fim da página de Perfil, visível só nessa faixa: lista de ajustes com o seletor em largura cheia (48 px) e Sair como linha de 54 px em `--danger-fg`, sem caixa.
- **De 521 a 800 px** não há bandeja: a gaveta abre pelo ☰.

### Barra superior

- Mostra só o breadcrumb, o período e as notificações: tema e menu do usuário estão na barra lateral.
- O breadcrumb (e os ícones da direita) seguem as bordas do conteúdo: `.content` tem no máximo 1440 px e fica centralizado, e a barra usa o mesmo recuo, `padding: 0 max(34px, calc((100% - 1440px) / 2 + 34px))` (18 px até 800 px, 14 px até 520 px). Ele desliza junto com o conteúdo ao recolher a barra; não grude elementos na barra lateral.

### Rolagem e popups

- **A rolagem fica só na área de conteúdo, abaixo do cabeçalho.** O cabeçalho ocupa a largura toda, até a borda da janela; a página em si não rola. Com a página rolando, a faixa da barra de rolagem ao lado do cabeçalho ficava vazia. Estrutura: `.app-main` é uma coluna com a altura da janela; `.topbar` fixa no topo e `.area-rolagem` (no `AppLayout`, envolvendo o `<main>`) com `overflow-y: scroll`.
  - A barra dessa área fica **sempre visível** (em página curta aparece só o trilho): ao trocar de página ou de semana na agenda ela não aparece e some, e o conteúdo centralizado não pula.
  - O `AppLayout` mede a largura dessa barra e a passa em `--rolagem`; o recuo do cabeçalho a desconta, para o breadcrumb e os ícones da direita seguirem alinhados ao conteúdo.
  - Ao trocar de página, a área volta ao topo (o `ScrollRestoration` do React Router só cuida da rolagem da página).
  - Menus (sino, filtros, Configurações) não travam a área; diálogos, sim, na prática (o fundo escuro fica fora dela).
- **A rolagem fica na caixa sob o ponteiro** (`hooks/useRolagemDosPopups.ts` + `overscroll-behavior: contain`): dentro de um menu rola só o menu (no fim da lista não passa para a página; lista que não rola bloqueia a roda); **rolar fora fecha os popups abertos** e a área de conteúdo rola com o mesmo movimento (o hook o repassa, depois que o MUI devolve o foco ao campo que abriu o popup; esse `focus()` desfaria a rolagem). Diálogos ficam de fora, para não perder o que foi digitado.
- **Altura dos menus**: até a janela menos 16 px de cada lado (o MUI deixava 48 px vazios).
- **Aparência das barras** (barras nativas configuradas, sem desenho próprio): polegar `--subtle` (3,6:1 no claro, 5,2:1 no escuro; a cor de borda ficava abaixo de 2:1) e trilho transparente em todas; **finas** (`scrollbar-width: thin`) nas áreas que rolam por dentro — menus e seletores, conteúdo de diálogos, tabelas largas e o menu lateral (polegar branco a 45%, 3,6:1, pois a barra lateral é sempre escura). A da área de conteúdo mantém a largura normal. Com `color-scheme: dark` no tema escuro, o navegador desenha as barras no tom certo.

### Seletores (filtros)

Lista suspensa com os tokens do sistema (`ui/fields.tsx` + `.menu-select` em `index.css`):

- Abrem **abaixo do campo**, a 4 px, alinhados à esquerda (quando cabem); a altura máxima é o espaço livre até 16 px do rodapé da janela e a lista rola ali dentro (o padrão do MUI abria por cima do campo).
- Caixa: `--surface`, borda 1 px `--border`, cantos `--radius` (12 px), sombra suave. Lista com 4 px de recuo; itens com cantos de 6 px "por dentro" desse recuo, 14 px, `6px 32px 6px 8px`.
- Item sob o ponteiro/teclado: fundo `--teal-50` e texto `--teal-700` (escuro: `#18383a` / `--teal-300`). Item escolhido: fundo `--surface-2`, negrito e ✓ (`check`, Material Symbols) à direita em `--primary-fg`.

### Agenda de defesas

A grade (`components/defesas/GradeAgendaDefesas.tsx`) é compartilhada com a **agenda pública**: o que está aqui vale para as duas.

- **Uma barra só, sempre visível**: seletor de fase, legenda e total (na pública, o período vem antes da fase). Sem botão "Filtros" nem cartão de legenda à parte: com um filtro só, escondê-lo custava um clique e empurrava a grade para fora da tela.
- **A barra não se move ao filtrar**: o total anterior fica até chegar o novo ("Carregando…" só na primeira carga) e tem largura mínima de 150 px com algarismos de largura igual; "Sua defesa" continua na legenda depois de aparecer uma vez.
- **Cores**: defesas em laranja (`--warning-bg`, borda `--orange`); a do próprio discente em teal (claro: `--teal-100`, borda `--teal-600`; escuro: `#18383a`, borda `--teal-300`). O bloco também traz o texto "Sua defesa", para não depender só da cor.
- **Sem linhas vazias**: só as meias horas com defesa na semana exibida viram linhas, e a posição do bloco vem da ordem da linha, não do horário absoluto. Onde o horário salta (ex.: 11:30 → 15:30), um traço tracejado cruza a grade. A altura varia de uma semana para outra; por isso, não coloque conteúdo abaixo da grade.

### Carregamento sem saltos

Regra: **nada que já está na tela muda de lugar quando um dado chega.**

- Elemento que depende de dado mas sempre existe → **reserve o espaço** desde o primeiro desenho. Ex.: a linha "PROJETO (TCC I)" acima do título de Temas começa como espaço em branco; o seletor de semanas da agenda aparece com a página, setas desabilitadas e rótulo em branco.
- Elemento que pode ou não existir → **mostre junto com o que viria abaixo dele**. Ex.: o aviso "Seu orientador" e o catálogo de Temas só aparecem quando TCC, convites e orientações terminam de carregar (reservar espaço faria pular para quem não tem orientador).
- Estado inicial derivado de dados (ex.: a semana atual da agenda) é decidido em `useLayoutEffect`, antes do desenho; com `useEffect`, por um quadro aparecia o valor errado.

### Cache no front (stale-while-revalidate)

- **Temas** (`temas-tcc-service`): a tela mostra o que está em cache na hora e busca de novo em segundo plano. Qualquer alteração de tema, área ou vagas por esse serviço limpa o cache.
- **Convites** (`orientacao-service`): o cache só evita a tela vazia — a busca roda **sempre** ao abrir, ao voltar para a aba, quando muda a contagem de notificações não lidas e, **com convite pendente, a cada 60 s** (só com a página visível), para que uma recusa apareça mesmo sem notificação nova. Qualquer `POST/PUT/PATCH/DELETE` em `/convites`, de qualquer serviço, limpa o cache (ouvinte `aoAlterarDados` em `auth/axios.ts`).
- O logout limpa os dois caches.
- Não use cache para algo que precise estar exato no momento de uma decisão (vagas na hora de convidar, por exemplo): o servidor continua sendo a fonte da verdade.

### Correções pontuais de componentes MUI

- Abas (`.segments` com `Tabs` do MUI): o espaço de 24 px vai na lista interna `.MuiTabs-list`.
- Ícones: ao lado de uma linha de texto, centro com centro; ao lado de um bloco de várias linhas, no meio do bloco; sozinho num botão ou círculo, no meio exato (botão só com ícone não pode ter a margem de `startIcon` do MUI). Contraste mínimo de 3:1 nos dois temas, inclusive em botão desativado. Sobre a barra lateral, sempre escura, use tons claros (`#c4d9d8`, `#a8c8c7`), nunca a cor primária.
- O fundo da gaveta (`.mobile-scrim`) vem depois do `.app-main` no `AppLayout`: entre a barra e o conteúdo, ele desliga as regras `.sidebar.conta+.app-main`.
- Chips com ícone (`.MuiChip-root.chip`): o rótulo `.MuiChip-label` vira `inline-flex` centralizado; senão o ícone fica acima do texto.

## Acessibilidade

- Ícones decorativos têm `aria-hidden` (o `Icon` já faz isso); botões só com ícone precisam de `title` ou `aria-label`.
- Não use cor como única indicação de estado: chips e avisos trazem texto.
- Mantenha o foco visível e a navegação por teclado em diálogos e menus (os componentes do MUI já cuidam disso; não o desative).

## Ao mudar o visual

1. Altere o token em `src/index.css` e, se for cor da paleta, também em `useMuiTheme.ts`.
2. Confira os dois temas e a largura de celular (até 600px).
3. Mudança só de um perfil? Use os seletores do perfil (ver "Perfil Discente") e confira que os outros perfis ficaram iguais.
4. Movimento, alinhamento ou carregamento: meça em vez de só olhar. Grave posições a cada quadro (`requestAnimationFrame` + `getBoundingClientRect`) ao navegar, recolher a barra ou abrir um menu, em 1280 px e numa tela larga (1920 px, onde o conteúdo centraliza). Nada deve mudar de lugar fora do que a ação pede.
5. Atualize este arquivo.
