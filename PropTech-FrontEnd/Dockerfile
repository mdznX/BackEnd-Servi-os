# ---- build ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# NEXT_PUBLIC_* são gravadas no build: mudou o valor, rebuild da imagem.
ARG NEXT_PUBLIC_BASE_PATH=""
ARG NEXT_PUBLIC_API_URL="/condominio/gateway/morador"
ARG NEXT_PUBLIC_FINANCEIRO_API_URL="/condominio/gateway/financeiro"
ARG NEXT_PUBLIC_SERVICOS_API_URL="/condominio/gateway/servicos"
# Destinos opcionais das regras de proxy para a composição de desenvolvimento.
ARG API_PROXY_TARGET=""
ARG FINANCEIRO_PROXY_TARGET=""
ARG SERVICOS_PROXY_TARGET=""
ENV NEXT_PUBLIC_BASE_PATH=$NEXT_PUBLIC_BASE_PATH \
    NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_FINANCEIRO_API_URL=$NEXT_PUBLIC_FINANCEIRO_API_URL \
    NEXT_PUBLIC_SERVICOS_API_URL=$NEXT_PUBLIC_SERVICOS_API_URL \
    API_PROXY_TARGET=$API_PROXY_TARGET \
    FINANCEIRO_PROXY_TARGET=$FINANCEIRO_PROXY_TARGET \
    SERVICOS_PROXY_TARGET=$SERVICOS_PROXY_TARGET \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ---- runtime ----
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=7520 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --chown=node:node servidor.js ./servidor.js
USER node
EXPOSE 7520
CMD ["node", "servidor.js"]
