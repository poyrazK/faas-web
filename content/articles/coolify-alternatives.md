**If you want to keep your own servers, the closest Coolify alternatives are
Dokploy, Komodo, Dokku, CapRover and Kamal. If you want a flat price with less
server work, look at Laravel Forge, Hatchbox or Easypanel. If you want no server
at all, look at Gregale (we make it), Railway, Render, Fly.io or Northflank.**
Coolify itself is free to self-host and is still a good choice when you like
running a VPS. Before you switch, check whether Coolify already does what you
are missing: it now has automatic security updates and an MCP server for AI
agents.

_Gregale publishes this page. Every price comes from the vendor's own pages, checked
on December 24, 2026, and the team plans on January 1, 2027._

## How much Coolify costs

Self-hosted Coolify is free, with every feature included. Coolify Cloud, where
Coolify runs the dashboard for you, costs $5 a month for 2 connected servers
plus $3 a month for each extra server, or 20% less billed yearly.

Either way, your apps run on servers you rent and pay for separately. Three
servers on Coolify Cloud cost $8 a month to Coolify, plus three server bills.

## Self-hosted Coolify alternatives compared

Checked on each project's own pages on December 24, 2026. All of them run on
your own Ubuntu VPS:

| Tool          | License                                   | What it costs, without the server                          | How it reaches your server                 | Dashboard |
| ------------- | ----------------------------------------- | ---------------------------------------------------------- | ------------------------------------------ | --------- |
| Coolify       | Apache 2.0, and its Sentinel agent too    | Free; Cloud $5 a month for 2 servers, then $3 each         | SSH, plus the Sentinel agent               | Yes       |
| Dokploy       | Apache 2.0, except its proprietary folder | Free; Dokploy Connect from $4.50 a month per server        | SSH                                        | Yes       |
| Komodo        | GPL 3.0, server and agent                 | Free                                                       | Its Periphery agent on each server         | Yes       |
| Dokku         | MIT                                       | Free                                                       | Runs on the server itself                  | No        |
| CapRover      | Apache 2.0                                | Free                                                       | Runs on the server, with Docker Swarm      | Yes       |
| Kamal         | MIT                                       | Free                                                       | SSH, nothing stays installed but its proxy | No        |
| Easypanel     | Closed                                    | Free up to 3 projects, then from $131.99 a year per server | Runs on the server itself                  | Yes       |
| Hatchbox      | Closed                                    | $15 a month per server, unlimited apps                     | From its own hosted service                | Yes       |
| Laravel Forge | Closed                                    | From $12 a month; Hobby covers 1 server you bring          | From its own hosted service                | Yes       |

### If you already run Dokploy

Dokploy has three prices now: free on your own server, Connect from $4.50 a month for each
server with the dashboard hosted for you, and Cloud with a server included from $19.99. Some
reasons to leave are gone. Previews work from any branch of any Git provider, builds can run on
another server, and with two servers in a cluster an app runs in two copies.

For five APIs with 256 MB each and one small Postgres database, a month costs:

| Where                     | Used 3 hours a day | Busy day and night                                                               |
| ------------------------- | ------------------ | -------------------------------------------------------------------------------- |
| **Dokploy, self-hosted**  | $24 for the server | $24                                                                              |
| **Dokploy Cloud Starter** | $39.99             | $39.99                                                                           |
| **Fly.io**                | About $6.50        | $15.23                                                                           |
| **Gregale**               | $10                | $99 on Scale, because the database never rests; the five APIs alone fit Pro, $30 |
| **Render**                | $41.30             | $41.30                                                                           |

A server wins when it's busy. A platform that stops counting wins when it's quiet. The table
leaves out your own time for updates and backups. Prices are from December 2026; the server is a
DigitalOcean Droplet with 2 vCPUs and 4 GB.

### What the panel costs when five people use it

Some panels charge for teammates, and the price of a plan doesn't always say so. This is one server for a
team of five, a $24 Droplet with 2 vCPUs and 4 GB unless the plan includes one:

| Tool                      | Teammates                                                     | A month, with the server |
| ------------------------- | ------------------------------------------------------------- | ------------------------ |
| **Coolify, self-hosted**  | Unlimited teams and members                                   | $24                      |
| **Coolify Cloud**         | Unlimited members; each extra team needs its own subscription | $29                      |
| **Dokploy Cloud Starter** | Unlimited users on every Cloud plan                           | $39.99, server included  |
| **Easypanel**             | More than one user starts with Growth, $23.99 per server      | $47.99                   |
| **Laravel Forge**         | Only Business, $39, lets you share servers with teammates     | $63                      |
| **Gregale Pro or Scale**  | 50 or 200 members, no charge per person, and no server        | $30 or $99               |

Which Gregale plan it is depends on the database. Pro keeps one awake for about 10 hours a day. An app that
queries it day and night needs Scale, and the same money rents four of these servers. What the table can't show is who of
the five updates the machine, tests the backups and answers when it stops.

## Which free, self-hosted alternative is open source down to the server agent?

**Komodo.** It has a central server and a small agent called Periphery that runs
on each machine. Both are in one GPL 3.0 repository. It builds Docker images
from a Git repository, and a webhook can start a build or a deploy when you push.
There is no paid edition and no limit on servers.

Three others also pass this test in a simpler way:

- **Coolify** itself: the app and its server agent, Sentinel, are both Apache
  2.0. If this was your reason to leave, you may not need to.
- **Kamal and Dokku:** both are MIT and have no separate agent. Kamal connects
  over SSH from your laptop or CI. Dokku lives on the server and deploys when
  you `git push`.
- **Dokploy** is Apache 2.0 except for one folder with a proprietary license, so
  it doesn't fully pass.

## Is there a flat price per app on your own VPS?

**We found no panel that charges per app on a server you own. They charge per
server, and that works out better:** you can put as many apps on it as fit, and
the panel's price doesn't change when traffic goes up.

| Panel           | One server    | Three servers  |
| --------------- | ------------- | -------------- |
| Coolify Cloud   | $5 a month    | $8 a month     |
| Dokploy Connect | $4.50 a month | $13.50 a month |
| Hatchbox        | $15 a month   | $45 a month    |
| Self-hosted     | $0            | $0             |

Add the server. A 4 GB, 2 vCPU DigitalOcean Droplet is $24 a month. So five
small apps on one Droplet with Coolify Cloud cost $29 a month, or $5.80 per app.

**What happens in a traffic spike:** the bill stays flat, but the server doesn't
grow. When its CPU or memory is full, every app on it slows down. Watch the
transfer allowance too: that Droplet includes 4,000 GiB a month, and more is
billed by the provider, not by the panel.

If you want a fixed price for each app and no server, Render has one: $7 a month
for its Starter web service. Bandwidth over the plan's allowance is extra.

## Which alternative hardens the VPS for you?

**Laravel Forge says the most about this in its docs.** On servers it sets up,
the firewall (UFW) blocks every port except 22, 80 and 443, and Ubuntu's
security updates are applied every week. It is made for PHP and Laravel, and it
starts at $12 a month.

With the Docker panels, part of the job is yours:

- **Coolify** doesn't install updates by default, but you can turn on automatic
  security updates for each Ubuntu, Debian or RHEL server. Its docs say it does
  not replace host hardening: the firewall and SSH settings are up to you.
- **Dokploy** checks UFW, SSH and Fail2Ban on its security page and shows what to
  fix.
- **Docker goes around UFW.** Ports published by a container stay open to the
  internet even when UFW blocks them. Dokploy's docs call this a critical
  security issue. Use your provider's firewall (Hetzner and DigitalOcean both
  have one), because it sits in front of the server.

A short list for a new Ubuntu VPS, whichever panel you pick:

1. In the provider's firewall, allow only 80 and 443 from everywhere, and 22 and
   the panel's port from your own IP address.
2. Turn off SSH password login and use keys.
3. Turn on automatic security updates, and choose a time for restarts.
4. Copy backups to another provider, and [test one
   restore](/articles/docker-volume-backup-restore).

## Can an AI coding agent deploy to your VPS without traffic charges?

**Yes, and you can do it with Coolify.** Its built-in MCP server lets an agent
such as Claude Code look at your apps and deploy them. The agent can do only what
its API token allows. Give it the read and deploy permissions but not write:
deleting an app or a database needs write. Dokploy has an official MCP server
too, with 508 tools.

Neither charges for traffic. Your server provider may, above its allowance.

What a token can't do is ask you first. If you want a person to approve each
production release, put that step in your Git host, for example a required
review on the main branch, and let only the main branch deploy.

Gregale also has an MCP server, and a release can [wait for a person's
approval](/articles/ai-agent-production-approval). But Gregale is not on your
VPS, and it bills running time, so it is not the answer if a flat bill is your
rule.

## Managed alternatives: no server at all

| Platform       | Plans                                                                                                                                  | How compute is billed                                    | When nobody uses the app                       |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------- |
| **Gregale**    | Gregale Free: 1 app with 256 MB and 20 GB-RAM-hours a month. Gregale Hobby: $10 a month for 5 apps; Pro: $30 for 25 apps and 50 people | Memory and time while the app runs, CPU included         | Pauses about a second after the last request   |
| **Railway**    | $5 a month (Hobby), with $5 of usage                                                                                                   | $10 per GB of memory and $20 per vCPU a month, by second | Sleeps if you turn on Serverless               |
| **Render**     | $7 a month per web service (Starter)                                                                                                   | A fixed price per service                                | Paid services keep running                     |
| **Fly.io**     | $2.19 a month for a 256 MB Machine                                                                                                     | By the second while a Machine runs                       | Machines can stop and start again on a request |
| **Northflank** | $12 a month for 0.5 vCPU and 1 GB                                                                                                      | By the second                                            | Keeps running                                  |

### Gregale

Gregale runs each app in its own small virtual machine and gives you HTTPS,
logs, managed Postgres and object storage. You deploy a folder, a Dockerfile or
a Git repository. There is no server to patch.

Plans are Hobby $10, Pro $30 and Scale $99 a month, and the whole team is in the price. Pro covers 25 apps
with 1 GB each and 1,000 GB-RAM-hours, with a database that can be awake about 10 hours a day. Scale keeps
one awake day and night. Gregale Free is $0 for 1 app with 256 MB and 20 GB-RAM-hours a month.

**The bill is not flat, but it has a ceiling.** You pay for the time apps run,
and by default extra usage stops at one more allowance: $10 on Hobby. On
December 24 we sent 2,000 requests in one minute to a 256 MB app. All of them
succeeded, and the app used less than 0.005 GB-hours. A traffic spike that keeps
two copies running for an hour uses about 0.5 GB-hours, which is 3 cents at the
extra-usage price.

**A VPS is the better price for busy apps.** Five 256 MB apps that run all day
and night use about 940 GB-RAM-hours a month. On Hobby that would be $10 plus
$37 of extra usage, so the default limit would stop it first. On Pro ($30) it
fits in the 1,000 included, as long as no database has to stay awake with them. The same five apps fit on the $24 Droplet. Gregale
gets interesting when apps are quiet most of the day, or when you don't want to
own a server.

Other limits: one region today, no GPUs, and no lasting local disk, so files
must go to object storage. Gregale is not open source and you can't run it
yourself.

### Railway, Render, Fly.io and Northflank

- **Railway:** a visual project canvas with databases in a few clicks. We
  compared it with Coolify in [Railway vs Coolify: outgrowing one
  server](/articles/railway-vs-coolify-outgrowing-one-server).
- **Render:** the easiest bill to predict of the four, with a fixed price per
  service.
- **Fly.io:** Machines in several regions, close to your users.
- **Northflank:** can run on its own cloud or in your own cloud account, which
  is the nearest managed option to owning the servers.

## How to choose

- **You want a dashboard and full control:** stay on Coolify, or try Dokploy.
- **You want everything open source, with an agent for many servers:** Komodo.
- **You like the terminal:** Dokku for one server, Kamal for several.
- **You run Laravel or Rails and want the server set up for you:** Forge for
  Laravel, Hatchbox for Rails.
- **Your apps are quiet most of the day and you don't want a server:** Gregale.
- **You want a fixed price per service:** Render.

## What we checked, and what we didn't

We read each vendor's pricing page, docs and license file on December 24, 2026.
We didn't install the panels for this page, so we say nothing about how fast or
stable they are. The Gregale numbers are from our own price list and from a
small test in production on the same day.

## Check it yourself

1. List your apps with the memory each one uses: `docker stats --no-stream` on
   the Coolify server shows it.
2. Count the hours each app is really used in a day.
3. If the total memory fits on one server and the apps are busy all day, keep
   the VPS. If most apps are quiet, price them on a platform that bills only
   running time.
4. Before you move anything, scan your server from outside:
   `nmap -Pn YOUR_SERVER_IP`. Only the ports you expect should be open.

## Moving from Coolify to Gregale

Start with one service that keeps no files. The
[Coolify migration guide](/docs/migrate-from-coolify) shows how to reuse a
Compose service and test it before you change DNS. It also explains what to do
with Postgres and named volumes, because they don't move with your Dockerfile.

## Related pages

- [Gregale vs Coolify](/vs/coolify)
- [Gregale vs a VPS](/vs/vps)
- [Coolify or Easypanel](/articles/coolify-vs-easypanel): licenses, backups and
  updates
- [Docker Swarm alternatives without
  Kubernetes](/articles/docker-swarm-alternatives-without-kubernetes)
- [Deploying Rails with Kamal](/articles/kamal-rails-deploy)
- [Set a hard limit on your cloud bill](/articles/hard-cloud-spend-caps)

## Sources

Read on December 24, 2026:
[Coolify pricing](https://coolify.io/pricing),
[Coolify server patching](https://coolify.io/docs/knowledge-base/server/patching),
[Coolify firewall](https://coolify.io/docs/knowledge-base/server/firewall),
[Coolify API permissions](https://coolify.io/docs/api/permissions),
[Coolify license](https://github.com/coollabsio/coolify/blob/v4.x/LICENSE),
[Dokploy pricing](https://dokploy.com/pricing),
[Dokploy security](https://docs.dokploy.com/docs/core/remote-servers/security),
[Dokploy license](https://github.com/Dokploy/dokploy/blob/canary/LICENSE.MD),
[Komodo](https://komo.do/docs/intro),
[Dokku](https://dokku.com/),
[CapRover](https://caprover.com/),
[Kamal](https://kamal-deploy.org/),
[Easypanel pricing](https://easypanel.io/pricing),
[Hatchbox](https://hatchbox.io/),
[Laravel Forge pricing](https://laravel.com/forge/pricing),
[DigitalOcean Droplet pricing](https://www.digitalocean.com/pricing/droplets),
[Railway pricing](https://railway.com/pricing),
[Render pricing](https://render.com/pricing),
[Fly.io pricing](https://fly.io/docs/about/pricing/),
[Northflank pricing](https://northflank.com/pricing),
[Gregale pricing](/pricing).
