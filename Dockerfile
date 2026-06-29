FROM node:22-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY tsconfig.json ./
COPY src ./src

RUN npm run build

# Roda como usuário não-root por segurança
USER node

CMD ["node", "dist/index.js"]
