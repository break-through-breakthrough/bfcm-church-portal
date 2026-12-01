FROM node:24-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

ENV PORT=3000
ENV DATA_DIR=/data
EXPOSE 3000

CMD ["npm", "start"]
