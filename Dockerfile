# Etapa 1: Build do projeto
FROM node:20-alpine AS build

# Define o diretório de trabalho
WORKDIR /app

# Copia apenas os arquivos essenciais para instalação e build
COPY package*.json yarn.lock ./

# Instala dependências
# Cache do yarn fora da imagem (BuildKit): se o yarn.lock mudar, só baixa os pacotes novos
RUN --mount=type=cache,target=/usr/local/share/.cache/yarn,sharing=locked \
	yarn install --frozen-lockfile

# Copia o restante do código-fonte necessário para o build
COPY . .

# Executa o build de produção
RUN yarn build

# Cabeçalhos de segurança do nginx: CSP com os hashes dos scripts inline deste build e a origem da API
RUN node scripts/gerar-cabecalhos-nginx.mjs build/client/index.html nginx-seguranca.conf > seguranca.conf

# Etapa 2: Servindo com Nginx
FROM nginx:alpine

# Remove o conteúdo padrão do Nginx e copia o build gerado
RUN rm -rf /usr/share/nginx/html/*
COPY --from=build /app/build/client /usr/share/nginx/html

# Configuração com cache longo para /assets/ (nomes com hash) e index.html sempre revalidado
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/seguranca.conf /etc/nginx/seguranca.conf

# Expõe a porta padrão do Nginx
EXPOSE 80

# Comando de inicialização
CMD ["nginx", "-g", "daemon off;"]