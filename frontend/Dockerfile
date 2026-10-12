FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# Same-origin routing serves API and WSS through the controlled reverse proxy.
ENV VITE_API_URL=/api VITE_ORAL_EXAM_API_URL=/api VITE_CHATBOT_API_URL=/api VITE_LECTURE_TOOLS_API_URL=/api
RUN npm run build
FROM nginxinc/nginx-unprivileged:1.28-alpine
ARG SOURCE_REVISION
LABEL org.opencontainers.image.revision=$SOURCE_REVISION
COPY --from=build /app/dist /usr/share/nginx/html
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
