# L1 Pure-Code Artifact: CartPole-v1 closed-form DARE-LQR policy
import math
from typing import Dict

W_X: float = 0.0391
W_X_DOT: float = 0.0851
W_THETA: float = 1.0
W_THETA_DOT: float = 0.2565


def act(x: float, x_dot: float, theta: float, theta_dot: float) -> int:
    u = W_X * x + W_X_DOT * x_dot + W_THETA * theta + W_THETA_DOT * theta_dot
    return 1 if u > 0.0 else 0


def _lcg_uniform(state: int, lo: float, hi: float) -> tuple:
    state = (state * 1664525 + 1013904223) & 0xFFFFFFFF
    u = ((state >> 8) + 0.5) / 16777216.0
    return state, lo + (hi - lo) * u


def evaluate_smoke(seed: int = 0) -> Dict[str, float]:
    s = (seed * 747796405 + 2891336453) & 0xFFFFFFFF
    s, x = _lcg_uniform(s, -0.05, 0.05)
    s, x_dot = _lcg_uniform(s, -0.05, 0.05)
    s, theta = _lcg_uniform(s, -0.05, 0.05)
    s, theta_dot = _lcg_uniform(s, -0.05, 0.05)
    theta_limit = 12.0 * 2.0 * math.pi / 360.0
    steps = 0
    for _ in range(500):
        force = 10.0 if act(x, x_dot, theta, theta_dot) == 1 else -10.0
        costheta = math.cos(theta)
        sintheta = math.sin(theta)
        temp = (force + 0.05 * theta_dot * theta_dot * sintheta) / 1.1
        thetaacc = (9.8 * sintheta - costheta * temp) / (
            0.5 * (4.0 / 3.0 - 0.1 * costheta * costheta / 1.1)
        )
        xacc = temp - 0.05 * thetaacc * costheta / 1.1
        x += 0.02 * x_dot
        x_dot += 0.02 * xacc
        theta += 0.02 * theta_dot
        theta_dot += 0.02 * thetaacc
        steps += 1
        if abs(x) > 2.4 or abs(theta) > theta_limit:
            break
    return {
        "steps": float(steps),
        "solved": 1.0 if steps == 500 else 0.0,
        "final_abs_theta": abs(theta),
    }
