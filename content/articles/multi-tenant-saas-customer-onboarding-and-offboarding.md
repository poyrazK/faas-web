**When a customer signs up, your SaaS has to do several things at once: create the customer in each
app, prepare keys and connect their address. When they leave, all of it has to go again, and
nothing may be forgotten.** Gregale keeps one record for each of your customers across your apps.
You add a customer in one step that either works completely or changes nothing, and you can see
every change before it happens.

This feature reaches accounts one by one, so it may not be on for yours yet. Ask support if you
want to try it.

We tested the first half in production on December 31, 2026, with a made-up customer and two apps:

| What we did                                       | What happened                                                 |
| ------------------------------------------------- | ------------------------------------------------------------- |
| Asked what would be created                       | A list of three things after 0.5 seconds. Nothing was saved   |
| Did it                                            | The customer and its entry in both apps, in one step of 0.6 s |
| Sent the same file a second time                  | "unchanged", with the same ids. No double customer            |
| Sent the same customer with another name          | Refused. Nothing changed                                      |
| Paused the customer                               | Status "suspended" at once                                    |
| Sent the first file again for the paused customer | It stayed paused                                              |

The last line matters more than it looks. A sign-up script that runs again by mistake must not switch
a customer back on who hasn't paid.

## Add a customer

Write down what the customer should have. `external_ref` is your own number for them:

```json
{
  "external_ref": "customer-42",
  "name": "Acme Ltd",
  "consumers": [
    { "app_id": "API_APP_ID", "external_ref": "customer-42", "name": "Acme Ltd" },
    { "app_id": "REPORTS_APP_ID", "external_ref": "customer-42", "name": "Acme Ltd" }
  ]
}
```

Look at the plan first, then do it:

```sh
gregale api tenant apply --file customer-42.json --dry-run
gregale api tenant apply --file customer-42.json
```

Your sign-up code can do the same with `POST /v1/account/platform-tenants/apply` and `dry_run`. If
the connection breaks, send it again. Things that you leave out of the file stay as they are, so
you can add a second app later without repeating everything.

## Give the customer a key

You make the key on your side and send Gregale only its fingerprint (a SHA-256 hash). So nobody at
Gregale can read it, and it can't leak from our logs:

```sh
gregale api tenant credentials-apply --id TENANT_ID --file keys.json --dry-run
```

In our test, the preview accepted such a fingerprint. We stopped there and created no key. To replace
a key, put the new one and the id of the old one into the same file. Both changes happen together.

## Pause a customer

```sh
gregale api tenant suspend --id TENANT_ID
gregale api tenant resume --id TENANT_ID
```

According to our docs, the customer's keys stop working in all your apps while they are paused, and
work again afterwards. We checked the status, but we had no key to try it with.

## Say goodbye to a customer

This is the part where scripts go wrong. Somebody makes a list of what to delete, waits a day, and in
the meantime the customer has got a new key. The old script doesn't know about it.

Gregale does it in two steps. The first shows what would happen and returns a code for exactly this
state:

```http
POST /v1/account/platform-tenants/{id}/offboarding-plan
```

The second carries it out, but only if nothing has changed since:

```http
POST /v1/account/platform-tenants/{id}/offboarding-plan/apply
Idempotency-Key: goodbye-customer-42

{"expected_plan_hash": "the code from the first step"}
```

If the customer got a key in between, you get a `409` and nothing is touched. Look at the new plan
and decide again. If it fits, this happens in one go:

- the customer is paused, and all their keys are revoked
- everything that was created through this feature is taken away from them
- things that you made by hand stay, and the plan lists them
- you get a receipt that you can read again later

Usage, invoices and history stay too, because you need them for your books. **Your own database is
not part of this.** Export and delete the customer's rows yourself.

The CLI has no command for these two calls yet. We didn't run them for this guide; the description
comes from [our API reference](/docs/api/platform-tenants).

## What else hangs on the customer

Once the record exists, you can use it for more:

| You want to                                 | Command                            |
| ------------------------------------------- | ---------------------------------- |
| See usage across all apps                   | `gregale api tenant usage`         |
| Stop a customer at an amount for each month | `gregale api tenant spend-cap-set` |
| Give a free trial                           | `gregale api tenant trial-set`     |
| Put them on one of your plans               | `gregale api tenant set-plan`      |
| Find customers who cost more than they pay  | `gregale api tenant ranking`       |

We didn't test these for this guide.

## Do you need this?

**Not for your first ten customers.** A `customers` table, one key for each of them and a checklist
are enough. It starts to help when you have more than one app, when people other than you sign up
customers, or when somebody asks you to prove that access ended on a certain day.

It also doesn't separate your data. For that, see
[one schema for each customer](/articles/postgres-schema-per-tenant), or rules in the database as in
[one server for all customers](/articles/mcp-server-per-customer-vs-multi-tenant).

## Related

- [A domain for every customer](/articles/custom-domains-for-saas-customers), which works for every
  account
- [What an idle SaaS costs](/pricing)
