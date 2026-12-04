defmodule LiveCounter.MixProject do
  use Mix.Project

  def project do
    [
      app: :live_counter,
      version: "0.1.0",
      elixir: "~> 1.18",
      start_permanent: Mix.env() == :prod,
      deps: deps()
    ]
  end

  def application, do: [mod: {LiveCounter.Application, []}, extra_applications: [:logger, :ssl]]

  defp deps do
    [
      {:phoenix, "~> 1.8.0"},
      {:phoenix_live_view, "~> 1.1.0"},
      {:phoenix_html, "~> 4.1"},
      {:ecto_sql, "~> 3.13.0"},
      {:postgrex, "~> 0.21.0"},
      {:bandit, "~> 1.7"},
      {:jason, "~> 1.4"}
    ]
  end
end
