import Config

host = System.fetch_env!("PHX_HOST")
port = String.to_integer(System.get_env("PORT", "8080"))
local? = host in ["localhost", "127.0.0.1"]
origin = if local?, do: "http://#{host}:#{port}", else: "https://#{host}"

# Only the release helper sets this flag and substitutes the schema credential.
# The serving connection goes through the transaction pooler.
migrate? = System.get_env("RUN_ECTO_MIGRATIONS") == "1"
db_url = System.fetch_env!(if migrate?, do: "MIGRATION_DATABASE_URL", else: "DATABASE_URL")

db_host = URI.parse(db_url).host || raise "Missing database hostname"

db_ssl =
  if local? and db_host in ["localhost", "127.0.0.1"] do
    false
  else
    [
      verify: :verify_peer,
      cacertfile: System.get_env("DB_CA_CERT_FILE", "/etc/ssl/certs/ca-certificates.crt"),
      server_name_indication: String.to_charlist(db_host),
      customize_hostname_check: [match_fun: :public_key.pkix_verify_hostname_match_fun(:https)]
    ]
  end

config :live_counter, LiveCounter.Repo,
  url: db_url,
  ssl: db_ssl,
  pool_size: 2,
  prepare: :unnamed

config :live_counter, LiveCounter.Endpoint,
  server: System.get_env("PHX_SERVER") == "true",
  http: [ip: {0, 0, 0, 0}, port: port],
  url: [
    host: host,
    scheme: if(local?, do: "http", else: "https"),
    port: if(local?, do: port, else: 443)
  ],
  check_origin: [origin],
  secret_key_base: System.fetch_env!("SECRET_KEY_BASE")
