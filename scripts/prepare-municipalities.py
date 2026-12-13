"""Import a pinned, MIT-licensed Brazilian municipality dataset at development time."""
import csv
import io
import json
import math
import unicodedata
from pathlib import Path
from urllib.request import urlopen
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
SOURCE = "https://github.com/kelvins/municipios-brasileiros"
REV = "503e2f70bbf1b4b7ec0b1f68b09086ccc38fe861"
RAW = f"https://raw.githubusercontent.com/kelvins/municipios-brasileiros/{REV}/"

def download(path):
    with urlopen(RAW + path, timeout=45) as response:
        return response.read().decode("utf-8-sig")

def records(path):
    return list(csv.DictReader(io.StringIO(download(path))))

def norm(s):
    return "".join(c for c in unicodedata.normalize("NFD", s.lower())
                   if not unicodedata.combining(c))

states = {r["codigo_uf"]: (r["uf"], r["nome"]) for r in records("csv/estados.csv")}
assert len(states) == 27, "Expected 27 federal units"
rows = []
seen = set()
for r in records("csv/municipios.csv"):
    code = r["codigo_ibge"].strip()
    name = r["nome"].strip()
    uf, state = states[r["codigo_uf"]]
    lat, lon = float(r["latitude"]), float(r["longitude"])
    zone = r["fuso_horario"].strip()
    assert code.isdigit() and len(code) == 7 and code not in seen and name, r
    assert math.isfinite(lat) and math.isfinite(lon) and -34 <= lat <= 6 and -74 <= lon <= -28, r
    ZoneInfo(zone)
    seen.add(code)
    rows.append({"id": "ibge:" + code, "name": name, "admin1": state,
                 "uf": uf, "latitude": lat, "longitude": lon,
                 "timezone": zone, "capital": r["capital"] == "1"})
assert 5500 <= len(rows) <= 5600, "Unexpected municipality count"
for name, uf in [("Belém", "PA"), ("Cametá", "PA"), ("São Paulo", "SP"), ("Fortaleza", "CE")]:
    assert any(norm(p["name"]) == norm(name) and p["uf"] == uf for p in rows), name
license_text = download("LICENSE")
assert "MIT License" in license_text and "Copyright" in license_text
out = ROOT / "assets" / "municipios-br.json"
out.write_text(json.dumps({"source": SOURCE, "revision": REV, "license": license_text,
                           "cities": rows}, ensure_ascii=False, separators=(",", ":")) + "\n",
               encoding="utf-8")
print(f"Base local: {len(rows)} registros, {len(states)} UFs, {out.stat().st_size} bytes.")
print("Validacao: Belem-PA, Cameta-PA, Sao Paulo-SP e Fortaleza-CE presentes.")
print("Licenca MIT e revisao de origem incluidas.")
print("Boa Esperanca do Norte-MT:", "presente" if any(norm(p["name"]) == "boa esperanca do norte" and p["uf"] == "MT" for p in rows) else "ausente - requer atualizacao")
