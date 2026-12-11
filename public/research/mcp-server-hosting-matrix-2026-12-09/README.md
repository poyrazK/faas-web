# Remote MCP Server Hosting Matrix

Reproducible 8-platform x 8-criterion evaluation for remote Streamable HTTP MCP hosting across Gregale, AWS Bedrock AgentCore Runtime, Vercel, Cloudflare Workers, Google Cloud Run, Azure Functions, Fly.io, and Render.

## Reproduce or verify locally

```bash
python3 analyze.py --verify
```

To regenerate `summary.json` after editing `criteria.json` or `vendors.json`:

```bash
python3 analyze.py --write && python3 analyze.py --verify
```

No third-party Python packages are required (standard library only).
