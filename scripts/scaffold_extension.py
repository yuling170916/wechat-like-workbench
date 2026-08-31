#!/usr/bin/env python3
"""Copy the bundled Chrome extension template into a new directory."""

from __future__ import annotations

import argparse
import shutil
from pathlib import Path


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Create a WeChat Like Workbench Chrome extension from the bundled template."
    )
    parser.add_argument("destination", help="New output directory; it must not already exist.")
    parser.add_argument(
        "--with-dev-files",
        action="store_true",
        help="Also copy parser tests, package.json, and the template README.",
    )
    args = parser.parse_args()

    skill_root = Path(__file__).resolve().parent.parent
    source = skill_root / "assets" / "chrome-extension"
    destination = Path(args.destination).expanduser().resolve()

    if not (source / "manifest.json").is_file():
        raise SystemExit(f"Template is incomplete: {source}")
    if destination.exists():
        raise SystemExit(f"Destination already exists; choose a new directory: {destination}")

    ignored_names = [] if args.with_dev_files else ["tests", "package.json", "package-lock.json", "README.md"]
    ignore = shutil.ignore_patterns(*ignored_names, ".DS_Store", "*.zip")
    shutil.copytree(source, destination, ignore=ignore)

    print(f"Created extension: {destination}")
    print("Next: open chrome://extensions, enable Developer mode, and load this directory.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
