"""Zero-token offline evolutionary and symbolic compiler (stdlib only)."""

from __future__ import annotations

import hashlib
import json
import math
import random
import time
from pathlib import Path
from typing import Any, Callable

SUPPORTED_TASKS = ("bin_packing", "cartpole", "feynman")
_BIN_CAPACITY = 100.0
_CARTPOLE_MAX_STEPS = 500
_CARTPOLE_THETA_LIMIT = 12.0 * 2.0 * math.pi / 360.0
_CARTPOLE_X_LIMIT = 2.4


def _round_coeff(val: float) -> float:
    r4 = round(val, 4)
    if abs(val - r4) < 1e-7:
        return 0.0 if r4 == 0.0 else r4
    r8 = round(val, 8)
    return 0.0 if r8 == 0.0 else r8


def _safe_improvement_pct(baseline: float, best: float, higher_is_better: bool) -> float:
    denom = abs(baseline) if abs(baseline) > 1e-12 else 1.0
    delta = (best - baseline) if higher_is_better else (baseline - best)
    return round((delta / denom) * 100.0, 4)


def _generate_weibull_batch(rng: random.Random, n_items: int) -> list[float]:
    items: list[float] = []
    for _ in range(n_items):
        raw = rng.weibullvariate(45.0, 3.0)
        val = round(min(_BIN_CAPACITY, max(1.0, raw)), 2)
        items.append(val)
    return items


def _l1_lower_bound(items: list[float]) -> int:
    return max(1, int(math.ceil(sum(items) / _BIN_CAPACITY - 1e-12)))


def _score_bin_eval(item: float, rem: float, w: list[float]) -> float:
    slack = rem - item
    ratio = item / max(rem, 1e-6)
    return (
        w[0] * slack
        + w[1] * (slack * slack)
        + w[2] * ratio
        + w[3] * math.sqrt(max(slack, 0.0))
        + w[4] * math.log1p(max(slack, 0.0))
        + w[5] * (item / _BIN_CAPACITY)
        + w[6] * (rem / _BIN_CAPACITY)
    )


def _pack_excess_pct(
    batches: list[list[float]],
    scorer: Callable[[float, float], float],
) -> float:
    total_excess = 0.0
    for items in batches:
        bins: list[float] = []
        for item in items:
            best_idx = -1
            best_score = -math.inf
            for idx, rem in enumerate(bins):
                if rem + 1e-9 >= item:
                    sc = scorer(item, rem)
                    if sc > best_score:
                        best_score = sc
                        best_idx = idx
            if best_idx < 0:
                bins.append(_BIN_CAPACITY - item)
            else:
                bins[best_idx] = max(0.0, bins[best_idx] - item)
        lb = _l1_lower_bound(items)
        total_excess += (len(bins) - lb) / lb * 100.0
    return total_excess / len(batches)


def _compile_bin_packing(generations: int, seed: int) -> dict[str, Any]:
    rng = random.Random(seed)
    train_rng = random.Random(seed + 100)
    eval_rng = random.Random(seed + 10000)
    train_batches = [_generate_weibull_batch(train_rng, 140) for _ in range(5)]
    eval_batches = [_generate_weibull_batch(eval_rng, 180) for _ in range(6)]

    # Naive Worst-Fit baseline under argmax selection (prefers largest remaining space).
    baseline_excess = _pack_excess_pct(eval_batches, lambda _item, rem: rem)

    pop_size = 18
    elite_n = 4
    n_weights = 7
    scales = [0.1, 0.002, 2.0, 0.5, 1.0, 1.0, 0.5]

    def rand_ind() -> list[float]:
        return [rng.uniform(-s, s) for s in scales]

    # Seed with diverse initial heuristics (including negative-slack family) plus random individuals.
    population: list[list[float]] = [
        [-1.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0],
        [-0.05, 0.0, 2.0, -0.5, -0.5, 0.0, 0.0],
        [0.0, -0.001, 1.5, -0.3, 0.0, 0.5, -0.2],
    ]
    while len(population) < pop_size:
        population.append(rand_ind())

    candidates_evaluated = 0
    best_w = list(population[0])
    best_train = math.inf

    for gen in range(generations):
        step = 1.0 / (1.0 + 0.08 * gen)
        scored: list[tuple[float, list[float]]] = []
        for ind in population:
            fit = _pack_excess_pct(
                train_batches,
                lambda item, rem, w=ind: _score_bin_eval(item, rem, w),
            )
            candidates_evaluated += 1
            scored.append((fit, ind))
        scored.sort(key=lambda pair: pair[0])
        if scored[0][0] < best_train:
            best_train = scored[0][0]
            best_w = list(scored[0][1])
        next_pop = [list(pair[1]) for pair in scored[:elite_n]]
        while len(next_pop) < pop_size:
            parent_a = scored[rng.randrange(min(6, len(scored)))][1]
            parent_b = scored[rng.randrange(min(8, len(scored)))][1]
            child: list[float] = []
            for idx in range(n_weights):
                val = parent_a[idx] if rng.random() < 0.5 else parent_b[idx]
                if rng.random() < 0.65:
                    val += rng.gauss(0.0, scales[idx] * 0.45 * step)
                child.append(val)
            next_pop.append(child)
        population = next_pop

    # Ensure exported rounded weights are evaluated directly.
    rw = [_round_coeff(v) for v in best_w]
    best_excess = _pack_excess_pct(
        eval_batches,
        lambda item, rem, w=rw: _score_bin_eval(item, rem, w),
    )

    policy_code = "\n".join(
        [
            '"""Compiled offline bin-packing scoring policy (zero tokens)."""',
            "",
            "import math",
            "import random",
            "",
            f"CAPACITY = {_BIN_CAPACITY!r}",
            f"WEIGHTS = ({rw[0]!r}, {rw[1]!r}, {rw[2]!r}, {rw[3]!r}, {rw[4]!r}, {rw[5]!r}, {rw[6]!r})",
            "",
            "",
            "def score_bin(item: float, bin_rem: float) -> float:",
            "    if bin_rem + 1e-9 < item:",
            "        return -1e9",
            "    slack = max(bin_rem - item, 0.0)",
            "    ratio = item / max(bin_rem, 1e-6)",
            "    w = WEIGHTS",
            "    return (",
            "        w[0] * slack",
            "        + w[1] * (slack * slack)",
            "        + w[2] * ratio",
            "        + w[3] * math.sqrt(slack)",
            "        + w[4] * math.log1p(slack)",
            "        + w[5] * (item / CAPACITY)",
            "        + w[6] * (bin_rem / CAPACITY)",
            "    )",
            "",
            "",
            "def predict(x):",
            "    if isinstance(x, dict):",
            '        return score_bin(float(x["item"]), float(x["bin_rem"]))',
            "    return score_bin(float(x[0]), float(x[1]))",
            "",
            "",
            "def evaluate_smoke(seed: int) -> dict:",
            "    rng = random.Random(int(seed))",
            "    items = [round(min(CAPACITY, max(1.0, rng.weibullvariate(45.0, 3.0))), 2) for _ in range(80)]",
            "    bins = []",
            "    for item in items:",
            "        best_i = max((i for i, r in enumerate(bins) if r + 1e-9 >= item), key=lambda i: score_bin(item, bins[i]), default=-1)",
            "        if best_i < 0:",
            "            bins.append(CAPACITY - item)",
            "        else:",
            "            bins[best_i] = max(0.0, bins[best_i] - item)",
            "    lb = max(1, int(math.ceil(sum(items) / CAPACITY - 1e-12)))",
            "    excess = round((len(bins) - lb) / lb * 100.0, 4)",
            '    return {"seed": int(seed), "bins_used": len(bins), "l1_lower_bound": lb, "excess_pct": excess}',
            "",
        ]
    )

    return {
        "policy_code": policy_code,
        "candidates_evaluated": candidates_evaluated,
        "baseline_fitness": round(baseline_excess, 4),
        "best_fitness": round(best_excess, 4),
        "fitness_metric": "excess_bins_pct",
        "higher_is_better": False,
    }


def _cartpole_rollout(
    init_state: tuple[float, float, float, float],
    action_fn: Callable[[float, float, float, float], int],
    max_steps: int = _CARTPOLE_MAX_STEPS,
) -> tuple[int, float]:
    x, x_dot, theta, theta_dot = init_state
    gravity = 9.8
    masspole = 0.1
    total_mass = 1.1
    inv_total_mass = 1.0 / total_mass
    length = 0.5
    polemass_length = 0.05
    force_mag = 10.0
    tau = 0.02
    x_lim = _CARTPOLE_X_LIMIT
    th_lim = _CARTPOLE_THETA_LIMIT
    err_sum = 0.0

    for step in range(max_steps):
        if x < -x_lim or x > x_lim or theta < -th_lim or theta > th_lim:
            return step, err_sum / max(step, 1)
        action = action_fn(x, x_dot, theta, theta_dot)
        force = force_mag if action == 1 else -force_mag
        costheta = math.cos(theta)
        sintheta = math.sin(theta)
        temp = (force + polemass_length * theta_dot * theta_dot * sintheta) * inv_total_mass
        thetaacc = (gravity * sintheta - costheta * temp) / (
            length * (4.0 / 3.0 - masspole * costheta * costheta * inv_total_mass)
        )
        xacc = temp - polemass_length * thetaacc * costheta * inv_total_mass
        x += tau * x_dot
        x_dot += tau * xacc
        theta += tau * theta_dot
        theta_dot += tau * thetaacc
        err_sum += x * x + theta * theta
    return max_steps, err_sum / max_steps


def _cartpole_init_state(seed: int) -> tuple[float, float, float, float]:
    rng = random.Random(seed)
    return (
        rng.uniform(-0.05, 0.05),
        rng.uniform(-0.05, 0.05),
        rng.uniform(-0.05, 0.05),
        rng.uniform(-0.05, 0.05),
    )


def _eval_cartpole(
    inits: list[tuple[float, float, float, float]],
    w: list[float],
) -> tuple[float, float]:
    total_steps = 0
    total_err = 0.0
    w0, w1, w2, w3, w4 = w[0], w[1], w[2], w[3], w[4]

    def policy(x: float, x_dot: float, theta: float, theta_dot: float) -> int:
        score = w0 * x + w1 * x_dot + w2 * theta + w3 * theta_dot + w4 * theta * abs(theta)
        return 1 if score > 0.0 else 0

    for init in inits:
        steps, err = _cartpole_rollout(init, policy)
        total_steps += steps
        total_err += err
    n = len(inits)
    return total_steps / n, total_err / n


def _compile_cartpole(generations: int, seed: int) -> dict[str, Any]:
    rng = random.Random(seed)
    train_inits = [_cartpole_init_state(seed + 100 + i) for i in range(4)]
    eval_inits = [_cartpole_init_state(seed + 10000 + i) for i in range(10)]

    baseline_steps = (
        sum(
            _cartpole_rollout(init, lambda _x, _xd, th, _thd: 1 if th > 0.0 else 0)[0]
            for init in eval_inits
        )
        / len(eval_inits)
    )

    pop_size = 16
    elite_n = 4
    n_weights = 5
    population = [[rng.uniform(-2.0, 2.0) for _ in range(n_weights)] for _ in range(pop_size)]

    candidates_evaluated = 0
    best_w = list(population[0])
    best_key = (-1.0, -math.inf)

    for gen in range(generations):
        step = 1.0 / (1.0 + 0.05 * gen)
        scored: list[tuple[tuple[float, float], list[float]]] = []
        for ind in population:
            mean_steps, mean_err = _eval_cartpole(train_inits, ind)
            candidates_evaluated += 1
            key = (mean_steps, -mean_err)
            scored.append((key, ind))
        scored.sort(key=lambda pair: pair[0], reverse=True)
        if scored[0][0] > best_key:
            best_key = scored[0][0]
            best_w = list(scored[0][1])
        next_pop = [list(pair[1]) for pair in scored[:elite_n]]
        while len(next_pop) < pop_size:
            parent_a = scored[rng.randrange(min(6, len(scored)))][1]
            parent_b = scored[rng.randrange(min(8, len(scored)))][1]
            child = [
                (parent_a[i] if rng.random() < 0.5 else parent_b[i])
                + (rng.gauss(0.0, 1.2 * step) if rng.random() < 0.75 else 0.0)
                for i in range(n_weights)
            ]
            next_pop.append(child)
        population = next_pop

    rw = [_round_coeff(v) for v in best_w]
    best_steps, _ = _eval_cartpole(eval_inits, rw)

    policy_code = "\n".join(
        [
            '"""Compiled offline CartPole symbolic feedback policy (zero tokens)."""',
            "",
            "import math",
            "import random",
            "",
            f"MAX_STEPS = {_CARTPOLE_MAX_STEPS}",
            f"WEIGHTS = ({rw[0]!r}, {rw[1]!r}, {rw[2]!r}, {rw[3]!r}, {rw[4]!r})",
            "THETA_LIMIT = 12.0 * 2.0 * math.pi / 360.0",
            "X_LIMIT = 2.4",
            "",
            "",
            "def predict(obs) -> int:",
            "    x, x_dot, theta, theta_dot = float(obs[0]), float(obs[1]), float(obs[2]), float(obs[3])",
            "    w = WEIGHTS",
            "    score = w[0] * x + w[1] * x_dot + w[2] * theta + w[3] * theta_dot + w[4] * theta * abs(theta)",
            "    return 1 if score > 0.0 else 0",
            "",
            "",
            "def evaluate_smoke(seed: int) -> dict:",
            "    rng = random.Random(int(seed))",
            "    x, x_dot, theta, theta_dot = (rng.uniform(-0.05, 0.05) for _ in range(4))",
            "    steps = 0",
            "    while steps < MAX_STEPS:",
            "        if abs(x) > X_LIMIT or abs(theta) > THETA_LIMIT:",
            "            break",
            "        force = 10.0 if predict((x, x_dot, theta, theta_dot)) == 1 else -10.0",
            "        ct, st = math.cos(theta), math.sin(theta)",
            "        tmp = (force + 0.05 * theta_dot * theta_dot * st) / 1.1",
            "        th_acc = (9.8 * st - ct * tmp) / (0.5 * (4.0 / 3.0 - 0.1 * ct * ct / 1.1))",
            "        x_acc = tmp - 0.05 * th_acc * ct / 1.1",
            "        x += 0.02 * x_dot",
            "        x_dot += 0.02 * x_acc",
            "        theta += 0.02 * theta_dot",
            "        theta_dot += 0.02 * th_acc",
            "        steps += 1",
            '    return {"seed": int(seed), "steps": steps, "balanced": steps == MAX_STEPS}',
            "",
        ]
    )

    return {
        "policy_code": policy_code,
        "candidates_evaluated": candidates_evaluated,
        "baseline_fitness": round(baseline_steps, 4),
        "best_fitness": round(best_steps, 4),
        "fitness_metric": "mean_survived_steps",
        "higher_is_better": True,
    }


_FEYNMAN_BASIS: list[tuple[str, Callable[[float, float, float], float]]] = [
    ("1.0", lambda x0, x1, x2: 1.0),
    ("x0", lambda x0, x1, x2: x0),
    ("x1", lambda x0, x1, x2: x1),
    ("x2", lambda x0, x1, x2: x2),
    ("x0 * x1", lambda x0, x1, x2: x0 * x1),
    ("x0 * x2", lambda x0, x1, x2: x0 * x2),
    ("x1 * x2", lambda x0, x1, x2: x1 * x2),
    ("x0 * x0", lambda x0, x1, x2: x0 * x0),
    ("x1 * x1", lambda x0, x1, x2: x1 * x1),
    ("x2 * x2", lambda x0, x1, x2: x2 * x2),
    ("x0 * x1 * x1", lambda x0, x1, x2: x0 * x1 * x1),
    ("x0 * x2 * x2", lambda x0, x1, x2: x0 * x2 * x2),
]


def _feynman_target(x0: float, x1: float, x2: float) -> float:
    return 0.5 * x0 * (x1 * x1) + 9.81 * x0 * x2


def _generate_feynman_data(rng: random.Random, n: int) -> tuple[list[tuple[float, float, float]], list[float]]:
    xs: list[tuple[float, float, float]] = []
    ys: list[float] = []
    for _ in range(n):
        m = rng.uniform(0.5, 10.0)
        v = rng.uniform(-12.0, 12.0)
        h = rng.uniform(0.0, 20.0)
        xs.append((m, v, h))
        ys.append(_feynman_target(m, v, h))
    return xs, ys


def _solve_linear_system(mat: list[list[float]], rhs: list[float]) -> list[float] | None:
    n = len(rhs)
    aug = [row[:] + [rhs[i]] for i, row in enumerate(mat)]
    for col in range(n):
        pivot_row = max(range(col, n), key=lambda r: abs(aug[r][col]))
        pivot = aug[pivot_row][col]
        if abs(pivot) < 1e-12:
            return None
        if pivot_row != col:
            aug[col], aug[pivot_row] = aug[pivot_row], aug[col]
        inv_p = 1.0 / aug[col][col]
        for j in range(col, n + 1):
            aug[col][j] *= inv_p
        for r in range(n):
            if r == col:
                continue
            factor = aug[r][col]
            if factor != 0.0:
                for j in range(col, n + 1):
                    aug[r][j] -= factor * aug[col][j]
    return [aug[i][n] for i in range(n)]


def _fit_basis_subset(
    features: list[list[float]],
    ys: list[float],
    indices: list[int],
) -> tuple[list[float], float] | None:
    k = len(indices)
    if k == 0:
        return None
    n = len(ys)
    xtx = [[0.0] * k for _ in range(k)]
    xty = [0.0] * k
    for row_idx in range(n):
        row = features[row_idx]
        y = ys[row_idx]
        for i in range(k):
            fi = row[indices[i]]
            xty[i] += fi * y
            for j in range(i, k):
                xtx[i][j] += fi * row[indices[j]]
    for i in range(k):
        xtx[i][i] += 1e-10
        for j in range(i):
            xtx[i][j] = xtx[j][i]
    coeffs = _solve_linear_system(xtx, xty)
    if coeffs is None:
        return None
    mse = 0.0
    for row_idx in range(n):
        row = features[row_idx]
        pred = sum(coeffs[i] * row[indices[i]] for i in range(k))
        diff = pred - ys[row_idx]
        mse += diff * diff
    return coeffs, mse / n


def _compile_feynman(generations: int, seed: int) -> dict[str, Any]:
    rng = random.Random(seed)
    train_x, train_y = _generate_feynman_data(random.Random(seed + 100), 80)
    eval_x, eval_y = _generate_feynman_data(random.Random(seed + 10000), 40)

    train_feats = [[fn(x0, x1, x2) for _name, fn in _FEYNMAN_BASIS] for x0, x1, x2 in train_x]
    eval_feats = [[fn(x0, x1, x2) for _name, fn in _FEYNMAN_BASIS] for x0, x1, x2 in eval_x]
    n_terms = len(_FEYNMAN_BASIS)

    mean_y = sum(train_y) / len(train_y)
    baseline_mse = sum((y - mean_y) ** 2 for y in eval_y) / len(eval_y)
    sparsity_penalty = max(1e-3, baseline_mse * 1e-5)

    pop_size = 18
    elite_n = 4
    cache: dict[tuple[int, ...], tuple[float, list[float], float]] = {}

    def rand_mask() -> list[int]:
        mask = [1 if rng.random() < 0.25 else 0 for _ in range(n_terms)]
        if not any(mask):
            mask[rng.randrange(n_terms)] = 1
        return mask

    population = [rand_mask() for _ in range(pop_size)]
    population[0] = [1] * n_terms

    candidates_evaluated = 0
    best_obj = math.inf
    best_indices: list[int] = [0]
    best_coeffs: list[float] = [mean_y]

    for _gen in range(generations):
        scored: list[tuple[float, list[int]]] = []
        for mask in population:
            key = tuple(i for i, bit in enumerate(mask) if bit)
            if not key:
                continue
            cached = cache.get(key)
            if cached is None:
                fit = _fit_basis_subset(train_feats, train_y, list(key))
                candidates_evaluated += 1
                if fit is None:
                    continue
                coeffs, mse = fit
                obj = mse + sparsity_penalty * len(key)
                cached = (obj, coeffs, mse)
                cache[key] = cached
            obj, coeffs, _mse = cached
            scored.append((obj, mask))
            if obj < best_obj:
                best_obj = obj
                best_indices = list(key)
                best_coeffs = list(coeffs)
        scored.sort(key=lambda pair: pair[0])
        if not scored:
            population = [rand_mask() for _ in range(pop_size)]
            continue
        next_pop = [list(pair[1]) for pair in scored[:elite_n]]
        # Also inject single-term pruned variants of the best mask for crisp discovery.
        if sum(scored[0][1]) > 1:
            pruned = list(scored[0][1])
            active = [i for i, bit in enumerate(pruned) if bit]
            pruned[rng.choice(active)] = 0
            next_pop.append(pruned)
        while len(next_pop) < pop_size:
            pa = scored[rng.randrange(min(5, len(scored)))][1]
            pb = scored[rng.randrange(min(8, len(scored)))][1]
            child = [pa[i] if rng.random() < 0.5 else pb[i] for i in range(n_terms)]
            n_flips = 1 if rng.random() < 0.7 else 2
            for _ in range(n_flips):
                idx = rng.randrange(n_terms)
                child[idx] = 1 - child[idx]
            if not any(child):
                child[rng.randrange(n_terms)] = 1
            next_pop.append(child)
        population = next_pop

    # Prune negligible terms and re-fit cleanly on remaining active terms.
    pruned_idx = [idx for idx, c in zip(best_indices, best_coeffs) if abs(c) >= 1e-5]
    if pruned_idx:
        refit = _fit_basis_subset(train_feats, train_y, pruned_idx)
        if refit is not None:
            best_indices = pruned_idx
            best_coeffs = refit[0]

    rounded_terms: list[tuple[str, float]] = []
    rounded_indices: list[int] = []
    rounded_coeffs: list[float] = []
    for idx, c in zip(best_indices, best_coeffs):
        rc = _round_coeff(c)
        if rc != 0.0:
            rounded_indices.append(idx)
            rounded_coeffs.append(rc)
            expr_name = _FEYNMAN_BASIS[idx][0]
            rounded_terms.append((expr_name, rc))

    if not rounded_terms:
        rounded_terms = [("1.0", _round_coeff(mean_y))]
        rounded_indices = [0]
        rounded_coeffs = [_round_coeff(mean_y)]

    parts: list[str] = []
    for name, rc in rounded_terms:
        if name == "1.0":
            parts.append(f"{rc!r}")
        else:
            parts.append(f"{rc!r} * {name}")
    formula_expr = " + ".join(parts)

    best_mse = 0.0
    for row_idx, y in enumerate(eval_y):
        row = eval_feats[row_idx]
        pred = sum(rc * row[idx] for idx, rc in zip(rounded_indices, rounded_coeffs))
        diff = pred - y
        best_mse += diff * diff
    best_mse /= len(eval_y)

    policy_code = "\n".join(
        [
            '"""Compiled offline Feynman symbolic regression policy (zero tokens)."""',
            "",
            "import random",
            "",
            f'FORMULA = "{formula_expr}"',
            "",
            "",
            "def predict(x) -> float:",
            "    x0, x1, x2 = float(x[0]), float(x[1]), float(x[2])",
            f"    return float({formula_expr})",
            "",
            "",
            "def evaluate_smoke(seed: int) -> dict:",
            "    rng = random.Random(int(seed))",
            "    preds = []",
            "    for _ in range(5):",
            "        sample = (rng.uniform(0.5, 10.0), rng.uniform(-12.0, 12.0), rng.uniform(0.0, 20.0))",
            "        preds.append(round(predict(sample), 4))",
            "    mean_pred = round(sum(preds) / len(preds), 4)",
            '    return {"seed": int(seed), "samples": len(preds), "mean_pred": mean_pred, "predictions": preds}',
            "",
        ]
    )

    return {
        "policy_code": policy_code,
        "candidates_evaluated": candidates_evaluated,
        "baseline_fitness": round(baseline_mse, 6),
        "best_fitness": round(best_mse, 10),
        "fitness_metric": "mse",
        "higher_is_better": False,
    }


def compile_offline(
    task: str,
    *,
    out_dir: Path | str | None = None,
    generations: int = 40,
    seed: int = 42,
) -> dict[str, Any]:
    """Compile a pure-Python zero-token policy offline and verify it via zth.verify."""
    if task not in SUPPORTED_TASKS:
        raise ValueError(f"Unknown task {task!r}; expected one of {SUPPORTED_TASKS}")
    if isinstance(generations, bool) or not isinstance(generations, int) or generations < 1:
        raise ValueError(f"generations must be an integer >= 1, got {generations!r}")
    if isinstance(seed, bool) or not isinstance(seed, int):
        raise ValueError(f"seed must be an integer, got {seed!r}")

    target_dir = Path("zth_out") / task if out_dir is None else Path(out_dir)
    target_dir.mkdir(parents=True, exist_ok=True)

    t0 = time.perf_counter()
    if task == "bin_packing":
        result = _compile_bin_packing(generations, seed)
    elif task == "cartpole":
        result = _compile_cartpole(generations, seed)
    else:
        result = _compile_feynman(generations, seed)

    policy_path = target_dir / "policy.py"
    policy_code = result["policy_code"]
    policy_path.write_text(policy_code, encoding="utf-8")
    compile_wall_clock_sec = round(time.perf_counter() - t0, 6)

    policy_bytes = policy_path.read_bytes()
    policy_sha256 = hashlib.sha256(policy_bytes).hexdigest()
    policy_loc = len(policy_code.splitlines())

    from zth.verify import verify_artifact

    verify_result = verify_artifact(policy_path)

    baseline_fitness = result["baseline_fitness"]
    best_fitness = result["best_fitness"]
    higher_is_better = bool(result["higher_is_better"])
    improvement_pct = _safe_improvement_pct(baseline_fitness, best_fitness, higher_is_better)

    receipt: dict[str, Any] = {
        "schema": "zerotokenhub.compile_receipt.v1",
        "task": task,
        "generations": generations,
        "candidates_evaluated": int(result["candidates_evaluated"]),
        "compile_wall_clock_sec": compile_wall_clock_sec,
        "compile_cost_usd": 0.0,
        "compile_tokens": 0,
        "seed": seed,
        "baseline_fitness": baseline_fitness,
        "best_fitness": best_fitness,
        "fitness_metric": result["fitness_metric"],
        "higher_is_better": higher_is_better,
        "improvement_pct": improvement_pct,
        "policy_path": str(policy_path),
        "policy_sha256": policy_sha256,
        "policy_loc": policy_loc,
        "verify_result": verify_result,
    }

    receipt_path = target_dir / "compile_receipt.json"
    receipt_path.write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")

    if not verify_result.get("passed", False):
        violations = verify_result.get("violations", [])
        raise RuntimeError(f"Compiled policy failed verification for task {task!r}: {violations}")

    return receipt
