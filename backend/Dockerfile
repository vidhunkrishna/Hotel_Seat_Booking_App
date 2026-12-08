FROM node:22

WORKDIR /src

COPY package*.json ./

RUN npm ci --omit=dev

COPY . .

ENV NODE_ENV=production
USER node
EXPOSE 9090

CMD [ "npm","start" ]