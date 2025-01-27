FROM node:lts-alpine

COPY ./app /app

COPY ./config.json /app/src
COPY ./server.cert /app/src
COPY ./server.key /app/src

WORKDIR /app/src

RUN npm install
 
CMD [ "node", "server.js" ]
