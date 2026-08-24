FROM node:20-slim
WORKDIR /app

# Debian (glibc) + openssl : évite les soucis de compatibilité libssl que
# Prisma rencontre régulièrement sur les images Alpine (musl).
RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm install

COPY . .
RUN npx prisma generate

EXPOSE 3001
CMD ["sh", "-c", "npx prisma migrate deploy && npx prisma db seed && npm run start:dev"]
