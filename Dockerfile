# Imagen de API y web. Uso: docker compose -f docker-compose.prod.yml up -d --build
FROM node:22-slim AS source
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
RUN npm install -g pnpm@10.21.0
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY packages/api/package.json packages/api/
COPY packages/web/package.json packages/web/
COPY packages/app/package.json packages/app/
COPY packages/database/package.json packages/database/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --filter @greeet/api... --filter @greeet/web...
COPY packages/api packages/api
COPY packages/web packages/web
COPY packages/database packages/database
COPY packages/shared packages/shared
RUN pnpm --filter @greeet/database generate

FROM source AS api
ENV NODE_ENV=production
EXPOSE 3020
# @greeet/database se distribuye en TypeScript, por eso la API corre con tsx.
CMD ["pnpm", "--filter", "@greeet/api", "start:prod"]

FROM source AS web
# La URL de la API queda fijada al compilar.
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
RUN pnpm --filter @greeet/web build
ENV NODE_ENV=production
EXPOSE 3021
CMD ["pnpm", "--filter", "@greeet/web", "start"]
