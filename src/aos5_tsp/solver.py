from collections import deque
from time import perf_counter

import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp


def find_components(neighbours):
    visited = set()
    components = []

    for start in neighbours:
        if start in visited:
            continue

        component = []
        queue = deque([start])
        visited.add(start)

        while queue:
            city = queue.popleft()
            component.append(city)

            for neighbour in neighbours[city]:
                if neighbour in visited:
                    continue

                visited.add(neighbour)
                queue.append(neighbour)

        components.append(component)

    return components


def solve_tsp(cities, roads, costs, *, time_limit=None):
    started_at = perf_counter()
    degree_matrix = []

    for city in cities:
        row = []
        for road in roads:
            row.append(int(city in road))
        degree_matrix.append(row)

    constraints = [LinearConstraint(degree_matrix, lb=2, ub=2)]

    iterations = []

    while True:
        remaining = None

        if time_limit is not None:
            # Give this solve only the time left in the overall budget.
            remaining = time_limit - (perf_counter() - started_at)
            if remaining <= 0:
                break

        result = milp(
            c=costs,
            integrality=np.ones(len(roads), dtype=int),
            bounds=Bounds(0, 1),
            constraints=constraints,
            options=(
                {"time_limit": remaining, "mip_rel_gap": 0.0}
                if remaining is not None
                else None
            ),
        )

        timed_out = result.status == 1
        if not result.success and not timed_out:
            raise RuntimeError(result.message)

        dual_bound = result.mip_dual_bound
        lower_bound = (
            float(dual_bound)
            if dual_bound is not None and np.isfinite(dual_bound)
            else None
        )

        solution = result.x
        cost = result.fun
        selected_roads = []
        components = []

        if solution is not None and cost is not None:
            neighbours = {city: [] for city in cities}
            for road, chosen in zip(roads, solution):
                if chosen > 0.5:
                    selected_roads.append(road)
                    start, end = road
                    neighbours[start].append(end)
                    neighbours[end].append(start)
            components = find_components(neighbours)
        elif result.success:
            raise RuntimeError("HiGHS reported success without a solution.")
        else:
            cost = None

        iterations.append(
            {
                "iteration": len(iterations) + 1,
                "cost": float(cost) if cost is not None else None,
                "lower_bound": lower_bound,
                "selected_roads": selected_roads,
                "components": components,
                "secs_added": components
                if len(components) > 1 and not timed_out
                else [],
                "timed_out": timed_out,
            }
        )

        if timed_out or len(components) == 1:
            break

        for component in components:
            members = set(component)
            row = []
            for start, end in roads:
                row.append(int(start in members and end in members))

            constraints.append(
                LinearConstraint(row, lb=-float("inf"), ub=len(members) - 1)
            )

    return iterations, perf_counter() - started_at
