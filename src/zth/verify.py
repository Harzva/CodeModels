from __future__ import annotations

import ast
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import sys
import tempfile
from typing import Any

MAX_FILE_BYTES = 65536
MAX_CLOSURE_BYTES = 65536
MAX_IF_DEPTH = 8
MAX_FLOAT_LITERAL_SEQ = 512
MAX_BYTES_LITERAL = 4096
MAX_BASE64_STRING = 16384
MIN_BASE64_CHUNK = 256

AIRGAP_ERROR_PREFIX = "ZeroTokenHub air-gap violation"
SANDBOX_PROFILES: tuple[str, ...] = (
    '(version 1)(allow default)(deny network*)(deny file-write* (subpath "/"))(deny process-fork)',
    "(version 1)(allow default)(deny network*)",
)
RESULT_MARKER = "__ZTH_RESULT__:"

FORBIDDEN_MODULES: frozenset[str] = frozenset(
    {
        "torch",
        "onnxruntime",
        "mlx",
        "tensorflow",
        "jax",
        "flax",
        "transformers",
        "xgboost",
        "lightgbm",
        "catboost",
        "sklearn",
        "scipy",
        "numpy",
        "openai",
        "anthropic",
        "google",
        "litellm",
        "httpx",
        "requests",
        "aiohttp",
        "urllib",
        "http",
        "socket",
        "ssl",
        "ctypes",
        "cffi",
        "subprocess",
        "multiprocessing",
        "pty",
        "importlib",
        "runpy",
        "pickle",
        "marshal",
        "shelve",
        "dill",
        "cloudpickle",
        "joblib",
        "ftplib",
        "smtplib",
        "poplib",
        "imaplib",
        "xmlrpc",
        "webbrowser",
        "socketserver",
        "zipimport",
        "pkgutil",
        "signal",
        "mmap",
        # Private C-extension & OS/reflection/archive escape modules
        "_socket",
        "_ctypes",
        "_ssl",
        "_imp",
        "_posixsubprocess",
        "_scproxy",
        "_multiprocessing",
        "_signal",
        "_frozen_importlib",
        "_frozen_importlib_external",
        "_io",
        "posix",
        "nt",
        "gc",
        "code",
        "codeop",
        "termios",
        "fcntl",
        "resource",
        "tarfile",
        "zipfile",
        "uuid",
        "platform",
        "pathlib",
        "shutil",
        "tempfile",
        "inspect",
    }
)

FORBIDDEN_CALL_NAMES: frozenset[str] = frozenset(
    {
        "eval",
        "exec",
        "compile",
        "__import__",
        "import_module",
        "reload",
        "globals",
        "locals",
        "vars",
        "builtins.eval",
        "builtins.exec",
        "builtins.compile",
        "builtins.__import__",
        "builtins.globals",
        "builtins.locals",
        "builtins.vars",
        "codecs.open",
        "io.FileIO",
        "_io.FileIO",
        "_io.open",
    }
)

FORBIDDEN_OPEN_TARGETS: frozenset[str] = frozenset(
    {
        "open",
        "builtins.open",
        "io.open",
        "_io.open",
        "codecs.open",
        "io.FileIO",
        "_io.FileIO",
    }
)

FORBIDDEN_ALIAS_SOURCES: frozenset[str] = (
    FORBIDDEN_CALL_NAMES
    | FORBIDDEN_OPEN_TARGETS
    | frozenset({"getattr", "setattr", "delattr", "builtins.getattr", "builtins.setattr", "builtins.delattr"})
)

FORBIDDEN_REFLECTION_NAMES: frozenset[str] = frozenset(
    {
        "__builtins__",
        "_real_import",
        "_real_open",
        "_real_os_open",
        "_real_compile",
        "_real_exec",
    }
)

FORBIDDEN_OS_FUNCS: frozenset[str] = frozenset(
    {
        "system",
        "popen",
        "fork",
        "forkpty",
        "posix_spawn",
        "posix_spawnp",
        "kill",
        "killpg",
        "open",
        "_exit",
        "remove",
        "unlink",
        "rename",
        "replace",
        "rmdir",
        "mkdir",
        "makedirs",
        "chmod",
        "chown",
        "symlink",
        "link",
        "truncate",
        "utime",
        "chdir",
    }
)

FORBIDDEN_GETATTR_TARGETS: frozenset[str] = frozenset(
    {
        "builtins",
        "__builtins__",
        "os",
        "posix",
        "sys",
        "socket",
        "subprocess",
        "importlib",
        "ctypes",
        "io",
        "_io",
        "codecs",
        "inspect",
        "random",
    }
)

FORBIDDEN_ATTR_NAMES: frozenset[str] = frozenset(
    {
        "__builtins__",
        "__globals__",
        "__subclasses__",
        "__mro__",
        "__bases__",
        "__import__",
        "__code__",
        "__closure__",
        "__loader__",
        "__spec__",
        "_real_import",
        "_real_open",
        "_real_os_open",
        "_real_compile",
        "_real_exec",
        "_os",
        "importlib",
        "subprocess",
        "popen",
        "system",
        "fork_exec",
        "load_module",
        "import_module",
        "reload",
        "FileIO",
    }
)

FORBIDDEN_WEIGHT_EXTS: tuple[str, ...] = (
    ".pt",
    ".pth",
    ".onnx",
    ".gguf",
    ".safetensors",
    ".npz",
    ".npy",
    ".pkl",
    ".pickle",
    ".joblib",
    ".bin",
    ".h5",
    ".hdf5",
    ".tflite",
    ".ckpt",
    ".pb",
)

_WEIGHT_EXT_RE = re.compile(
    r"(?<!\.)\.(?:pt|pth|onnx|gguf|safetensors|npz|npy|pkl|pickle|joblib|bin|h5|hdf5|tflite|ckpt|pb)(?=$|[\s'\"`/,;:?#)\]}])",
    re.IGNORECASE,
)

_BASE64_RE = re.compile(r"^[A-Za-z0-9+/=_-]+$")
_RSS_LINE_RE = re.compile(r"(?im)^\s*([0-9][0-9,]*)\s+maximum resident set size\s*$")
_SKIP_DIRS = frozenset({"__pycache__", ".git", ".pytest_cache"})

_BACKEND_CACHE: dict[str, tuple[str, list[str] | None]] = {}


def _violation(code: str, message: str, file: str, line: int = 0) -> dict[str, Any]:
    return {
        "code": code,
        "message": message,
        "file": file,
        "line": int(line) if line else 0,
    }


def _is_forbidden_os_func(name: str) -> bool:
    return name in FORBIDDEN_OS_FUNCS or name.startswith("exec") or name.startswith("spawn")


def _is_forbidden_module(name: str) -> bool:
    if not name:
        return False
    top = name.split(".", 1)[0]
    return top in FORBIDDEN_MODULES or name in FORBIDDEN_MODULES


def _is_float_literal(node: ast.AST) -> bool:
    if isinstance(node, ast.Constant):
        return isinstance(node.value, float)
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.UAdd, ast.USub)):
        return isinstance(node.operand, ast.Constant) and isinstance(node.operand.value, float)
    return False


def _is_within_root(candidate: Path, root: Path) -> bool:
    try:
        candidate.relative_to(root)
        return True
    except ValueError:
        return False


def _has_symlink_component(path: Path, root: Path) -> bool:
    if path.is_symlink():
        return True
    try:
        rel = path.relative_to(root)
    except ValueError:
        return True
    cur = root
    for part in rel.parts:
        cur = cur / part
        if cur.is_symlink():
            return True
    return False


def _rel_display(path: Path, root: Path) -> str:
    try:
        return path.relative_to(root).as_posix()
    except ValueError:
        return path.name


def _find_package_root(artifact_path: Path) -> Path:
    """Walk upward while directories contain __init__.py (without following symlinks)."""
    cur = artifact_path.parent
    pkg_root = cur
    while not cur.is_symlink():
        init_file = cur / "__init__.py"
        if init_file.exists() and not init_file.is_symlink() and init_file.is_file():
            pkg_root = cur
            parent = cur.parent
            if parent == cur:
                break
            cur = parent
        else:
            break
    return pkg_root.resolve()


def _detect_isolation_backend(python_exe: str) -> tuple[str, list[str] | None]:
    cached = _BACKEND_CACHE.get(python_exe)
    if cached is not None:
        return cached

    result: tuple[str, list[str] | None] = ("python-airgap-guard", None)
    if sys.platform == "darwin":
        sandbox_exec = shutil.which("sandbox-exec")
        if not sandbox_exec and Path("/usr/bin/sandbox-exec").is_file():
            sandbox_exec = "/usr/bin/sandbox-exec"
        if sandbox_exec:
            env = {"PATH": "/usr/bin:/bin", "PYTHONDONTWRITEBYTECODE": "1"}
            for profile in SANDBOX_PROFILES:
                cmd = [sandbox_exec, "-p", profile, python_exe, "-I", "-c", "pass"]
                try:
                    proc = subprocess.run(
                        cmd,
                        env=env,
                        capture_output=True,
                        text=True,
                        timeout=3.0,
                        check=False,
                    )
                    if proc.returncode == 0:
                        result = ("sandbox-exec+python-guard", [sandbox_exec, "-p", profile])
                        break
                except (OSError, subprocess.SubprocessError):
                    continue

    _BACKEND_CACHE[python_exe] = result
    return result


def _fold_const_int(node: ast.AST) -> int | None:
    if isinstance(node, ast.Constant) and type(node.value) is int:
        return node.value
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.UAdd):
        val = _fold_const_int(node.operand)
        return val
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.USub):
        val = _fold_const_int(node.operand)
        return -val if val is not None else None
    if isinstance(node, ast.BinOp) and isinstance(node.op, (ast.Add, ast.Sub, ast.Mult)):
        left = _fold_const_int(node.left)
        right = _fold_const_int(node.right)
        if left is None or right is None:
            return None
        if isinstance(node.op, ast.Add):
            return left + right
        if isinstance(node.op, ast.Sub):
            return left - right
        if isinstance(node.op, ast.Mult) and abs(left) <= 1_000_000 and abs(right) <= 1_000_000:
            return left * right
    return None


def _fold_const_bytes_len(node: ast.AST) -> int | None:
    if isinstance(node, ast.Constant) and isinstance(node.value, (bytes, bytearray)):
        return len(node.value)
    if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Add):
        left = _fold_const_bytes_len(node.left)
        right = _fold_const_bytes_len(node.right)
        if left is not None and right is not None:
            return left + right
        return None
    if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Mult):
        b_len = _fold_const_bytes_len(node.left)
        cnt = _fold_const_int(node.right)
        if b_len is not None and cnt is not None and cnt >= 0:
            return b_len * cnt
        b_len = _fold_const_bytes_len(node.right)
        cnt = _fold_const_int(node.left)
        if b_len is not None and cnt is not None and cnt >= 0:
            return b_len * cnt
    return None


def _fold_const_str(node: ast.AST, *, max_len: int = 65536) -> str | None:
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        return node.value
    if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Add):
        left = _fold_const_str(node.left, max_len=max_len)
        right = _fold_const_str(node.right, max_len=max_len)
        if left is not None and right is not None and len(left) + len(right) <= max_len:
            return left + right
        return None
    if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Mult):
        s_val = _fold_const_str(node.left, max_len=max_len)
        cnt = _fold_const_int(node.right)
        if s_val is not None and cnt is not None and 0 <= cnt <= 1024 and len(s_val) * cnt <= max_len:
            return s_val * cnt
        s_val = _fold_const_str(node.right, max_len=max_len)
        cnt = _fold_const_int(node.left)
        if s_val is not None and cnt is not None and 0 <= cnt <= 1024 and len(s_val) * cnt <= max_len:
            return s_val * cnt
        return None
    if isinstance(node, ast.Call):
        if isinstance(node.func, ast.Name) and node.func.id == "chr" and len(node.args) == 1:
            code_pt = _fold_const_int(node.args[0])
            if code_pt is not None and 0 <= code_pt <= 0x10FFFF:
                return chr(code_pt)
        if (
            isinstance(node.func, ast.Attribute)
            and node.func.attr == "join"
            and len(node.args) == 1
            and isinstance(node.args[0], (ast.List, ast.Tuple))
        ):
            sep = _fold_const_str(node.func.value, max_len=max_len)
            if sep is not None:
                parts: list[str] = []
                total = 0
                for elt in node.args[0].elts:
                    part = _fold_const_str(elt, max_len=max_len)
                    if part is None:
                        return None
                    total += len(part) + len(sep)
                    if total > max_len:
                        return None
                    parts.append(part)
                return sep.join(parts)
    if isinstance(node, ast.JoinedStr):
        parts = []
        total = 0
        for val in node.values:
            if isinstance(val, ast.FormattedValue):
                part = _fold_const_str(val.value, max_len=max_len)
            else:
                part = _fold_const_str(val, max_len=max_len)
            if part is None:
                return None
            total += len(part)
            if total > max_len:
                return None
            parts.append(part)
        return "".join(parts)
    return None


def _count_container_floats(node: ast.AST) -> int:
    count = 0
    stack: list[ast.AST] = [node]
    while stack:
        item = stack.pop()
        if _is_float_literal(item):
            count += 1
        elif isinstance(item, (ast.List, ast.Tuple, ast.Set)):
            stack.extend(item.elts)
        elif isinstance(item, ast.Dict):
            stack.extend(k for k in item.keys if k is not None)
            stack.extend(item.values)
        elif isinstance(item, ast.BinOp) and isinstance(item.op, ast.Add):
            if _is_container_expr(item.left) and _is_container_expr(item.right):
                stack.append(item.left)
                stack.append(item.right)
    return count


def _is_container_expr(node: ast.AST) -> bool:
    if isinstance(node, (ast.List, ast.Tuple, ast.Set, ast.Dict)):
        return True
    if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Add):
        return _is_container_expr(node.left) and _is_container_expr(node.right)
    return False


def _direct_container_floats(node: ast.AST) -> int:
    if isinstance(node, (ast.List, ast.Tuple, ast.Set)):
        return sum(1 for elt in node.elts if _is_float_literal(elt))
    if isinstance(node, ast.Dict):
        return sum(1 for val in node.values if _is_float_literal(val)) + sum(
            1 for key in node.keys if key is not None and _is_float_literal(key)
        )
    return 0


def _check_candidate_path(
    candidate: Path,
    package_root: Path,
    current_rel: str,
    line: int,
    violations: list[dict[str, Any]],
) -> Path | None:
    if not (candidate.exists() or candidate.is_symlink()):
        return None
    try:
        if not _is_within_root(candidate, package_root):
            violations.append(
                _violation(
                    "IMPORT_ESCAPE",
                    "Local import resolves outside package root",
                    current_rel,
                    line,
                )
            )
            return None
        if _has_symlink_component(candidate, package_root):
            resolved = candidate.resolve()
            if not _is_within_root(resolved, package_root):
                violations.append(
                    _violation(
                        "SYMLINK_ESCAPE",
                        f"Symlink escapes package root: {_rel_display(candidate, package_root)}",
                        current_rel,
                        line,
                    )
                )
            else:
                violations.append(
                    _violation(
                        "SYMLINK_FORBIDDEN",
                        f"Symlink import is not permitted: {_rel_display(candidate, package_root)}",
                        current_rel,
                        line,
                    )
                )
            return None
        resolved = candidate.resolve()
        if not _is_within_root(resolved, package_root):
            violations.append(
                _violation(
                    "IMPORT_ESCAPE",
                    "Local import resolves outside package root",
                    current_rel,
                    line,
                )
            )
            return None
        if resolved.is_file():
            return resolved
    except OSError:
        return None
    return None


def _resolve_import_targets(
    node: ast.Import | ast.ImportFrom,
    current_file: Path,
    package_root: Path,
    current_rel: str,
    violations: list[dict[str, Any]],
) -> list[Path]:
    targets: list[Path] = []
    if isinstance(node, ast.Import):
        search_bases = [current_file.parent, package_root]
        if current_file.parent == package_root:
            search_bases = [package_root]
        for alias in node.names:
            mod_name = alias.name
            if _is_forbidden_module(mod_name):
                continue
            parts = mod_name.split(".")
            for base in search_bases:
                py_cand = base.joinpath(*parts).with_suffix(".py")
                init_cand = base.joinpath(*parts, "__init__.py")
                for cand in (py_cand, init_cand):
                    resolved = _check_candidate_path(
                        cand, package_root, current_rel, node.lineno, violations
                    )
                    if resolved is not None:
                        targets.append(resolved)
                        break
    else:
        level = node.level or 0
        if level > 0:
            base = current_file.parent
            escaped = False
            for _ in range(level - 1):
                if base == package_root or base.parent == base:
                    escaped = True
                    break
                base = base.parent
            if escaped or not _is_within_root(base.resolve(), package_root):
                violations.append(
                    _violation(
                        "IMPORT_ESCAPE",
                        "Relative import escapes package root",
                        current_rel,
                        node.lineno,
                    )
                )
                return targets
            search_bases = [base]
        else:
            search_bases = [current_file.parent, package_root]
            if current_file.parent == package_root:
                search_bases = [package_root]

        mod_parts = node.module.split(".") if node.module else []
        for base in search_bases:
            if mod_parts:
                mod_py = base.joinpath(*mod_parts).with_suffix(".py")
                mod_init = base.joinpath(*mod_parts, "__init__.py")
                for cand in (mod_py, mod_init):
                    resolved = _check_candidate_path(
                        cand, package_root, current_rel, node.lineno, violations
                    )
                    if resolved is not None:
                        targets.append(resolved)
                        break
            elif level > 0:
                init_cand = base / "__init__.py"
                resolved = _check_candidate_path(
                    init_cand, package_root, current_rel, node.lineno, violations
                )
                if resolved is not None:
                    targets.append(resolved)

            for alias in node.names:
                if alias.name == "*":
                    continue
                sub_parts = mod_parts + [alias.name]
                sub_py = base.joinpath(*sub_parts).with_suffix(".py")
                sub_init = base.joinpath(*sub_parts, "__init__.py")
                for cand in (sub_py, sub_init):
                    resolved = _check_candidate_path(
                        cand, package_root, current_rel, node.lineno, violations
                    )
                    if resolved is not None:
                        targets.append(resolved)
                        break
    return targets


def _resolve_dotted_name(node: ast.AST) -> str | None:
    parts: list[str] = []
    cur = node
    while isinstance(cur, ast.Attribute):
        parts.append(cur.attr)
        cur = cur.value
    if isinstance(cur, ast.Name):
        parts.append(cur.id)
        parts.reverse()
        return ".".join(parts)
    return None


def _extract_assign_targets(target: ast.AST) -> list[str]:
    names: list[str] = []
    if isinstance(target, ast.Name):
        names.append(target.id)
    elif isinstance(target, (ast.Tuple, ast.List)):
        for elt in target.elts:
            names.extend(_extract_assign_targets(elt))
    return names


def _audit_ast(
    tree: ast.AST,
    file_rel: str,
    violations: list[dict[str, Any]],
) -> tuple[int, int, int, int, int]:
    """Returns (max_if_depth, max_float_seq, file_float_total, file_bytes_total, file_b64_total)."""
    max_if_depth = 0
    max_float_seq = 0
    file_float_total = 0
    file_bytes_total = 0
    file_b64_total = 0

    module_aliases: dict[str, str] = {}
    symbol_aliases: dict[str, str] = {}
    var_aliases: dict[str, str] = {}

    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                bound = alias.asname or alias.name.split(".", 1)[0]
                module_aliases[bound] = alias.name if alias.asname else alias.name.split(".", 1)[0]
        elif isinstance(node, ast.ImportFrom) and (node.level or 0) == 0 and node.module:
            for alias in node.names:
                if alias.name == "*":
                    continue
                bound = alias.asname or alias.name
                symbol_aliases[bound] = f"{node.module}.{alias.name}"

    def _canonical_ref(name: str) -> str:
        if name in var_aliases:
            return var_aliases[name]
        if name in symbol_aliases:
            return symbol_aliases[name]
        parts = name.split(".")
        head = parts[0]
        if head in var_aliases:
            return ".".join([var_aliases[head]] + parts[1:])
        if head in symbol_aliases:
            return ".".join([symbol_aliases[head]] + parts[1:])
        if head in module_aliases:
            return ".".join([module_aliases[head]] + parts[1:])
        return name

    # Pre-pass: collect simple local variable aliases of sensitive callables/modules.
    for node in ast.walk(tree):
        rhs: ast.AST | None = None
        targets: list[str] = []
        if isinstance(node, ast.Assign):
            rhs = node.value
            for tgt in node.targets:
                targets.extend(_extract_assign_targets(tgt))
        elif isinstance(node, ast.AnnAssign) and node.value is not None:
            rhs = node.value
            targets.extend(_extract_assign_targets(node.target))
        if rhs is not None and targets:
            dotted_rhs = _resolve_dotted_name(rhs)
            if dotted_rhs:
                canon_rhs = _canonical_ref(dotted_rhs)
                if canon_rhs in FORBIDDEN_ALIAS_SOURCES or canon_rhs in FORBIDDEN_MODULES:
                    for name in targets:
                        var_aliases[name] = canon_rhs
                        violations.append(
                            _violation(
                                "FORBIDDEN_ALIAS",
                                f"Aliasing sensitive callable/module '{canon_rhs}' to '{name}' is forbidden",
                                file_rel,
                                node.lineno,
                            )
                        )

    def _check_open_mode(node: ast.Call, mode_arg: ast.AST | None, label: str) -> None:
        if mode_arg is None:
            return
        folded = _fold_const_str(mode_arg, max_len=64)
        if folded is not None:
            mode_l = folded.lower()
            if any(ch in mode_l for ch in ("w", "a", "x", "+", "b")):
                violations.append(
                    _violation(
                        "FORBIDDEN_OPEN_MODE",
                        f"Forbidden {label} mode '{folded}'",
                        file_rel,
                        node.lineno,
                    )
                )
        else:
            violations.append(
                _violation(
                    "DYNAMIC_OPEN_MODE",
                    f"Dynamic non-literal mode in {label} is forbidden",
                    file_rel,
                    node.lineno,
                )
            )

    def _check_weight_ext(text: str, lineno: int) -> None:
        match = _WEIGHT_EXT_RE.search(text)
        if match:
            violations.append(
                _violation(
                    "FORBIDDEN_WEIGHT_EXTENSION",
                    f"Suspicious binary weight extension '{match.group(0)}' in string expression",
                    file_rel,
                    lineno,
                )
            )

    def _walk_node(
        node: ast.AST,
        if_depth: int,
        *,
        in_folded_bytes: bool = False,
        in_folded_str: bool = False,
    ) -> None:
        nonlocal max_if_depth, max_float_seq, file_float_total, file_bytes_total, file_b64_total

        if isinstance(node, ast.If):
            new_depth = if_depth + 1
            if new_depth > max_if_depth:
                max_if_depth = new_depth
            if new_depth == MAX_IF_DEPTH + 1:
                violations.append(
                    _violation(
                        "IF_DEPTH_EXCEEDED",
                        f"if/elif nesting depth exceeds {MAX_IF_DEPTH} (reached {new_depth})",
                        file_rel,
                        node.lineno,
                    )
                )
            _walk_node(node.test, if_depth)
            for stmt in node.body:
                _walk_node(stmt, new_depth)
            for stmt in node.orelse:
                _walk_node(stmt, new_depth)
            return

        if isinstance(node, ast.Import):
            for alias in node.names:
                if _is_forbidden_module(alias.name):
                    violations.append(
                        _violation(
                            "FORBIDDEN_IMPORT",
                            f"Forbidden import '{alias.name}'",
                            file_rel,
                            node.lineno,
                        )
                    )
            return

        if isinstance(node, ast.ImportFrom):
            level = node.level or 0
            if level == 0 and node.module:
                if _is_forbidden_module(node.module):
                    violations.append(
                        _violation(
                            "FORBIDDEN_IMPORT",
                            f"Forbidden import from '{node.module}'",
                            file_rel,
                            node.lineno,
                        )
                    )
                elif node.module in ("os", "posix"):
                    for alias in node.names:
                        if alias.name == "*" or _is_forbidden_os_func(alias.name):
                            violations.append(
                                _violation(
                                    "FORBIDDEN_IMPORT",
                                    f"Forbidden import '{node.module}.{alias.name}'",
                                    file_rel,
                                    node.lineno,
                                )
                            )
                elif node.module == "builtins":
                    for alias in node.names:
                        if alias.name in ("eval", "exec", "compile", "__import__", "globals", "locals", "vars", "open", "*"):
                            violations.append(
                                _violation(
                                    "FORBIDDEN_IMPORT",
                                    f"Forbidden import 'builtins.{alias.name}'",
                                    file_rel,
                                    node.lineno,
                                )
                            )
                elif node.module == "codecs":
                    for alias in node.names:
                        if alias.name in ("open", "*"):
                            violations.append(
                                _violation(
                                    "FORBIDDEN_IMPORT",
                                    f"Forbidden import 'codecs.{alias.name}'",
                                    file_rel,
                                    node.lineno,
                                )
                            )
                elif node.module == "io":
                    for alias in node.names:
                        if alias.name in ("FileIO", "open", "*"):
                            violations.append(
                                _violation(
                                    "FORBIDDEN_IMPORT",
                                    f"Forbidden import 'io.{alias.name}'",
                                    file_rel,
                                    node.lineno,
                                )
                            )
                elif node.module == "operator":
                    for alias in node.names:
                        if alias.name in ("attrgetter", "methodcaller", "*"):
                            violations.append(
                                _violation(
                                    "FORBIDDEN_IMPORT",
                                    f"Forbidden import 'operator.{alias.name}'",
                                    file_rel,
                                    node.lineno,
                                )
                            )
            return

        # Count unary float literals once without double-counting the inner Constant.
        if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.UAdd, ast.USub)):
            if isinstance(node.operand, ast.Constant) and isinstance(node.operand.value, float):
                file_float_total += 1
                return

        if isinstance(node, ast.Constant) and isinstance(node.value, float):
            file_float_total += 1
            return

        # Track folded bytes expressions at the outermost foldable node to avoid double-counting.
        if not in_folded_bytes and isinstance(node, (ast.Constant, ast.BinOp)):
            b_len = _fold_const_bytes_len(node)
            if b_len is not None:
                file_bytes_total += b_len
                if b_len > MAX_BYTES_LITERAL:
                    violations.append(
                        _violation(
                            "LARGE_BYTES_LITERAL",
                            f"Bytes expression length {b_len} exceeds {MAX_BYTES_LITERAL}",
                            file_rel,
                            node.lineno,
                        )
                    )
                for child in ast.iter_child_nodes(node):
                    _walk_node(child, if_depth, in_folded_bytes=True, in_folded_str=in_folded_str)
                return

        # Fold constant string expressions (BinOp +, *, chr(), join(), f-strings) for weight/b64 checks.
        next_in_folded_str = in_folded_str
        if not in_folded_str and isinstance(node, (ast.Constant, ast.BinOp, ast.JoinedStr, ast.Call)):
            folded_str = _fold_const_str(node)
            if folded_str is not None:
                next_in_folded_str = True
                _check_weight_ext(folded_str, node.lineno)
                if len(folded_str) >= MIN_BASE64_CHUNK:
                    stripped = "".join(folded_str.split())
                    if len(stripped) >= MIN_BASE64_CHUNK and _BASE64_RE.match(stripped):
                        file_b64_total += len(stripped)
                        if len(stripped) > MAX_BASE64_STRING:
                            violations.append(
                                _violation(
                                    "LARGE_BASE64_STRING",
                                    f"Suspicious base64-like string literal length {len(stripped)} exceeds {MAX_BASE64_STRING}",
                                    file_rel,
                                    node.lineno,
                                )
                            )

        if isinstance(node, ast.Name) and node.id in FORBIDDEN_REFLECTION_NAMES:
            violations.append(
                _violation(
                    "FORBIDDEN_REFLECTION",
                    f"Forbidden reflection/internal name '{node.id}'",
                    file_rel,
                    node.lineno,
                )
            )

        if isinstance(node, ast.Attribute):
            if node.attr in FORBIDDEN_ATTR_NAMES:
                violations.append(
                    _violation(
                        "FORBIDDEN_REFLECTION",
                        f"Forbidden attribute access '.{node.attr}'",
                        file_rel,
                        node.lineno,
                    )
                )
            dotted_attr = _resolve_dotted_name(node)
            if dotted_attr:
                canon_attr = _canonical_ref(dotted_attr)
                if canon_attr.startswith("os.") or canon_attr.startswith("posix."):
                    fn_name = canon_attr.split(".", 1)[1]
                    if _is_forbidden_os_func(fn_name):
                        violations.append(
                            _violation(
                                "FORBIDDEN_OS_CALL",
                                f"Forbidden OS attribute reference '{canon_attr}'",
                                file_rel,
                                node.lineno,
                            )
                        )
                elif canon_attr in FORBIDDEN_CALL_NAMES:
                    violations.append(
                        _violation(
                            "FORBIDDEN_CALL",
                            f"Forbidden attribute reference '{canon_attr}'",
                            file_rel,
                            node.lineno,
                        )
                    )

        if isinstance(node, ast.Subscript):
            target = _resolve_dotted_name(node.value)
            if target:
                canon = _canonical_ref(target)
                if canon in ("__builtins__", "builtins.__dict__", "sys.modules"):
                    violations.append(
                        _violation(
                            "FORBIDDEN_REFLECTION",
                            f"Forbidden subscript access on '{canon}'",
                            file_rel,
                            node.lineno,
                        )
                    )
            key_str = _fold_const_str(node.slice, max_len=128)
            if key_str is not None and key_str in FORBIDDEN_ATTR_NAMES:
                violations.append(
                    _violation(
                        "FORBIDDEN_REFLECTION",
                        f"Forbidden subscript key '{key_str}'",
                        file_rel,
                        node.lineno,
                    )
                )

        if isinstance(node, ast.Call):
            dotted = _resolve_dotted_name(node.func)
            canon = _canonical_ref(dotted) if dotted else None
            if canon:
                if canon in FORBIDDEN_CALL_NAMES or (
                    canon.split(".")[-1] in ("import_module", "reload")
                    and canon.split(".")[0] in ("importlib", "builtins", "imp", "inspect")
                ):
                    violations.append(
                        _violation(
                            "FORBIDDEN_CALL",
                            f"Forbidden dynamic code/import call '{canon}'",
                            file_rel,
                            node.lineno,
                        )
                    )
                elif canon.startswith("os.") or canon.startswith("posix."):
                    fn_name = canon.split(".", 1)[1]
                    if _is_forbidden_os_func(fn_name):
                        violations.append(
                            _violation(
                                "FORBIDDEN_OS_CALL",
                                f"Forbidden OS call '{canon}'",
                                file_rel,
                                node.lineno,
                            )
                        )
                elif canon in FORBIDDEN_OPEN_TARGETS:
                    mode_arg: ast.AST | None = node.args[1] if len(node.args) >= 2 else None
                    if mode_arg is None:
                        for kw in node.keywords:
                            if kw.arg == "mode":
                                mode_arg = kw.value
                                break
                    _check_open_mode(node, mode_arg, f"{canon}()")
                elif canon in ("getattr", "builtins.getattr", "setattr", "builtins.setattr", "delattr", "builtins.delattr"):
                    if node.args:
                        target_name = _resolve_dotted_name(node.args[0])
                        target_canon = _canonical_ref(target_name) if target_name else ""
                        target_top = target_canon.split(".", 1)[0]
                        attr_val = _fold_const_str(node.args[1], max_len=128) if len(node.args) >= 2 else None
                        if target_top in FORBIDDEN_GETATTR_TARGETS:
                            violations.append(
                                _violation(
                                    "FORBIDDEN_GETATTR",
                                    f"Forbidden {canon}() on '{target_canon}'",
                                    file_rel,
                                    node.lineno,
                                )
                            )
                        elif attr_val is not None and attr_val in FORBIDDEN_ATTR_NAMES:
                            violations.append(
                                _violation(
                                    "FORBIDDEN_GETATTR",
                                    f"Forbidden {canon}() attribute '{attr_val}'",
                                    file_rel,
                                    node.lineno,
                                )
                            )
                        elif isinstance(node.args[0], ast.Call):
                            inner_name = _resolve_dotted_name(node.args[0].func)
                            if inner_name in ("globals", "locals", "vars", "builtins.vars"):
                                violations.append(
                                    _violation(
                                        "FORBIDDEN_GETATTR",
                                        f"Forbidden {canon}() on '{inner_name}()'",
                                        file_rel,
                                        node.lineno,
                                    )
                                )
                elif canon in ("operator.attrgetter", "attrgetter", "operator.methodcaller", "methodcaller"):
                    for arg in node.args:
                        attr_val = _fold_const_str(arg, max_len=128)
                        if attr_val is None or any(
                            seg in FORBIDDEN_ATTR_NAMES or (seg.startswith("__") and seg.endswith("__"))
                            for seg in attr_val.split(".")
                        ):
                            violations.append(
                                _violation(
                                    "FORBIDDEN_REFLECTION",
                                    f"Forbidden '{canon}()' attribute selector",
                                    file_rel,
                                    node.lineno,
                                )
                            )
                elif canon in ("bytes", "bytearray", "builtins.bytes", "builtins.bytearray"):
                    if node.args and isinstance(node.args[0], (ast.List, ast.Tuple, ast.Set)):
                        if len(node.args[0].elts) > MAX_BYTES_LITERAL:
                            file_bytes_total += len(node.args[0].elts)
                            violations.append(
                                _violation(
                                    "LARGE_BYTES_LITERAL",
                                    f"{canon} literal length {len(node.args[0].elts)} exceeds {MAX_BYTES_LITERAL}",
                                    file_rel,
                                    node.lineno,
                                )
                            )

            if isinstance(node.func, ast.Attribute):
                attr = node.func.attr
                if attr in ("write_bytes", "write_text", "read_bytes"):
                    violations.append(
                        _violation(
                            "FORBIDDEN_IO_METHOD",
                            f"Forbidden file IO method '.{attr}()'",
                            file_rel,
                            node.lineno,
                        )
                    )
                elif attr == "open" and not (canon and canon in FORBIDDEN_OPEN_TARGETS):
                    mode_arg = node.args[0] if node.args else None
                    for kw in node.keywords:
                        if kw.arg == "mode":
                            mode_arg = kw.value
                            break
                    _check_open_mode(node, mode_arg, ".open()")

        if _is_container_expr(node):
            direct_cnt = _direct_container_floats(node)
            total_cnt = _count_container_floats(node)
            if total_cnt > max_float_seq:
                max_float_seq = total_cnt
            if direct_cnt > MAX_FLOAT_LITERAL_SEQ:
                violations.append(
                    _violation(
                        "DENSE_FLOAT_LITERAL_SEQ",
                        f"Container has {direct_cnt} float literals (max {MAX_FLOAT_LITERAL_SEQ})",
                        file_rel,
                        node.lineno,
                    )
                )
            elif total_cnt > MAX_FLOAT_LITERAL_SEQ:
                child_exceeds = False
                if isinstance(node, ast.Dict):
                    children = [k for k in node.keys if k is not None] + list(node.values)
                elif isinstance(node, ast.BinOp):
                    children = [node.left, node.right]
                else:
                    children = list(node.elts)
                for ch in children:
                    if _is_container_expr(ch) and _count_container_floats(ch) > MAX_FLOAT_LITERAL_SEQ:
                        child_exceeds = True
                        break
                if not child_exceeds:
                    violations.append(
                        _violation(
                            "DENSE_FLOAT_LITERAL_SEQ",
                            f"Container/concat expression has {total_cnt} float literals (max {MAX_FLOAT_LITERAL_SEQ})",
                            file_rel,
                            node.lineno,
                        )
                    )

        for child in ast.iter_child_nodes(node):
            _walk_node(
                child,
                if_depth,
                in_folded_bytes=in_folded_bytes,
                in_folded_str=next_in_folded_str,
            )

    _walk_node(tree, 0)
    if file_float_total > max_float_seq:
        max_float_seq = file_float_total
    return max_if_depth, max_float_seq, file_float_total, file_bytes_total, file_b64_total


def _run_static_gate(
    artifact_path: Path,
    package_root: Path,
) -> tuple[dict[str, Any], list[Path], bool]:
    violations: list[dict[str, Any]] = []
    files_scanned: list[str] = []
    total_bytes = 0
    max_if_depth = 0
    max_float_seq = 0
    total_float_literals = 0
    total_bytes_literals = 0
    total_b64_chars = 0
    closure_files: list[Path] = []
    parseable = True

    visited: set[Path] = set()
    queue: list[Path] = [artifact_path]

    while queue:
        current = queue.pop(0)
        try:
            resolved = current.resolve()
        except OSError as exc:
            violations.append(
                _violation("MISSING_FILE", f"Cannot resolve file: {exc}", current.name, 0)
            )
            parseable = False
            continue

        if resolved in visited:
            continue
        visited.add(resolved)

        rel = _rel_display(resolved, package_root)
        try:
            raw = resolved.read_bytes()
        except OSError as exc:
            violations.append(_violation("READ_ERROR", f"Cannot read file: {exc}", rel, 0))
            if resolved == artifact_path.resolve():
                parseable = False
            continue

        size = len(raw)
        total_bytes += size
        files_scanned.append(rel)
        closure_files.append(resolved)

        if size > MAX_FILE_BYTES:
            violations.append(
                _violation(
                    "FILE_TOO_LARGE",
                    f"File size {size} bytes exceeds limit {MAX_FILE_BYTES}",
                    rel,
                    0,
                )
            )

        try:
            text = raw.decode("utf-8")
        except UnicodeDecodeError:
            violations.append(
                _violation("NON_UTF8_FILE", "File is not valid UTF-8 text", rel, 0)
            )
            if resolved == artifact_path.resolve():
                parseable = False
            continue

        if "\x00" in text:
            violations.append(
                _violation("BINARY_FILE", "File contains NUL bytes", rel, 0)
            )
            if resolved == artifact_path.resolve():
                parseable = False
            continue

        try:
            tree = ast.parse(text, filename=rel)
        except SyntaxError as exc:
            violations.append(
                _violation(
                    "SYNTAX_ERROR",
                    f"SyntaxError: {exc.msg}",
                    rel,
                    exc.lineno or 0,
                )
            )
            if resolved == artifact_path.resolve():
                parseable = False
            continue

        file_if_depth, file_float_seq, file_floats, file_bytes_lit, file_b64 = _audit_ast(
            tree, rel, violations
        )
        if file_if_depth > max_if_depth:
            max_if_depth = file_if_depth
        if file_float_seq > max_float_seq:
            max_float_seq = file_float_seq
        total_float_literals += file_floats
        total_bytes_literals += file_bytes_lit
        total_b64_chars += file_b64

        for node in ast.walk(tree):
            if isinstance(node, (ast.Import, ast.ImportFrom)):
                for dep in _resolve_import_targets(node, resolved, package_root, rel, violations):
                    if dep not in visited:
                        queue.append(dep)

    artifact_rel = _rel_display(artifact_path, package_root)
    if total_bytes > MAX_CLOSURE_BYTES:
        violations.append(
            _violation(
                "CLOSURE_TOO_LARGE",
                f"Total closure size {total_bytes} bytes exceeds limit {MAX_CLOSURE_BYTES}",
                artifact_rel,
                0,
            )
        )
    if total_float_literals > max_float_seq:
        max_float_seq = total_float_literals
    if total_float_literals > MAX_FLOAT_LITERAL_SEQ:
        if not any(v["code"] == "DENSE_FLOAT_LITERAL_SEQ" for v in violations):
            violations.append(
                _violation(
                    "DENSE_FLOAT_LITERAL_SEQ",
                    f"Closure has {total_float_literals} float literals (max {MAX_FLOAT_LITERAL_SEQ})",
                    artifact_rel,
                    0,
                )
            )
    if total_bytes_literals > MAX_BYTES_LITERAL:
        if not any(v["code"] == "LARGE_BYTES_LITERAL" for v in violations):
            violations.append(
                _violation(
                    "LARGE_BYTES_LITERAL",
                    f"Closure bytes literals total {total_bytes_literals} exceeds {MAX_BYTES_LITERAL}",
                    artifact_rel,
                    0,
                )
            )
    if total_b64_chars > MAX_BASE64_STRING:
        if not any(v["code"] == "LARGE_BASE64_STRING" for v in violations):
            violations.append(
                _violation(
                    "LARGE_BASE64_STRING",
                    f"Closure base64-like string chunks total {total_b64_chars} exceeds {MAX_BASE64_STRING}",
                    artifact_rel,
                    0,
                )
            )

    static_gate = {
        "passed": len(violations) == 0,
        "files_scanned": files_scanned,
        "total_bytes": total_bytes,
        "max_if_depth": max_if_depth,
        "max_float_literal_seq": max_float_seq,
        "total_float_literals": total_float_literals,
        "violations": violations,
    }
    return static_gate, closure_files, parseable


_CHILD_RUNNER_SCRIPT = r"""
def _run_harness():
    import _io
    import builtins
    import codecs
    import inspect
    import io
    import json
    import os
    import socket
    import sys
    import types

    posix_mod = None
    try:
        import posix as posix_mod
    except ImportError:
        pass
    posix_sub = None
    try:
        import _posixsubprocess as posix_sub
    except ImportError:
        pass

    cfg = json.loads(sys.argv[1])
    airgap_prefix = cfg["airgap_prefix"]
    forbidden = frozenset(cfg["forbidden_modules"])
    weight_exts = tuple(cfg["weight_exts"])
    result_marker = cfg["result_marker"]
    staging_root = cfg["staging_root"]
    target_rel = cfg["target_rel"]
    smoke_seeds = cfg["smoke_seeds"]
    pkg_init_rels = cfg["pkg_init_rels"]

    real_stdout = sys.stdout
    real_import = builtins.__import__
    real_open = builtins.open
    real_os_open = os.open
    real_compile = builtins.compile
    real_exec = builtins.exec
    real_realpath = os.path.realpath
    real_fsdecode = os.fsdecode

    # Remove all module-level symbols from __main__ before running untrusted code.
    main_globals = globals()
    main_globals.clear()
    main_globals["__builtins__"] = builtins
    main_globals["__name__"] = "__main__"

    allowed_read_roots = tuple(
        sorted(
            {
                real_realpath(staging_root),
                real_realpath(sys.prefix),
                real_realpath(sys.base_prefix),
                real_realpath(os.path.dirname(os.__file__)),
            }
        )
    )
    write_mask = (
        getattr(os, "O_WRONLY", 0)
        | getattr(os, "O_RDWR", 0)
        | getattr(os, "O_CREAT", 0)
        | getattr(os, "O_TRUNC", 0)
        | getattr(os, "O_APPEND", 0)
    )
    active = [False]

    blocked_audit_events = frozenset(
        {
            "subprocess.Popen",
            "os.system",
            "os.popen",
            "os.posix_spawn",
            "os.fork",
            "os.forkpty",
            "os.exec",
            "os.spawn",
            "os.kill",
            "os.killpg",
            "os.remove",
            "os.unlink",
            "os.rename",
            "os.replace",
            "os.rmdir",
            "os.mkdir",
            "os.chmod",
            "os.chown",
            "os.symlink",
            "os.link",
            "os.truncate",
            "os.utime",
            "os.chdir",
            "pty.spawn",
        }
    )

    def _emit(payload):
        real_stdout.write("\n" + result_marker + json.dumps(payload, ensure_ascii=False) + "\n")
        real_stdout.flush()

    def _is_forbidden_mod(name):
        if not isinstance(name, str) or not name:
            return False
        return name.split(".", 1)[0] in forbidden or name in forbidden

    def _make_blocker(label):
        def _blocked(*args, **kwargs):
            raise RuntimeError(f"{airgap_prefix}: {label}")
        return _blocked

    def _is_allowed_read_path(path_obj):
        if isinstance(path_obj, int):
            return False
        if not isinstance(path_obj, (str, bytes, os.PathLike)):
            return False
        try:
            text = real_fsdecode(path_obj)
        except (TypeError, ValueError):
            return False
        if text.lower().endswith(weight_exts):
            raise RuntimeError(f"{airgap_prefix}: binary weight file access blocked")
        real = real_realpath(text)
        if real == "/dev/null":
            return True
        for root in allowed_read_roots:
            if real == root or real.startswith(root + os.sep):
                return True
        return False

    def _check_open_args(path_obj, mode, flags):
        if isinstance(mode, str) and any(ch in mode.lower() for ch in ("w", "a", "x", "+")):
            raise RuntimeError(f"{airgap_prefix}: write open mode '{mode}' blocked")
        if isinstance(flags, int) and (flags & write_mask):
            raise RuntimeError(f"{airgap_prefix}: write open flags blocked")
        if not _is_allowed_read_path(path_obj):
            raise RuntimeError(f"{airgap_prefix}: file access outside sandbox blocked")

    # Monkeypatch network, process, and file IO APIs before activating the audit hook.
    for sock_fn in (
        "socket",
        "create_connection",
        "getaddrinfo",
        "gethostbyname",
        "gethostbyaddr",
        "gethostbyname_ex",
        "getnameinfo",
        "socketpair",
        "fromfd",
    ):
        if hasattr(socket, sock_fn):
            setattr(socket, sock_fn, _make_blocker(f"network call socket.{sock_fn} blocked"))

    for mod_label, mod_obj in (("os", os), ("posix", posix_mod)):
        if mod_obj is None:
            continue
        for fn_name in dir(mod_obj):
            if (
                fn_name
                in (
                    "system",
                    "popen",
                    "fork",
                    "forkpty",
                    "posix_spawn",
                    "posix_spawnp",
                    "kill",
                    "killpg",
                    "_exit",
                    "remove",
                    "unlink",
                    "rename",
                    "replace",
                    "rmdir",
                    "mkdir",
                    "makedirs",
                    "chmod",
                    "chown",
                    "symlink",
                    "link",
                    "truncate",
                    "utime",
                    "chdir",
                )
                or fn_name.startswith("exec")
                or fn_name.startswith("spawn")
            ):
                if callable(getattr(mod_obj, fn_name, None)):
                    setattr(mod_obj, fn_name, _make_blocker(f"process/fs call {mod_label}.{fn_name} blocked"))

    if posix_sub is not None and hasattr(posix_sub, "fork_exec"):
        posix_sub.fork_exec = _make_blocker("process call _posixsubprocess.fork_exec blocked")

    def _guarded_open(file, mode="r", *args, **kwargs):
        _check_open_args(file, mode, 0)
        return real_open(file, mode, *args, **kwargs)

    def _guarded_os_open(path, flags, *args, **kwargs):
        _check_open_args(path, None, flags)
        return real_os_open(path, flags, *args, **kwargs)

    builtins.open = _guarded_open
    io.open = _guarded_open
    _io.open = _guarded_open
    codecs.open = _guarded_open
    io.FileIO = _make_blocker("io.FileIO blocked")
    _io.FileIO = _make_blocker("_io.FileIO blocked")
    os.open = _guarded_os_open
    if posix_mod is not None and hasattr(posix_mod, "open"):
        posix_mod.open = _guarded_os_open

    class _AirGapFinder:
        def find_spec(self, fullname, path=None, target=None):
            if _is_forbidden_mod(fullname):
                raise RuntimeError(f"{airgap_prefix}: forbidden import '{fullname}'")
            return None

    sys.meta_path.insert(0, _AirGapFinder())

    def _guarded_import(name, globals_dict=None, locals_dict=None, fromlist=(), level=0):
        if level == 0 and _is_forbidden_mod(name):
            raise RuntimeError(f"{airgap_prefix}: forbidden import '{name}'")
        if level == 0 and fromlist:
            for item in fromlist:
                if isinstance(item, str) and item != "*" and _is_forbidden_mod(f"{name}.{item}"):
                    raise RuntimeError(f"{airgap_prefix}: forbidden import '{name}.{item}'")
        return real_import(name, globals_dict, locals_dict, fromlist, level)

    builtins.__import__ = _guarded_import

    # Block deprecated BuiltinImporter/FrozenImporter.load_module() escapes via object.__subclasses__().
    for _sub in object.__subclasses__():
        if getattr(_sub, "__name__", "") in ("BuiltinImporter", "FrozenImporter") and hasattr(_sub, "load_module"):
            _orig_lm = _sub.load_module
            def _make_lm_guard(orig_fn, cls_name):
                def _guarded_lm(cls, fullname, *args, **kwargs):
                    if _is_forbidden_mod(fullname):
                        raise RuntimeError(f"{airgap_prefix}: {cls_name}.load_module('{fullname}') blocked")
                    return orig_fn(fullname, *args, **kwargs)
                return classmethod(_guarded_lm)
            try:
                _sub.load_module = _make_lm_guard(_orig_lm, _sub.__name__)
            except TypeError:
                pass

    # PEP 578 C-level audit hook cannot be cleared or bypassed by clearing sys.meta_path.
    def _audit_hook(event, args):
        if not active[0]:
            return
        if event == "import":
            mod_name = args[0] if args else ""
            if _is_forbidden_mod(mod_name):
                raise RuntimeError(f"{airgap_prefix}: forbidden import '{mod_name}'")
        elif event == "open":
            path_obj = args[0] if len(args) > 0 else None
            mode_val = args[1] if len(args) > 1 else None
            flags_val = args[2] if len(args) > 2 else 0
            _check_open_args(path_obj, mode_val, flags_val)
        elif (
            event in blocked_audit_events
            or event.startswith("socket.")
            or event.startswith("ctypes.")
            or event.startswith("os.exec")
            or event.startswith("os.spawn")
        ):
            raise RuntimeError(f"{airgap_prefix}: audit event '{event}' blocked")

    sys.addaudithook(_audit_hook)
    sys.path.insert(0, staging_root)

    def _load_mod(mod_name, rel_path, is_pkg=False):
        full_path = os.path.join(staging_root, rel_path)
        with real_open(full_path, "r", encoding="utf-8") as fh:
            source = fh.read()
        code = real_compile(source, rel_path, "exec")
        mod = types.ModuleType(mod_name)
        mod.__file__ = full_path
        mod.__package__ = mod_name if is_pkg else mod_name.rpartition(".")[0]
        if is_pkg:
            mod.__path__ = [os.path.dirname(full_path)]
        sys.modules[mod_name] = mod
        active[0] = True
        real_exec(code, mod.__dict__)
        return mod

    def _canonical(val):
        try:
            text = json.dumps(val, sort_keys=True, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
            return text, json.loads(text)
        except (TypeError, ValueError):
            rep = repr(val)
            return json.dumps({"__repr__": rep}, sort_keys=True), rep

    def _call_predict(fn, seed, chosen_kind):
        sig = inspect.signature(fn)
        params = list(sig.parameters.values())
        req_pos = [
            p
            for p in params
            if p.kind in (inspect.Parameter.POSITIONAL_ONLY, inspect.Parameter.POSITIONAL_OR_KEYWORD)
            and p.default is inspect.Parameter.empty
        ]
        has_varargs = any(p.kind == inspect.Parameter.VAR_POSITIONAL for p in params)

        if len(req_pos) == 0 and not has_varargs:
            return fn(), "zero"
        if len(req_pos) > 1:
            args = [round(0.25 * (seed + i + 1), 6) for i in range(len(req_pos))]
            return fn(*args), "multi"

        candidates = [
            ("vec4", [0.01 * (seed + 1), 0.02 * (seed + 1), 0.03 * (seed + 1), 0.01 * (seed + 1)]),
            ("vec3", [1.0 + 0.5 * seed, 2.0 + 0.25 * seed, 3.0 + 0.1 * seed]),
            ("vec2", (10.0 + float(seed), 60.0 + float(seed))),
            ("float", 0.5 * (seed + 1)),
            ("int", int(seed)),
        ]
        if chosen_kind is not None:
            for kind, arg in candidates:
                if kind == chosen_kind:
                    return fn(arg), kind

        last_exc = None
        for kind, arg in candidates:
            try:
                return fn(arg), kind
            except (TypeError, ValueError, IndexError, KeyError) as exc:
                last_exc = exc
                continue
        if last_exc is not None:
            raise last_exc
        raise RuntimeError("Unable to construct probe input for predict()")

    sys.stdout = io.StringIO()
    try:
        for pkg_mod, init_rel in pkg_init_rels:
            _load_mod(pkg_mod, init_rel, is_pkg=True)

        parts = target_rel.replace("\\", "/").split("/")
        if len(pkg_init_rels) > 0:
            stem = parts[-1][:-3] if parts[-1].endswith(".py") else parts[-1]
            mod_name = ".".join(parts[:-1] + [stem]) if len(parts) > 1 else stem
        else:
            mod_name = parts[-1][:-3] if parts[-1].endswith(".py") else parts[-1]
        if mod_name.endswith(".__init__"):
            mod_name = mod_name[: -len(".__init__")]

        target_mod = _load_mod(mod_name, target_rel, is_pkg=target_rel.endswith("__init__.py"))

        entrypoint = None
        deterministic = None
        outputs_by_seed = {}
        nondet_detail = None

        if callable(getattr(target_mod, "evaluate_smoke", None)):
            entrypoint = "evaluate_smoke"
            fn = getattr(target_mod, "evaluate_smoke")
            deterministic = True
            first_pass = {}
            for seed in smoke_seeds:
                c1, v1 = _canonical(fn(seed))
                first_pass[seed] = c1
                outputs_by_seed[str(seed)] = v1
            _ = sum(range(4000))
            for seed in smoke_seeds:
                c2, _ = _canonical(fn(seed))
                if first_pass[seed] != c2:
                    deterministic = False
                    nondet_detail = f"evaluate_smoke({seed}) differed across repeats: {first_pass[seed]} vs {c2}"
                    break
        elif callable(getattr(target_mod, "predict", None)):
            entrypoint = "predict"
            fn = getattr(target_mod, "predict")
            deterministic = True
            chosen_kind = None
            first_pass = {}
            for seed in smoke_seeds:
                out1, chosen_kind = _call_predict(fn, seed, chosen_kind)
                c1, v1 = _canonical(out1)
                first_pass[seed] = c1
                outputs_by_seed[str(seed)] = v1
            _ = sum(range(4000))
            for seed in smoke_seeds:
                out2, _ = _call_predict(fn, seed, chosen_kind)
                c2, _ = _canonical(out2)
                if first_pass[seed] != c2:
                    deterministic = False
                    nondet_detail = f"predict() differed for seed={seed}: {first_pass[seed]} vs {c2}"
                    break
        elif callable(getattr(target_mod, "score_bin", None)):
            entrypoint = "score_bin"
            fn = getattr(target_mod, "score_bin")
            deterministic = True
            first_pass = {}
            for seed in smoke_seeds:
                item = float(10 + (seed % 7) * 5)
                rem = float(60 + (seed % 5) * 10)
                c1, v1 = _canonical(fn(item, rem))
                first_pass[seed] = (item, rem, c1)
                outputs_by_seed[str(seed)] = v1
            _ = sum(range(4000))
            for seed in smoke_seeds:
                item, rem, c1 = first_pass[seed]
                c2, _ = _canonical(fn(item, rem))
                if c1 != c2:
                    deterministic = False
                    nondet_detail = f"score_bin({item}, {rem}) differed across repeats: {c1} vs {c2}"
                    break

        active[0] = False
        _emit(
            {
                "ok": True,
                "entrypoint_invoked": entrypoint,
                "deterministic": deterministic,
                "outputs_by_seed": outputs_by_seed,
                "nondet_detail": nondet_detail,
            }
        )
    except KeyboardInterrupt:
        active[0] = False
        raise
    except BaseException as exc:
        active[0] = False
        tb_line = 0
        tb = exc.__traceback__
        while tb is not None:
            if tb.tb_frame.f_code.co_filename == target_rel:
                tb_line = tb.tb_lineno
            tb = tb.tb_next
        _emit(
            {
                "ok": False,
                "error_type": type(exc).__name__,
                "message": str(exc),
                "line": tb_line,
            }
        )
        sys.exit(1)
    finally:
        active[0] = False
        sys.stdout = real_stdout


_run_harness()
"""


def _restore_writable_tree(root: Path) -> None:
    if not root.exists():
        return
    try:
        os.chmod(root, 0o755)
    except OSError:
        pass
    for dirpath, dirnames, filenames in os.walk(root):
        dp = Path(dirpath)
        try:
            os.chmod(dp, 0o755)
        except OSError:
            pass
        for name in dirnames:
            try:
                os.chmod(dp / name, 0o755)
            except OSError:
                pass
        for name in filenames:
            try:
                os.chmod(dp / name, 0o644)
            except OSError:
                pass


def _make_readonly_tree(root: Path) -> None:
    for dirpath, dirnames, filenames in os.walk(root, topdown=False):
        dp = Path(dirpath)
        for name in filenames:
            fp = dp / name
            try:
                os.chmod(fp, stat.S_IRUSR | stat.S_IRGRP | stat.S_IROTH)
            except OSError:
                pass
        try:
            os.chmod(dp, 0o555)
        except OSError:
            pass


def _stage_closure(
    artifact_path: Path,
    package_root: Path,
    closure_files: list[Path] | None,
    staging_root: Path,
) -> tuple[str, list[tuple[str, str]]]:
    to_copy: list[Path] = []
    if closure_files:
        for item in closure_files:
            resolved = item.resolve()
            if _is_within_root(resolved, package_root) and resolved.is_file():
                to_copy.append(resolved)
    else:
        to_copy.append(artifact_path.resolve())
        for dirpath, dirnames, filenames in os.walk(package_root):
            dirnames[:] = [
                d for d in dirnames if d not in _SKIP_DIRS and not (Path(dirpath) / d).is_symlink()
            ]
            for name in filenames:
                if not name.endswith(".py"):
                    continue
                fp = Path(dirpath) / name
                if fp.is_symlink():
                    continue
                resolved = fp.resolve()
                if _is_within_root(resolved, package_root) and resolved.is_file():
                    to_copy.append(resolved)

    seen: set[Path] = set()
    for src in to_copy:
        if src in seen:
            continue
        seen.add(src)
        rel = src.relative_to(package_root)
        dst = staging_root / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dst)

    target_rel = artifact_path.resolve().relative_to(package_root).as_posix()
    pkg_init_rels: list[tuple[str, str]] = []
    rel_parts = Path(target_rel).parts[:-1]
    if (staging_root / "__init__.py").is_file():
        pkg_name = package_root.name
        pkg_init_rels.append((pkg_name, "__init__.py"))
        cur_parts: list[str] = []
        for part in rel_parts:
            cur_parts.append(part)
            init_p = staging_root.joinpath(*cur_parts, "__init__.py")
            if init_p.is_file():
                pkg_init_rels.append(
                    (pkg_name + "." + ".".join(cur_parts), init_p.relative_to(staging_root).as_posix())
                )
    else:
        for i in range(len(rel_parts)):
            sub_parts = rel_parts[: i + 1]
            init_p = staging_root.joinpath(*sub_parts, "__init__.py")
            if init_p.is_file():
                pkg_init_rels.append(
                    (".".join(sub_parts), init_p.relative_to(staging_root).as_posix())
                )

    return target_rel, pkg_init_rels


def _run_dynamic_gate(
    path: Path | str,
    *,
    timeout_sec: float = 5.0,
    smoke_seeds: tuple[int, ...] = (0, 1, 2),
    closure_files: list[Path] | None = None,
    package_root: Path | None = None,
    python_exe: str | None = None,
) -> dict[str, Any]:
    artifact_path = Path(path)
    exe = python_exe or sys.executable
    backend_name, sandbox_prefix = _detect_isolation_backend(exe)
    violations: list[dict[str, Any]] = []

    if artifact_path.is_symlink():
        return {
            "passed": False,
            "entrypoint_invoked": None,
            "deterministic": None,
            "outputs_by_seed": {},
            "violations": [_violation("SYMLINK_FORBIDDEN", "Artifact path must not be a symlink", artifact_path.name, 0)],
            "timeout_sec": float(timeout_sec),
            "isolation_backend": backend_name,
            "returncode": None,
        }

    if not artifact_path.exists():
        return {
            "passed": False,
            "entrypoint_invoked": None,
            "deterministic": None,
            "outputs_by_seed": {},
            "violations": [_violation("MISSING_FILE", f"Artifact not found: {artifact_path.name}", artifact_path.name, 0)],
            "timeout_sec": float(timeout_sec),
            "isolation_backend": backend_name,
            "returncode": None,
        }

    resolved_artifact = artifact_path.resolve()
    pkg_root = package_root.resolve() if package_root is not None else _find_package_root(resolved_artifact)
    rel_display = _rel_display(resolved_artifact, pkg_root)

    tmpdir = Path(tempfile.mkdtemp(prefix="zth_sandbox_"))
    try:
        staging_root = tmpdir / "pkg"
        home_dir = tmpdir / "home"
        staging_root.mkdir(parents=True, exist_ok=True)
        home_dir.mkdir(parents=True, exist_ok=True)

        target_rel, pkg_init_rels = _stage_closure(
            resolved_artifact, pkg_root, closure_files, staging_root
        )
        run_staging = staging_root
        if (staging_root / "__init__.py").is_file() and pkg_init_rels:
            wrapper_root = tmpdir / "stage"
            nested = wrapper_root / pkg_root.name
            wrapper_root.mkdir(parents=True, exist_ok=True)
            shutil.move(str(staging_root), str(nested))
            run_staging = wrapper_root
            target_rel = f"{pkg_root.name}/{target_rel}"
            pkg_init_rels = [(name, f"{pkg_root.name}/{rel}") for name, rel in pkg_init_rels]

        _make_readonly_tree(run_staging)
        os.chmod(home_dir, 0o555)

        # _io and inspect are needed internally by CPython's bootstrap loader and stdlib dataclasses;
        # both remain blocked in Gate A static AST, and _io.open/_io.FileIO + inspect.importlib are guarded in Gate B.
        runtime_forbidden = sorted(FORBIDDEN_MODULES - {"_io", "inspect"})
        cfg = {
            "airgap_prefix": AIRGAP_ERROR_PREFIX,
            "forbidden_modules": runtime_forbidden,
            "weight_exts": list(FORBIDDEN_WEIGHT_EXTS),
            "result_marker": RESULT_MARKER,
            "staging_root": str(run_staging),
            "target_rel": target_rel,
            "smoke_seeds": [int(s) for s in smoke_seeds],
            "pkg_init_rels": pkg_init_rels,
        }

        cmd: list[str] = []
        if sandbox_prefix is not None:
            cmd.extend(sandbox_prefix)
        cmd.extend([exe, "-I", "-c", _CHILD_RUNNER_SCRIPT, json.dumps(cfg)])

        child_env = {
            "PATH": "/usr/bin:/bin",
            "PYTHONDONTWRITEBYTECODE": "1",
            "HOME": str(home_dir),
            "PYTHONNOUSERSITE": "1",
        }

        try:
            proc = subprocess.run(
                cmd,
                cwd=str(run_staging),
                env=child_env,
                capture_output=True,
                text=True,
                timeout=float(timeout_sec),
                check=False,
            )
        except subprocess.TimeoutExpired:
            violations.append(
                _violation(
                    "TIMEOUT",
                    f"Execution exceeded timeout_sec={timeout_sec}",
                    rel_display,
                    0,
                )
            )
            return {
                "passed": False,
                "entrypoint_invoked": None,
                "deterministic": None,
                "outputs_by_seed": {},
                "violations": violations,
                "timeout_sec": float(timeout_sec),
                "isolation_backend": backend_name,
                "returncode": None,
            }

        payload: dict[str, Any] | None = None
        for line in reversed(proc.stdout.splitlines()):
            if line.startswith(RESULT_MARKER):
                raw_json = line[len(RESULT_MARKER) :]
                try:
                    parsed = json.loads(raw_json)
                    if isinstance(parsed, dict):
                        payload = parsed
                        break
                except json.JSONDecodeError:
                    continue

        if payload is None:
            stderr_snip = (proc.stderr or "").strip()[:500]
            msg = stderr_snip or f"Subprocess exited with code {proc.returncode} without result payload"
            code = "AIRGAP_VIOLATION" if AIRGAP_ERROR_PREFIX in msg else "SUBPROCESS_FAILED"
            violations.append(_violation(code, msg, rel_display, 0))
            return {
                "passed": False,
                "entrypoint_invoked": None,
                "deterministic": None,
                "outputs_by_seed": {},
                "violations": violations,
                "timeout_sec": float(timeout_sec),
                "isolation_backend": backend_name,
                "returncode": proc.returncode,
            }

        if not payload.get("ok"):
            msg = str(payload.get("message") or "Runtime error in isolated subprocess")
            err_type = str(payload.get("error_type") or "RuntimeError")
            line_no = int(payload.get("line") or 0)
            code = "AIRGAP_VIOLATION" if AIRGAP_ERROR_PREFIX in msg else "RUNTIME_ERROR"
            violations.append(_violation(code, f"{err_type}: {msg}", rel_display, line_no))
            return {
                "passed": False,
                "entrypoint_invoked": None,
                "deterministic": None,
                "outputs_by_seed": {},
                "violations": violations,
                "timeout_sec": float(timeout_sec),
                "isolation_backend": backend_name,
                "returncode": proc.returncode,
            }

        entrypoint = payload.get("entrypoint_invoked")
        deterministic = payload.get("deterministic")
        outputs_by_seed = payload.get("outputs_by_seed") or {}
        if deterministic is False:
            detail = str(payload.get("nondet_detail") or "Output varied across identical smoke seeds")
            violations.append(_violation("NONDETERMINISTIC_OUTPUT", detail, rel_display, 0))

        if proc.returncode != 0 and not violations:
            violations.append(
                _violation(
                    "SUBPROCESS_FAILED",
                    f"Subprocess returned non-zero exit code {proc.returncode}",
                    rel_display,
                    0,
                )
            )

        return {
            "passed": len(violations) == 0,
            "entrypoint_invoked": entrypoint,
            "deterministic": deterministic,
            "outputs_by_seed": outputs_by_seed,
            "violations": violations,
            "timeout_sec": float(timeout_sec),
            "isolation_backend": backend_name,
            "returncode": proc.returncode,
        }
    finally:
        _restore_writable_tree(tmpdir)
        shutil.rmtree(tmpdir, ignore_errors=True)


def verify_artifact(
    path: Path | str,
    *,
    timeout_sec: float = 5.0,
    smoke_seeds: tuple[int, ...] = (0, 1, 2),
) -> dict[str, Any]:
    """Run Gate A (static recursive AST audit) and Gate B (air-gapped subprocess execution)."""
    artifact_path = Path(path)
    backend_name, _ = _detect_isolation_backend(sys.executable)

    empty_static: dict[str, Any] = {
        "passed": False,
        "files_scanned": [],
        "total_bytes": 0,
        "max_if_depth": 0,
        "max_float_literal_seq": 0,
        "total_float_literals": 0,
        "violations": [],
    }
    empty_dynamic: dict[str, Any] = {
        "passed": False,
        "entrypoint_invoked": None,
        "deterministic": None,
        "outputs_by_seed": {},
        "violations": [],
        "timeout_sec": float(timeout_sec),
        "isolation_backend": backend_name,
        "returncode": None,
    }

    if artifact_path.is_symlink():
        v = _violation("SYMLINK_FORBIDDEN", "Artifact must not be a symlink", artifact_path.name, 0)
        empty_static["violations"] = [v]
        return {
            "passed": False,
            "artifact_path": str(artifact_path),
            "artifact_sha256": "",
            "file_size_bytes": 0,
            "loc": 0,
            "isolation_backend": backend_name,
            "static_gate": empty_static,
            "dynamic_gate": empty_dynamic,
            "violations": [v],
        }

    if not artifact_path.exists():
        v = _violation("MISSING_FILE", f"Artifact does not exist: {artifact_path.name}", artifact_path.name, 0)
        empty_static["violations"] = [v]
        return {
            "passed": False,
            "artifact_path": str(artifact_path),
            "artifact_sha256": "",
            "file_size_bytes": 0,
            "loc": 0,
            "isolation_backend": backend_name,
            "static_gate": empty_static,
            "dynamic_gate": empty_dynamic,
            "violations": [v],
        }

    if not artifact_path.is_file():
        v = _violation("NOT_A_FILE", "Artifact path is not a regular file", artifact_path.name, 0)
        empty_static["violations"] = [v]
        return {
            "passed": False,
            "artifact_path": str(artifact_path),
            "artifact_sha256": "",
            "file_size_bytes": 0,
            "loc": 0,
            "isolation_backend": backend_name,
            "static_gate": empty_static,
            "dynamic_gate": empty_dynamic,
            "violations": [v],
        }

    raw_bytes = artifact_path.read_bytes()
    artifact_sha256 = hashlib.sha256(raw_bytes).hexdigest()
    file_size_bytes = len(raw_bytes)
    try:
        loc = len(raw_bytes.decode("utf-8").splitlines())
    except UnicodeDecodeError:
        loc = 0

    resolved_artifact = artifact_path.resolve()
    pkg_root = _find_package_root(resolved_artifact)
    static_gate, closure_files, parseable = _run_static_gate(resolved_artifact, pkg_root)

    if parseable:
        dynamic_gate = _run_dynamic_gate(
            resolved_artifact,
            timeout_sec=timeout_sec,
            smoke_seeds=smoke_seeds,
            closure_files=closure_files,
            package_root=pkg_root,
        )
    else:
        dynamic_gate = empty_dynamic

    combined_violations = list(static_gate["violations"]) + list(dynamic_gate["violations"])
    return {
        "passed": bool(static_gate["passed"] and dynamic_gate["passed"]),
        "artifact_path": str(artifact_path),
        "artifact_sha256": artifact_sha256,
        "file_size_bytes": file_size_bytes,
        "loc": loc,
        "isolation_backend": str(dynamic_gate["isolation_backend"]),
        "static_gate": static_gate,
        "dynamic_gate": dynamic_gate,
        "violations": combined_violations,
    }


def parse_darwin_time_l_rss_bytes(stderr_text: str) -> int | None:
    """Parse macOS `/usr/bin/time -l` 'maximum resident set size' line in bytes."""
    if not isinstance(stderr_text, str) or not stderr_text:
        return None
    matches = _RSS_LINE_RE.findall(stderr_text)
    if not matches:
        return None
    raw = matches[-1].replace(",", "").strip()
    try:
        val = int(raw)
    except ValueError:
        return None
    return val if val >= 0 else None


def run_rss_calibration_probe(
    allocated_mb: float = 64.0,
    python_exe: str | None = None,
) -> dict[str, Any]:
    """Measure RSS delta for a touched bytearray allocation using macOS `/usr/bin/time -l`."""
    if allocated_mb <= 0:
        raise ValueError("allocated_mb must be positive")
    if sys.platform != "darwin" or not Path("/usr/bin/time").is_file():
        raise RuntimeError("run_rss_calibration_probe requires macOS /usr/bin/time -l")

    exe = python_exe or sys.executable
    n_bytes = int(round(allocated_mb * 1024 * 1024))

    baseline_proc = subprocess.run(
        ["/usr/bin/time", "-l", exe, "-I", "-c", "pass"],
        capture_output=True,
        text=True,
        timeout=15.0,
        check=False,
    )
    if baseline_proc.returncode != 0:
        raise RuntimeError(f"Baseline RSS probe failed: {baseline_proc.stderr.strip()}")
    baseline_bytes = parse_darwin_time_l_rss_bytes(baseline_proc.stderr)
    if baseline_bytes is None:
        raise RuntimeError("Failed to parse baseline maximum resident set size")

    probe_code = (
        f"buf = bytearray({n_bytes})\n"
        "for i in range(0, len(buf), 4096):\n"
        "    buf[i] = ((i >> 12) & 255) | 1\n"
    )
    probe_proc = subprocess.run(
        ["/usr/bin/time", "-l", exe, "-I", "-c", probe_code],
        capture_output=True,
        text=True,
        timeout=30.0,
        check=False,
    )
    if probe_proc.returncode != 0:
        raise RuntimeError(f"Allocation RSS probe failed: {probe_proc.stderr.strip()}")
    probe_bytes = parse_darwin_time_l_rss_bytes(probe_proc.stderr)
    if probe_bytes is None:
        raise RuntimeError("Failed to parse probe maximum resident set size")

    mib = 1024.0 * 1024.0
    baseline_rss_mb = round(baseline_bytes / mib, 4)
    probe_rss_mb = round(probe_bytes / mib, 4)
    delta_rss_mb = round((probe_bytes - baseline_bytes) / mib, 4)
    relative_error_pct = round(abs(delta_rss_mb - allocated_mb) / allocated_mb * 100.0, 2)
    return {
        "allocated_mb": float(allocated_mb),
        "baseline_rss_mb": baseline_rss_mb,
        "probe_rss_mb": probe_rss_mb,
        "delta_rss_mb": delta_rss_mb,
        "relative_error_pct": relative_error_pct,
        "passed": relative_error_pct <= 10.0,
    }
