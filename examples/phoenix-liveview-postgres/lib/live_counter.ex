defmodule LiveCounter.Application do
  use Application

  def start(_type, _args) do
    children = [
      LiveCounter.Repo,
      {Phoenix.PubSub, name: LiveCounter.PubSub},
      LiveCounter.Endpoint
    ]

    Supervisor.start_link(children, strategy: :one_for_one)
  end
end

defmodule LiveCounter.Repo do
  use Ecto.Repo, otp_app: :live_counter, adapter: Ecto.Adapters.Postgres
end

defmodule LiveCounter.Release do
  def migrate do
    Application.load(:live_counter)

    {:ok, _, _} =
      Ecto.Migrator.with_repo(LiveCounter.Repo, fn repo ->
        Ecto.Migrator.run(repo, :up, all: true)
      end)
  end
end

defmodule LiveCounter.Board do
  use Phoenix.LiveView
  alias LiveCounter.Repo
  @topic "demo-counter"

  def mount(_params, _session, socket) do
    if connected?(socket), do: Phoenix.PubSub.subscribe(LiveCounter.PubSub, @topic)
    {:ok, assign(socket, connected: connected?(socket), count: count())}
  end

  def handle_event("increment", _, socket) do
    _ = Repo.query!("UPDATE counters SET value = value + 1 WHERE id = 1 AND value < 1000000")
    Phoenix.PubSub.broadcast(LiveCounter.PubSub, @topic, :counter_changed)
    {:noreply, assign(socket, :count, count())}
  end

  def handle_info(:counter_changed, socket), do: {:noreply, assign(socket, :count, count())}

  def render(assigns) do
    ~H"""
    <main data-connected={to_string(@connected)}>
      <p>GREGALE / PHOENIX LIVEVIEW</p>
      <h1>One counter, two tabs.</h1>
      <p>This count is stored in PostgreSQL. Increment it here and watch the other tab update.</p>
      <output id="counter" aria-live="polite"><%= @count %></output>
      <button id="increment" type="button" phx-click="increment" disabled={!@connected}>Increment</button>
    </main>
    """
  end

  defp count, do: Repo.query!("SELECT value FROM counters WHERE id = 1").rows |> hd() |> hd()
end

defmodule LiveCounter.Layout do
  use Phoenix.Component

  def root(assigns) do
    ~H"""
    <!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="csrf-token" content={Plug.CSRFProtection.get_csrf_token()} />
        <title>Phoenix LiveView counter</title>
        <link rel="stylesheet" href="/assets/demo.css" />
        <script defer src="/assets/phoenix.js"></script>
        <script defer src="/assets/live_view.js"></script>
        <script defer src="/assets/demo.js"></script>
      </head>
      <body><%= @inner_content %></body>
    </html>
    """
  end
end

defmodule LiveCounter.Errors do
  def render(template, _assigns), do: Phoenix.Controller.status_message_from_template(template)
end

defmodule LiveCounter.Health do
  use Phoenix.Controller, formats: [:json]

  def ready(conn, _params) do
    case LiveCounter.Repo.query("SELECT 1 FROM counters WHERE id = 1", [], timeout: 1500) do
      {:ok, %{rows: [[1]]}} -> json(conn, %{ready: true})
      _ -> conn |> put_status(503) |> json(%{ready: false})
    end
  end
end

defmodule LiveCounter.Router do
  use Phoenix.Router
  import Phoenix.LiveView.Router

  pipeline :browser do
    plug(:accepts, ["html"])
    plug(:fetch_session)
    plug(:protect_from_forgery)
    plug(:put_secure_browser_headers)
    plug(:put_root_layout, html: {LiveCounter.Layout, :root})
  end

  get("/ready", LiveCounter.Health, :ready)

  scope "/" do
    pipe_through(:browser)
    live("/", LiveCounter.Board)
  end
end

defmodule LiveCounter.Endpoint do
  use Phoenix.Endpoint, otp_app: :live_counter

  @session_options [
    store: :cookie,
    key: "_live_counter",
    signing_salt: "counter-session",
    same_site: "Lax"
  ]
  socket("/live", Phoenix.LiveView.Socket,
    websocket: [connect_info: [session: @session_options]],
    longpoll: false
  )

  plug(Plug.Static, at: "/", from: :live_counter, only: ["assets"])
  plug(Plug.Session, @session_options)
  plug(LiveCounter.Router)
end
