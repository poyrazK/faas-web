from fastapi import FastAPI
from fastapi.responses import JSONResponse

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/healthz")
def health():
    return {"ok": True}


@app.get("/probe")
@app.get("/sample")
def sample():
    return JSONResponse(
        {"fixture": "uptime-study"},
        headers={"Cache-Control": "no-store"},
    )
