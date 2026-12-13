"""Prepare native Android branding from the existing Aurora Storm artwork.

Run after installing expo-splash-screen with npx expo install.
Requires Pillow; no network or credentials are used by this script.
"""
import json
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
BG = "#0C081A"

with Image.open(ASSETS / "logo.jpg") as source:
    source = source.convert("RGB")
    # Logo is a 3:1 wordmark. Retain its cloud/rain symbol, not the text.
    w, h = source.size
    if not 2.8 <= w / h <= 3.2:
        raise ValueError("Unexpected logo proportions; check the source artwork.")
    mark = source.crop((round(w * .039), round(h * .14),
                        round(w * .323), round(h * .81))).convert("RGBA")

# Feather only the crop's outer edge to avoid a visible rectangular boundary.
mask = Image.new("L", mark.size)
mw, mh = mark.size
mask.putdata([round(255 * min(1, min(x, y, mw-1-x, mh-1-y) / 9))
              for y in range(mh) for x in range(mw)])
mark.putalpha(mask)

def make_asset(filename, width, opaque):
    layer = ImageOps.contain(mark, (width, width), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (1024, 1024), BG if opaque else (0, 0, 0, 0))
    canvas.alpha_composite(layer, ((1024-layer.width)//2, (1024-layer.height)//2))
    if opaque:
        canvas = canvas.convert("RGB")
    canvas.save(ASSETS / filename, "PNG", optimize=True)

make_asset("android-icon.png", 770, True)
make_asset("android-adaptive.png", 570, False)
make_asset("splash-icon.png", 770, False)

path = ROOT / "app.json"
config = json.loads(path.read_text(encoding="utf-8"))
expo = config["expo"]
expo["icon"] = "./assets/android-icon.png"
expo["android"]["adaptiveIcon"] = {
    "foregroundImage": "./assets/android-adaptive.png",
    "backgroundColor": BG,
}
plugins = expo.setdefault("plugins", [])
plugins[:] = [p for p in plugins if (p[0] if isinstance(p, list) else p) != "expo-splash-screen"]
plugins.append(["expo-splash-screen", {
    "backgroundColor": BG,
    "image": "./assets/splash-icon.png",
    "imageWidth": 200,
    "resizeMode": "contain",
}])
path.write_text(json.dumps(config, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("Branding Android preparado: 3 PNGs de 1024 x 1024 e app.json atualizado.")
