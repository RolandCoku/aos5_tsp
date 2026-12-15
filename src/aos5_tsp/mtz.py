from time import perf_counter

import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp
from scipy.sparse import lil_matrix


def solve_mtz(cities, roads, costs, *, relax=False, time_limit=600.0):
    started_at = perf_counter()
    n = len(cities)
    depot = cities[0]
    city_rows = {city: index for index, city in enumerate(cities)}

    # Each undirected road becomes two directed arcs with the same cost.
    arcs = []
    arc_costs = []
    for (start, end), cost in zip(roads, costs, strict=True):
        arcs.extend([(start, end), (end, start)])
        arc_costs.extend([cost, cost])

    arc_count = len(arcs)
    variable_count = arc_count + n - 1

    # Put the visit-position variables after the arc variables.
    order_columns = {city: arc_count + index for index, city in enumerate(cities[1:])}

    # Reserve one outgoing row and one incoming row per city, then the MTZ rows.
    mtz_count = sum(start != depot and end != depot for start, end in arcs)
    row_count = 2 * n + mtz_count
    matrix = lil_matrix((row_count, variable_count))
    row_lower = np.full(row_count, -np.inf)
    row_upper = np.full(row_count, n - 1, dtype=float)
    row_lower[: 2 * n] = 1
    row_upper[: 2 * n] = 1

    mtz_row = 2 * n
    for column, (start, end) in enumerate(arcs):
        # This arc contributes to the outgoing count at start and incoming count at end.
        matrix[city_rows[start], column] = 1
        matrix[n + city_rows[end], column] = 1

        if start == depot or end == depot:
            continue

        # Add u_start - u_end + n * x_start,end <= n - 1.
        matrix[mtz_row, order_columns[start]] = 1
        matrix[mtz_row, order_columns[end]] = -1
        matrix[mtz_row, column] = n
        mtz_row += 1

    # Arc variables are in [0, 1]. Visit positions are in [1, n - 1].
    lower = np.zeros(variable_count)
    upper = np.ones(variable_count)
    lower[arc_count:] = 1
    upper[arc_count:] = n - 1

    # Road costs go on the arc variables. Visit positions have zero cost.
    objective = np.zeros(variable_count)
    objective[:arc_count] = arc_costs

    # Integer arcs with bounds [0, 1] are binary. The LP allows fractional arcs.
    integrality = np.zeros(variable_count, dtype=int)
    if not relax:
        integrality[:arc_count] = 1

    constraints = LinearConstraint(matrix.tocsc(), row_lower, row_upper)
    remaining = max(0.0, time_limit - (perf_counter() - started_at))
    result = milp(
        c=objective,
        integrality=integrality,
        bounds=Bounds(lower, upper),
        constraints=constraints,
        options={"time_limit": remaining, "mip_rel_gap": 0.0},
    )
    return result, arcs, perf_counter() - started_at
