"""
Optimise public/catalogue.pdf for the website.

1. Re-compresses the embedded photos (max 800px, JPEG q70) — the generator
   embeds full-resolution Cloudinary originals, which made the PDF ~7 MB.
2. Saves the PDF *linearised* ("fast web view") so viewers can show page 1
   before the whole file has downloaded.
3. Pre-renders every page to WebP in public/catalogue/pages/ plus a
   manifest.json. The flipbook viewer shows these images directly, so it no
   longer needs pdf.js + the 1 MB worker + the full PDF just to display pages.

Run after generate_catalogue_pdf.py:
    pip install pymupdf pikepdf pillow
    python scripts/optimize_catalogue.py
"""
import io
import json
import os
import shutil
import sys

import pikepdf
import pymupdf
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
PDF = os.path.join(ROOT, "public", "catalogue.pdf")
PAGES_DIR = os.path.join(ROOT, "public", "catalogue", "pages")

MAX_IMAGE_PX = 800
JPEG_QUALITY = 70
PAGE_WIDTHS = {"lg": 1100, "sm": 700}  # rendered page widths (desktop / mobile)
WEBP_QUALITY = 78


def recompress_images(pdf: pikepdf.Pdf) -> int:
    changed = 0
    for page in pdf.pages:
        for name, raw in page.images.items():  # noqa (deprecated alias, still works)
            try:
                pimg = pikepdf.PdfImage(raw)
                if pimg.width <= MAX_IMAGE_PX and pimg.height <= MAX_IMAGE_PX and raw.get("/Filter") == "/DCTDecode":
                    continue
                if raw.get("/SMask") is not None or raw.get("/Mask") is not None:
                    continue  # keep transparency intact
                img = pimg.as_pil_image()
                if img.mode not in ("RGB", "L"):
                    img = img.convert("RGB")
                img.thumbnail((MAX_IMAGE_PX, MAX_IMAGE_PX), Image.LANCZOS)
                buf = io.BytesIO()
                img.save(buf, "JPEG", quality=JPEG_QUALITY, optimize=True, progressive=True)
                if buf.tell() >= len(raw.read_raw_bytes()):
                    continue  # no gain
                raw.write(buf.getvalue(), filter=pikepdf.Name("/DCTDecode"))
                raw.Width, raw.Height = img.size
                raw.ColorSpace = pikepdf.Name("/DeviceGray" if img.mode == "L" else "/DeviceRGB")
                raw.BitsPerComponent = 8
                for key in ("/DecodeParms", "/Decode"):
                    if key in raw:
                        del raw[key]
                changed += 1
            except Exception as exc:  # leave odd images untouched
                print(f"  skip image {name}: {exc}", file=sys.stderr)
    return changed


def render_pages() -> dict:
    if os.path.isdir(PAGES_DIR):
        shutil.rmtree(PAGES_DIR)
    os.makedirs(PAGES_DIR)
    doc = pymupdf.open(PDF)
    first = doc[0].rect
    for i, page in enumerate(doc, start=1):
        for size, width in PAGE_WIDTHS.items():
            pix = page.get_pixmap(matrix=pymupdf.Matrix(width / page.rect.width, width / page.rect.width), alpha=False)
            img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
            img.save(os.path.join(PAGES_DIR, f"{i:03d}-{size}.webp"), "WEBP", quality=WEBP_QUALITY, method=6)
    manifest = {
        "pages": doc.page_count,
        "ratio": round(first.width / first.height, 4),
        "sizes": PAGE_WIDTHS,
        "pattern": "/catalogue/pages/{n}-{size}.webp",
        "version": int(os.path.getmtime(PDF)),
    }
    with open(os.path.join(PAGES_DIR, "manifest.json"), "w") as f:
        json.dump(manifest, f, indent=2)
    return manifest


def main():
    before = os.path.getsize(PDF)
    with pikepdf.open(PDF) as pdf:
        n = recompress_images(pdf)
        tmp = PDF + ".tmp"
        pdf.remove_unreferenced_resources()
        pdf.save(tmp, linearize=True, compress_streams=True, object_stream_mode=pikepdf.ObjectStreamMode.generate)
    os.replace(tmp, PDF)
    after = os.path.getsize(PDF)
    print(f"PDF: {before/1e6:.2f} MB -> {after/1e6:.2f} MB ({n} images recompressed, linearised)")

    m = render_pages()
    total = sum(os.path.getsize(os.path.join(PAGES_DIR, f)) for f in os.listdir(PAGES_DIR))
    print(f"Pages: {m['pages']} pages rendered to {PAGES_DIR} ({total/1e6:.2f} MB total, all sizes)")


if __name__ == "__main__":
    main()
