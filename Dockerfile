FROM node:24-bookworm-slim AS build
WORKDIR /srv/inkwell
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci
COPY . .
RUN npx prisma generate && npm run build
FROM node:24-bookworm-slim
WORKDIR /srv/inkwell
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production PORT=3000
COPY --from=build --chown=node:node /srv/inkwell ./
USER node
EXPOSE 3000
CMD ["npm","start"]