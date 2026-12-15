const chapters = new Map();
const slides = [];
const tsplib = '<a href="https://comopt.ifi.uni-heidelberg.de/software/TSPLIB95/tsp/TSP-BEST.html" target="_blank" rel="noopener">TSPLIB · published optimal tour lengths ↗</a>';

function slide(chapter, topic, title, body, source, note = "") {
  if (!chapters.has(chapter)) chapters.set(chapter, slides.length+1);
  slides.push({chapter, source, html:
    (title ? `<div class="kicker">${topic}</div><h2>${title}</h2>` : "") +
    `<div class="content">${body}</div>` +
    (note ? `<div class="note">${note}</div>` : "")});
}

function split(left, right, type = "") {
  return `<div class="split ${type}"><div class="stack">${left}</div><div class="stack">${right}</div></div>`;
}

function block(title, text) {
  return `<div><h3>${title}</h3><p>${text}</p></div>`;
}

function stats(entries) {
  return '<div class="statline">'+entries.map(([title,value]) =>
    `<div><div class="value">${value}</div><span>${title}</span></div>`).join("")+'</div>';
}

function code(file, text, size = 1.3) {
  const html = text.replaceAll("&","&amp;").replaceAll("<","&lt;")
    .replace(/\b(for|in|if|else|and|not|or|None|True|continue|break|while|return|def)\b/g,'<span class="kw">$1</span>')
    .replace(/\b(\w+)(?=\()/g,'<span class="fn">$1</span>')
    .replace(/\b(\d+(?:\.\d+)?)\b/g,'<span class="num">$1</span>');
  return `<div class="code"><div class="source">${file}</div><pre style="--code-size:${size}cqw">${html}</pre></div>`;
}

function table(columns, rows, style = "") {
  const head = columns.map(c => `<th scope="col">${c}</th>`).join("");
  const body = rows.map(row => "<tr>"+row.map((cell,i)=>`<td data-label="${columns[i]}">${cell}</td>`).join("")+"</tr>").join("");
  return `<div class="scroll"><table class="${style}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

function pair(first, second) {
  return `<div class="pair">${first}${second}</div>`;
}

slide("Overview", "", "", split(
  `<div><div class="eyebrow">AOS5 · Decomposition methods</div>
   <h1>The traveling<br>salesman<br><em>problem</em></h1>
   <p>How do we find one shortest tour and prove that no cheaper tour exists?</p></div>`,
  coverArt(),"hero"), "Constraint generation and the Miller–Tucker–Zemlin formulation");

slide("Overview","The objective · nine cities","Visit each city once and return to the start",
  split(roadMap(nine,{edges:[],groups:[[1,2,3,4,5,6,7,8,9]]},"The 36 possible roads, highlighting the eight at city 1","choices"),
    block("36 possible roads","Each pair of cities gives one undirected road. Its cost is the straight-line distance, rounded to two decimals here.")+
    code("instances.py · euclidian_roads",`roads = list(combinations(cities, 2))
costs.append(hypot(x2 - x1, y2 - y1))`,1.22)+
    '<p>Road 1–2 goes from (1, 2) to (2, 5). Its length is √10 ≈ <strong>3.16</strong>.</p>'),
  "instances.py · nine_city_instance",
  "Choose roads with the smallest total cost. A complete tour of nine cities uses exactly nine roads.");

slide("SEC","Constraint generation · first model","Start with exactly two roads at each city",
  split(code("solver.py · solve_tsp",`for city in cities:
    row = []
    for road in roads:
        row.append(int(city in road))
    degree_matrix.append(row)

constraints = [
    LinearConstraint(degree_matrix, lb=2, ub=2)
]`),
    block("One decision per road","A binary variable xₑ equals 1 when we use road e and 0 when we skip it.")+
    block("One row per city","City 1 has eight possible roads. Its row places a 1 in those eight columns and a 0 everywhere else.")+
    '<div class="formula">x₁₂ + x₁₃ + … + x₁₉ = 2</div>'),
  "solver.py · degree_matrix",
  "Every real tour satisfies these rows. Separate loops can satisfy them too. Allowing those extra solutions gives us a relaxation.");

slide("SEC","SciPy interface · mixed-integer programming (MIP)","What HiGHS receives on each solve",
  split(code("solver.py · solve_tsp",`result = milp(
    c=costs,
    integrality=np.ones(len(roads), dtype=int),
    bounds=Bounds(0, 1),
    constraints=constraints,
    options=(
        {"time_limit": remaining, "mip_rel_gap": 0.0}
        if remaining is not None
        else None
    ),
)`,1.23),
    block("Minimize the cost","SciPy sends HiGHS one cost cₑ per road. The objective is to minimize Σ cₑ xₑ. Only selected roads contribute.")+
    block("Keep decisions binary","Integer values between 0 and 1 give a yes or no for each road.")+
    block("Keep the previous rows","The first call has nine degree rows. Every later call includes all cuts added so far.")),
  "solver.py · scipy.optimize.milp",
  "In the timed benchmark, each call gets the seconds left from the same 600-second budget and a zero relative gap target.");

slide("SEC","Nine cities · solve 1","The cheapest selection has two loops",
  split(snapshot(nine,0,"Two components","The colors show the groups found by breadth-first search (BFS)."),
    code("solver.py · selected roads",`for road, chosen in zip(roads, solution):
    if chosen > 0.5:
        selected_roads.append(road)
        start, end = road
        neighbours[start].append(end)
        neighbours[end].append(start)
components = find_components(neighbours)`,1.17)+
    '<p>Start at city 1 and follow selected roads to reach cities 1–5. Restart at city 6 to find cities 6–9.</p>'),
  "solver.py · find_components",
  "<strong>28.19 is a lower bound.</strong> HiGHS minimized over all tours plus extra disconnected choices. Restricting that set can only keep the minimum or raise it.");

slide("SEC","Subtour elimination constraints · SECs","Force each group to connect to the rest",
  split(code("solver.py · one row per component",`for component in components:
    members = set(component)
    row = []
    for start, end in roads:
        row.append(int(start in members
                       and end in members))

    constraints.append(
        LinearConstraint(row, lb=-float("inf"),
                         ub=len(members) - 1)
    )`,1.26),
    '<div class="formula">x(E(S)) ≤ |S| − 1</div><p>Count each road whose two endpoints lie in group S. A loop on k cities would need k internal roads.</p>'+
    table(["Group","Inside now","Allowed"],[["1–5","5","≤ 4"],["6–9","4","≤ 3"]])+
    '<p>Every city still needs two roads, so at least two roads must cross the boundary.</p>'),
  "solver.py · constraints.append",
  "Every valid tour enters and leaves each proper group. Each new rule preserves all tours, so the next solved minimum is still a lower bound.");

slide("SEC","Nine cities · solve 2","A valid tour reaches the lower bound",
  split(snapshot(nine,1,"One component","1 → 2 → 3 → 7 → 8 → 9 → 6 → 4 → 5 → 1","crossings"),
    table(["HiGHS input","Solve 1","Solve 2"],[
      ["Binary roads","36","36"],["Degree rows","9","9"],["SEC rows","0","2"],["Minimum","28.19","34.99"]])+
    '<p>Roads 3–7 and 4–6 connect the groups. The cheapest allowed selection now visits all nine cities in one loop.</p>'),
  "nine-results.json · two cuts out of 501 possible groups",
  "<strong>34.99 ≤ optimal tour length ≤ 34.99.</strong> Any cheaper tour would also satisfy the 11 rows HiGHS just optimized. That contradicts the minimum.");

slide("SEC","Why the loop terminates","Each failed check rules out that selection forever",
  split('<div class="large">Solve → check → cut</div>'+
    '<p>With 36 binary decisions there are finitely many road selections. Each disconnected one violates a new cut that we keep in every later solve.</p>'+
    '<p>All complete tours survive. On this complete graph, the process must reach one if each solve finishes.</p>',
    code("solver.py · control flow, condensed",`while True:
    result = milp(...)
    # Build the graph from the chosen roads.
    components = find_components(neighbours)

    if timed_out or len(components) == 1:
        break

    # Keep one new SEC for each component.`,1.25),"equal"),
  "solver.py · solve_tsp",
  "A time limit can interrupt the proof. A connected solution then gives a tour, and the solver’s lower bound tells us how much uncertainty remains.");

const ten = experiments["random-10-seed-42"];
const twenty = experiments["random-20-seed-43"];
const otherTwenty = experiments["random-20-seed-45"];
const eil = experiments.eil51;
const berlin = experiments.berlin52;

slide("Cases","Random Euclidean instances · 100 × 100 square","Ten cities can form a tour on the first try",
  split(snapshot(ten,0,"10 cities · seed 42","First and final solution. Every city belongs to one component."),
    stats([["Solves","1"],["SECs","0"],["Seconds",ten.seconds.toFixed(4)]])+
    block("Why stop immediately?","The cheapest selection already forms a valid tour. Every omitted SEC is satisfied automatically.")+
    '<p>The random instances use full-precision distances. The displayed lengths are rounded for readability.</p>'),
  "random-10-seed-42-results.json");

slide("Cases","20 cities · seed 43 · solves 1–2 of 4","A cut can expose a different subtour",
  pair(snapshot(twenty,0,"First solve","Two loops of 17 and 3 cities. Add two SECs."),
       snapshot(twenty,1,"Second solve","Two new groups of the same sizes. Add two more SECs.")),
  "random-20-seed-43-results.json",
  "Each cut targets a particular set of cities. A different three-city loop can still appear in the next solution.");

slide("Cases","20 cities · seed 43 · solves 3–4 of 4","Three more cuts complete the tour",
  pair(snapshot(twenty,2,"Third solve","Three loops of 3, 14 and 3 cities. Add three SECs."),
       snapshot(twenty,3,"Fourth solve","All 20 cities are connected. Seven SECs in total.")),
  "random-20-seed-43-results.json",
  "The number of loops went from 2 to 2 to 3 to 1. The lower bound rose at every step, even when the solution split into more pieces.");

slide("Cases","20 cities · seed 45 · solves 1–2 of 2","A different layout needs only two solves",
  pair(snapshot(otherTwenty,0,"First solve","Five loops. Each receives one cut."),
       snapshot(otherTwenty,1,"Final tour","All 20 cities are connected after five cuts.")),
  "random-20-seed-45-results.json",
  "Seed 45 started with more loops than seed 43, yet reached a tour sooner. The initial loop count alone cannot predict the number of solves.");

slide("Cases","TSPLIB · eil51 · solves 1–2 of 3","The cost reaches 426 before we have a tour",
  pair(snapshot(eil,0,"First solve","Three loops of 43, 4 and 4 cities. Add three SECs."),
       snapshot(eil,1,"Middle solve","Four loops of 11, 31, 6 and 3 cities. Add four SECs.")),
  "eil51-results.json",
  "The middle solution already costs as much as the published optimum. We still need a connected tour to show that the cost is achievable.");

slide("Cases","TSPLIB · eil51 · solve 3 of 3","One tour reaches the same length of 426",
  split(snapshot(eil,2,"Final tour","The graph now has a single component containing all 51 cities."),
    stats([["Solves","3"],["SECs","7"],["Seconds",eil.seconds.toFixed(4)]])+
    block("Why did the cost stay at 426?","The last four cuts excluded the disconnected choice. HiGHS found another selection with the same cost that visits every city.")+
    '<p>Our result matches the published optimum of <strong>426</strong>.</p>'),
  tsplib);

slide("Cases","TSPLIB · berlin52 · solves 1–2 of 2","Seven separate loops become one Berlin tour",
  pair(snapshot(berlin,0,"First solve","Seven groups, including five triangles. Add seven SECs."),
       snapshot(berlin,1,"Final tour","One loop through 52 cities matches the published optimum.")),
  tsplib,
  "Both TSPLIB cases use EUC_2D costs. We round each road to the nearest integer before summing, with half units rounded up.");

const examples = [["Course example",nine],["Random · seed 42",ten],["Random · seed 43",twenty],
  ["Random · seed 45",otherTwenty],["eil51",eil],["berlin52",berlin]];
slide("Cases","Constraint generation · results","Six instances, six proven tours",
  table(["Instance","Cities","Iterations","SECs added","Seconds","Optimal length"],
    examples.map(([name,data]) => [name,data.points.length,data.steps.length,data.cuts,data.seconds.toFixed(4),
      '<strong>'+data.steps.at(-1).cost.toFixed(name==="eil51" || name==="berlin52" ? 0 : 2)+'</strong>'])),
  "degree_model.py · individual runs saved in output/*-results.json",
  "An iteration is one call to HiGHS. Each disconnected component contributes one cut, so a single iteration can add several rows.");

slide("MTZ","Miller–Tucker–Zemlin · directed arcs","Give every visit after the start a position",
  split(roadMap(nine,nine.steps[1],"Directed tour from city 1 through all eight other cities and back","arrows"),
    block("One arrival and one departure","Replace each road with two arrows of equal cost. Choose exactly one incoming and one outgoing arrow per city.")+
    block("City 1 is the start","HiGHS chooses the arrows and the visit positions together. Each other city gets a number from 1 to 8.")+
    table(["City","2","3","7","8","9","6","4","5"],[["Position","1","2","3","4","5","6","7","8"]],"tight")),
  "mtz.py · solve_mtz",
  "For the same tour of length 34.99, city 7 is the third visit after leaving city 1. City labels and visit positions play different roles.");

slide("MTZ","Order constraints · nine cities","A separate loop would have to count up forever",
  split(orderDiagram(),
    '<div class="formula">uᵢ − uⱼ + 9xᵢⱼ ≤ 8</div>'+
    block("Use the arrow i → j","Set xᵢⱼ = 1. Rearranging gives uⱼ ≥ uᵢ + 1. Every selected step must move forward by at least one position.")+
    block("Skip the arrow","Set xᵢⱼ = 0. The difference between positions 1 to 8 is at most 7, so the rule is satisfied automatically."),"equal"),
  "mtz.py · order rows exclude city 1",
  "Following 2 → 3 → 4 → 2 would require u₂ ≥ u₂ + 3. That is impossible. We exempt arrows touching city 1 so the full tour can close.");

slide("MTZ","Building the matrix · one row per ordered pair","How the code enforces visit order",
  split(code("mtz.py · solve_mtz",`matrix[city_rows[start], column] = 1
matrix[n + city_rows[end], column] = 1

if start == depot or end == depot:
    continue

matrix[mtz_row, order_columns[start]] = 1
matrix[mtz_row, order_columns[end]] = -1
matrix[mtz_row, column] = n
mtz_row += 1`,1.29),
    block("Start with the arrow 2 → 3","Its column counts once in the departure row for city 2 and once in the arrival row for city 3.")+
    table(["Order row","u₂","u₃","x₂₃","Limit"],[["2 → 3","+1","−1","+9","≤ 8"]])+
    '<p>When this arrow is selected, a visit at position 1 forces the next visit to be at position 2 or later.</p>'),
  "mtz.py · matrix and order_columns",
  "Eight visits must fit between 1 and 8, with at least one step between them. That forces the exact sequence 1 through 8 even with continuous position variables.");

slide("MTZ","SciPy interface · nine cities","One integer solve includes all the ordering rules",
  split(code("mtz.py · solve_mtz",`objective = np.zeros(variable_count)
objective[:arc_count] = arc_costs

integrality = np.zeros(variable_count, dtype=int)
if not relax:
    integrality[:arc_count] = 1

constraints = LinearConstraint(
    matrix.tocsc(), row_lower, row_upper
)
result = milp(
    c=objective, integrality=integrality,
    bounds=Bounds(lower, upper),
    constraints=constraints,
    options={"time_limit": remaining, "mip_rel_gap": 0.0},
)`,1.09),
    block("80 variables","72 binary arrows have road costs. Eight continuous positions have zero cost and bounds from 1 to 8.")+
    block("74 constraints","18 rows enforce arrival and departure. Another 56 enforce visit order.")+
    block("One call to HiGHS","HiGHS can still explore many choices internally to find a tour and prove its cost.")),
  "mtz.py · objective, integrality, bounds and constraints");

slide("MTZ","Model size · before solver preprocessing","Pairs grow quadratically. Groups grow exponentially.",
  split('<div class="eyebrow">MTZ · rows supplied at the start</div>'+
    '<div class="formula">2n + (n − 1)(n − 2)</div><p>Two rows per city, plus one for each ordered pair of different cities outside the start.</p>'+
    '<div class="eyebrow">SEC · possible subtour rows</div>'+
    '<div class="formula">2ⁿ − n − 2</div><p>Each city can be in or out of a group. Exclude the empty set, all singletons and the full set.</p>',
    table(["Cities","MTZ rows","Possible SECs"],[
      [9,74,501],[10,92,"1,012"],[20,382,"1,048,554"],[50,"2,452","≈ 1.13 × 10¹⁵"],[100,"9,902","≈ 1.27 × 10³⁰"]]),"equal"),
  "Row counts exclude variable bounds. The SEC model also has n degree rows.",
  "The nine-city run added just 2 of 501 possible cuts. At 100 cities our three runs added 28, 38 and 24 cuts.");

slide("Bounds","Linear programming · LP relaxation","What if we could split a road choice?",
  split(fractionDiagram(),
    block("Linear programming","Choose values to minimize cost while obeying the rules. “Linear” means we multiply each choice by a fixed number and add the terms.")+
    block("Relax the binary rule","Allow any value from 0 to 1. City 2 can now split its departure across two arrows and still meet the sum of 1.")+
    code("mtz.py · relax=True skips this assignment",`if not relax:
    integrality[:arc_count] = 1`,1.22)),
  "Nine-city MTZ solution · outgoing arrows from city 2",
  "Every integer tour is still allowed. The cheapest fractional solution therefore gives a lower bound on the cheapest tour.");

slide("Bounds","Two relaxations · nine cities","Why a fractional loop slips through MTZ",
  split('<div class="eyebrow">MTZ · cities 2, 3 and 4</div>'+
    '<div class="formula">u₂ − u₃ + 9 × 8/9 ≤ 8</div>'+
    '<p>With 8/9 on arrow 2 → 3, the rule allows u₂ = u₃. The same happens on 3 → 4 and 4 → 2.</p>'+
    '<p>The reverse arrows carry 1/9 each. Every city has one unit in and one out, yet the triangle stays isolated.</p>',
    '<div class="eyebrow">Full SEC · the same three cities</div>'+
    '<div class="formula">x₂₃ + x₂₄ + x₃₄ ≤ 2</div>'+
    '<p>Combine both directions of each road. Each carries 8/9 + 1/9 = 1. The three internal roads total 3, which violates the limit of 2.</p>'+
    '<p>Even fractional solutions must send at least two units across the group boundary.</p>',"equal"),
  "Nine-city LP · the three-city group {2, 3, 4}",
  "The ordering rule loses force when an arrow is fractional. The SEC still requires a connection to the rest of the graph.");

slide("Bounds","Continuous models · separate small-instance check","A higher lower bound leaves less to prove",
  table(["Instance","All SEC rows","MTZ LP","Full SEC LP","Optimal tour"],
    relaxations.map((r,i)=>[r.label,r.rows.toLocaleString("en-US"),'<span class="mtz">'+r.mtz.toFixed(2)+'</span>',
      '<strong>'+r.sec.toFixed(2)+'</strong>',(i===0 ? nine.steps[1].cost : benchmark[0].cost).toFixed(2)]))+
  split(block("Why the ordering holds","Split each feasible SEC road equally between its two directions. Each city gets one unit in and one out. Every arrow is at most ½, so equal positions satisfy MTZ at the same cost."),
    block("What we measured","For these two cases we listed every proper group of size 2 or more and allowed fractional roads. Both full SEC bounds reached the tour cost. Other instances can still have a gap."),"equal"),
  "Supplementary LP solves · all subset rows in SciPy linprog and solve_mtz(relax=True)",
  "The MTZ LP minimum is at most the full SEC LP minimum. The earlier 28.19 came from keeping roads binary and omitting SECs.");

slide("Results","Scalability · paired experiment","Both methods see exactly the same roads",
  split(code("benchmark.py · run_case, excerpts",`cities, roads, costs, _ = random_euclidian_instance(
    size, seed
)

iterations, _ = solve_tsp(
    cities, roads, costs, time_limit=time_limit
)
mtz_result, arcs, _ = solve_mtz(
    cities, roads, costs, time_limit=time_limit
)

lp_result, _, _ = solve_mtz(
    cities, roads, costs, relax=True, time_limit=time_limit
)`,1.1),
    block("18 instances, 36 timed runs","Three seeds each at 10, 20, 30, 50, 75 and 100 cities. Coordinates are uniform in a 100 × 100 square.")+
    block("600 seconds per method","Both run on the same computer with SciPy and HiGHS. Each budget includes model construction. SEC shares its budget across all calls.")+
    '<p>We measure the MTZ LP separately, outside the timed integer solve.</p>'),
  "benchmark.py · seed = 100 × city count + replicate, with replicates 1, 2 and 3");

slide("Results","Reading the solver output","How we record a tour and its lower bound",
  split(code("benchmark.py · summarize_mtz, excerpts",`dual_bound = result.mip_dual_bound
solution = result.x
objective = result.fun

if solution is not None and objective is not None:
    arc_values = solution[: len(arcs)]
    tour_roads = [
        arc for arc, value in zip(
            arcs, arc_values, strict=True
        ) if value > 0.5
    ]
    tour_cost = float(objective)`,1.21),
    block("Read the decisions","The first entries of <code>result.x</code> are the arrows. We keep values above 0.5 to read binary choices despite small rounding errors.")+
    block("Read the cost and bound","<code>result.fun</code> gives the best solution cost. <code>mip_dual_bound</code> gives a lower bound on the minimum.")+
    '<p>For SEC, we keep the largest bound across solves. A selection only counts as a tour once BFS finds one component.</p>'),
  "benchmark.py · summarize_mtz and summarize_sec",
  "A feasible tour gives an upper bound. When the lower bound meets it, HiGHS has ruled out every cheaper tour.");

slide("Results","Runtime · median of three runs per size","SEC was faster in all 18 paired runs",
  split('<div class="key"><span class="sec">SEC</span><span class="mtz">MTZ</span><span>Dashed line · 600 s limit</span></div>'+runtimePlot(),
    block("At 10 cities","The median was 0.008 s for SEC and 0.062 s for MTZ.")+
    block("At 20 cities","MTZ took 50 to 64 times as long across the three pairs. That is the first clear separation in this sample.")+
    block("At 50 cities","Median time was 0.164 s for SEC and 128.77 s for MTZ."),"wide"),
  "scalability.csv · elapsed times include runs stopped at the limit",
  "Hollow circles show individual runs. Lines connect medians. Each tick from 0.01 to 100 seconds multiplies time by ten.");

slide("Results","Interpreting a time limit · 75 cities, seed 7501","What does the remaining gap tell us?",
  stats([["MTZ LP bound","549.53"],["Final MTZ lower bound","646.59"],["Optimum proved by SEC","659.84"],["Best MTZ tour","667.42"]])+
  split(block("How the search narrows the interval","HiGHS can branch on an arrow, trying it both included and excluded. It skips a branch when its bound rules out any improvement. At 600 seconds, the optimum was still between 646.59 and 667.42."),
    '<div class="formula">100 × (667.42 − 646.59) / 667.42</div>'+
    '<div class="large">3.12% gap</div><p>The gap measures the remaining uncertainty in the MTZ run. SEC independently proved the optimum in 1.09 seconds.</p>',"equal"),
  "benchmark.py · gap_percent and summarize_mtz",
  "Seed 10001 makes the distinction visible. MTZ found the optimal length of 759.10 but stopped with a 0.49% gap because its own bound was still lower.");

function solved(size,method) {
  return runsFor(size,method).filter(row=>row.status==="optimal").length;
}
slide("Results","Optimality within ten minutes","Both methods proved a 100-city case",
  split(table(["Cities","SEC proved","MTZ proved","MTZ stops"],sizes.map(n=>[
    n,solved(n,"SEC")+" / 3",solved(n,"MTZ")+" / 3",3-solved(n,"MTZ")]),"tight"),
    block("SEC · 18 of 18","SEC proved all three instances at every size through 100 cities. The slowest run took 3.84 seconds.")+
    block("MTZ · 14 of 18","MTZ proved all three through 50 cities. It proved one of three at 75 and one of three at 100.")+
    '<p>At 100 cities, seed 10003 finished with proof in <strong>314.49 seconds</strong>. Both methods returned 814.97.</p>',"equal"),
  "scalability.csv · a proof requires a solved model and a closed gap",
  "MTZ stops count runs that reached the time limit. The elapsed time includes the short delay while the solver returns its result.");

slide("Results","Conclusions","Why did generating cuts work so well here?",
  split('<div class="eyebrow">Constraint generation</div><div class="large">18 / 18 proved</div>'+
    '<p>The 100-city models started with 4,950 binary roads and 100 degree rows. At most 38 extra rows were needed to reach a tour.</p>'+
    '<p>Each added row removes an entire disconnected group while preserving every feasible tour.</p>',
    '<div class="eyebrow mtz">Miller–Tucker–Zemlin</div><div class="large mtz">14 / 18 proved</div>'+
    '<p>At 100 cities MTZ supplies 9,900 binary arrows and 9,902 rows. Fractional arrows can weaken the position rules.</p>'+
    '<p>A lower starting bound can leave more choices for HiGHS to explore before it can certify a tour.</p>',"equal"),
  "AOS5 · Traveling salesman problem",
  "For these instances, SEC had a clear speed advantage by 20 cities. The results reflect three seeds per size on one computer.");

for (const n of sizes) {
  const rows = benchmark.filter(run => run.size === n);
  const resultRows = rows.map(run => [
    run.seed, '<span class="'+run.method.toLowerCase()+'">'+run.method+'</span>',
    run.seconds.toFixed(4),
    `<button class="link" data-run="${benchmark.indexOf(run)}" aria-label="View ${run.method} tour for seed ${run.seed}">${run.cost.toFixed(2)}</button>`,
    run.bound.toFixed(2), run.gap.toFixed(2)+"%", run.lp?.toFixed(2) ?? "—",
    run.cuts ?? "—", run.status === "optimal" ? "Optimal" : '<span class="mtz">Time limit</span>'
  ]);
  slide("Run data","Appendix · three paired instances",n+" cities",
    table(["Seed","Method","Seconds","Best tour","Lower bound","Gap","MTZ LP","SECs","Status"],resultRows,"runs"),
    "scalability.csv · select a tour length to see its route",
    `Median seconds &nbsp; <strong>SEC ${medianSeconds(n,"SEC").toFixed(4)}</strong> &nbsp; / &nbsp;
    <b class="mtz">MTZ ${medianSeconds(n,"MTZ").toFixed(4)}</b> &nbsp; · &nbsp;
    The lower bound is the strongest at stop. The LP column comes from a separate solve.`);
}

const main = document.querySelector("main");
const nav = document.querySelector("nav");
const detail = document.querySelector("#detail");
const prev = document.querySelector("#prev");
const next = document.querySelector("#next");
let active = 0;

for (const [name,index] of chapters) {
  nav.insertAdjacentHTML("beforeend", `<a href="#${index}">${name}</a>`);
}
slides.forEach((slide,index) => {
  const section = document.createElement("section");
  section.className = "slide";
  section.hidden = true;
  section.innerHTML = slide.html;
  section.dataset.print = slide.source.replace(/<[^>]+>/g,"") + "      ·      " + (index+1) + " / " + slides.length;
  main.append(section);
});

function show(index) {
  main.children[active].hidden = true;
  active = Math.max(0,Math.min(slides.length-1,index));
  main.children[active].hidden = false;
  document.body.classList.toggle("opening",active===0);
  for (const link of nav.children) {
    if (link.textContent===slides[active].chapter) link.setAttribute("aria-current","location");
    else link.removeAttribute("aria-current");
  }
  document.querySelector("#reference").innerHTML = slides[active].source;
  document.querySelector("#count").textContent = (active+1)+" / "+slides.length;
  prev.disabled = active===0;
  next.disabled = active===slides.length-1;
  window.scrollTo(0,0);
}

function navigate(index) {
  show(index);
  history.replaceState(null,"","#"+(active+1));
}

function readHash() {
  const index = Number(location.hash.slice(1))-1;
  show(Number.isInteger(index) ? index : 0);
}

function openTour(run) {
  const step = {edges:cycleEdges(run.order),groups:[run.order]};
  const title = run.method+" · "+run.size+" cities · seed "+run.seed;
  document.querySelector("#detailBody").innerHTML =
    `<h2 id="detailTitle">${title}</h2>
     ${roadMap({points:locations[run.seed]},step,title)}
     <p><b>Length ${run.cost.toFixed(4)}</b> · ${run.status==="optimal" ? "Proven optimal" : "Time limit"} · ${run.gap.toFixed(2)}% gap</p>
     <p>${run.order.concat(run.order[0]).join(" → ")}</p>`;
  detail.showModal();
  detail.scrollTop = 0;
}

async function fullscreen() {
  if (document.fullscreenElement) await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
}
main.addEventListener("click", event => {
  const link = event.target.closest("[data-run]");
  if (link) openTour(benchmark[Number(link.dataset.run)]);
});
document.querySelector("#close").onclick = () => detail.close();
document.querySelector("#expand").onclick = fullscreen;
prev.onclick = () => navigate(active-1);
next.onclick = () => navigate(active+1);
window.addEventListener("hashchange",readHash);
window.addEventListener("keydown", event => {
  if (detail.open || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key===" " && event.target.closest("button,a")) return;
  switch (event.key) {
    case "ArrowRight": case "PageDown": case " ": navigate(active+1); break;
    case "ArrowLeft": case "PageUp": navigate(active-1); break;
    case "Home": navigate(0); break;
    case "End": navigate(slides.length-1); break;
    case "f": case "F": fullscreen(); break;
    default: return;
  }
  event.preventDefault();
});
readHash();