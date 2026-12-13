from itertools import combinations
from math import hypot
from random import Random


def six_city_instance():

    cities = ["A", "B", "C", "D", "E", "F"]
    group = {"A": 1, "B": 1, "C": 1, "D": 2, "E": 2, "F": 2}

    # Generate each undirected road once, so AB and BA are one road.
    roads = list(combinations(cities, 2))

    costs = []
    for start, end in roads:
        # Roads within a group cost 1. Roads between groups cost 9.
        if group[start] == group[end]:
            costs.append(1)
        else:
            costs.append(9)

    return cities, roads, costs


NINE_CITY_COORDINATES = {
    1: (1, 2),
    2: (2, 5),
    3: (4, 6),
    4: (5, 3),
    5: (3, 1),
    6: (11, 2),
    7: (12, 6),
    8: (15, 5),
    9: (14, 1),
}


def euclidian_roads(coordinates):
    # Generate each road once and compute its straight-line distance.

    cities = list(coordinates)
    roads = list(combinations(cities, 2))
    costs = []

    for start, end in roads:
        x1, y1 = coordinates[start]
        x2, y2 = coordinates[end]
        costs.append(hypot(x2 - x1, y2 - y1))

    return cities, roads, costs


def nine_city_instance():
    cities, roads, costs = euclidian_roads(NINE_CITY_COORDINATES)

    rounded_costs = [round(cost, 2) for cost in costs]

    return cities, roads, rounded_costs


def random_euclidian_instance(size, seed):
    if size < 3:
        raise ValueError("A TSP instance needs at leas three cities")

    generator = Random(seed)
    coordinates = {}

    # Place each city at a random point in a 100 by 100 square.
    for city in range(1, size + 1):
        x = generator.uniform(0, 100)
        y = generator.uniform(0, 100)
        coordinates[city] = (x, y)

    cities, roads, costs = euclidian_roads(coordinates)

    return cities, roads, costs, coordinates
