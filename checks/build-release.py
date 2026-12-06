"""Build the public site with Classic at / and Rebirth at /rebirth/.

Usage: python checks/build-release.py <release-commit> <source-commit> <output-parent>
Both commits must have the same source tree. Output is assembled in a fresh directory.
"""
import argparse
import json
import os
import re
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
CLASSIC = "57ab4a28a6e4e0a255c7fd944f834874138a79b2"
PRIOR_REBIRTH = "f17894eb43313c4718de947a188f9b4d7ceec1c3"
CLASSIC_SOURCE = "57537ba6220cad6020b41bc7062bfe52a49e740c"
ORIGIN = "https://hunter-chronicle-gate-records.agreeablecoast3.chatgpt.site"
CLASSIC_GIT = f"{ORIGIN}/source/{CLASSIC_SOURCE}/repo.git/"

def git(repo, *args):
    return subprocess.check_output(["git", "-C", str(repo), *args]).decode().strip()

def export(repo, commit, folder, *paths):
    with TemporaryDirectory() as tmp:
        archive = Path(tmp) / "tree.tar"
        subprocess.run(["git", "-C", str(repo), "archive", "--format=tar", "-o", str(archive), commit, *paths], check=True)
        with tarfile.open(archive) as tree:
            tree.extractall(folder, filter="data")

def fallback_classic(staging):
    # The published recovery repository has all version-one game sources.
    with TemporaryDirectory() as tmp:
        classic = Path(tmp) / "classic"
        subprocess.run(["git", "-c", "credential.helper=", "clone", "--quiet", CLASSIC_GIT, str(classic)], check=True)
        if git(classic, "rev-parse", "HEAD") != CLASSIC_SOURCE:
            raise ValueError("Classic recovery commit did not match")
        export(classic, CLASSIC_SOURCE, staging, "dist")
        dist = staging / "dist"
        subprocess.run([sys.executable, str(classic / "checks/package-source.py"), CLASSIC_SOURCE, "--output", str(dist/"source")], check=True)
        subprocess.run([sys.executable, str(classic/"checks/offline.py"), "--dist", str(dist), "--output", str(dist/"offline/hunter-chronicles.html")], check=True)

def share_prior_objects(source_root, commit):
    prior_objects = source_root / PRIOR_REBIRTH / "repo.git" / "objects"
    if commit == PRIOR_REBIRTH or not prior_objects.is_dir():
        return
    ancestry = subprocess.run(["git", "-C", str(ROOT), "merge-base", "--is-ancestor", PRIOR_REBIRTH, commit])
    if ancestry.returncode == 1:
        return
    ancestry.check_returncode()
    bare = source_root / commit / "repo.git"
    objects = bare / "objects"
    # Replace only the newly generated pack set. Immutable retained repositories
    # keep their published pack names, matching outstanding dumb HTTP requests.
    with TemporaryDirectory(dir=bare.parent) as tmp:
        new_pack = Path(tmp) / "pack"
        new_pack.mkdir()
        subprocess.run(["git", "-C", str(ROOT), "pack-objects", "--revs", "--delta-base-offset",
                        "--max-pack-size=20m", str(new_pack / "pack")],
                       input=f"{commit}\n^{PRIOR_REBIRTH}\n", text=True, check=True)
        shutil.rmtree(objects / "pack")
        new_pack.rename(objects / "pack")
    info = objects / "info"
    (info / "alternates").write_text(os.path.relpath(prior_objects, objects) + "\n", encoding="utf-8")
    (info / "http-alternates").write_text(
        f"{ORIGIN}/rebirth/source/{PRIOR_REBIRTH}/repo.git/objects\n", encoding="utf-8")
    git(bare, "update-server-info", "--force")

def build(revision, source_revision, output_parent, retained, retained_base=None, github_source=None):
    release = git(ROOT, "rev-parse", "--verify", revision + "^{commit}")
    source = git(ROOT, "rev-parse", "--verify", source_revision + "^{commit}")
    release_tree = git(ROOT, "rev-parse", release + "^{tree}")
    if git(ROOT, "rev-parse", source + "^{tree}") != release_tree:
        raise ValueError("Release and recovery trees differ")
    if github_source and (not re.fullmatch(r"[a-f0-9]{40}|[a-f0-9]{64}", github_source)
                          or git(ROOT, "rev-parse", "--verify", github_source + "^{tree}") != release_tree):
        raise ValueError("GitHub commit must be fetched and contain the exact release tree")
    if output_parent.exists():
        raise FileExistsError(f"Choose a new output directory: {output_parent}")
    output_parent.mkdir(parents=True)
    with TemporaryDirectory(dir=output_parent) as temp:
        staging=Path(temp)
        has_classic=subprocess.run(["git","-C",str(ROOT),"cat-file","-e",CLASSIC+"^{commit}"],stderr=subprocess.DEVNULL).returncode==0
        if has_classic:
            export(ROOT,CLASSIC,staging,"dist")
        else:
            fallback_classic(staging)
        old=staging/"dist"
        out=output_parent/"out"
        old.rename(out)
        export(ROOT,release,staging,"dist","checks",".openai/hosting.json")
        new=out/"rebirth"
        (staging/"dist").rename(new)
        shutil.copytree(staging/".openai",output_parent/".openai")
        tools=staging/"checks"
        revisions = retained if github_source else [*retained, source]
        for public_revision in dict.fromkeys(revisions):
            commit = git(ROOT, "rev-parse", "--verify", public_revision + "^{commit}")
            if retained_base and (commit != source or github_source):
                # Keep the original pack filenames too. A browser or clone already
                # reading the old info/refs must still be able to finish its fetch.
                previous = retained_base / commit
                if git(previous / "repo.git", "rev-parse", "HEAD") != commit:
                    raise ValueError("Retained public source does not match its URL")
                subprocess.run(["git", "-C", str(previous / "repo.git"), "fsck", "--full"], check=True)
                shutil.copytree(previous, new / "source" / commit)
            else:
                subprocess.run([sys.executable, str(tools/"package-source.py"), commit,
                                "--repo", str(ROOT), "--output", str(new/"source")], check=True)
        if not github_source:
            share_prior_objects(new/"source", source)
        subprocess.run([sys.executable,str(tools/"offline.py"),"--dist",str(new),"--output",str(new/"offline/hunter-rebirth.html"),"--compact"],check=True)
        if subprocess.run(["git", "-C", str(ROOT), "cat-file", "-e", PRIOR_REBIRTH+"^{commit}"],
                          stderr=subprocess.DEVNULL).returncode == 0:
            prior = staging / "prior"
            prior.mkdir()
            export(ROOT, PRIOR_REBIRTH, prior, "dist", "checks/offline.py")
            subprocess.run([sys.executable, str(prior/"checks/offline.py"), "--dist", str(prior/"dist"),
                            "--output", str(new/"previous/hunter-rebirth-v7.html")], check=True)
        report = new / "submission.html"
        report_html = report.read_text(encoding="utf-8")
        github_url = "https://github.com/sejin123/hunter-chronicles"
        source_url = f"{github_url}/tree/{github_source}" if github_source else f"./source/{source}/"
        report_html = report_html.replace('id="source" href="./source/"',
            f'id="source" href="{source_url}"').replace(
            'id="github" href="https://github.com/sejin123/hunter-chronicles/tree/rebirth"',
            f'id="github" href="{github_url}/commit/{github_source or source}"')
        report.write_text(report_html, encoding="utf-8")
        release_info = {"version":"rebirth","source":source,"sourceUrl":source_url,"classicUrl":"../"}
        if github_source:
            release_info["githubSource"] = github_source
        (new/"release.json").write_text(json.dumps(release_info,indent=2)+"\n")
    oversized = [path.relative_to(out).as_posix() for path in out.rglob("*")
                 if path.is_file() and path.stat().st_size > 25 * 1024 * 1024]
    if oversized:
        raise ValueError("Static files exceed the 25 MiB hosting limit: " + ", ".join(oversized))
    dest=output_parent/"hunter-site.tar.gz"
    with tarfile.open(dest,"w:gz",compresslevel=5) as tar:
        tar.add(output_parent/".openai/hosting.json",arcname=".openai/hosting.json")
        tar.add(out,arcname="out")
    print(json.dumps({"release":release,"source":source,"archive":str(dest),"size":dest.stat().st_size}))

if __name__=="__main__":
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument("revision");args.add_argument("source_revision");args.add_argument("directory",type=Path)
    args.add_argument("--retain-source", action="append", default=[], help="Previously published recovery commit to keep at its fixed URL.")
    args.add_argument("--retain-from", type=Path, help="A previous build’s source/ directory. Copy retained snapshots byte for byte.")
    args.add_argument("--github-source", help="Fetch the published GitHub commit first. Its tree replaces the new hosted source mirror.")
    v=args.parse_args();build(v.revision,v.source_revision,v.directory.resolve(),v.retain_source,v.retain_from,v.github_source)
