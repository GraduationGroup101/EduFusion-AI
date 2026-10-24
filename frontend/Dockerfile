# Build context: frontend/. No Backend files or environment secrets enter the image.
FROM node:22-bookworm-slim@sha256:c3de60bf2f9dd0ac6370e6117950ff62d6e339527e7472301c9c78a017978392 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html vite.config.js postcss.config.js tailwind.config.js ./
COPY public ./public
COPY src ./src
# Public, same-origin routing only. No provider or service credentials are build args.
ENV VITE_API_URL=/api \
    VITE_ORAL_EXAM_API_URL=/api \
    VITE_LECTURE_TOOLS_API_URL=/api \
    VITE_CHATBOT_API_URL=/api \
    VITE_SERVICE_WARMUP_ENABLED=false \
    VITE_CHATBOT_ADMIN_ENABLED=false
RUN npm run build

FROM nginxinc/nginx-unprivileged:stable-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
USER 101
RUN nginx -t
EXPOSE 8080
HEALTHCHECK --interval=20s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
