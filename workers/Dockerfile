FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-fund --no-audit
COPY db db
COPY workers workers
COPY integrations integrations
COPY lib lib
USER node
CMD ["npm","run","ingest","--","--loop"]
