FROM python:3-alpine

WORKDIR /app/staging

# Install poetry and update pip/wheel
RUN pip install syncedlyrics

ENTRYPOINT [ "syncedlyrics" ]

#Example cmd: docker run --rm -v "$PWD":/app syncedlyrics "Rock Mafia The Big Bang" --synced-only --enhanced --output "/app/0SGojwNP2zUrgDyeoBQxYO.lrc"