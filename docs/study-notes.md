# TSP and MIP solvers

Personal study notes for Part A of the AOS5 coursework.

## 1. What is the Traveling Salesman Problem?

Start at a city, visit every other city exactly once, then return to the start. The **Traveling Salesman Problem (TSP)** asks for the trip with the smallest total cost. In the symmetric version, travelling from A to B costs the same as travelling from B to A.

### Shortest paths, Hamiltonian cycles, and TSP

The four-city square lets us ask three different questions about the same graph.

| Problem | Question | Answer on the square |
| --- | --- | --- |
| Shortest path | What is the cheapest way from A to D? | A → D costs 2. |
| Hamiltonian cycle | Is there a loop that visits each city exactly once and returns to the start? | Yes. A → B → D → C → A is one such loop. |
| Traveling Salesman Problem | Which Hamiltonian cycle has the smallest total cost? | A → B → C → D → A costs 8 and reaches the lower bound of four roads costing at least 2 each. |

With nonnegative road costs, Dijkstra solves the ordinary shortest-path problem in polynomial time. In a TSP search, the same city can represent different stages of a trip. For example, A → C costs 3 and A → B → C costs 4. Both end at C, but the second has already visited B. The remaining work is different. [Princeton Algorithms on shortest paths](https://algs4.cs.princeton.edu/44sp/index.php)

**Why TSP is NP-hard.** Start with a graph and ask whether it has a Hamiltonian cycle. Give each existing edge cost 1, then add every missing edge with cost 2. With $n$ cities, any tour uses $n$ edges. The optimum is exactly $n$ if and only if a tour uses only edges from the original graph. So an efficient algorithm for every exact TSP instance would also solve the NP-complete Hamiltonian cycle problem efficiently. The experiment in this project asks how well our two formulations help a solver prove optimality on the instances we actually test. [Hamiltonian cycle reduction](https://opendsa.cs.vt.edu/ODSA/StandaloneModules/20231208145920/html/hamiltonianCycle_to_TSP.html)

### Why the first solve can give separate loops


Imagine two groups of three cities. Each road within a group costs 1 and each road between groups costs 9. We give the solver a yes-or-no decision for each road and ask it to pick exactly two roads touching each city. The cheapest choice is to stay within the two groups.

```text
A → B → C → A       D → E → F → D       Cost = 6
```

Each city has two roads, yet the answer is two separate trips. Each loop is a **subtour**. We discover the groups by following the chosen roads after the solve. Starting at A reaches B and C. Starting at an unvisited city such as D reveals the second group.

We then add a **subtour elimination constraint (SEC)** for each group. A group of three cities may have at most two chosen roads with both ends inside it. The five-city version of the same rule would allow at most four. One cheapest answer under the new rules connects the two groups.

```text
A → B → C → D → E → F → A               Cost = 22
```

To check that number by hand, any tour must cross between groups at least twice, and any tour through six cities uses six roads. Two crossing roads and four inside roads cost $2(9) + 4(1) = 22$. The route above achieves that cost. For larger examples, the solver provides the proof. If it proves the final tour is cheapest under the current rules, it’s cheapest overall because every genuine tour is still allowed by those rules.

## 2. What happens inside a solver?

SciPy and PySCIPOpt are Python interfaces. The solver behind each interface receives the road costs, the variables and their allowed values, and the constraints. It searches for the **cheapest solution that satisfies the rules it was given**. A model of this sort, with linear rules and some decisions required to be whole numbers, is called a mixed-integer program (MIP).

HiGHS and SCIP use a strategy called **branch-and-cut**. Here’s a simplified view of how a solve can proceed.

1. **Presolve.** Simplify the model using the rules already given. For example, if a city needs two roads and only two remain available, both are forced.
2. **Solve an LP relaxation.** Allow fractions such as “choose 0.4 of road A–C.” The cheapest fractional solution is an optimistic **lower bound**, because every allowed whole-road choice is also allowed in the relaxation.
3. **Branch and cut.** A branch splits the search into cases, such as A–C chosen or excluded. A cut is an inequality that can remove a fractional answer while preserving valid integer answers for that part of the search. Heuristics can try to find good integer answers early.
4. **Rule out cases.** Suppose the best integer answer costs 120 and a branch has a lower bound of 123. Everything in that branch costs at least 123, so the solver can skip it. When the remaining lower bound meets the best feasible cost, the solver has certified the optimum. At a time limit, the gap tells us how far apart those numbers still are.

**Two kinds of cuts show up in our project.** The solver's internal cuts help it solve the model it has been given. The SECs in our Python loop add the missing TSP requirement. A separate loop can be a perfectly valid integer answer to the degree-only model. Our code detects it and adds a rule before calling the solver again. [HiGHS guide to bounds](https://ergo-code.github.io/HiGHS/stable/terminology/) · [SCIP introduction](https://scipopt.org/download/files/scip_intro_01.pdf)

## 3. What distinguishes HiGHS and SCIP?

**HiGHS via SciPy.** `scipy.optimize.milp` passes the objective, bounds, and constraint matrix to HiGHS. HiGHS runs presolve and branch-and-cut for the integer model. SciPy gives us back the selected roads when a feasible solution is available, along with the stopping status, lower bound, and gap when available. Our Python loop can pass an updated constraint matrix on the next call. [HiGHS solver overview](https://ergo-code.github.io/HiGHS/stable/) · [SciPy `milp` API](https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.milp.html)

**SCIP via PySCIPOpt.** We can write variables and rules as Python expressions and give them to SCIP. Its search combines LP bounds, propagation, cuts, and branching. *Propagation* means using existing rules to infer what else a choice forces, such as excluding the remaining roads at a city once two have been selected. SCIP can use SoPlex for its LP subproblems. SCIP also lets us supply a **constraint handler** so it can ask our code to check or enforce a rule during the search. Its TSP example uses this to handle subtours. For the coursework loop, we can also check subtours between separate solves. [SCIP solver overview](https://scipopt.org/scip/index.php) · [PySCIPOpt subtour example](https://pyscipopt.readthedocs.io/en/stable/tutorials/lazycons.html)

**Gurobi for context.** Gurobi also documents branch-and-cut for mixed-integer models. It is proprietary and offers academic licenses. HiGHS and current SCIP releases are open source. [Gurobi MIP parameters](https://docs.gurobi.com/projects/optimizer/en/current/reference/parameters.html) · [Gurobi licensing](https://www.gurobi.com/product/pricing-and-licensing) · [SCIP license](https://www.scipopt.org/#license)

## 4. What can we justify in the paper?

HiGHS is a practical starting choice if we use SciPy. It lets us solve both integer models and the MTZ LP relaxation and record the stopping status, bounds, and gaps with the same solver. SCIP is a reasonable choice too, especially if the course notebook already uses it. The comparison we need is **generated subtour rules versus MTZ's visit-order rules**, using the same solver, instances, hardware, and time budget. Our measurements will show how quickly each formulation finds and certifies tours in that setup. Ranking the solvers would take a different experiment.

**Check my understanding.** If HiGHS proves that the two separate loops cost 6 and are cheapest under the degree rules, what have we learned? The true tour cannot cost less than 6. The figure is a lower bound, and we still need a connected tour and a proof that its cost is best.

## 5. After the core coursework: interactive results page

Build this page once the required solver, experiments, and plots are working. The page should let me pick an instance and step through what the program did at each iteration.

- **Solve.** Show the rules in force, then draw the roads HiGHS selected and display their total cost.
- **Check.** Colour the connected components found by BFS. Let me select a component to highlight its cities and roads.
- **Add rules.** Show the subtour elimination constraint added for each component. Highlight the roads it limits.
- **Solve again or finish.** Keep the cities in the same positions and highlight the roads that changed. Mark the final tour as optimal when it is connected and the solver has proved optimality.

Include play, pause, phase-by-phase stepping, and a way to jump to an iteration. Use the six-city exercise as the first walkthrough. Show the two triangles at cost 6, the two subtour rules, and the final tour at cost 22.

Keep the Python solver independent of the page. An optional progress callback can report each phase, and the experiment script can save those events as JSON for the page to replay.
