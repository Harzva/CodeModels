# L1 Pure-Code Artifact: Online Weibull(3,45) bin-packing gap-fit policy
import math
from typing import Dict, List

CAPACITY: float = 100.0
TIGHT_GAP: float = 1.0
DEAD_GAP_MAX: float = 18.0
TARGET_GAP: float = 45.0


def score_bin(item_size: float, bin_remaining: float) -> float:
    gap = bin_remaining - item_size
    if gap <= TIGHT_GAP:
        return 1000.0 - gap
    if gap < DEAD_GAP_MAX:
        return -1000.0 - gap
    return -abs(gap - TARGET_GAP)


def select_bin(item_size: float, bins_remaining: List[float]) -> int:
    best_idx = -1
    best_score = -1e300
    for idx, rem in enumerate(bins_remaining):
        if rem >= item_size:
            sc = score_bin(item_size, rem)
            if sc > best_score:
                best_score = sc
                best_idx = idx
    return best_idx


def _lcg_next(state: int) -> tuple:
    state = (state * 1664525 + 1013904223) & 0xFFFFFFFF
    return state, ((state >> 8) + 0.5) / 16777216.0


def evaluate_smoke(seed: int = 0) -> Dict[str, float]:
    s = (seed * 747796405 + 2891336453) & 0xFFFFFFFF
    bins: List[float] = []
    total = 0.0
    valid = 1.0
    for _ in range(100):
        s, u = _lcg_next(s)
        item = min(CAPACITY, max(1.0, round(45.0 * ((-math.log(u)) ** (1.0 / 3.0)), 2)))
        total += item
        idx = select_bin(item, bins)
        if idx >= 0:
            bins[idx] -= item
            valid = valid if bins[idx] >= -1e-9 else 0.0
        else:
            bins.append(CAPACITY - item)
    lb = total / CAPACITY
    excess = (len(bins) - lb) / lb * 100.0 if lb > 0.0 else 0.0
    return {"bins_used": float(len(bins)), "lower_bound": lb, "excess_bins_pct": excess, "valid": valid}
