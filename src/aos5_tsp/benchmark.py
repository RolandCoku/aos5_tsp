import csv
import json
from math import isclose, isfinite
from pathlib import Path
from time import perf_counter

from instances import random_euclidian_instance
from mtz import solve_mtz
from solver import solve_tsp


def summarize_sec(iterations, elapsed_seconds):
    # Keep the strongest lower bound reported across all master solves.
    bounds = [
        step["lower_bound"] for step in iterations if step["lower_bound"] is not None
    ]
    lower_bound = max(bounds, default=None)
    tour_cost = None
    tour_roads = None
    status = "time_limit"

    if iterations and len(iterations[-1]["components"]) == 1:
        final_step = iterations[-1]
        tour_cost = final_step["cost"]
        tour_roads = final_step["selected_roads"]
        if not final_step["timed_out"]:
            status = "completed"
            if (
                tour_cost is not None
                and lower_bound is not None
                and isclose(tour_cost, lower_bound, rel_tol=0.0, abs_tol=1e-6)
            ):
                status = "optimal"

    return {
        "status": status,
        "runtime_seconds": elapsed_seconds,
        "tour_cost": tour_cost,
        "lower_bound": lower_bound,
        "tour_roads": tour_roads,
        "iterations": len(iterations),
        "sec_count": sum(len(step["secs_added"]) for step in iterations),
    }


def summarize_mtz(result, arcs, elapsed_seconds):
    if result.success:
        status = "optimal"
    elif result.status == 1:
        status = "time_limit"
    else:
        raise RuntimeError(result.message)

    # HiGHS may report a lower bound even when it has no feasible tour.
    dual_bound = result.mip_dual_bound
    lower_bound = (
        float(dual_bound) if dual_bound is not None and isfinite(dual_bound) else None
    )

    solution = result.x
    objective = result.fun
    tour_cost = None
    tour_roads = None
    if solution is not None and objective is not None:
        # The arc variables come before the visit-position variables.
        arc_values = solution[: len(arcs)]
        tour_roads = [
            arc for arc, value in zip(arcs, arc_values, strict=True) if value > 0.5
        ]
        tour_cost = float(objective)

    return {
        "status": status,
        "runtime_seconds": elapsed_seconds,
        "tour_cost": tour_cost,
        "lower_bound": lower_bound,
        "tour_roads": tour_roads,
        "iterations": 1,
        "sec_count": None,
    }


def run_case(size, seed, time_limit=600.0):
    # Generate one instance and pass its roads and costs to both solvers.
    cities, roads, costs, _ = random_euclidian_instance(size, seed)

    started_at = perf_counter()
    iterations, _ = solve_tsp(cities, roads, costs, time_limit=time_limit)
    sec_summary = summarize_sec(iterations, perf_counter() - started_at)

    started_at = perf_counter()
    mtz_result, arcs, _ = solve_mtz(cities, roads, costs, time_limit=time_limit)
    mtz_summary = summarize_mtz(mtz_result, arcs, perf_counter() - started_at)

    # Measure the LP bound separately from the timed integer solve.
    lp_result, _, _ = solve_mtz(cities, roads, costs, relax=True, time_limit=time_limit)
    lp_cost = lp_result.fun
    mtz_summary["mtz_lp_bound"] = (
        float(lp_cost) if lp_result.success and lp_cost is not None else None
    )

    return (
        {"size": size, "seed": seed, "method": "SEC", **sec_summary},
        {"size": size, "seed": seed, "method": "MTZ", **mtz_summary},
    )


def benchmark_cases():
    cases = []
    for size in (10, 20, 30, 50, 75, 100):
        for replicate in range(1, 4):
            # Give every instance a distinct, reproducible seed.
            seed = size * 100 + replicate
            cases.append((size, seed))
    return cases


def gap_percent(tour_cost, lower_bound):
    if tour_cost is None or lower_bound is None:
        return None

    difference = max(0.0, tour_cost - lower_bound)
    if difference == 0:
        return 0.0
    if tour_cost == 0:
        return None
    return 100 * difference / abs(tour_cost)


def main():
    cases = benchmark_cases()
    output_path = Path("output/scalability.csv")
    output_path.parent.mkdir(parents=True, exist_ok=True)

    fields = [
        "size",
        "seed",
        "method",
        "status",
        "runtime_seconds",
        "tour_cost",
        "lower_bound",
        "gap_percent",
        "mtz_lp_bound",
        "iterations",
        "sec_count",
        "tour_roads",
    ]

    with output_path.open("w", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=fields)
        writer.writeheader()

        # Run one case to check the CSV before launching the full benchmark.
        for size, seed in cases:
            print(f"Running {size} cities, seed {seed}", flush=True)
            for row in run_case(size, seed):
                roads = row["tour_roads"]
                writer.writerow(
                    {
                        **row,
                        "gap_percent": gap_percent(
                            row["tour_cost"], row["lower_bound"]
                        ),
                        "tour_roads": json.dumps(roads) if roads is not None else None,
                    }
                )
                stream.flush()
                print(
                    f"{row['method']}: {row['status']}, tour cost {row['tour_cost']}",
                    flush=True,
                )

    print(f"Results saved to {output_path}")


if __name__ == "__main__":
    main()
