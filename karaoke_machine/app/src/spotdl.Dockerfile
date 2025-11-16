FROM python:3.10-slim-bookworm

WORKDIR /app/tracks/staging

RUN apt update

RUN apt install -y ffmpeg

RUN pip install -U yt-dlp spotdl

ENTRYPOINT [ "spotdl", "download" ]
