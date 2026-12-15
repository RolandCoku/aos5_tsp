import json
from argparse import ArgumentParser
from pathlib import Path

from instances import (
    NINE_CITY_COORDINATES,
    nine_city_instance,
    random_euclidian_instance,
    six_city_instance,
    tsplib_instance,
)
from solver import solve_tsp

parser = ArgumentParser(description="Solve a TSP instance.")
parser.add_argument(
    "instance",
    choices=["six", "nine", "random", "eil51", "berlin52"],
    nargs="?",
    default="six",
)
parser.add_argument(
    "--size", type=int, default=20, help="Number of cities for a random instance"
)
parser.add_argument("--seed", type=int, default=43, help="Seed for a random instance")
args = parser.parse_args()

# Load the roads, costs, and available city positions for the chosen instance.
instance_name = args.instance
positions = {}
if args.instance == "random":
    cities, roads, costs, positions = random_euclidian_instance(args.size, args.seed)
    instance_name = f"random-{args.size}-seed-{args.seed}"
elif args.instance == "nine":
    cities, roads, costs = nine_city_instance()
    positions = NINE_CITY_COORDINATES
elif args.instance in ("eil51", "berlin52"):
    # Find the data folder relative to this script.
    data_dir = Path(__file__).resolve().parents[2] / "data"
    cities, roads, costs, positions = tsplib_instance(data_dir / f"{args.instance}.tsp")
else:
    cities, roads, costs = six_city_instance()

# Solve the chosen instance and collect its iteration history and runtime.
iterations, elapsed_seconds = solve_tsp(cities, roads, costs)

for snapshot in iterations:
    print("Cost:", snapshot["cost"])
    print(snapshot["components"])

# Count the cuts and turn the city positions into records for the JSON file.
total_secs = sum(len(snapshot["secs_added"]) for snapshot in iterations)
coordinates = [{"city": city, "x": x, "y": y} for city, (x, y) in positions.items()]

print(f"Iterations: {len(iterations)}")
print(f"SECs added: {total_secs}")
print(f"Runtime: {elapsed_seconds:.4f} seconds")

results = {
    "instance": instance_name,
    "cities": cities,
    "coordinates": coordinates,
    "runtime_seconds": elapsed_seconds,
    "iteration_count": len(iterations),
    "sec_count": total_secs,
    "iterations": iterations,
}
if args.instance == "random":
    results["seed"] = args.seed

# Include the size and seed in random result filenames.
output_dir = Path("output")
output_dir.mkdir(exist_ok=True)
output_path = output_dir / f"{instance_name}-results.json"

# Convert the results to readable JSON and write them to disk.
output_path.write_text(json.dumps(results, indent=2), encoding="utf-8")

print(f"Results saved to {output_path}")
