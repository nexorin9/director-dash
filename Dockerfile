# DirectorDash Dockerfile
# Multi-stage build: build stage + run stage

# ==================== Build Stage ====================
FROM node:20-alpine AS build

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies (including dev dependencies for building)
RUN npm ci

# Copy source code
COPY tsconfig.json ./
COPY src/ ./src/
COPY web/ ./web/
COPY cli/ ./cli/
COPY data/ ./data/
COPY docs/ ./docs/

# Build TypeScript
RUN npm run web:build

# ==================== Run Stage ====================
FROM node:20-alpine AS run

WORKDIR /app

# Install production dependencies only
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy built artifacts from build stage
COPY --from=build /app/web/dist ./web/dist
COPY --from=build /app/src ./src
COPY --from=build /app/cli ./cli
COPY --from=build /app/data ./data
COPY --from=build /app/docs ./docs

# Install serve for static file serving
RUN npm install -g serve

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Change ownership
RUN chown -R nodejs:nodejs /app

USER nodejs

# Environment variables
ENV NODE_ENV=production
ENV PORT=3000
ENV WEB_ROOT=/app/web/dist
ENV API_TIMEOUT=30000
ENV LOG_LEVEL=info

# Expose ports
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:3000/api/health || exit 1

# Default command: start API server
CMD ["node", "src/api/index.ts"]
