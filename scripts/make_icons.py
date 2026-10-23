#!/usr/bin/env python3
"""Генерация PNG-иконок для PWA из простого фона с символом ₽."""
import os
from PIL import Image, ImageDraw, ImageFont

OUT_DIR = "/home/z/my-project/public"
SIZES = [192, 512]

def make_icon(size: int, path: str):
    # Тёмный фон с тонким градиентом
    img = Image.new("RGB", (size, size), (10, 10, 18))
    draw = ImageDraw.Draw(img)

    # Лёгкий градиент — нижний правый угол чуть светлее
    for y in range(size):
        f = y / size
        r = int(10 + f * 8)
        g = int(10 + f * 6)
        b = int(18 + f * 12)
        draw.line([(0, y), (size, y)], fill=(r, g, b))

    # Скруглённая маска
    mask = Image.new("L", (size, size), 0)
    mdraw = ImageDraw.Draw(mask)
    radius = int(size * 0.22)
    mdraw.rounded_rectangle([0, 0, size, size], radius=radius, fill=255)
    result = Image.new("RGB", (size, size), (0, 0, 0))
    result.paste(img, (0, 0), mask)
    img = result
    draw = ImageDraw.Draw(img)

    # Кольцо
    cx, cy = size // 2, size // 2
    r = int(size * 0.34)
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(168, 85, 247), width=max(2, size // 60))

    # Символ ₽ по центру
    font = None
    for fp in [
        "/usr/share/fonts/truetype/noto-serif-sc/NotoSerifSC-Bold.otf",
        "/usr/share/fonts/truetype/chinese/NotoSansSC-Bold.otf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ]:
        if os.path.exists(fp):
            try:
                font = ImageFont.truetype(fp, int(size * 0.4))
                break
            except Exception:
                continue
    if font is None:
        font = ImageFont.load_default()

    text = "₽"
    try:
        bbox = draw.textbbox((0, 0), text, font=font)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    except Exception:
        tw, th = size // 3, size // 3
    pos = (cx - tw // 2 - bbox[0], cy - th // 2 - bbox[1])
    draw.text(pos, text, fill=(240, 240, 255), font=font)

    img.save(path, "PNG")
    print(f"Saved {path} ({size}x{size})")

if __name__ == "__main__":
    for s in SIZES:
        make_icon(s, os.path.join(OUT_DIR, f"icon-{s}.png"))
