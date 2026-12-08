"""Reject dependency upgrades that silently bypass the owned ICE timing patch."""
import json
from pathlib import Path
import re
import subprocess
import tomllib

ROOT = Path(__file__).resolve().parents[1]


def main():
    metadata = json.loads(subprocess.check_output(
        ["cargo", "metadata", "--locked", "--format-version", "1"], cwd=ROOT
    ))
    packages = {package["id"]: package for package in metadata["packages"]}
    agents = [package for package in packages.values() if package["name"] == "is"]
    assert len(agents) == 1, "expected exactly one ICE agent; check for an unused vendor patch"
    agent = agents[0]
    assert Path(agent["manifest_path"]).resolve() == ROOT / "vendor/is/Cargo.toml", (
        "str0m must consume vendor/is, not the unpatched registry ICE agent"
    )
    assert agent["source"] is None, "ICE agent must resolve from the owned path patch"
    native = next(package for package in packages.values() if package["name"] == "randos_media")
    nodes = {node["id"]: node for node in metadata["resolve"]["nodes"]}
    rtc = next(packages[dep] for dep in nodes[native["id"]]["dependencies"]
               if packages[dep]["name"] == "str0m")
    assert agent["id"] in nodes[rtc["id"]]["dependencies"], "str0m bypasses the owned ICE agent"
    source = (ROOT / "vendor/is/src/pair.rs").read_text()
    assert re.search(r"const RECENT_BINDING_REQUEST: Duration = Duration::from_secs\(4\);", source), (
        "retain the qualified four-second peer-request window"
    )
    manifest = tomllib.loads((ROOT / "vendor/is/Cargo.toml").read_text())
    assert agent["version"] == manifest["package"]["version"]
    print(f"str0m {rtc['version']} consumes patched is {agent['version']} with the four-second window")


if __name__ == "__main__":
    main()
