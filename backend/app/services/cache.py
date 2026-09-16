from threading import Thread

import httpx

from app.config import settings


def revalidate_frontend():
    """Просит фронтенд сбросить кэш страниц (fire-and-forget, не блокирует админку)."""
    if not settings.REVALIDATE_SECRET:
        return

    def task():
        try:
            httpx.post(
                f"{settings.FRONTEND_URL}/api/revalidate",
                headers={"x-revalidate-secret": settings.REVALIDATE_SECRET},
                timeout=5,
            )
        except Exception as e:
            print("Revalidate error:", e)

    Thread(target=task, daemon=True).start()
