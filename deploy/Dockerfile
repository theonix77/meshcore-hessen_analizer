FROM golang:1.26.12-bookworm AS build
WORKDIR /src
COPY backend/go.mod backend/go.sum ./
RUN go mod download
COPY backend/ ./
RUN CGO_ENABLED=0 go build -trimpath -o /analyzer .
FROM debian:bookworm-slim
RUN useradd --system --uid 10001 analyzer && mkdir /data && chown analyzer /data
COPY --from=build /analyzer /usr/local/bin/analyzer
USER 10001
WORKDIR /data
ENTRYPOINT ["analyzer"]
