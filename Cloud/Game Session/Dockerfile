FROM mpromonet/webrtc-streamer:latest

USER root

# Only generic runtime deps: Xvfb + WM + ffmpeg + Python + Xlib + PulseAudio
RUN mkdir -p /var/lib/apt/lists/partial \
 && apt-get update \
 && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
      xvfb \
      openbox \
      ffmpeg \
      python3 \
      python3-pip \
      python3-xlib \
      pulseaudio \
      pulseaudio-utils \
 && rm -rf /var/lib/apt/lists/*

# Install SDL mixer + net so chocolate-doom’s dynamic libs are present
RUN apt-get update && \
    DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
        libsdl2-mixer-2.0-0 \
        libsdl2-net-2.0-0 \
    && rm -rf /var/lib/apt/lists/*

RUN pip3 install --no-cache-dir --break-system-packages fastapi uvicorn

ENV DISPLAY=:99
ENV XVFB_WHD=1280x720x24
ENV GAMES_ROOT=/games
ENV GAME_ID=0

WORKDIR /app
COPY start.sh /app/start.sh
COPY input_server.py /app/input_server.py
RUN chmod +x /app/start.sh

EXPOSE 8000 9000
ENTRYPOINT ["/app/start.sh"]
