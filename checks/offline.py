"""Pack the static hunter game as a single file without external assets."""

import argparse
import base64
from io import BytesIO
import json
import mimetypes
from pathlib import Path
import re

PROJECT = Path(__file__).resolve().parents[1]
DEFAULT_DIST = PROJECT / "dist"
DEFAULT_OUTPUT = PROJECT / "dist/offline/hunter-chronicles.html"
IMPORT_PATH = re.compile(r"(?P<quote>['\x22])\./(?P<name>[\w-]+\.js)(?P=quote)")
STYLE_LINK = re.compile(r'<link\b[^>]*\brel="stylesheet"[^>]*\bhref="\./([^"]+\.css)"[^>]*>')
APP_SCRIPT = re.compile(r'<script\s+type="module"\s+src="\./app\.js"\s*></script>')
CSS_ART = re.compile(r"url\((?P<quote>['\x22]?)(?:\./)?(?P<art>art/[^)'\x22]+)(?P=quote)\)")


def base64_text(content):
    return base64.b64encode(content).decode("ascii")


def data_url(content_type, content):
    return f"data:{content_type};base64,{base64_text(content)}"


def module_name(file_name):
    return "hunter-offline/" + file_name


def checked_replace(source, before, after, file_name):
    if source.count(before) != 1:
        raise ValueError(f"Offline adapter no longer matches {file_name}: {before}")
    return source.replace(before, after)


def adapt_module(file, known_modules):
    source = file.read_text(encoding="utf-8")
    mappings = {
        "app.js": [
            (
                'src="./art/story/arise_igris.webp"',
                """src="'+hunterOfflineAsset('art/story/arise_igris.webp')+'" """.rstrip(),
            ),
            (
                "background-image:url(./art/portraits/'+h+'.webp)",
                """background-image:url('+hunterOfflineAsset('art/portraits/'+h+'.webp')+')""",
            ),
            (
                """'url("./art/portraits/'+hunter+'.webp")'""",
                """'url("'+hunterOfflineAsset('art/portraits/'+hunter+'.webp')+'")'""",
            ),
            (
                """url("./art/maps/'+mission.map+'.webp")""",
                """url("'+hunterOfflineAsset('art/maps/'+mission.map+'.webp')+'")""",
            ),
        ],
        "renderer.js": [
            ("""image.src = `./art/${key}.${extension}`;""", """image.src = hunterOfflineAsset(`art/${key}.${extension}`);"""),
        ],
        "battle-ui.js": [
            ("const imageURL = iconURL(slot.icon, key, run.hunter);",
             "const imageURL = hunterOfflineAsset(iconURL(slot.icon, key, run.hunter));"),
            ("hud.portrait.src = './art/portraits/' + run.hunter + '.webp';",
             "hud.portrait.src = hunterOfflineAsset('art/portraits/' + run.hunter + '.webp');"),
            ("hud.feedbackPortrait.src = './art/portraits/' + (event.hunter || activeRun?.hunter || 'jinwoo') + '.webp';",
             "hud.feedbackPortrait.src = hunterOfflineAsset('art/portraits/' + (event.hunter || activeRun?.hunter || 'jinwoo') + '.webp');"),
        ],
        "hub.js": [
            ("node.src = './' + path;", "node.src = hunterOfflineAsset(path);"),
        ],
        "library.js": [
            ("image.src = src;", "image.src = hunterOfflineAsset(src);"),
        ],
        "reward-flow.js": [
            ("icon.src=offer.icon.startsWith('./')?offer.icon:'./'+offer.icon;",
             "icon.src=hunterOfflineAsset(offer.icon);"),
        ],
        "story-journal.js": [
            (
                "new URL('./story-journal.css', import.meta.url)",
                "hunterOfflineAsset('story-journal.css')",
            ),
            (
                "new URL('./' + asset.src, import.meta.url)",
                "hunterOfflineAsset(asset.src)",
            ),
        ],
    }
    for before, after in mappings.get(file.name, []):
        source = checked_replace(source, before, after, file.name)

    def replace_import(match):
        name = match["name"]
        if name not in known_modules:
            raise ValueError(f"Missing packaged dependency {name} in {file.name}")
        return json.dumps(module_name(name))

    return IMPORT_PATH.sub(replace_import, source)


def pack(dist, output, compact=False):
    html = (dist / "index.html").read_text(encoding="utf-8")
    html = html.replace('<a class="practice-link" href="./practice.html">스킬 연습장</a>', "")
    module_files = sorted(dist.glob("*.js"))
    names = {file.name for file in module_files}
    modules = {
        module_name(file.name): data_url("text/javascript", adapt_module(file, names).encode())
        for file in module_files
    }
    images = sorted(file for file in (dist / "art").rglob("*") if file.is_file())
    if not images:
        raise ValueError("The source has no art files.")
    if compact:
        from PIL import Image

    def offline_resource(file):
        key = file.relative_to(dist).as_posix()
        content = file.read_bytes()
        media_type = mimetypes.guess_type(file.name)[0] or "application/octet-stream"
        # Compact only the copies embedded in the offline document. The public
        # routes and source archives retain the original PNG and WebP files.
        if compact and key.startswith(("art/atlasfx/", "art/skill-art/", "art/maps/")):
            with Image.open(file) as image, BytesIO() as encoded:
                if key.startswith("art/skill-art/"):
                    image.thumbnail((768, 560), Image.Resampling.LANCZOS)
                elif key.startswith("art/maps/"):
                    image.thumbnail((1120, 740), Image.Resampling.LANCZOS)
                image.save(encoded, format="WEBP", method=3, quality=76, alpha_quality=100)
                if encoded.tell() < len(content):
                    media_type, content = "image/webp", encoded.getvalue()
        return key, [media_type, base64_text(content)]

    resources = dict(offline_resource(file) for file in images)

    def css(name):
        source = (dist / name).read_text(encoding="utf-8")

        def inline_art(match):
            content_type, asset_base64 = resources[match["art"]]
            return f'url("data:{content_type};base64,{asset_base64}")'

        return CSS_ART.sub(inline_art, source)

    embedded_styles = set()

    def inline_style(match):
        name = match[1]
        embedded_styles.add(name)
        return f"<style>{css(name)}</style>"

    html = STYLE_LINK.sub(inline_style, html)
    story_css = dist / "story-journal.css"
    if story_css.exists():
        style = css(story_css.name)
        resources[story_css.name] = ["text/css", base64_text(style.encode())]
        if story_css.name not in embedded_styles:
            html = html.replace("</head>", f'<style id="storyJournalStyles">{style}</style></head>', 1)

    # Browser decoders receive ordinary blob URLs. A given asset is converted
    # the first time the game requests it and reuses the same URL thereafter.
    asset_code = (
        'const hunterOfflineAsset = (() => {\n'
        f'  const assets = {json.dumps(resources, separators=(",", ":"))};\n'
        '  const urls = new Map();\n'
        '  return path => {\n'
        '    const key = String(path).replace(/^\\.\\//, "");\n'
        '    if (urls.has(key)) return urls.get(key);\n'
        '    const asset = assets[key];\n'
        '    if (!asset) return "data:,";\n'
        '    const [type, encoded] = asset;\n'
        '    const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));\n'
        '    const url = URL.createObjectURL(new Blob([bytes], { type }));\n'
        '    urls.set(key, url);\n'
        '    return url;\n'
        '  };\n'
        '})();\n'
        'document.querySelector("a.brand")?.addEventListener("click", event => {\n'
        '  event.preventDefault();\n'
        '  location.reload();\n'
        '});'
    )
    loader = (
        f'<script>{asset_code}</script>\n'
        f'<script type="importmap">{json.dumps({"imports": modules}, separators=(",", ":"))}</script>\n'
        '<script type="module">import "hunter-offline/app.js";</script>'
    )
    html, replaced = APP_SCRIPT.subn(lambda match: loader, html)
    if replaced != 1:
        raise ValueError("The expected application script tag could not be inlined.")
    html = html.replace('class="brand" href="./"', 'class="brand" href="#"', 1)
    # An exported game can be renamed and moved. Neither release information
    # nor the separate classic application is available in its parent folder.
    html = re.sub(r'<a\b[^>]*\bhref="(?:\.\./|(?:\./)?submission\.html)"[^>]*>.*?</a>', '', html, flags=re.S)

    output.parent.mkdir(parents=True, exist_ok=True)
    temporary = output.with_suffix(".html.tmp")
    temporary.write_text(html, encoding="utf-8")
    temporary.replace(output)
    print(f"Packaged {len(images)} art files and {len(modules)} modules into {output} ({output.stat().st_size:,} bytes).")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dist", type=Path, default=DEFAULT_DIST)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--compact", action="store_true", help="Optimize embedded media with Pillow for hosting size limits.")
    arguments = parser.parse_args()
    pack(arguments.dist, arguments.output, arguments.compact)
