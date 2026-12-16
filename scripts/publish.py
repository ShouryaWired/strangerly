"""Publish committed Strangerly source from a terminal with Git and Python 3."""
import argparse
import base64
import getpass
import http.client
import json
import os
from pathlib import Path
import subprocess
import sys
import time
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parents[1]
REPO = "ShouryaWired/strangerly"
PROJECT = "strangerlychat"


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def snapshot():
    remote = git("remote", "get-url", "--push", "--all", "origin").decode().strip()
    if remote.lower() != f"https://github.com/{REPO}.git".lower():
        raise SystemExit("Unexpected push destination. Check the origin remote.")
    sha = git("rev-parse", "refs/heads/main").decode().strip()
    paths = git("ls-tree", "-rz", "--name-only", sha, "--", "src", "public", "tests",
                "next.config.ts", "package.json", "package-lock.json", "next-env.d.ts",
                "tsconfig.json", "vercel.json", "eslint.config.mjs")
    files = []
    for name in paths.decode().strip("\0").split("\0"):
        if any(part.startswith(".") for part in Path(name).parts):
            raise SystemExit(f"Unexpected hidden path in deployment: {name}")
        data = git("show", f"{sha}:{name}")
        files.append({"file": name, "encoding": "base64", "data": base64.b64encode(data).decode()})
    required = {"package.json", "package-lock.json", "vercel.json", "src/app/page.tsx",
                "src/app/chat/page.tsx", "tests/engine.test.mjs"}
    if required.difference(item["file"] for item in files):
        raise SystemExit("The release is missing required files.")
    return sha, files


def push(sha):
    print("Enter the GitHub token at Git’s password prompt.", flush=True)
    # An empty credential.helper resets the helper list for this command only.
    subprocess.run(["git", "-c", "credential.helper=", "-c", "credential.username=ShouryaWired",
                    "-c", "http.followRedirects=false", "push", "origin", f"{sha}:refs/heads/main"],
                   cwd=ROOT, check=True, env={**os.environ, "GIT_TERMINAL_PROMPT": "1"})


def vercel(token, team):
    def request(path, payload=None, missing_ok=False, **query):
        if team:
            query["teamId" if team.startswith("team_") else "slug"] = team
        if query:
            path += "?" + urlencode(query)
        connection = http.client.HTTPSConnection("api.vercel.com", timeout=60)
        try:
            connection.request("GET" if payload is None else "POST", path,
                               None if payload is None else json.dumps(payload).encode(),
                               {"Authorization": "Bearer " + token, "Content-Type": "application/json"})
            response = connection.getresponse()
            if missing_ok and response.status == 404:
                return None
            result = json.loads(response.read())
            if response.status >= 300:
                detail = result.get("error", {}).get("message", response.reason)
                raise SystemExit(f"Vercel HTTP {response.status}: {detail}".replace(token, "[redacted]"))
            return result
        finally:
            connection.close()
    return request


def find_project(api):
    previous = None
    for name in (PROJECT, "strangerly"):
        project = api("/v9/projects/" + name, missing_ok=True)
        if project is None:
            continue
        link = project.get("link")
        if link:
            repo = f"{link.get('org')}/{link.get('repo')}"
            if link.get("type") == "github" and repo.lower() == REPO.lower():
                return project
            if name == PROJECT:
                raise SystemExit("The Vercel project strangerlychat is linked to another repository.")
        elif name == PROJECT:
            previous = project
    return previous


def deploy(api, sha, files, project):
    if project and project.get("link"):
        # GitHub integration may already be building exactly this revision.
        for attempt in range(4):
            if attempt:
                time.sleep(4)
            rows = api("/v7/deployments", projectId=project["id"], sha=sha,
                       target="production", limit=5)["deployments"]
            for row in rows:
                if ((row.get("meta") or {}).get("githubCommitSha") == sha and
                        row.get("state") in ("READY", "QUEUED", "INITIALIZING", "BUILDING")):
                    return row["uid"]
    if not project:
        project = api("/v11/projects", {"name": PROJECT, "framework": "nextjs", "nodeVersion": "24.x"})
    deployment = api("/v13/deployments", {
        "name": project["name"], "project": project["id"], "target": "production",
        "files": files, "meta": {"strangerlyRevision": sha},
        "projectSettings": {"framework": "nextjs"},
    })
    return deployment["id"]


def check_site(host):
    for path in ("/", "/chat/"):
        connection = http.client.HTTPSConnection(host, timeout=15)
        try:
            connection.request("GET", path)
            response = connection.getresponse()
            if (path == "/chat/" and response.status in (301, 302, 307, 308)
                    and response.getheader("Location") in ("/chat", f"https://{host}/chat")):
                response.read()
                connection.request("GET", "/chat")
                response = connection.getresponse()
            if response.status != 200 or b"Text chat" not in response.read():
                return False
        finally:
            connection.close()
    return True


def watch(api, deployment):
    previous = None
    for _ in range(180):
        info = api("/v13/deployments/" + deployment)
        state = info["readyState"]
        substate = info.get("readySubstate")
        if (state, substate) != previous:
            print(state, substate or "", info.get("inspectorUrl", ""), flush=True)
            previous = (state, substate)
        if state in ("ERROR", "CANCELED", "BLOCKED"):
            raise SystemExit(info.get("errorMessage") or "Deployment failed. Check the Vercel build logs.")
        if state == "READY" and (substate == "PROMOTED" or (not substate and info.get("aliasAssigned"))):
            aliases = info.get("alias") or []
            hosts = [h for h in aliases if h.endswith(".vercel.app")]
            hosts.sort(key=lambda host: (host != PROJECT + ".vercel.app", len(host)))
            for host in hosts or [info["url"]]:
                try:
                    if check_site(host):
                        print(f"Verified / and /chat/ at https://{host}")
                        return
                except OSError:
                    continue
            if info.get("aliasAssigned"):
                raise SystemExit(f"Build ready at https://{info['url']} but public route checks failed.")
        time.sleep(5)
    raise SystemExit(f"Timed out waiting for deployment {deployment}. Check Vercel before retrying.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Check committed inputs without publishing")
    parser.add_argument("--team", help="Vercel team slug or ID if different from the token default")
    args = parser.parse_args()
    sha, files = snapshot()
    print(f"{REPO} main {sha[:12]} · {len(files)} committed deployment files", flush=True)
    if args.check:
        return
    if not sys.stdin.isatty():
        raise SystemExit("Run in an interactive terminal so tokens stay hidden.")
    push(sha)
    token = getpass.getpass("Vercel token (hidden): ").strip()
    if not token:
        raise SystemExit("No Vercel token entered.")
    api = vercel(token, args.team)
    project = find_project(api)
    deployment = deploy(api, sha, files, project)
    print("Vercel deployment", deployment, flush=True)
    watch(api, deployment)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit("Stopped.")
    except subprocess.CalledProcessError as exc:
        sys.exit(f"Git exited with status {exc.returncode}.")
    except (OSError, http.client.HTTPException, ValueError, KeyError) as exc:
        sys.exit(f"Release interrupted ({type(exc).__name__}). Check GitHub and Vercel before retrying.")
