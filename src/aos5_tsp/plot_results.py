import json
from argparse import ArgumentParser
from pathlib import Path

import matplotlib.pyplot as plt


def draw_iteration(ax, positions, snapshot, title):
    # Give each connected component its own color.
    palette = plt.get_cmap("tab20")
    colors = {
        city: palette(2 * (index % 10))
        for index, component in enumerate(snapshot["components"])
        for city in component
    }

    # Draw each selected road between its two endpoints.
    for start, end in snapshot["selected_roads"]:
        x1, y1 = positions[start]
        x2, y2 = positions[end]
        ax.plot([x1, x2], [y1, y2], color=colors[start], linewidth=1.5)

    x_positions, y_positions = zip(*positions.values())
    ax.scatter(
        x_positions, y_positions, c=[colors[city] for city in positions],
        s=20, zorder=3,
    )
    if len(positions) <= 20:
        for city, (x, y) in positions.items():
            ax.annotate(str(city), (x, y), xytext=(4, 4), textcoords="offset points")

    component_count = len(snapshot["components"])
    description = "1 tour" if component_count == 1 else f"{component_count} subtours"
    ax.set_title(f"{title}\nCost {snapshot['cost']:.2f} · {description}", pad=9)
    ax.set_aspect("equal", adjustable="box")
    ax.margins(x=0.08, y=0.10)
    ax.set_xlabel("x")
    ax.spines[["top", "right"]].set_visible(False)


def main():
    parser = ArgumentParser(description="Plot selected TSP iterations from a JSON file.")
    parser.add_argument(
        "results",
        type=Path,
        nargs="?",
        default=Path("output/nine-results.json"),
        help="Path to a JSON file written by degree_model.py",
    )
    results_path = parser.parse_args().results
    results = json.loads(results_path.read_text(encoding="utf-8"))
    iterations = results["iterations"]
    if not iterations or len(iterations[-1]["components"]) != 1:
        parser.error("the JSON file must contain a final tour")

    positions = {
        point["city"]: (point["x"], point["y"])
        for point in results["coordinates"]
    }
    if not positions:
        parser.error("the JSON file has no city coordinates to plot")

    instance = results["instance"]
    display_name = "Nine-city" if instance == "nine" else instance
    final_step = iterations[-1]
    fig, ax = plt.subplots(figsize=(7, 5), layout="constrained")
    draw_iteration(ax, positions, final_step, f"{display_name} final tour")
    ax.set_ylabel("y")
    tour_path = results_path.with_name(f"{instance}-final-tour.png")
    fig.savefig(tour_path, dpi=220)
    plt.close(fig)
    print(f"Plot saved to {tour_path}")

    if len(iterations) == 1:
        return

    stages = [("First solve", iterations[0])]
    if len(iterations) >= 3:
        # Pick a solve between the first and the final solve.
        stages.append(("Middle solve", iterations[len(iterations) // 2]))
    stages.append(("Final solve", final_step))

    fig, axes = plt.subplots(
        1, len(stages), figsize=(4.5 * len(stages), 4.4),
        sharex=True, sharey=True, layout="constrained",
    )
    fig.suptitle(f"{display_name} · Subtour elimination")
    for ax, (stage, snapshot) in zip(axes, stages):
        title = f"{stage} (iteration {snapshot['iteration']})"
        draw_iteration(ax, positions, snapshot, title)
    axes[0].set_ylabel("y")

    stages_path = results_path.with_name(f"{instance}-iterations.png")
    fig.savefig(stages_path, dpi=220)
    plt.close(fig)
    print(f"Plot saved to {stages_path}")


if __name__ == "__main__":
    main()
