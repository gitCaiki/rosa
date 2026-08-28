# Estágio 1: Build
FROM node:20-alpine AS builder

WORKDIR /app

# Copia o package.json e instala dependências
COPY package.json package-lock.json* ./
RUN npm install

# Copia o restante do código
COPY . .

# Faz o build de produção com Vite (gera a pasta dist/)
RUN npm run build

# Estágio 2: Servidor Web Leve (Nginx)
FROM nginx:alpine

# Copia os arquivos estáticos gerados no build para o Nginx
COPY --from=builder /app/dist /usr/share/nginx/html

# Expõe a porta 80 para o EasyPanel
EXPOSE 80

# Inicia o Nginx
CMD ["nginx", "-g", "daemon off;"]
