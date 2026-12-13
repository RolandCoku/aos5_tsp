# AOS5 Traveling Salesman Problem

This Python project compares two ways to solve the symmetric Traveling Salesman Problem (TSP). The goal is to find the cheapest round trip that visits every city once and returns to its starting city. One method adds subtour elimination constraints as needed. The other uses the compact Miller–Tucker–Zemlin (MTZ) formulation.

The project is at the scaffold stage. The implementation plan below starts with a worked example and builds up to the experiments required for Part A.

The [study notes](docs/study-notes.md) walk through a six-city example and explain how HiGHS and SCIP solve mixed-integer models.

## Project setup

If you are starting from a fresh clone, create the environment in this folder.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe --version
```

Place the Python code in `src/aos5_tsp/`. The `pyproject.toml` file holds dependency declarations and Pyright settings. SciPy with HiGHS is the planned solver setup. The first solver dependency will be added when we implement the worked example. [SciPy MILP interface](https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.milp.html)

## Implementation phases

### 1. Reproduce the nine-city example

- Enter the nine cities from the coursework brief and round each Euclidean edge cost to two decimals as specified.
- Give each undirected edge a binary variable and require exactly two chosen edges at each city.
- Solve this first model and trace the selected edges to find the connected components. The brief's first solve should produce two loops with total cost **28.19**.

### 2. Generate subtour elimination constraints

- For every separate loop on a set of cities $S$, add a rule allowing at most $|S|-1$ chosen edges entirely inside $S$. Keep the rules from earlier rounds.
- Solve again and repeat until the chosen edges form one tour. For the nine-city example, verify the final length of **34.99**.
- Record each round's selected edges, components, objective, and cuts. Explain why the rules preserve every valid tour, why the loop terminates, and why a proven master optimum that forms one tour is also a TSP optimum.

### 3. Implement MTZ

- Use directed arcs and require one incoming and one outgoing arc at each city. Add the MTZ constraints on visit order.
- Verify that MTZ gives the same optimal tour length on the worked example. Use the same costs and solver as in constraint generation.
- Solve the MTZ LP relaxation by allowing fractional arc choices. Use its objective to study how much the relaxation can underestimate the optimal tour cost.

### 4. Run and compare the experiments

- Demonstrate the constraint-generation loop on at least three instances, including random Euclidean instances of increasing size and at least one TSPLIB instance. Use TSPLIB's specified edge weights when comparing with a published optimum. [TSPLIB optimum values](https://comopt.ifi.uni-heidelberg.de/software/TSPLIB95/tsp/TSP-BEST.html)
- For the scalability study, generate three instances at each of 10, 20, 30, 50, 75, and 100 cities in a 100 × 100 square. Save the random seeds and use the same instances, solver, and computer for both methods.
- Give each method 10 minutes per instance. For constraint generation, that budget covers all rounds of the loop.
- Record elapsed time, the best feasible tour found, the best lower bound, and the gap at stopping. Also record the number of iterations and generated cuts for constraint generation and the LP relaxation value for MTZ.
- Plot the final tours, show the first and a middle solve where there is one, and compare runtime versus city count on a logarithmic time axis.
- If time allows, compare spread-out and clustered instances of the same size. Track whether clustering changes the number of subtours, cuts, or solves needed.

### 5. Write the report

- Explain the two formulations, the optimality argument, and the solver choice in a 2–5 page report.
- Explain why MTZ has polynomially many constraints, why the full DFJ formulation has exponentially many, and how their LP bounds differ.
- State the largest size for which each method proved optimality within the time limit. Use the tour costs, bounds, and iteration logs to explain where one method becomes faster, if the measurements show a clear difference.
