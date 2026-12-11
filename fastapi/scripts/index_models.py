import asyncio
import sys

from _runner import run

if __name__ == "__main__":
    from app.providers.registry import REGISTRY

    requested = sys.argv[1:] or list(REGISTRY.keys())
    for key in requested:
        if key not in REGISTRY:
            print(f"[skip] unknown provider {key}")
            continue
        asyncio.run(run(key))
