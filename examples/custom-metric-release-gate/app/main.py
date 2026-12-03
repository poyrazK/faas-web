from pathlib import Path
from uuid import UUID
from fastapi import FastAPI

app = FastAPI()
revision = Path(__file__).with_name("revision.txt").read_text().strip()
orders: set[UUID] = set()

@app.get("/health")
def health():
    return {"demo": "synthetic-checkout", "revision": revision}

@app.post("/checkout/{order}")
def checkout(order: UUID):
    if revision == "v1":
        orders.add(order)
    return {"accepted": True, "demo": "synthetic-checkout", "revision": revision}

@app.get("/orders/{order}")
def lookup(order: UUID):
    return {"recorded": order in orders, "demo": "synthetic-checkout", "revision": revision}
