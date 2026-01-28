FROM node:20-alpine AS builder

RUN apk add --no-cache openssl libc6-compat

WORKDIR /app

COPY package*.json ./
COPY tsconfig*.json ./
COPY nest-cli.json ./

RUN npm install

COPY prisma ./prisma
COPY src ./src

RUN npx prisma generate

RUN npm run build

RUN ls -la /app/dist

FROM node:20-alpine AS production

RUN apk add --no-cache openssl libc6-compat

WORKDIR /app

COPY package*.json ./

# Install production dependencies + prisma (needed for migrations at runtime)
RUN npm install --omit=dev && npm install prisma

COPY prisma ./prisma

RUN npx prisma generate

COPY --from=builder /app/dist ./dist

RUN ls -la /app/dist

# Copy migration verification script
COPY scripts/verify-migrations.js ./scripts/verify-migrations.js

EXPOSE 3000

# Run migrations with verification and start the app
# The script handles: migrations → verification → recovery → db push fallback
CMD ["sh", "-c", "set -e && echo '🚀 Starting application startup sequence...' && node scripts/verify-migrations.js && echo '✅ Migration verification complete' && npm run start:prod"]
