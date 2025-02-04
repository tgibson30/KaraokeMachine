FROM node:lts-alpine

COPY ./app /app
COPY ./server.cert /app/src
COPY ./server.key /app/src
COPY ./server_config.json /app/src
COPY ./client_config.json /app/public/shared
COPY ./spotifyclientid.json /app/src
COPY ./spotifyclientid.json /app/public/user

WORKDIR /app/src

RUN npm install
 
CMD [ "node", "server.js" ]
