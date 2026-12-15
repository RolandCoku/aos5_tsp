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


def solve_tsp(cities, roads, costs):
    degree_matrix = []

    for city in cities:
        row = []
        for road in roads:
            row.append(int(city in road))
        degree_matrix.append(row)

    constraints = [LinearConstraint(degree_matrix, lb=2, ub=2)]

    iterations = []
    started_at = perf_counter()

    while True:
        result = milp(
            c=costs,
            integrality=np.ones(len(roads), dtype=int),
            bounds=Bounds(0, 1),
            constraints=constraints,
        )

        solution = result.x
        cost = result.fun
        if not result.success or solution is None or cost is None:
            raise RuntimeError(result.message)

        selected_roads = []
        neighbours = {}
        for city in cities:
            neighbours[city] = []

        for road, chosen in zip(roads, solution):
            if chosen > 0.5:
                selected_roads.append(road)
                start, end = road
                neighbours[start].append(end)
                neighbours[end].append(start)

        components = find_components(neighbours)

        iterations.append(
            {
                "iteration": len(iterations) + 1,
                "cost": float(cost),
                "selected_roads": selected_roads,
                "components": components,
                # Each disconnected component gets one SEC. A complete tour gets none.
                "secs_added": components if len(components) > 1 else [],
            }
        )

        if len(components) == 1:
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
