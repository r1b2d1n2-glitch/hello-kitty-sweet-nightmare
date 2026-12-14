"""Build the static site and its integration download, without third-party packages.

Run from any directory: python3 tools/build_site.py
Only the selected public files are copied. Source models are included in the
download, while the published site only needs the exported GLBs.
"""
from pathlib import Path
import hashlib
import json
import shutil
from html.parser import HTMLParser
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "_site"
PAGES = (
    "index.html", "play.html", "01_menu_y_interfaces.html",
    "02_graficos_y_taquillas.html", "03_visor_modelos.html", "404.html",
)
DOCS = (
    "README.md", "INTEGRACION.md", "PROMPT_PARA_INTEGRAR.txt", "REFERENCIAS.md",
    "VERIFICACION.md", "THIRD_PARTY_LICENSES.txt", "MODELOS_MANIFEST.json",
)
PUBLIC_FILES = PAGES + DOCS + ("preview_modelos.png", ".nojekyll")
PUBLIC_DIRS = ("assets", "models")
ARCHIVE_NAME = "Hello_Kitty_Kit_de_Integracion.zip"


class AssetLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key in ("src", "href", "poster") and value:
                self.links.append(value)


def check_links():
    """Check real output paths before a broken site can be deployed."""
    failures = []
    for name in PAGES:
        parser = AssetLinks()
        parser.feed((OUT / name).read_text(encoding="utf-8"))
        for value in parser.links:
            url = urlsplit(value)
            if url.scheme or url.netloc or not url.path:
                continue
            path = unquote(url.path)
            if path.startswith("/"):
                # GitHub project Pages lives below /repository/; local links
                # should be relative so it also works on localhost or a fork.
                failures.append(f"{name}: ruta absoluta local {value}")
            elif not (OUT / path).exists():
                failures.append(f"{name}: no existe {value}")
    if failures:
        raise SystemExit("Enlaces locales inválidos:\n" + "\n".join(failures))


def build():
    missing = [name for name in PUBLIC_FILES + PUBLIC_DIRS if not (ROOT / name).exists()]
    if missing:
        raise SystemExit("Faltan archivos: " + ", ".join(missing))
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    for name in PUBLIC_FILES:
        shutil.copy2(ROOT / name, OUT / name)
    for name in PUBLIC_DIRS:
        shutil.copytree(ROOT / name, OUT / name)

    # No opaque build step: the download holds the same website and the source
    # Blender project. The ZIP is generated in CI, not duplicated in git.
    archive_path = OUT / ARCHIVE_NAME
    with ZipFile(archive_path, "w", compression=ZIP_DEFLATED, compresslevel=6) as archive:
        for path in sorted(OUT.rglob("*")):
            if path.is_file() and path != archive_path:
                archive.write(path, path.relative_to(OUT))
        for directory in ("source_models", "tools", ".github"):
            for path in sorted((ROOT / directory).rglob("*")):
                if path.is_file() and "__pycache__" not in path.parts:
                    archive.write(path, path.relative_to(ROOT))
        archive.write(ROOT / ".gitignore", ".gitignore")
    with ZipFile(archive_path) as archive:
        failure = archive.testzip()
        if failure:
            raise SystemExit("ZIP dañado: " + failure)

    check_links()

    files = [{"path": str(p.relative_to(OUT)), "bytes": p.stat().st_size,
              "sha256": hashlib.sha256(p.read_bytes()).hexdigest()}
             for p in sorted(OUT.rglob("*")) if p.is_file()]
    (OUT / "MANIFEST.json").write_text(json.dumps({
        "project": "Hello Kitty: Sweet Nightmare",
        "studio": "Ruben’s Team Games",
        "website": "https://rubensteamgames.es",
        "files": files,
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Sitio preparado: {len(files)} archivos, "
          f"{sum(x['bytes'] for x in files) / 1024 / 1024:.1f} MiB")
    print(f"Descarga verificada: {archive_path.relative_to(ROOT)}")


if __name__ == "__main__":
    build()
