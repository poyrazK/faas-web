FROM python:3.12-alpine
WORKDIR /app
COPY server.py mode.txt ./
USER 65532:65532
EXPOSE 8080
CMD ["python", "-u", "server.py"]
