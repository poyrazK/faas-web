# Quiet WebSocket & SSE 30-Day Cost Model

Deterministic `Decimal` cost and protocol-offload comparison across 8 platforms (`gregale`, `cloudflare_do`, `aws_api_gateway`, `ably`, `pusher`, `fly`, `railway`, `cloud_run`) and 4 30-day (`720h` / `43,200 min`) scenarios covering both WebSockets and `EventSource` SSE.

## Reproduce or verify locally

```bash
python3 analyze.py --verify
```

To regenerate `summary.json` after reviewing `vendors.json` or `scenarios.json`:

```bash
python3 analyze.py --write && python3 analyze.py --verify
```

No third-party Python packages are required (standard library only).
