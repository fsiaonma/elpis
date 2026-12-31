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


def check_window(trial):
    """Check OP-02's additional invariants. E is the pilot's built-in failing image."""
    assert trial["scope"] == "isolated" and all(trial[k] is True for k in (
        "twoSlotsDenied", "threeSlotsAccepted", "foreignDenied", "cleanup"))
    stages = trial["stages"]
    assert [item["version"] for item in stages] == list("abeb")
    a, b, bad, restored = stages
    assert b["workload"] == restored["workload"] and b["manifest"] == restored["manifest"]
    assert len({item["workload"]["image"] for item in (a, b, bad)}) == 3
    assert len({item["audit"]["operation"] for item in stages}) == 4
    assert len({item["again"]["inventoryDigest"] for item in stages}) == 4
    assert a["neighbor"]["response"] == "200 separate-v1" and a["neighbor"]["restarts"] == 0
    seen = set()
    for generation, stage in enumerate(stages, 1):
        audit, obs = stage["audit"], stage["observation"]
        assert audit["catalogOnly"] is True and audit["denied"] == ["expired", "other-project"]
        start, end, expiry = [datetime.fromisoformat(audit[k]) for k in ("observedAt", "completedAt", "expiresAt")]
        assert start < end < expiry
        assert stage["neighbor"] == a["neighbor"]
        assert stage["again"]["unchanged"] == 2
        assert stage["again"]["counts"] == dict(deployments=1, replicasets=min(3, generation),
                                                pods=2, services=1, endpointslices=1, ingresses=1)
        assert obs["deployment"]["generation"] == generation
        for key in ("deployment", "service"):
            assert obs[key]["uid"] == a["observation"][key]["uid"]
        endpoints = set(obs["service"]["readyUIDs"])
        assert len(endpoints) == 2 and endpoints.isdisjoint(seen)
        seen.update(endpoints)
        assert obs["https"]["status"] == (503 if stage is bad else 200)
        assert obs["https"]["tlsVerified"] is True
        assert stage["workload"]["sourceRevision"] == stage["version"] * 40


def cross_check_pilot(path, run, budget):
    """Reports are retired evidence, never active bindings."""
    raw = Path(path).read_bytes()
    pin = hashlib.sha256(raw).hexdigest()
    part7 = pin == "48fa75f20e063ff4b35daabf239cab35a50aa88891b0d2498b059607048a8083"
    if not part7 and pin != "cb0d4fcb993416eab88aed8dd9f4c62b3a646fc909c8ce87cf1c259f2f368263":
        raise ValueError("Expected the reviewed, retired K3s pilot report")
    trial = json.loads(raw)
    if part7:
        check_window(trial)
    stages = trial["stages"]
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
    rollback = 1 if part7 else 0
    assert len(set(manifests)) == 3 and manifests[rollback] == manifests[rollback + 2]
    # A valid observation for A must never confirm B, or vice versa.
    for target, other in ((0, 3), (3, 0)):
        result, _ = run("stateless-review", 12, intent=stages[target]["workload"],
                        evidence=stages[other]["observation"])
        assert result["reasonCode"] == "observation-mismatch"
    if part7:
        print("OP-02 isolated A/B/E/B: original B restored, neighbor stable, 4 no-op repeats, 2 swaps denied.")
    else:
        print("Historical A/E/A/B: original A restored, 2 swapped reports denied. Insufficient for OP-02.")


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
