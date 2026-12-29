# L1 Pure-Code Artifact: Feynman Eq. I.29.16 symbolic law
import math
from typing import Dict


def predict(x1: float, x2: float, theta1: float, theta2: float) -> float:
    return math.sqrt(max(0.0, x1 * x1 + x2 * x2 + 2.0 * x1 * x2 * math.cos(theta1 - theta2)))


def _lcg_next(state: int) -> tuple:
    state = (state * 1664525 + 1013904223) & 0xFFFFFFFF
    return state, ((state >> 8) + 0.5) / 16777216.0


def evaluate_smoke(seed: int = 0) -> Dict[str, float]:
    s = (seed * 747796405 + 2891336453) & 0xFFFFFFFF
    n = 64
    targets = []
    sq_err = 0.0
    max_err = 0.0
    for _ in range(n):
        s, u1 = _lcg_next(s)
        s, u2 = _lcg_next(s)
        s, u3 = _lcg_next(s)
        s, u4 = _lcg_next(s)
        x1 = 1.0 + 4.0 * u1
        x2 = 1.0 + 4.0 * u2
        t1 = 2.0 * math.pi * u3
        t2 = 2.0 * math.pi * u4
        dx = x1 * math.cos(t1) + x2 * math.cos(t2)
        dy = x1 * math.sin(t1) + x2 * math.sin(t2)
        ref = math.hypot(dx, dy)
        err = abs(predict(x1, x2, t1, t2) - ref)
        targets.append(ref)
        sq_err += err * err
        if err > max_err:
            max_err = err
    mean_y = sum(targets) / float(n)
    ss_tot = sum((y - mean_y) * (y - mean_y) for y in targets)
    mse = sq_err / float(n)
    r2 = 1.0 - (sq_err / ss_tot) if ss_tot > 0.0 else 1.0
    return {"mse": mse, "r2": r2, "max_abs_err": max_err}
