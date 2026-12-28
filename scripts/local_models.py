# Lists small open-weight models. src/lib/local.ts follows the same rules in the browser.
import re
import requests

host = "https://" + "openrouter.ai"
endpoint = "/api/v1/models"
models = requests.get(host + endpoint).json().get("data", [])

results = []
for m in models:
    # 1. Keep only verified open-weights models
    if not m.get("is_open_weight"):
        continue

    # 2. Extract parameter count (e.g., 0.5B, 7B, 27B, 30B) from the ID or name
    match = re.search(r'(?:^|[-_/\s])(\d+(?:\.\d+)?)[bB](?:$|[-_/\s:])', m["id"])
    if not match:
        continue

    params = float(match.group(1))
    if 0.5 <= params <= 7.0:
        results.append({
            "id": m["id"],
            "name": m["name"],
            "params_b": params,
            "context": m.get("context_length"),
            "benchmarks": m.get("benchmarks", {}),
        })

# Sort by parameter size (or swap key to rank by specific benchmark scores)
for item in sorted(results, key=lambda x: x["params_b"], reverse=True):
    print(f"{item['params_b']:>4}B | {item['id']} | Benchmarks: {item['benchmarks']}")
