"""OP-08. Summarize daily probe coverage from sanitized, independently reviewed JSON."""
import json
import sys
from datetime import datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

SERVICES = ("rehearsal", "chenguang")
APPS = ("radar", *SERVICES)


def require(condition):
    if not condition:
        raise ValueError("invalid trial record")


def instant(value):
    parsed = datetime.fromisoformat(value)
    require(parsed.tzinfo is not None)
    return parsed.astimezone(timezone.utc)


def onboarding(receipt, ready):
    if receipt is None:
        return None
    app = receipt["app"]
    require(app in SERVICES)
    start = max(instant(receipt["authorized_ready"]), instant(receipt["locked"]))
    accepted = instant(receipt["accepted"])
    require(start <= accepted <= ready[app])
    elapsed = accepted - start
    result = dict(app=app, elapsed_seconds=elapsed.total_seconds(),
                  within_four_hours=elapsed <= timedelta(hours=4))
    for name in ("preparation_minutes", "waiting_minutes", "manual_minutes"):
        value = receipt.get(name)
        require(value is None or (type(value) is int and value >= 0))
        result[name] = value
    return result


def repeat_use(rows, ready, now):
    result = dict.fromkeys(SERVICES)
    events = {}
    for row in rows:
        app, at = row["app"], instant(row["at"])
        require(app in SERVICES and at <= now)
        require(type(row["authorized"]) is bool and type(row["completed"]) is bool)
        if result[app] is None:
            result[app] = False
        event = row["event"]
        require(isinstance(event, str) and event and event.strip() == event)
        records = events.setdefault((app, event), set())
        if (at < ready[app] or not row["authorized"] or not row["completed"]
                or row["role"] not in ("guest", "non_author")):
            records.add(None)
            continue
        user = row["user"]
        require(isinstance(user, str) and user and user.strip() == user)
        records.add((user, at))

    completions = {}
    for (app, _), records in events.items():
        if len(records) != 1 or None in records:
            continue
        user, at = next(iter(records))
        times = completions.setdefault((app, user), set())
        times.add(at)
        if len(times) >= 2:
            result[app] = True
    return result


def summarize(data):
    zone = ZoneInfo(data["zone"])
    begin, end = map(time.fromisoformat, data["window"])
    require(begin.tzinfo is end.tzinfo is None and begin < end)

    def first_full_day(value):
        local = value.astimezone(zone)
        return local.date() + timedelta(days=int(local.time() != time.min))

    now = instant(data["as_of"])
    require(now <= datetime.now(timezone.utc) and set(data["ready"]) == set(APPS))
    service_ready = {app: instant(data["ready"][app]) for app in APPS}
    ready = max(service_ready.values())
    require(ready <= now)
    start = dict.fromkeys(APPS, first_full_day(ready))
    blocked = set()
    for row in data["incidents"]:
        app, at = row["app"], instant(row["at"])
        require(app in APPS and at <= now)
        if row["resolved"] is None:
            blocked.add(app)
        else:
            fixed = instant(row["resolved"])
            require(at <= fixed <= now)
            start[app] = max(start[app], first_full_day(fixed))

    records = {app: {} for app in APPS}
    for row in data["checks"]:
        app, at = row["app"], instant(row["at"])
        require(app in APPS and at <= now and at not in records[app])
        require(type(row["passed"]) is bool)
        for key in ("diagnosis", "retest"):
            if key in row:
                require(isinstance(row[key], str) and row[key].strip())
        records[app][at] = row

    apps = {}
    for app, probes in records.items():
        dates = [start[app] + timedelta(days=i) for i in range(14)]
        first, pending = {}, []
        failures = 0
        for at, row in sorted(probes.items()):
            local = at.astimezone(zone)
            if at < ready:
                continue
            if not row["passed"]:
                failures += 1
                case = row.get("diagnosis")
                # A failed retry inherits only an already diagnosed, still open case.
                if case is None and "retest" in row and any(c == row["retest"] for _, c in pending):
                    case = row["retest"]
                pending.append((at, case))
            elif "retest" in row:
                pending = [(t, case) for t, case in pending if case != row["retest"]]
            if (local.date() in dates and local.date() < now.astimezone(zone).date()
                    and begin <= local.time() < end and "retest" not in row):
                first.setdefault(local.date(), row["passed"])
        missing = [str(day) for day in dates if day not in first]
        passed = sum(first.values())
        ok = (app not in blocked and not pending and not missing and passed >= 13
              and all(first[d] for d in dates[-3:]))
        apps[app] = dict(start=str(dates[0]), end=str(dates[-1]), missing=missing,
                         success_days=passed, failures_since_ready=failures,
                         unresolved_checks=len(pending), open_incident=app in blocked, coverage_ok=ok)
    return dict(apps=apps, coverage_ok=all(a["coverage_ok"] for a in apps.values()),
                second_service=onboarding(data.get("second_service"), service_ready),
                repeat_use=repeat_use(data.get("uses", []), service_ready, now))


if __name__ == "__main__":
    try:
        result = summarize(json.load(sys.stdin))
    except (KeyError, TypeError, ValueError, OverflowError):
        sys.exit("Invalid trial data. Check timestamps, evidence and application names.")
    print(json.dumps(result, indent=2))
    sys.exit(0 if result["coverage_ok"] else 1)
