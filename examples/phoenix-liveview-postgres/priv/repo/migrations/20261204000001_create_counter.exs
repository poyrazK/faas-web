defmodule LiveCounter.Repo.Migrations.CreateCounter do
  use Ecto.Migration

  def up do
    create table(:counters, primary_key: false) do
      add(:id, :integer, primary_key: true)
      add(:value, :integer, null: false)
    end

    execute("INSERT INTO counters (id, value) VALUES (1, 0)")
  end

  def down, do: drop(table(:counters))
end
