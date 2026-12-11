import Config

config :live_counter, ecto_repos: [LiveCounter.Repo]

config :live_counter, LiveCounter.Endpoint,
  adapter: Bandit.PhoenixAdapter,
  render_errors: [formats: [html: LiveCounter.Errors], layout: false],
  pubsub_server: LiveCounter.PubSub,
  live_view: [signing_salt: "count-demo"]

config :phoenix, :json_library, Jason
