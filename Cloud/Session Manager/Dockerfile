FROM python:3.11-slim

# Workdir inside the container
WORKDIR /app

# Python runtime tweaks
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

# Install basic OS deps (certs, etc.)
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# Install Python deps
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy app code
COPY session_manager.py .

EXPOSE 8080

CMD ["uvicorn", "session_manager:app", "--host", "0.0.0.0", "--port", "8080"]
