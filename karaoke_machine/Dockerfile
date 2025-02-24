FROM node:lts-alpine

COPY ./app /app

# copy certificate information into the container directory
COPY ./*.cert /app/src
COPY ./*.pem /app/src
COPY ./*.key /app/src

# copy other files needed for runtime
COPY ./server_config.json /app/src
COPY ./client_config.json /app/public/shared
COPY ./spotify_client_id.json /app/src
COPY ./spotify_client_id.json /app/public/shared

WORKDIR /app/src

RUN npm install
 
CMD [ "node", "server.js" ]
