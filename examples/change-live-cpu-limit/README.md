# Change a live app's CPU limit

This is a synthetic, disposable API for the Gregale CPU-limit guide.
`/ready` reports a process marker. The bearer-protected `/measure` endpoint
does approximately 250 ms of CPU work with a four-second wall limit.
Use a random `MEASURE_TOKEN`; never send a Gregale API key to the app.
Do not attach this fixture to an existing service.
