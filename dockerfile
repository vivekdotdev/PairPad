FROM node:24-alpine AS frontend-builder
WORKDIR /app/Frontend
COPY Frontend/package*.json ./
RUN npm ci
COPY Frontend/ ./
RUN npm run build

FROM node:24-alpine
WORKDIR /app/Backend
ENV NODE_ENV=production
COPY Backend/package*.json ./
RUN npm ci --omit=dev
COPY Backend/server.js ./
COPY --from=frontend-builder /app/Frontend/dist /app/Frontend/dist
USER node
EXPOSE 3000
CMD ["node", "server.js"]
