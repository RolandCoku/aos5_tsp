import json
from pathlib import Path

import matplotlib.pyplot as plt


def main():
    results_path = Path("output/nine-results.json")
    results = json.loads(results_path.read_text(encoding="utf-8"))
    iterations = results["iterations"]
    if not iterations or len(iterations[-1]["components"]) != 1:
        raise ValueError("The results do not contain a final tour.")

    # Look up each city's position by its label.
    positions = {
        point["city"]: (point["x"], point["y"])
        for point in results["coordinates"]
    }

    final_step = iterations[-1]
    fig, ax = plt.subplots(figsize=(7, 4))

    # Draw each selected road between its two endpoints.
    for start, end in final_step["selected_roads"]:
        x1, y1 = positions[start]
        x2, y2 = positions[end]
        ax.plot([x1, x2], [y1, y2], color="tab:blue")

    x_positions, y_positions = zip(*positions.values())
    ax.scatter(x_positions, y_positions, color="tab:blue", zorder=3)
    for city, (x, y) in positions.items():
        ax.annotate(str(city), (x, y), xytext=(5, 5), textcoords="offset points")

    # Keep the same scale on both axes to preserve the map's proportions.
    ax.set_aspect("equal")
    ax.margins(x=0.06, y=0.14)
    ax.set_xlabel("x")
    ax.set_ylabel("y")
    ax.set_title(f"Nine-city final tour (cost {final_step['cost']:.2f})", pad=10)

    output_path = results_path.with_name("nine-final-tour.png")
    fig.savefig(output_path, dpi=180, bbox_inches="tight")
    plt.close(fig)
    print(f"Plot saved to {output_path}")


if __name__ == "__main__":
    main()
