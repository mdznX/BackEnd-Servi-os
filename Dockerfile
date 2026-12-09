FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json tsconfig.json ./
COPY prisma ./prisma
COPY src ./src
RUN apk add --no-cache openssl \
    && npm ci --no-audit --no-fund \
    && npm run build \
    && npm prune --omit=dev --no-audit --no-fund \
    && npm cache clean --force \
    && chown -R node:node /app
ENV NODE_ENV=production PORT=7524
USER node
EXPOSE 7524
HEALTHCHECK --interval=15s --timeout=5s --start-period=45s --retries=4 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 7524) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
# As migrações são executadas no pipeline do Jenkins (prisma migrate deploy),
# não na inicialização do contêiner. O contêiner apenas sobe a API.
CMD ["sh", "-ec", "exec node dist/main.js"]
