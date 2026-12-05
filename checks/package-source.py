#!/usr/bin/env python3
"""Package a Git commit for source browsing and dumb HTTP clone under dist/source/."""

import argparse
from html import escape
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
from tempfile import TemporaryDirectory
from urllib.parse import quote


SOURCE_SUFFIXES = {
    ".cjs", ".css", ".csv", ".html", ".js", ".json", ".md", ".mjs",
    ".py", ".sh", ".toml", ".ts", ".txt", ".yaml", ".yml",
}

STYLE = """
:root {color-scheme:dark; font:16px/1.6 system-ui,sans-serif; color:#f0edf8; background:#0d0f18}
* {box-sizing:border-box}
body {margin:0 auto; width:min(70rem,calc(100% - 2rem)); padding:2.5rem 0 4rem}
h1,h2,p {margin:0 0 .65rem}
h1 {font-size:clamp(1.6rem,5vw,2.6rem); line-height:1.2; letter-spacing:-.04em}
h2 {font-size:1.13rem}
section {margin-top:1.25rem; border:1px solid #38344c; border-radius:.6rem; background:#171926; padding:1rem}
a {color:#d7baff; text-underline-offset:.17em}
a:focus-visible,button:focus-visible,input:focus-visible {outline:2px solid #dfc4ff; outline-offset:3px}
code,pre {font-family:ui-monospace,monospace}
.hash {overflow-wrap:anywhere; color:#d7baff}
.note {color:#c7c2d6}
pre {margin:.7rem 0 0; padding:.75rem; overflow:auto; background:#100f1a; border:1px solid #38344c; border-radius:.35rem}
input {display:block; width:min(28rem,100%); margin:.35rem 0 .8rem; color:inherit; background:#10121c; padding:.55rem; border:1px solid #66587f; border-radius:.35rem}
ul {list-style:none; padding:0; margin:0}
li {padding:.3rem 0; border-bottom:1px solid #2d2a3e; overflow-wrap:anywhere}
li small {color:#aaa1be; margin-inline-start:.65rem}
.viewer-header {display:flex; align-items:baseline; justify-content:space-between; flex-wrap:wrap}
#viewer pre {max-height:65vh; white-space:pre}
[hidden] {display:none !important}
"""


SCRIPT = """
const clone = new URL("./repo.git/", window.location.href).href;
document.getElementById("clone").textContent = "git clone " + clone + " hunter-chronicle";
const filter = document.getElementById("filter");
const rows = Array.from(document.querySelectorAll("#files li"));
filter.addEventListener("input", () => {
  const value = filter.value.trim().toLocaleLowerCase();
  for (const row of rows) row.hidden = !row.querySelector("a").textContent.toLocaleLowerCase().includes(value);
});
const viewer = document.getElementById("viewer");
const title = viewer.querySelector("h2");
const code = viewer.querySelector("code");
let current = null;
document.getElementById("files").addEventListener("click", async event => {
  const anchor = event.target.closest("a[data-source]");
  if (!anchor || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  current?.abort();
  const request = new AbortController();
  current = request;
  viewer.hidden = false;
  title.textContent = anchor.textContent;
  document.getElementById("raw").href = anchor.href;
  code.textContent = "불러오는 중";
  viewer.focus();
  try {
    const response = await fetch(anchor.href, { signal: request.signal });
    if (!response.ok) throw new Error("source fetch failed");
    const text = await response.text();
    if (current === request) code.textContent = text;
  } catch (error) {
    if (current === request) code.textContent = "이 파일을 읽지 못했습니다. 원본 링크 또는 Git 복구를 사용하세요.";
  }
});
"""


def run_git(repo, *args, data=None):
    return subprocess.run(
        ["git", "-C", str(repo), *args],
        input=data,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=True,
        env=os.environ | {"GIT_NO_REPLACE_OBJECTS": "1"},
    ).stdout


def read_tree(repo, commit):
    entries = []
    for record in run_git(repo, "ls-tree", "-r", "-l", "-z", "--full-tree", commit).split(b"\0"):
        if not record:
            continue
        header, raw_path = record.split(b"\t", 1)
        _, kind, oid, _ = header.decode("ascii").split()
        entries.append((raw_path.decode("utf-8", errors="replace"), kind, oid))
    return entries


def export_git(repo, commit, destination, work_dir):
    bare = work_dir / "bare"
    object_format = run_git(repo, "rev-parse", "--show-object-format").decode("ascii").strip()
    run_git(work_dir, "init", "--bare", "--object-format=" + object_format, str(bare))
    pack_dir = bare / "objects" / "pack"
    # Public static hosting caps individual files at 25 MiB. Multiple complete
    # packs remain compatible with dumb HTTP Git clone and preserve all history.
    run_git(repo, "pack-objects", "--revs", "--delta-base-offset", "--max-pack-size=20m", str(pack_dir / "pack"),
            data=(commit + "\n").encode("ascii"))
    run_git(bare, "symbolic-ref", "HEAD", "refs/heads/main")
    run_git(bare, "update-ref", "refs/heads/main", commit)
    run_git(bare, "update-server-info")
    run_git(bare, "fsck", "--full", "--no-reflogs")
    assert run_git(bare, "rev-parse", "HEAD").decode("ascii").strip() == commit

    files = [
        "HEAD", "info/refs", "refs/heads/main", "objects/info/packs",
        *(path.relative_to(bare).as_posix() for path in sorted(pack_dir.iterdir())),
    ]
    for name in files:
        target = destination / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(bare / name, target)


def page(title, content, inline_script="", metadata=""):
    return f"""<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<link rel="icon" href="data:,">
{metadata}
<style>{STYLE}</style>
</head>
<body>
{content}
{inline_script}
</body>
</html>
"""


def export_web(repo, commit, entries, destination):
    blobs = destination / "blobs"
    blobs.mkdir()
    rows = []
    for name, kind, oid in entries:
        if kind != "blob":
            continue
        if name.startswith("dist/art/"):
            href = "../../" + quote(name.removeprefix("dist/"), safe="/")
            properties = ' target="_blank" rel="noopener"'
            description = "앱의 아트"
        elif PurePosixPath(name).suffix.lower() in SOURCE_SUFFIXES or name in {"README", "LICENSE", ".gitignore"}:
            href = f"./blobs/{oid}.txt"
            target = blobs / f"{oid}.txt"
            if not target.exists():
                target.write_bytes(run_git(repo, "cat-file", "blob", oid))
            properties = " data-source"
            description = "커밋의 원본"
        else:
            continue
        rows.append(f'<li><a href="{escape(href, quote=True)}"{properties}>{escape(name)}</a><small>{description}</small></li>')

    content = f"""
<header>
  <p><a href="../../submission.html">제출 안내</a></p>
  <h1>헌터 연대기 소스</h1>
  <p><code class="hash">{commit}</code></p>
</header>
<main>
  <section aria-labelledby="clone-title">
    <h2 id="clone-title">Git으로 전체 복구</h2>
    <p class="note">아래 명령을 실행하면 이 버전의 전체 트리와 도달 가능한 이력을 복구합니다.</p>
    <pre><code id="clone">git clone &lt;이 페이지의 URL&gt;/repo.git/ hunter-chronicle</code></pre>
    <p><a href="./repo.git/info/refs">Git 참조 확인</a></p>
    <p class="note"><code>git -C hunter-chronicle rev-parse HEAD</code>의 출력이 위 커밋과 일치하는지 확인하세요.</p>
  </section>
  <section id="viewer" aria-labelledby="file-title" tabindex="-1" hidden>
    <div class="viewer-header">
      <h2 id="file-title"></h2>
      <a id="raw" href="./" target="_blank" rel="noopener">원본 파일 열기</a>
    </div>
    <pre tabindex="0"><code></code></pre>
  </section>
  <section aria-labelledby="browse-title">
    <h2 id="browse-title">브라우저에서 파일 보기</h2>
    <p class="note">문서·코드·검증·역할 파일의 커밋 원본을 볼 수 있습니다. 아트 미리보기는 같은 사이트의 게임 에셋에서 열립니다.</p>
    <label for="filter">파일 경로 검색</label>
    <input id="filter" type="search" placeholder="예: engine.js" autocomplete="off">
    <ul id="files">{''.join(rows)}</ul>
  </section>
</main>
"""
    (destination / "index.html").write_text(
        page("헌터 연대기 소스", content, f'<script type="module">{SCRIPT}</script>'), encoding="utf-8"
    )


def package(repo, revision, output):
    commit = run_git(repo, "rev-parse", "--verify", "--end-of-options", f"{revision}^{{commit}}").decode("ascii").strip()
    if not re.fullmatch(r"[0-9a-f]{40}|[0-9a-f]{64}", commit):
        raise ValueError("Git did not return a supported commit hash.")
    if run_git(repo, "rev-parse", "--is-shallow-repository").strip() == b"true":
        raise ValueError("A full Git repository is required for complete recovery.")
    entries = read_tree(repo, commit)
    if any(name.startswith("dist/source/") for name, _, _ in entries):
        raise ValueError("The source commit must exclude generated dist/source/.")

    output.mkdir(parents=True, exist_ok=True)
    version = output / commit
    if version.exists():
        raise FileExistsError(f"The immutable output for {commit} already exists.")
    with TemporaryDirectory(prefix=".source-stage-", dir=output.parent) as temporary:
        work_dir = Path(temporary)
        staged = work_dir / "version"
        staged.mkdir()
        export_git(repo, commit, staged / "repo.git", work_dir)
        export_web(repo, commit, entries, staged)
        redirect = work_dir / "index.html"
        redirect.write_text(
            page(
                "헌터 연대기 소스",
                f'<h1>헌터 연대기 소스</h1><p><a href="{commit}/">릴리스 소스 열기</a></p>',
                metadata=f'<meta http-equiv="refresh" content="0; url={commit}/">',
            ),
            encoding="utf-8",
        )
        staged.rename(version)
        redirect.replace(output / "index.html")
    return commit


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("revision", help="Git commit or commit ref to publish as an immutable version.")
    parser.add_argument("--repo", type=Path, default=Path(__file__).resolve().parent.parent)
    parser.add_argument("--output", type=Path, help="Defaults to REPO/dist/source.")
    args = parser.parse_args()
    repo = args.repo.resolve()
    output = args.output.resolve() if args.output else repo / "dist" / "source"
    try:
        print(package(repo, args.revision, output))
    except subprocess.CalledProcessError as error:
        parser.exit(1, "Git failed: " + error.stderr.decode(errors="replace"))
    except (OSError, ValueError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
