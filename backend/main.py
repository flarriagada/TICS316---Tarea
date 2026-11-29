import os
from pathlib import Path
from uuid import UUID, uuid4

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "frontend" / "dist"
load_dotenv(ROOT / ".env")

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
ITEM = {
    "id": "audifonos-oliva",
    "title": "Audífonos inalámbricos",
    "quantity": 1,
    "currency_id": "CLP",
    "unit_price": 15000,
}


def mercado_pago(method, path, token, payload=None):
    try:
        response = httpx.request(
            method, f"https://api.mercadopago.com{path}",
            headers={"Authorization": f"Bearer {token}"},
            json=payload, timeout=12,
        )
        response.raise_for_status()
        data = response.json()
        if not isinstance(data, dict):
            raise ValueError("Respuesta inesperada")
        return data
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code in (401, 403):
            raise HTTPException(502, "Mercado Pago denegó el acceso. Revisa el token de prueba.") from exc
        if exc.response.status_code == 404:
            raise HTTPException(404, "Mercado Pago no encontró la operación.") from exc
        raise HTTPException(502, "Mercado Pago no pudo procesar la solicitud.") from exc
    except (httpx.RequestError, ValueError) as exc:
        raise HTTPException(502, "No se pudo obtener una respuesta de Mercado Pago. Intenta de nuevo.") from exc


def test_token():
    token = os.getenv("MP_TEST_ACCESS_TOKEN", "").strip()
    if token.startswith("TEST-"):
        return token
    if token.startswith("APP_USR-"):
        # Checkout Pro también emite APP_USR para vendedores de prueba.
        account = mercado_pago("GET", "/users/me", token)
        if "test_user" in (account.get("tags") or []):
            return token
    raise HTTPException(503, "Configura el Access Token de un vendedor de prueba de Mercado Pago.")


def public_origin():
    value = os.getenv("PUBLIC_BASE_URL", "").strip().rstrip("/")
    try:
        url = httpx.URL(value)
    except httpx.InvalidURL:
        url = None
    if (
        not url or url.scheme != "https" or "." not in url.host
        or url.host.startswith("127.") or url.host.endswith(".localhost")
        or url.userinfo or url.path != "/" or url.query or url.fragment
    ):
        raise HTTPException(503, "Configura PUBLIC_BASE_URL con la URL HTTPS pública de tu túnel.")
    return value


@app.post("/api/preferencias", status_code=201)
def create_preference():
    origin = public_origin()
    token = test_token()
    preference = mercado_pago("POST", "/checkout/preferences", token, {
        "items": [ITEM],
        "external_reference": str(uuid4()),
        "back_urls": {
            "success": f"{origin}/resultado/aprobado",
            "failure": f"{origin}/resultado/rechazado",
            "pending": f"{origin}/resultado/pendiente",
        },
        "auto_return": "approved",
    })
    sandbox = preference.get("sandbox_init_point")
    sandbox_hosts = ("https://sandbox.mercadopago.cl/", "https://sandbox.mercadopago.com/")
    if not isinstance(sandbox, str) or not sandbox.startswith(sandbox_hosts):
        raise HTTPException(502, "Mercado Pago no entregó un enlace de checkout de prueba válido.")
    return {"checkout_url": sandbox}


@app.get("/api/pagos/{payment_id}")
def payment_result(payment_id: int, referencia: UUID):
    payment = mercado_pago("GET", f"/v1/payments/{payment_id}", test_token())
    if (
        payment.get("external_reference") != str(referencia)
        or payment.get("currency_id") != ITEM["currency_id"]
        or payment.get("transaction_amount") != ITEM["unit_price"]
    ):
        raise HTTPException(404, "El pago no corresponde a esta compra.")
    return {"id": str(payment_id), "status": payment.get("status")}


@app.get("/")
@app.get("/resultado/aprobado")
@app.get("/resultado/rechazado")
@app.get("/resultado/pendiente")
def frontend():
    return FileResponse(DIST / "index.html")


app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")
