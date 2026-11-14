FROM node:22-bookworm-slim AS backend

ARG SOURCE_REVISION
ENV EDUFUSION_SOURCE_REVISION=$SOURCE_REVISION
ENV NODE_ENV=production
ENV PORT=5000

WORKDIR /app

COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY backend/src ./src
COPY backend/migrations ./migrations
# Lets an operator apply migrations from the exact release image before it serves
# traffic: `node scripts/migrate.js` (the server never migrates on its own).
COPY backend/scripts/migrate.js backend/scripts/cleanup.js ./scripts/
COPY backend/scripts/betaSpendMonitor.js ./scripts/

USER node

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s \
  CMD node -e "fetch('http://127.0.0.1:5000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "src/index.js"]

FROM node:22-bookworm-slim AS study-worker

ARG SOURCE_REVISION
ENV EDUFUSION_SOURCE_REVISION=$SOURCE_REVISION NODE_ENV=production LECTURE_STUDY_PYTHON=python3 LECTURE_STUDY_EMBEDDINGS=false
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends python3 \
    && rm -rf /var/lib/apt/lists/*
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY backend/src ./src
COPY backend/scripts/betaStudyWorker.js backend/scripts/lectureStudyWorker.js ./scripts/
COPY services/lecture-study/engine.py /services/lecture-study/
USER node
CMD ["node", "scripts/betaStudyWorker.js"]

# The existing controller builds the default (last) target.
FROM backend AS release
