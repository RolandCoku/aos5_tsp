import json
from argparse import ArgumentParser
from collections import deque
from pathlib import Path
from time import perf_counter

from instances import NINE_CITY_COORDINATES, nine_city_instance, six_city_instance
from scipy.optimize import Bounds, LinearConstraint, milp

parser = ArgumentParser(description="Solve a TSP example")
parser.add_argument("instance", choices=["six", "nine"], nargs="?", default="six")
args = parser.parse_args()


# Load the cities, roads, and matching costs from the chosen example

if args.instance == "nine":
    cities, roads, costs = nine_city_instance()
else:
    cities, roads, costs = six_city_instance()

print(roads)
print(costs)

degree_matrix = []

for city in cities:
    row = []
    for road in roads:
        row.append(int(city in road))
    degree_matrix.append(row)

print(degree_matrix[0])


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


constraints = [LinearConstraint(degree_matrix, lb=2, ub=2)]

iterations = []
started_at = perf_counter()

while True:
    result = milp(
        c=costs,
        integrality=[1] * len(roads),
        bounds=Bounds(0, 1),
        constraints=constraints,
    )

    if not result.success:
        print(result.message)
        break

    selected_roads = []
    neighbours = {}
    for city in cities:
        neighbours[city] = []

    for road, chosen in zip(roads, result.x):
        if chosen > 0.5:
            selected_roads.append(road)
            start, end = road
            neighbours[start].append(end)
            neighbours[end].append(start)

    components = find_components(neighbours)

    iterations.append(
        {
            "iteration": len(iterations) + 1,
            "cost": float(result.fun),
            "selected_roads": selected_roads,
            "components": components,
            # Each disconnected component gets one SEC. A complete tour gets none.
            "secs_added": components if len(components) > 1 else [],
        }
    )
    print("Cost:", result.fun)
    print(components)

    if len(components) == 1:
        break

    for component in components:
        members = set(component)
        row = []
        for start, end in roads:
            row.append(int(start in members and end in members))

        constraints.append(LinearConstraint(row, lb=-float("inf"), ub=len(members) - 1))

# Measure the elapsed time for solving, checking components, and adding SECs.
elapsed_seconds = perf_counter() - started_at

# Count all the SECs redcorded accross the iterations.
total_secs = sum(len(snapshot["secs_added"]) for snapshot in iterations)

print(f"Iterations: {len(iterations)}")
print(f"SECs added: {total_secs}")
print(f"Runtime: {elapsed_seconds:.4f} seconds")

coordinates = []

if args.instance == "nine":
    # Store each city label with its x and y position for plotting.
    for city, (x, y) in NINE_CITY_COORDINATES.items():
        coordinates.append({"city": city, "x": x, "y": y})

results = {
    "instance": args.instance,
    "cities": cities,
    "coordinates": coordinates,
    "runtime_seconds": elapsed_seconds,
    "iteration_count": len(iterations),
    "sec_count": total_secs,
    "iterations": iterations,
}

# Create the output folder and give each example its result files
output_dir = Path("output")
output_dir.mkdir(exist_ok=True)
output_path = output_dir / f"{args.instance}-results.json"

# Convert the results to readable JSON and write them to disk.
output_path.write_text(json.dumps(results, indent=2), encoding="utf-8")

print(f"Results saved to {output_path}")
