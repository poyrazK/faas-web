FROM alpine:3.23
RUN apk add --no-cache postgresql18-client curl busybox-extras
WORKDIR /import
COPY restore.sh counts.sql ./
RUN mkdir www && echo "import app" > www/index.html
CMD ["sh", "-c", "httpd -f -p ${PORT:-8080} -h www"]
