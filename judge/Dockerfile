FROM python:3.12-slim

WORKDIR /app
COPY server.py sandbox.py child.py harness_source.py ./

RUN useradd --create-home --shell /usr/sbin/nologin judge \
 && chown -R root:root /app && chmod -R 0555 /app
USER judge

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s \
  CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8080/health',timeout=3).status==200 else 1)"

CMD ["python", "server.py"]
