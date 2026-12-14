"""
TombFinder offline PaddleOCR worker.

Started automatically by the Node server (server/localOcr.ts). It loads the
PaddleOCR PP-OCRv4 Server models once and then answers OCR requests over stdin/stdout:

    stdin : {"id": 1, "image": "C:/path/to/photo.jpg"}            (one JSON per line)
    stdout: @@TF@@{"id": 1, "ok": true, "width": ..., "lines": [...]}

Only lines starting with "@@TF@@" are protocol messages; anything else that
PaddleOCR prints is ignored by the server.

Models are stored in backend/models so the system works fully offline once
they have been downloaded (run `python setup_ocr_models.py` once while online).
"""
import json
import os
import sys
import traceback
import zlib  # noqa: F401 - must load before paddle/libpaddle
import pyclipper  # noqa: F401 - must load before paddleocr/paddle

PREFIX = "@@TF@@"
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(BASE_DIR, "models")


def send(obj):
    sys.stdout.write(PREFIX + json.dumps(obj) + "\n")
    sys.stdout.flush()


def get_short_path(path_str):
    if sys.platform == "win32" and os.path.exists(path_str):
        try:
            import ctypes
            buf = ctypes.create_unicode_buffer(500)
            if ctypes.windll.kernel32.GetShortPathNameW(path_str, buf, 500) > 0:
                return buf.value
        except Exception:
            pass
    return path_str


def get_model_tier():
    info_path = os.path.join(MODELS_DIR, "model_info.json")
    if os.path.exists(info_path):
        try:
            with open(info_path, "r", encoding="utf-8") as f:
                info = json.load(f)
                return info.get("model_tier", "server")
        except Exception:
            pass
    # If det params file is > 50MB, it's the server model
    det_params = os.path.join(MODELS_DIR, "det", "inference.pdiparams")
    if os.path.exists(det_params) and os.path.getsize(det_params) > 50 * 1024 * 1024:
        return "server"
    return "mobile"


def build_engine():
    # Keep Paddle quiet and fully local
    os.environ.setdefault("FLAGS_minloglevel", "3")
    os.environ.setdefault("GLOG_minloglevel", "3")
    from paddleocr import PaddleOCR  # noqa: WPS433 (import inside function on purpose)

    det_dir = get_short_path(os.path.abspath(os.path.join(MODELS_DIR, "det")))
    rec_dir = get_short_path(os.path.abspath(os.path.join(MODELS_DIR, "rec")))
    cls_dir = get_short_path(os.path.abspath(os.path.join(MODELS_DIR, "cls")))

    has_local_det = os.path.exists(os.path.join(det_dir, "inference.pdmodel"))
    has_local_rec = os.path.exists(os.path.join(rec_dir, "inference.pdmodel"))
    has_local_cls = os.path.exists(os.path.join(cls_dir, "inference.pdmodel"))

    tier = get_model_tier()
    # PP-OCRv4 server recognition uses the comprehensive multilingual/ch dictionary
    # which contains all uppercase/lowercase English letters, numbers, and symbols.
    lang = "ch" if (tier == "server" and has_local_rec) else "en"

    use_gpu = os.getenv("TOMBFINDER_OCR_GPU", "false").lower() in ("1", "true", "yes")

    return PaddleOCR(
        use_angle_cls=True,
        lang=lang,
        ocr_version="PP-OCRv4",
        show_log=False,
        use_gpu=use_gpu,
        det_model_dir=det_dir if has_local_det else None,
        rec_model_dir=rec_dir if has_local_rec else None,
        cls_model_dir=cls_dir if has_local_cls else None,
    )


def image_size(path):
    try:
        import cv2  # noqa: WPS433

        img = cv2.imread(path)
        if img is not None:
            h, w = img.shape[:2]
            return int(w), int(h)
    except Exception:
        pass
    try:
        from PIL import Image  # noqa: WPS433

        with Image.open(path) as im:
            return int(im.width), int(im.height)
    except Exception:
        return 0, 0


def run_ocr(engine, path):
    result = engine.ocr(path, cls=True)
    lines = []
    if result and result[0]:
        for item in result[0]:
            box, (text, conf) = item[0], item[1]
            lines.append(
                {
                    "text": str(text),
                    "conf": float(conf),
                    "box": [[float(p[0]), float(p[1])] for p in box],
                }
            )
    width, height = image_size(path)
    tier = get_model_tier()
    return {"width": width, "height": height, "lines": lines, "tier": tier}


def main():
    try:
        engine = build_engine()
        tier = get_model_tier()
    except Exception as exc:  # paddle not installed / models missing offline
        tb = traceback.format_exc()
        sys.stderr.write(tb + "\n")
        sys.stderr.flush()
        send({"type": "init", "ok": False, "error": f"{type(exc).__name__}: {exc} | {tb.strip().splitlines()[-3:]}"})
        return 1

    send({"type": "init", "ok": True, "tier": tier, "model": "PP-OCRv4-Server" if tier == "server" else "PP-OCR-Mobile"})

    for raw in sys.stdin:
        raw = raw.strip()
        if not raw:
            continue
        req_id = None
        try:
            req = json.loads(raw)
            req_id = req.get("id")
            if req.get("type") == "ping":
                send({"id": req_id, "ok": True, "pong": True})
                continue
            path = req["image"]
            if not os.path.exists(path):
                raise FileNotFoundError(path)
            payload = run_ocr(engine, path)
            payload.update({"id": req_id, "ok": True})
            send(payload)
        except Exception as exc:
            traceback.print_exc(file=sys.stderr)
            send({"id": req_id, "ok": False, "error": f"{type(exc).__name__}: {exc}"})
    return 0


if __name__ == "__main__":
    sys.exit(main())
