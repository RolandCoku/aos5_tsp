from collections import deque
from itertools import combinations

from scipy.optimize import Bounds, LinearConstraint, milp

cities = ["A", "B", "C", "D", "E", "F"]

group = {"A": 1, "B": 1, "C": 1, "D": 2, "E": 2, "F": 2}

roads = list(
    combinations(cities, 2)
)  # We get each combination once {(A, B), (A, C) ....}

costs = []

for start, end in roads:
    if group[start] == group[end]:
        costs.append(1)
    else:
        costs.append(9)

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

    neighbours = {}
    for city in cities:
        neighbours[city] = []

    for road, chosen in zip(roads, result.x):
        if chosen > 0.5:
            start, end = road
            neighbours[start].append(end)
            neighbours[end].append(start)

    components = find_components(neighbours)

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
