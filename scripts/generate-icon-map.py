#!/usr/bin/env python3
"""Regenerates src/components/iconMap.json (icon name -> codepoint) from the
bundled Material Symbols font. Add a name to scripts/icons.txt and re-run:

    pip install fonttools
    python3 scripts/generate-icon-map.py
"""
import json
from pathlib import Path
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parent.parent
font = TTFont(root / "assets/fonts/MaterialSymbolsOutlined.ttf")
cmap = font.getBestCmap()
by_glyph = {glyph: cp for cp, glyph in cmap.items()}
# Legacy names used by the Stitch designs that were renamed in the current font.
ALIASES = {"file_upload": "upload", "vibration": "mobile_vibrate"}
names = [n.strip() for n in (root / "scripts/icons.txt").read_text().splitlines() if n.strip()]
missing = [n for n in names if ALIASES.get(n, n) not in by_glyph]
if missing:
    raise SystemExit(f"Not found in font: {missing}")
out = {n: by_glyph[ALIASES.get(n, n)] for n in sorted(names)}
(root / "src/components/iconMap.json").write_text(json.dumps(out, indent=1) + "\n")
print(f"Wrote {len(out)} icons")
