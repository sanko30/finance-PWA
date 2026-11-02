#!/usr/bin/env python3
"""Создаёт zip-архив проекта для скачивания пользователем.
Исключает node_modules, .next, логи, .git, базу данных и т.д.
"""
import os
import zipfile
from pathlib import Path

ROOT = Path("/home/z/my-project")
OUT = Path("/home/z/my-project/download/finance-PWA.zip")

# Папки и файлы, которые НЕ нужно включать в архив
EXCLUDE_DIRS = {
    "node_modules",
    ".next",
    ".git",
    ".vercel",
    ".zscripts",
    "tests",
    "skills",
    "mini-services",
    "db",
    "scripts/__pycache__",
    ".cache",
    ".turbo",
}

EXCLUDE_FILES = {
    "dev.log",
    "server.log",
    "bun.lock",  # пользователь поставит свои зависимости
    "eslint.config.mjs.bak",
    "tsconfig.tsbuildinfo",
    ".env",
}

EXCLUDE_PATTERNS = [
    "*.log",
    "*.db",
    "*.db-journal",
    "*.tsbuildinfo",
    "*.png",  # скриншоты из download/ нам не нужны в коде
]

def should_skip(path: Path) -> bool:
    parts = path.parts
    for d in EXCLUDE_DIRS:
        if d in parts:
            return True
    if path.name in EXCLUDE_FILES:
        return True
    for pat in EXCLUDE_PATTERNS:
        if path.match(pat):
            return True
    return False

def main():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    if OUT.exists():
        OUT.unlink()

    file_count = 0
    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for root, dirs, files in os.walk(ROOT):
            root_path = Path(root)
            # Фильтруем папки прямо в dirs, чтобы os.walk не заходил в них
            dirs[:] = [d for d in dirs if d not in EXCLUDE_DIRS and not should_skip(root_path / d)]
            for f in files:
                full = root_path / f
                if should_skip(full):
                    continue
                # Делаем путь относительно ROOT, чтобы в архиве была папка finance-PWA/
                arcname = Path("finance-PWA") / full.relative_to(ROOT)
                zf.write(full, arcname)
                file_count += 1

    size_mb = OUT.stat().st_size / (1024 * 1024)
    print(f"✅ Архив создан: {OUT}")
    print(f"   Файлов: {file_count}")
    print(f"   Размер: {size_mb:.2f} МБ")

if __name__ == "__main__":
    main()
