FROM golang:1.26-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/surge-api ./cmd/surge-api

# A static binary on a base with no shell or package manager, run as a non-root user.
FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/surge-api /surge-api
USER nonroot
ENTRYPOINT ["/surge-api"]
