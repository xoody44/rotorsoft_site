import os
import time

import httpx

from app.config import settings

VT_BASE = "https://www.virustotal.com/api/v3"


def scan_file(path: str) -> dict:
    key = (settings.VIRUSTOTAL_API_KEY or "").strip()
    if not key:
        return {
            "status": "error",
            "report": "Не настроен VIRUSTOTAL_API_KEY в backend/.env",
        }

    headers = {"x-apikey": key}
    timeout = httpx.Timeout(connect=10, read=30, write=60, pool=10)
    try:
        with httpx.Client(timeout=timeout) as client:
            with open(path, "rb") as f:
                r = client.post(
                    f"{VT_BASE}/files",
                    headers=headers,
                    files={
                        "file": (os.path.basename(path), f, "application/octet-stream")
                    },
                )
            if r.status_code == 401:
                return {
                    "status": "error",
                    "report": "VirusTotal: неверный API-ключ (401). Проверьте VIRUSTOTAL_API_KEY.",
                }
            if r.status_code == 429:
                return {
                    "status": "error",
                    "report": "VirusTotal: исчерпан лимит запросов (429). Повторите через минуту.",
                }
            r.raise_for_status()
            analysis_id = r.json()["data"]["id"]

            deadline = time.time() + 90  # ждём вердикт до 90 секунд
            while time.time() < deadline:
                time.sleep(3)
                a = client.get(f"{VT_BASE}/analyses/{analysis_id}", headers=headers)
                a.raise_for_status()
                attrs = a.json().get("data", {}).get("attributes", {})
                if attrs.get("status") == "completed":
                    stats = attrs.get("stats", {})
                    bad = stats.get("malicious", 0) + stats.get("suspicious", 0)
                    return {
                        "status": "malicious" if bad > 0 else "clean",
                        "report": (
                            f"Вердикт: malicious={stats.get('malicious', 0)}, "
                            f"suspicious={stats.get('suspicious', 0)}, "
                            f"harmless={stats.get('harmless', 0)}"
                        ),
                    }
            return {
                "status": "error",
                "report": "VirusTotal не вернул вердикт за 90 секунд. Попробуйте ещё раз.",
            }
    except httpx.HTTPStatusError as e:
        return {
            "status": "error",
            "report": f"VirusTotal: HTTP-ошибка {e.response.status_code}",
        }
    except httpx.HTTPError as e:
        return {
            "status": "error",
            "report": f"Сетевая ошибка при обращении к VirusTotal: {type(e).__name__}",
        }
    except Exception as e:
        return {
            "status": "error",
            "report": f"Ошибка проверки: {type(e).__name__}: {str(e)[:200]}",
        }
