"""Puts back every data file whose only change is its time stamp, so the robots save something only when there is news."""
import json
import subprocess
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"


def bare(x):
    if isinstance(x, dict):
        return {k: bare(v) for k, v in x.items() if k != "updated"}
    return [bare(v) for v in x] if isinstance(x, list) else x


for name in ("season", "olympia", "people", "race", "cards"):
    f = DATA / f"{name}.json"
    old = subprocess.run(["git", "show", f"HEAD:./{f.name}"], cwd=DATA, capture_output=True, text=True)
    if old.returncode:
        continue
    try:
        same = bare(json.loads(old.stdout)) == bare(json.loads(f.read_text(encoding="utf-8")))
    except ValueError:
        same = True  # a broken file never replaces a good one
    if same:
        f.write_text(old.stdout, encoding="utf-8")
    print(name, "as before" if same else "changed")
