"""Build deterministic unsigned and reviewer ZIP files from listed inputs."""
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo

root = Path(__file__).resolve().parent
dist = root / "dist"
version = json.loads((dist / "manifest.json").read_text())["version"]
output = root / "release" / version
output.mkdir(parents=True, exist_ok=True)

runtime = ["background.js", "options.js", "options.html", "style.css",
           "manifest.json", "icon.svg", "LICENSE"]
source = ["LICENSE", "README.md", "PRIVACY.md", "build.mjs", "package.py",
          "package.json", "pnpm-lock.yaml", "tsconfig.json", "biome.json",
          "docs/REVIEW.md", "docs/RELEASE.md", "docs/LISTING.md"]
source += ["public/" + f for f in runtime if f not in ("LICENSE", "background.js", "options.js")]
for directory in ("src", "tests"):
    source.extend(str(p.relative_to(root)) for p in (root / directory).glob("*.ts"))

def pack(label, base, files):
    archive = output / f"zen-auto-tabs-{version}-{label}.zip"
    with ZipFile(archive, "w") as bundle:
        for name in sorted(files):
            path = base / name
            if path.is_symlink() or not path.is_file():
                raise ValueError(name)
            info = ZipInfo(name)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            bundle.writestr(info, path.read_bytes())
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    return f"{digest}  {archive.name}\n"

checksums = pack("unsigned", dist, runtime) + pack("source", root, source)
(output / "SHA256SUMS").write_text(checksums)
print(checksums)
