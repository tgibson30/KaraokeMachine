FROM node:lts-alpine

COPY ./app /app

COPY ./server_config.json /app/src

WORKDIR /app/src

RUN npm install
 
CMD [ "node", "server.js" ]
