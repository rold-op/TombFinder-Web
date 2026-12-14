"""
One-time setup (needs internet ONCE): downloads the PaddleOCR PP-OCRv4 Server
models into backend/models so TombFinder OCR works completely offline with maximum accuracy.

    backend\\venv\\Scripts\\python.exe backend\\setup_ocr_models.py
"""
import os
import shutil
import sys
import tarfile
import tempfile
import time
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from ocr_worker import MODELS_DIR, build_engine, run_ocr  # noqa: E402

DET_SERVER_URL = "https://paddleocr.bj.bcebos.com/PP-OCRv4/chinese/ch_PP-OCRv4_det_server_infer.tar"
REC_SERVER_URL = "https://paddleocr.bj.bcebos.com/PP-OCRv4/chinese/ch_PP-OCRv4_rec_server_infer.tar"
CLS_URL = "https://paddleocr.bj.bcebos.com/dygraph_v2.0/ch/ch_ppocr_mobile_v2.0_cls_infer.tar"


def download_with_progress(url, dest_path, max_retries=6):
    print(f"Downloading {url} ...")
    last_err = None
    for attempt in range(1, max_retries + 1):
        try:
            existing = os.path.getsize(dest_path) if os.path.exists(dest_path) else 0
            headers = {"User-Agent": "Mozilla/5.0"}
            if existing > 0:
                headers["Range"] = f"bytes={existing}-"
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=60) as response:
                status = getattr(response, "status", 200)
                if status == 206 and existing > 0:
                    mode = "ab"
                    downloaded = existing
                    content_range = response.headers.get("Content-Range", "")
                    total_size = int(content_range.split("/")[-1]) if "/" in content_range else 0
                else:
                    mode = "wb"
                    downloaded = 0
                    total_size = int(response.headers.get("Content-Length", 0))

                chunk_size = 1024 * 512
                with open(dest_path, mode) as out_file:
                    while True:
                        chunk = response.read(chunk_size)
                        if not chunk:
                            break
                        out_file.write(chunk)
                        downloaded += len(chunk)
                        if total_size > 0:
                            percent = (downloaded / total_size) * 100
                            mb = downloaded / (1024 * 1024)
                            total_mb = total_size / (1024 * 1024)
                            sys.stdout.write(f"\r  Progress: {mb:.1f}MB / {total_mb:.1f}MB ({percent:.1f}%)")
                            sys.stdout.flush()

            if total_size > 0 and downloaded < total_size:
                raise IOError(f"Incomplete download: got {downloaded} of {total_size} bytes")
            print("\n  Download complete.")
            return
        except Exception as err:
            last_err = err
            print(f"\n  Attempt {attempt}/{max_retries} failed: {err}")
            if attempt < max_retries:
                time.sleep(min(2 ** attempt, 20))
    raise RuntimeError(f"Failed to download {url} after {max_retries} attempts: {last_err}")


def extract_tar_to_subfolder(tar_path, target_subfolder):
    os.makedirs(target_subfolder, exist_ok=True)
    with tarfile.open(tar_path, "r:*") as tar:
        for member in tar.getmembers():
            filename = os.path.basename(member.name)
            if filename in ("inference.pdmodel", "inference.pdiparams", "inference.pdiparams.info"):
                f = tar.extractfile(member)
                if f is not None:
                    dest = os.path.join(target_subfolder, filename)
                    with open(dest, "wb") as out:
                        shutil.copyfileobj(f, out)
                    print(f"  Extracted: {filename} -> {target_subfolder}")


def make_test_image(path):
    from PIL import Image, ImageDraw, ImageFont

    img = Image.new("RGB", (640, 260), "white")
    draw = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype("arial.ttf", 34)
    except Exception:
        font = ImageFont.load_default()
    draw.text((40, 30), "IN LOVING MEMORY", fill="black", font=font)
    draw.text((40, 90), "JUAN DELA CRUZ", fill="black", font=font)
    draw.text((40, 150), "1950-01-12  2020-03-03", fill="black", font=font)
    img.save(path)


def main():
    print(f"=== PaddleOCR PP-OCRv4 Server Model Setup ===")
    print(f"Target folder: {MODELS_DIR}")

    os.makedirs(MODELS_DIR, exist_ok=True)

    det_ok = os.path.exists(os.path.join(MODELS_DIR, "det", "inference.pdmodel"))
    rec_params = os.path.join(MODELS_DIR, "rec", "inference.pdiparams")
    rec_ok = (
        os.path.exists(os.path.join(MODELS_DIR, "rec", "inference.pdmodel"))
        and os.path.exists(rec_params)
        and os.path.getsize(rec_params) > 100 * 1024
    )
    cls_params = os.path.join(MODELS_DIR, "cls", "inference.pdiparams")
    cls_ok = (
        os.path.exists(os.path.join(MODELS_DIR, "cls", "inference.pdmodel"))
        and os.path.exists(cls_params)
        and os.path.getsize(cls_params) > 100 * 1024
    )

    # Check if existing det is server model (> 50MB params)
    det_params = os.path.join(MODELS_DIR, "det", "inference.pdiparams")
    is_server_det = os.path.exists(det_params) and os.path.getsize(det_params) > 50 * 1024 * 1024

    if not (det_ok and rec_ok and cls_ok and is_server_det):
        temp_dir = tempfile.mkdtemp(prefix="paddleocr_server_")
        try:
            if not (det_ok and is_server_det):
                det_tar = os.path.join(temp_dir, "det_server.tar")
                download_with_progress(DET_SERVER_URL, det_tar)
                extract_tar_to_subfolder(det_tar, os.path.join(MODELS_DIR, "det"))

            if not rec_ok:
                rec_tar = os.path.join(temp_dir, "rec_server.tar")
                download_with_progress(REC_SERVER_URL, rec_tar)
                extract_tar_to_subfolder(rec_tar, os.path.join(MODELS_DIR, "rec"))

            if not cls_ok:
                cls_tar = os.path.join(temp_dir, "cls.tar")
                download_with_progress(CLS_URL, cls_tar)
                extract_tar_to_subfolder(cls_tar, os.path.join(MODELS_DIR, "cls"))
        finally:
            shutil.rmtree(temp_dir, ignore_errors=True)

    # Write model info metadata
    info_path = os.path.join(MODELS_DIR, "model_info.json")
    with open(info_path, "w", encoding="utf-8") as f:
        f.write(
            '{\n'
            '  "model_tier": "server",\n'
            '  "ocr_version": "PP-OCRv4",\n'
            '  "det_model": "ch_PP-OCRv4_det_server_infer",\n'
            '  "rec_model": "ch_PP-OCRv4_rec_server_infer",\n'
            '  "cls_model": "ch_ppocr_mobile_v2.0_cls_infer"\n'
            '}\n'
        )

    for sub in ("det", "rec", "cls"):
        folder = os.path.join(MODELS_DIR, sub)
        ok = os.path.exists(os.path.join(folder, "inference.pdmodel"))
        size_mb = 0
        params_file = os.path.join(folder, "inference.pdiparams")
        if os.path.exists(params_file):
            size_mb = os.path.getsize(params_file) / (1024 * 1024)
        print(f"  {sub:<4} {'OK' if ok else 'MISSING'}  ({size_mb:.1f} MB params)  {folder}")

    print("\nRunning self-test with PP-OCRv4 Server Model...")
    engine = build_engine()
    test_path = os.path.join(tempfile.gettempdir(), "tombfinder_ocr_selftest.png")
    make_test_image(test_path)
    result = run_ocr(engine, test_path)
    print("\nSelf-test OCR result:")
    for line in result["lines"]:
        print(f"  {line['conf'] * 100:5.1f}%  {line['text']}")
    print("\nPaddleOCR PP-OCRv4 Server Model is ready for offline high-accuracy use.")


if __name__ == "__main__":
    main()
