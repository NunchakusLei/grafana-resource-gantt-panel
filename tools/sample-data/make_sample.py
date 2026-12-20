#!/usr/bin/env python3
"""Make the sample schedule for the Resource Gantt test database.

The schedule is invented: a small furniture workshop that builds bookshelves,
desks and chairs. Each order is a process, each process has several steps, and
a step can use more than one resource (a workbench and the robot arm, say).

The plan comes from a simple first-come scheduler in this file: orders are
planned one after the other, each step in the earliest gap its resources have. The actual
times are a simulated execution of that plan, with random delays, so the panel
has planned and actual times to compare.

Usage:
    python3 make_sample.py            # write the seed SQL file
    python3 make_sample.py --apply    # also load it into the running database

The seed file is loaded automatically when the TimescaleDB container is first
created. Use --apply to reload a database that already exists.
"""

from __future__ import annotations

import argparse
import random
import subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
PLUGIN_DIR = HERE.parent.parent
SEED_FILE = PLUGIN_DIR / "provisioning" / "timescaledb" / "02-schedule-data.sql"

START_TIME = datetime(2026, 1, 5, 8, 0, tzinfo=timezone.utc)
# The simulated execution stops this long after the start time: steps that would
# start later have not started.
SIMULATED_NOW_AFTER = timedelta(minutes=100)
# Each step takes between these fractions of its planned duration.
DURATION_FACTOR_RANGE = (0.9, 1.3)
RANDOM_SEED = 20260105

# The workshop: resource type -> (display name, how many there are).
RESOURCES = {
    "SAW": ("Saw", 2),
    "DRILL": ("Drill press", 1),
    "SANDER": ("Sander", 1),
    "PAINT_BOOTH": ("Paint booth", 2),
    "WORKBENCH": ("Workbench", 4),
    "ROBOT_ARM": ("Robot arm", 1),
    "OPERATOR": ("Operator", 1),
    "INSPECTOR": ("Inspector", 1),
}
# A process keeps the same resource of these types for all its steps.
STICKY_TYPES = {"WORKBENCH"}

# Products: the steps of one order, as (step type, description, minutes, resource types).
PRODUCTS = {
    "Bookshelf": [
        ("Cut", "Cut six panels", 6, ["SAW", "OPERATOR"]),
        ("Drill", "Drill shelf pin holes", 4, ["DRILL"]),
        ("Sand", "Sand panels", 5, ["SANDER"]),
        ("Paint", "Spray two coats", 9, ["PAINT_BOOTH"]),
        ("Assemble", "Join frame and shelves", 8, ["WORKBENCH", "ROBOT_ARM"]),
        ("Inspect", "Check squareness", 2, ["WORKBENCH", "INSPECTOR"]),
        ("Pack", "Wrap and box", 3, ["WORKBENCH", "OPERATOR"]),
    ],
    "Desk": [
        ("Cut", "Cut top and legs", 8, ["SAW", "OPERATOR"]),
        ("Drill", "Drill cable holes", 3, ["DRILL"]),
        ("Sand", "Sand top", 7, ["SANDER"]),
        ("Paint", "Stain and seal", 12, ["PAINT_BOOTH"]),
        ("Assemble", "Fit legs to top", 6, ["WORKBENCH", "ROBOT_ARM"]),
        ("Assemble", "Mount drawer", 5, ["WORKBENCH"]),
        ("Inspect", "Load test", 3, ["WORKBENCH", "INSPECTOR"]),
        ("Pack", "Wrap and box", 4, ["WORKBENCH", "OPERATOR"]),
    ],
    "Chair": [
        ("Cut", "Cut seat and back", 4, ["SAW", "OPERATOR"]),
        ("Sand", "Sand seat", 4, ["SANDER"]),
        ("Assemble", "Glue and clamp frame", 7, ["WORKBENCH", "ROBOT_ARM"]),
        ("Paint", "Spray one coat", 6, ["PAINT_BOOTH"]),
        ("Inspect", "Wobble test", 2, ["WORKBENCH", "INSPECTOR"]),
        ("Pack", "Wrap and box", 2, ["WORKBENCH", "OPERATOR"]),
    ],
}
# The orders, in the order they are planned.
ORDERS = ["Bookshelf", "Desk", "Chair", "Bookshelf", "Desk", "Chair", "Bookshelf", "Desk", "Chair",
          "Bookshelf", "Desk", "Bookshelf"]


def iso(time: datetime) -> str:
    return time.isoformat().replace("+00:00", "Z")


def earliest_slot(busy: list[list[tuple[datetime, datetime]]], ready: datetime, length: timedelta) -> datetime:
    """The earliest time from `ready` at which every one of the resources is free for `length`."""
    start = ready
    moved = True
    while moved:
        moved = False
        for intervals in busy:
            for taken_from, taken_to in intervals:
                if taken_from < start + length and start < taken_to:
                    start = taken_to
                    moved = True
    return start


def plan_schedule() -> dict:
    """Plan the orders one after the other, each step in the earliest gap its resources have."""
    names_by_type = {
        code: [f"{name} {number}" for number in range(1, count + 1)] for code, (name, count) in RESOURCES.items()
    }
    busy: dict[str, list[tuple[datetime, datetime]]] = {name: [] for names in names_by_type.values() for name in names}
    counts: dict[str, int] = {}
    steps = []
    for product in ORDERS:
        counts[product] = counts.get(product, 0) + 1
        process_id = f"{product.lower()}-order-{counts[product]}"
        ready = START_TIME
        kept: dict[str, str] = {}
        for step_num, (step_type, description, minutes, resource_types) in enumerate(PRODUCTS[product], start=1):
            length = timedelta(minutes=minutes)
            # Resources this process already holds, then the free choice among the others.
            fixed = [(kept[code], code) for code in resource_types if code in kept]
            open_types = [code for code in resource_types if code not in kept]
            best = None
            for names in _combinations([names_by_type[code] for code in open_types]):
                chosen = fixed + list(zip(names, open_types))
                start = earliest_slot([busy[name] for name, _ in chosen], ready, length)
                if best is None or start < best[0]:
                    best = (start, chosen)
            start, chosen = best
            end = start + length
            for name, code in chosen:
                busy[name].append((start, end))
                if code in STICKY_TYPES:
                    kept[code] = name
            ready = end
            steps.append(
                {
                    "step_id": f"{process_id}-{step_num}",
                    "process_id": process_id,
                    "process_name": product,
                    "step_num": step_num,
                    "step_type": step_type,
                    "description": description,
                    "planned_start": iso(start),
                    "planned_end": iso(end),
                    "resources": [{"name": name, "type": code} for name, code in chosen],
                }
            )
    return {"start_time": iso(START_TIME), "steps": steps}


def _combinations(groups: list[list[str]]) -> list[tuple[str, ...]]:
    """Every way to pick one name from each group."""
    result: list[tuple[str, ...]] = [()]
    for group in groups:
        result = [picked + (name,) for picked in result for name in group]
    return result


def parse_time(text: str) -> datetime:
    return datetime.fromisoformat(text.replace("Z", "+00:00"))


def sql_text(value: str | None) -> str:
    if value is None:
        return "NULL"
    return "'" + value.replace("'", "''") + "'"


def sql_time(value: datetime | None) -> str:
    return "NULL" if value is None else f"'{value.isoformat()}'"


def simulate_actual_times(steps: list[dict], start_time: datetime) -> None:
    """Add simulated 'actual_start' and 'actual_end' to each step, in place.

    Steps are executed in planned order. A step starts at its planned start
    plus the delay its process has built up, or when all its resources are
    free, whichever is later. It takes a random fraction of its planned
    duration, which changes the delay for the steps after it.

    Steps that would start after the simulated "now" have not started and get
    no actual times. Every started step gets an end time, so the sample data
    looks the same whenever it is viewed.
    """
    rng = random.Random(RANDOM_SEED)
    simulated_now = start_time + SIMULATED_NOW_AFTER
    delay_by_process: dict[str, timedelta] = {}
    free_at_by_resource: dict[str, datetime] = {}

    for step in sorted(steps, key=lambda s: (parse_time(s["planned_start"]), s["step_id"])):
        planned_start = parse_time(step["planned_start"])
        planned_end = parse_time(step["planned_end"])
        resources = [resource["name"] for resource in step["resources"]]

        actual_start = max(
            [planned_start + delay_by_process.get(step["process_id"], timedelta())]
            + [free_at_by_resource[name] for name in resources if name in free_at_by_resource]
        )
        actual_end = actual_start + (planned_end - planned_start) * rng.uniform(*DURATION_FACTOR_RANGE)

        # A step finishing early does not let later steps start before their plan.
        delay_by_process[step["process_id"]] = max(actual_end - planned_end, timedelta())
        for name in resources:
            free_at_by_resource[name] = actual_end

        started = actual_start <= simulated_now
        step["actual_start"] = actual_start if started else None
        step["actual_end"] = actual_end if started else None


def build_sql(schedule: dict) -> str:
    start_time = parse_time(schedule["start_time"])
    steps = schedule["steps"]
    simulate_actual_times(steps, start_time)

    lines = [
        "-- Generated by tools/sample-data/make_sample.py. Do not edit by hand.",
        "-- An invented furniture workshop schedule.",
        "-- actual_start and actual_end are a simulated execution of the plan.",
        "",
        "BEGIN;",
        "TRUNCATE step_resources, steps;",
        "",
        "INSERT INTO steps (step_id, process_id, process_name, step_num, step_type, description,"
        " planned_start, planned_end, actual_start, actual_end) VALUES",
    ]
    step_rows = [
        "  ("
        + ", ".join(
            [
                sql_text(step["step_id"]),
                sql_text(step["process_id"]),
                sql_text(step["process_name"]),
                str(int(step["step_num"])),
                sql_text(step["step_type"]),
                sql_text(step["description"]),
                sql_time(parse_time(step["planned_start"])),
                sql_time(parse_time(step["planned_end"])),
                sql_time(step["actual_start"]),
                sql_time(step["actual_end"]),
            ]
        )
        + ")"
        for step in steps
    ]
    lines.append(",\n".join(step_rows) + ";")

    lines += ["", "INSERT INTO step_resources (step_id, resource_name, resource_type) VALUES"]
    resource_rows = [
        "  (" + ", ".join([sql_text(step["step_id"]), sql_text(resource["name"]), sql_text(resource["type"])]) + ")"
        for step in steps
        for resource in step["resources"]
    ]
    lines.append(",\n".join(resource_rows) + ";")
    lines += ["", "COMMIT;", ""]
    return "\n".join(lines)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--apply", action="store_true", help="load the SQL into the running timescaledb container")
    args = parser.parse_args()

    schedule = plan_schedule()
    sql = build_sql(schedule)
    SEED_FILE.write_text(sql, encoding="utf-8")
    steps = schedule["steps"]
    print(f"Wrote {len(steps)} steps on {sum(len(s['resources']) for s in steps)} step-resource pairs to {SEED_FILE}")
    print(f"  planned {min(s['planned_start'] for s in steps)} to {max(s['planned_end'] for s in steps)},"
          f" {sum(1 for s in steps if s['actual_start'])} started")

    if args.apply:
        subprocess.run(
            ["docker", "compose", "exec", "-T", "timescaledb", "psql", "-v", "ON_ERROR_STOP=1",
             "-U", "postgres", "-d", "schedule", "-q"],
            input=sql.encode("utf-8"),
            cwd=PLUGIN_DIR,
            check=True,
        )
        print("Loaded into the running database.")


if __name__ == "__main__":
    main()
