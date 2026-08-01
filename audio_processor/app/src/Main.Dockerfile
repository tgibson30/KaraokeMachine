FROM node:lts-alpine

COPY ./app /app

COPY ./config.json /app/src

WORKDIR /app/src

RUN npm install
 
CMD [ "node", "server.js" ]
