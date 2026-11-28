# Etapa 1: build do app web com Node e pnpm.
FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
# Tudo de uma vez: o app usa vários pacotes e os dados de data/, e o pnpm install monta o banco
# de perguntas (data/conhecimento/banco.sqlite) a partir dos textos em tools/dados/.
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @ja/web build

# Etapa 2: só os arquivos estáticos, servidos pelo nginx.
FROM nginx:1.29-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
