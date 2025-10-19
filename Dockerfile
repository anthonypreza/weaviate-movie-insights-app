FROM python:3.10-slim AS base

ENV UV_PROJECT_ENVIRONMENT=/opt/venv \
    PATH="/opt/venv/bin:/root/.local/bin:${PATH}"

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends build-essential curl \
    && rm -rf /var/lib/apt/lists/*

# Install uv
RUN curl -LsSf https://astral.sh/uv/install.sh | sh

# Pre-create virtual environment directory
RUN mkdir -p /opt/venv

# Copy project metadata for dependency resolution
COPY pyproject.toml uv.lock README.md ./

# Install dependencies according to lockfile
RUN uv sync --frozen --no-install-project

# Copy source
COPY app_core ./app_core
COPY api ./api
COPY frontend ./frontend

EXPOSE 8000

CMD ["uv", "run", "uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "8000"]
