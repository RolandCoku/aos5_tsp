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


def tsplib_instance(path):
    headers = {}
    coordinates = {}
    reading_coordinates = False

    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if line == "EOF":
            break
        if line == "NODE_COORD_SECTION":
            reading_coordinates = True
            continue

        if reading_coordinates:
            # Each row contains a city ID and its x and y coordinates.
            city, x, y = line.split()
            city_id = int(city)
            if city_id in coordinates:
                raise ValueError(f"{path.name}: duplicate city ID {city_id}")
            coordinates[city_id] = (float(x), float(y))
        else:
            key, _, value = line.partition(":")
            headers[key.strip()] = value.strip()

    if headers.get("TYPE") != "TSP" or headers.get("EDGE_WEIGHT_TYPE") != "EUC_2D":
        raise ValueError(f"{path.name}: expected a TSP file with EUC_2D weights")
    if not coordinates or len(coordinates) != int(headers.get("DIMENSION", "0")):
        raise ValueError(f"{path.name}: coordinate count does not match DIMENSION")

    cities, roads, distances = euclidian_roads(coordinates)

    # Round each road's distance to the nearest integer, with ties rounded up.
    costs = [int(distance + 0.5) for distance in distances]
    return cities, roads, costs, coordinates
