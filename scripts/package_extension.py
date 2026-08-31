#!/usr/bin/env python3
"""Create a clean, reproducible ZIP from an extension directory."""

from __future__ import annotations

import argparse
import json
import zipfile
from pathlib import Path


EXCLUDED_PARTS = {".git", ".github", "tests", "node_modules"}
EXCLUDED_FILES = {".DS_Store", "package.json", "package-lock.json"}


def should_include(path: Path, root: Path) -> bool:
    relative = path.relative_to(root)
    if any(part in EXCLUDED_PARTS for part in relative.parts):
        return False
    if path.name in EXCLUDED_FILES or path.suffix == ".zip":
        return False
    return path.is_file()


def main() -> int:
    parser = argparse.ArgumentParser(description="Package a Chrome extension as a ZIP archive.")
    parser.add_argument("extension_directory")
    parser.add_argument("output_zip")
    args = parser.parse_args()

    extension = Path(args.extension_directory).expanduser().resolve()
    output = Path(args.output_zip).expanduser().resolve()

    manifest_path = extension / "manifest.json"
    if not manifest_path.is_file():
        raise SystemExit(f"manifest.json was not found in: {extension}")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if manifest.get("manifest_version") != 3:
        raise SystemExit("Only Manifest V3 extensions are supported.")
    if output.exists():
        raise SystemExit(f"Output already exists; choose a new file: {output}")

    output.parent.mkdir(parents=True, exist_ok=True)
    files = sorted(path for path in extension.rglob("*") if should_include(path, extension))

    with zipfile.ZipFile(output, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for path in files:
            info = zipfile.ZipInfo(path.relative_to(extension).as_posix(), date_time=(2026, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            archive.writestr(info, path.read_bytes())

    print(f"Packaged {len(files)} files: {output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
