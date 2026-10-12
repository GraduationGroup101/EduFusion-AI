FROM nginxinc/nginx-unprivileged:1.28-alpine
ARG SOURCE_REVISION
LABEL org.opencontainers.image.revision=$SOURCE_REVISION
COPY deploy/admission/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 10000 11000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:10000/healthz || exit 1
