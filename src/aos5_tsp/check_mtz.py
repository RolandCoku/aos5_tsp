from instances import nine_city_instance
from mtz import solve_mtz


def main():
    cities, roads, costs = nine_city_instance()
    result, arcs, elapsed = solve_mtz(cities, roads, costs)
    if not result.success:
        raise RuntimeError(result.message)

    solution = result.x
    if not result.success or solution is None:
        raise RuntimeError(result.message)

    # The arc variables come first in the solution vector.
    arc_values = solution[: len(arcs)]

    selected_arcs = [
        arc for arc, value in zip(arcs, arc_values, strict=True) if value > 0.5
    ]
    print(f"MTZ tour cost: {result.fun:.2f}")
    print(f"Selected arcs: {selected_arcs}")
    print(f"MILP solve time: {elapsed:.4f} seconds")

    # Solve again with fractional arcs to get the LP lower bound.
    lp_result, _, _ = solve_mtz(cities, roads, costs, relax=True)
    if not lp_result.success:
        raise RuntimeError(lp_result.message)
    print(f"MTZ LP lower bound: {lp_result.fun:.2f}")


if __name__ == "__main__":
    main()
