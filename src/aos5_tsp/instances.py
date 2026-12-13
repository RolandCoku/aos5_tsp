from itertools import combinations
from math import hypot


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


def nine_city_instance():
    coordinates = NINE_CITY_COORDINATES

    # Use the dictionary keys as city labels and generete one road per pair.
    cities = list(coordinates)
    roads = list(combinations(cities, 2))

    costs = []
    for start, end in roads:
        x1, y1 = coordinates[start]
        x2, y2 = coordinates[end]

        # Compute the straight-line distance (Euclidian distance) and round each road cost to two decimals
        distance = hypot(x2 - x1, y2 - y1)
        costs.append(round(distance, 2))

    return cities, roads, costs
