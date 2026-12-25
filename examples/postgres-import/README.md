# Import an existing PostgreSQL database into Gregale

A throwaway app whose release command restores a `pg_dump` into a managed
PostgreSQL database. Guide: https://gregale.dev/docs/postgres-import

1. Set your database's name in `gregale.yaml`.
2. Keep the version in `Dockerfile` (`postgresql18-client`) equal to the
   major version of the Gregale database.
3. Give the app one source:
   - `DUMP_URL`: an HTTPS URL of a custom-format dump (`pg_dump -Fc`), or
   - `OLD_DATABASE_URL`: the old database's direct connection string.
4. Deploy it from this folder: `gregale deploy --name my-api-import --wait`.

The import runs in one transaction and prints each table's row count. It does
nothing when `public` already has tables, unless `REPLACE=yes` is set; then it
drops and recreates everything the dump contains.

Delete the app and its bucket when the move is done. Never commit a dump or a
connection string.
