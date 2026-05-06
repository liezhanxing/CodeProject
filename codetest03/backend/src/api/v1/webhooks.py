from fastapi import APIRouter

router = APIRouter(prefix="/webhooks", tags=["Webhook接收"])


@router.post("/openclaw")
async def openclaw_webhook():
    return {"status": "received"}


@router.post("/hermes")
async def hermes_webhook():
    return {"status": "received"}
