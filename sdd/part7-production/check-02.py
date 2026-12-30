"""OP-02 offline cross-check. Only the two reviewed OP-01 archives are accepted."""
import hashlib
import io
import json
import os
import subprocess
import sys
import tarfile
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

PINS = {
    "infra": "1f2e67115032a7c64f6ad9b7d6113c237b54414c12c84d2fa7fd12563f716fb7",
    "deploy": "12f0136e88f335327b13d0945cb44adef11d558db581ac3b52275fb228fd508f",
}


def digest(value):
    raw = json.dumps(value, sort_keys=True, separators=(",", ":")).encode()
    return "sha256:" + hashlib.sha256(raw).hexdigest()


def cross_check_pilot(path, run, budget):
    """Reuse the coordinator's exact historical sample, never as a current binding."""
    raw = Path(path).read_bytes()
    if hashlib.sha256(raw).hexdigest() != "cb0d4fcb993416eab88aed8dd9f4c62b3a646fc909c8ce87cf1c259f2f368263":
        raise ValueError("Expected the reviewed, retired K3s pilot report")
    stages = json.loads(raw)["stages"]
    # replay.py covers ownership, generations, endpoint turnover and CLI/MCP parity.
    # Here link each recorded workload to BOTH pinned packages, including the rollback.
    manifests = []
    for stage in stages:
        service, observed = stage["workload"], stage["observation"]
        scoped = dict(budget, **{k: service[k] for k in ("project", "environment", "namespace")})
        _, capacity = run("stateless-check", intent=service, observation=scoped)
        _, render = run("stateless-render", intent=service)
        assert capacity["steadyFits"] and capacity["rolloutFits"] and not capacity["gaps"]
        assert capacity["budgetDigest"] == digest(scoped)
        assert capacity["intentDigest"] == render["intentDigest"] == observed["intentDigest"] == digest(service)
        manifests.append(render["filesDigest"])
        failed = stage["version"] == "e"
        _, report = run("stateless-review", 20 if failed else 0, intent=service, evidence=observed)
        assert report["checks"] == stage["checks"] and report["published"] is False
        assert report["checks"]["response"] is not failed
    assert len(set(manifests)) == 3 and manifests[0] == manifests[2]
    # A valid observation for the restored A must never confirm B, or vice versa.
    for target, other in ((2, 3), (3, 2)):
        result, _ = run("stateless-review", 12, intent=stages[target]["workload"],
                        evidence=stages[other]["observation"])
        assert result["reasonCode"] == "observation-mismatch"
    print("Historical A/E/A/B: 4 budget/render/review matches, original A restored, 2 swapped reports denied.")
    print("OP-02 pending: B rollback, neighbor checks, repeat operation and current authorization unproven.")


def verify(root, archives, pilot=None):
    for (tool, pin), path in zip(PINS.items(), archives, strict=True):
        raw = Path(path).read_bytes()
        if hashlib.sha256(raw).hexdigest() != pin:
            raise ValueError(f"Review {tool} archive before changing OP-01 pins")
        with tarfile.open(fileobj=io.BytesIO(raw)) as bundle:
            bundle.extractall(root / tool, filter="data")
    work = root / "work"
    home = root / "state"
    work.mkdir()
    home.mkdir(mode=0o700)
    env = dict(PATH=os.environ["PATH"], HOME=str(root), ELPIS_DEPLOY_HOME=str(home),
               ELPIS_INFRA_HOME=str(root / "reports-home"))

    def example(tool, name):
        return json.loads((root / tool / "package/contracts/v1/examples" / (name + ".json")).read_bytes())

    def run(command, expected=0, **inputs):
        infra = command == "stateless-check"
        entry = "infra/package/dist/cli.js" if infra else "deploy/package/dist/cli.cjs"
        args = ["node", str(root / entry), command, "--json"]
        if not infra:
            args.append("--details")
        if command == "binding-check":
            args += ["--mode", "catalog"]
        for key, value in inputs.items():
            filename = key + ".json"
            (work / filename).write_text(json.dumps(value))
            args += ["--" + key, filename]
        proc = subprocess.run(args, cwd=work, env=env, capture_output=True, timeout=20)
        assert proc.returncode == expected, (command, proc.returncode, proc.stdout[:500], proc.stderr[:500])
        output = json.loads(proc.stdout)
        if infra:
            ref, = output["resourceRefs"]
            report = Path(env["ELPIS_INFRA_HOME"]) / "reports" / (ref + ".json")
            result, detail = output, json.loads(report.read_bytes())
        else:
            result, detail = output["result"], output.get("report", {})
        assert result["status"] == {0: "succeeded", 11: "needs_input", 12: "denied", 20: "failed"}[expected]
        if expected == 0:
            assert detail["authorized"] is False and detail["liveProbe"] is False
        return result, detail

    service = example("infra", "stateless-http")
    assert service == example("deploy", "stateless-http")
    budget = example("infra", "stateless-budget")
    obs = example("deploy", "stateless-observation")
    _, capacity = run("stateless-check", intent=service, observation=budget)
    assert capacity["steadyFits"] and capacity["rolloutFits"] and not capacity["gaps"]
    assert capacity["budgetDigest"] == digest(budget)
    _, render = run("stateless-render", intent=service)
    assert capacity["intentDigest"] == render["intentDigest"] == obs["intentDigest"] == digest(service)
    _, repeat = run("stateless-render", intent=service)
    assert render["filesDigest"] == repeat["filesDigest"] and render["files"] == repeat["files"]
    assert run("stateless-review", intent=service, evidence=obs)[1]["published"] is False
    print("synthetic", capacity["intentDigest"], capacity["budgetDigest"], render["filesDigest"])
    result, gap = run("stateless-check", 11, intent=service, observation={**budget, "podSlots": 2})
    assert result["reasonCode"] == "insufficient-budget" and gap["steadyFits"] and not gap["rolloutFits"]
    assert gap["gaps"] == [{"field": "podSlots", "shortBy": 1}]

    # Synthetic catalog pins each distinct sample, so scope and expiry fail even with a matching digest.
    now = datetime.now(timezone.utc)
    stamp = lambda seconds: (now + timedelta(seconds=seconds)).isoformat().replace("+00:00", "Z")
    binding = dict(example("deploy", "binding"), bindingId="op02-synthetic", project=service["project"],
                   scope=service["namespace"], observedAt=stamp(-180), expiresAt=stamp(300))
    release = example("deploy", "intent")
    target = dict(release["targets"][0], adapter=service["writer"], bindingId=binding["bindingId"],
                  destination=service["name"], requires=["https"])
    release.update(project=service["project"], sourceRevision=service["sourceRevision"], targets=[target])
    destination = dict(adapter=target["adapter"], writer=target["adapter"], goals=[target["goal"]],
                       **{k: binding[k] for k in ["targetRef", "scope", "revision", "capabilities"]})
    artifact = dict(type="oci", digest=service["image"].split("@")[1])
    for edit in ({}, {"expiresAt": stamp(-60)}, {"project": "foreign"}):
        sample = dict(binding, **edit)
        catalog = {k: release[k] for k in ["project", "environment", "sourceRevision"]}
        catalog.update(artifacts={target["artifact"]: artifact},
                       destinations={target["destination"]: dict(destination, bindingDigest=digest(sample))})
        (home / "catalog.json").write_text(json.dumps(catalog))
        result, _ = run("binding-check", 12 if edit else 0, intent=release, binding=sample)
        if edit:
            assert result["reasonCode"] == "binding-mismatch"

    for change in ({"revision": "c" * 40}, {"status": 503}):
        bad = dict(obs, https=dict(obs["https"], **change))
        _, report = run("stateless-review", 20, intent=service, evidence=bad)
        assert report["checks"] == dict(rollout=True, pods=True, endpoints=True, tls=True, response=False)
    for uids in (["sample-pod-1", "sample-pod-1"], ["sample-pod-1", "foreign"]):
        bad = dict(obs, service=dict(obs["service"], readyUIDs=uids))
        assert run("stateless-review", 20, intent=service, evidence=bad)[1]["checks"]["endpoints"] is False
    print("PASS 5 positive calls, 7 refusals. Offline only. No deployment or rollback.")
    if pilot is not None:
        cross_check_pilot(pilot, run, budget)


if __name__ == "__main__":
    if not __debug__ or len(sys.argv) not in (3, 4):
        sys.exit("Use python3 check-02.py INFRA.tgz DEPLOY.tgz [PILOT.json] without -O")
    with tempfile.TemporaryDirectory(prefix="op02-") as directory:
        verify(Path(directory), sys.argv[1:3], *sys.argv[3:])
