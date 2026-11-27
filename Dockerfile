FROM node:24-alpine AS frontend
WORKDIR /build/app
COPY app/package*.json ./
RUN npm ci
COPY app/ ./
COPY shared/ /build/shared/
RUN npm run build

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server/ ./server/
COPY api/ ./api/
COPY shared/ ./shared/
COPY tests/ ./tests/
COPY --from=frontend /build/app/dist ./app/dist/
RUN mkdir -p /app/uploads && chown node:node /app/uploads
USER node
EXPOSE 4000
CMD ["node", "server/index.js"]
