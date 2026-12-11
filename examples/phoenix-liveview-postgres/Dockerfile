# The same Debian/OTP image on both stages keeps the release ABI compatible.
ARG ELIXIR_IMAGE=elixir:1.18.4-otp-27-slim@sha256:4d24a682c9063a6961e44a95ada95d4803d856a53a52b26568f0cc3ed62e9386
FROM ${ELIXIR_IMAGE} AS build
WORKDIR /build
ENV MIX_ENV=prod ERL_FLAGS="+S 4:4"
RUN mix local.hex --force && mix local.rebar --force
COPY mix.exs mix.lock ./
COPY config/config.exs config/
RUN mix deps.get --only prod --check-locked && mix deps.compile
COPY config/runtime.exs config/
COPY lib lib
COPY priv priv
COPY pack-assets.sh .
RUN sh pack-assets.sh && mix compile --warnings-as-errors && mix release

FROM ${ELIXIR_IMAGE} AS runtime
WORKDIR /app
ENV PHX_SERVER=true ERL_FLAGS="+S 2:2"
COPY --from=build --chown=65534:65534 /build/_build/prod/rel/live_counter /app
COPY --chmod=0555 migrate.sh /app/migrate.sh
USER 65534:65534
EXPOSE 8080
CMD ["/app/bin/live_counter", "start"]
