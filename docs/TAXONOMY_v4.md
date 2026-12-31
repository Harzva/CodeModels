# CodeModels v4 Taxonomy & Purity Contract (`TAXONOMY_v4.md`)

> Single normative reference for the four-pillar CodeModels taxonomy, dual-threshold anti-disguise Data-to-Logic Ratio (DLR) purity tiers, asset boundaries, Memory-as-Code reflex caching, and Heuristic Learning synthesis.

---

## 1. Three-Layer Official Narrative

| Layer | Label | Role |
| :--- | :--- | :--- |
| **Epistemic Goal** | **Model Anything** | Represent reasoning, worlds, physical assets, and lived experience as explicit, inspectable computable models. |
| **Compile-Time Action** | **Code Anything / Compile Anything** | Use AI, evolutionary search, VLM measurement, or program synthesis *offline* to compile knowledge into auditable code. |
| **Runtime Asset (SSOT)** | **CodeModels** | Deploy 0-Weight, 0-Token, zero-network, human-auditable pure code across four orthogonal pillars. |

中文口径：**离线借 AI 炼出纯代码模型，上线 0 权重 · 0 Token 推理。**

---

## 2. Four Orthogonal Pillars (`pillar`)

| Pillar ID | Name | Runtime / Offline I/O Signature | Concrete Catalog Entries |
| :--- | :--- | :--- | :--- |
| `code-model` | **P1 · Code-as-Model** | `Obs x -> Pred / Action y` (0-Weight, 0-Token inference, control, heuristics) | `pybot`, `beating-neural-nets-cifar100`, `beating-neural-nets-imagenet-go`, `envpool-atari-heuristics`, `funsearch`, `alphadev`, `alphaevolve-results`, `interpreter-py`, `pirl`, `pi-prl`, `imodels`, `agent-humanoid-retargeter`, `interpretml-interpret`, `dlib-face-trees`, `formula-ai-pilots` |
| `code-asset` | **P2 · Code-as-Asset** | `Intrinsic Params θ × t -> Editable Mesh / Shader / Scene` (`>= 2` non-camera semantic edit axes) | `nobody-webgpu`, `mote-living-planet`, `let-me-paper-world`, `makehuman-parametric-face` |
| `memory-code` | **P3 · Memory-as-Code** | `(Trajectory τ_t, M_t) -> M_{t+1}` (deterministic 0-Token reflexes & programmatic world models) | `worldcoder`, `poe-world`, `autocompile`, `dreamcoder`, `evolution-kernel` |
| `code-factory` | **P4 · Code-Factory** | `(Data / VLM / Search) => Artifact ∈ {P1, P2, P3}` (offline compilers & synthesis frameworks) | `photoskin-skill`, `openevolve`, `shinkaevolve`, `openalpha-evolve`, `llm4ad`, `llm4ad-next`, `eoh`, `reevo`, `llamea`, `thetaevolve`, `quantevolve`, `pysr`, `symtorch`, `llm-sr`, `dso`, `gplearn`, `pyoperon`, `pictor-visual-program`, `live-svg-vectorization` |

Every entry also records a `ledger` block (`compile_origin`, `compile_badge` `< 14` chars, `runtime_label` `< 18` chars, `dlr_ratio`, `prior_schema`, `audit_ref`) and a `preview` card spec (`thumb`, `equation`, `metric-flow`, or `memory-pipe`). Lineage edges via `compiled_by` form a verified acyclic DAG (`scripts/audit_purity.py`).

---

## 3. Purity Tiers & Dual-Threshold Anti-Disguise DLR

Static purity analysis (`scan_artifact_source()` in `scripts/audit_purity.py`) strips comments and computes the **Data-to-Logic Ratio (DLR)**:

```text
DLR = baked_data_bytes / max(1, total_code_bytes)
```

### Hard Smuggling Blocks (Automatic `REJECTED`)
- Binary weight references: `.onnx`, `.safetensors`, `.gguf`, `.pt`, `.pth`, `.ckpt`, `.pb`
- Embedded raster data URIs: `data:image/...`
- Raw framebuffer dumps: `putImageData(...)`
- Unrolled MLP / dense linear layers with fan-in `> 32` (both algebraic `c_i * x_i` sums and dense weight arrays/matrices)
- Baked vertex RGB tables with `>= 1024` entries (hex color lists, `[r, g, b]`/`[r, g, b, a]` triples, or flat color arrays `>= 3072` values)

### Dual-Threshold Classification
| Purity Tier (`purity_tier`) | Mathematical Rule | Meaning |
| :--- | :--- | :--- |
| **`tier-a-symbolic`** | `DLR <= 0.15` **OR** `baked_data_bytes <= 16384` (and zero hard blocks) | Pure algorithms, closed-form equations, shallow rule trees, procedural code, or compact controllers with small lookup tables (e.g. a 5 KB PID controller with a 1 KB LUT stays `tier-a-symbolic`). |
| **`tier-b-measured-prior`** | `0.15 < DLR <= 0.50` **AND** `baked_data_bytes > 16384` (and zero hard blocks) | Explicit procedural runtime engine paired with disclosed compact semantic/measured parameter tables. **MUST** declare non-empty `prior_schema`, non-empty `compile_origin`, and `>= 2` non-camera `intrinsic_edit_axes`. |
| **`factory-offline`** | `code-factory` or `L2_factory` compiler | Runs offline to emit standalone artifacts; not billed as a runtime prediction model. |
| **`REJECTED`** | Any hard block **OR** (`DLR > 0.50` **AND** `baked_data_bytes > 16384`) | Disguised neural weights, baked rasters, or opaque lookup dumps. |

> **Honest Disclosure Note**: Where catalog entries wrap upstream repositories whose exact runtime tables have not been uniformly re-measured in one bundle, `ledger.dlr_ratio` records `"unmeasured"` rather than fabricated precision. When real measurements are known (e.g. `nobody-webgpu` ~1/3 of a 3.3 MB single-HTML build, `DLR ~0.33`), the exact estimate and table contents are disclosed explicitly in `static_lookup_note` and `prior_schema`.

---

## 4. Asset Purity Boundary (`code-asset`)

| Accepted Standalone Parametric Code | Excluded / Out-of-Scope |
| :--- | :--- |
| **`nobody-webgpu`** (`EddizEge/nobody`, `tier-b-measured-prior`): 165K-vertex mesh, 51,855 480 Hz soft-tissue units, 34,800 water particles, blood/melanin optics + disclosed Gemini 9-view measured tables (`12,000` creases, `17,196` spots, `104×104` coarse color grid, `31` cross-age stats; DLR ~0.33). Zero neural weights, zero image/audio files, zero 3D scans. | **Monolithic DCC Desktop Suites** (e.g. full Blender / Maya / Houdini applications): general-purpose authoring binaries, not compact standalone parametric code artifacts. |
| **`photoskin-skill`** (`EddizEge/photoskin`, `code-factory` / `factory-offline`): offline compiler producing standalone WGSL skin shaders. | **Neural Rendering / Generative Predictors** (diffusion checkpoints, NeRF/3DGS neural decoders, ONNX/TensorRT face predictors). |
| **`makehuman-parametric-face`** (`tier-b-measured-prior`): explicit anatomical morph-target interpolation rules and parametric topology tables. | **Baked Raster / Scan Smuggling**: base64 textures, `putImageData` dumps, or `>= 1024`-entry baked vertex RGB tables masquerading as code. |
| **`mote-living-planet`**, **`let-me-paper-world`** (`tier-a-symbolic`): standalone procedural WebGL worlds with `>= 2` intrinsic semantic axes. | **Camera-Only Parameterizations**: axes restricted to `orbit`, `zoom`, `pan`, `dolly`, `turntable`, `fov`, `yaw`, `pitch`, `roll`, `viewpoint`, `view_angle`, or `rotate_view` do **not** qualify as intrinsic semantic edit axes. |

---

## 5. Memory-as-Code Reflex Caching (`memory-code`)

CodeModels distinguishes **compiled experiential memory** from prompt orchestration:

- **Included (`memory-code`, compiled offline into 0-Token reflexes / models)**:
  - **`worldcoder`**: synthesizes executable Python transition/reward world models from interaction logs for BFS/MCTS planning.
  - **`poe-world`**: represents complex dynamics as products of synthesized Python programmatic experts paired with MCTS planning.
  - **`autocompile`**: Clingo Answer Set Programming trace compiler mining deterministic job graphs and conflict-resolved orderings from agent traces.
  - **`dreamcoder`**: wake-sleep program induction with library compression into reusable lambda-calculus programs.
  - **`evolution-kernel`**: sandboxed git-worktree evolution loop scoring candidate code edits offline and committing accepted winners with an auditable ledger.
- **Excluded (`data/disqualified.json`)**: raw runtime-LLM `SKILL.md` packs, uncompiled DSPy/LangGraph prompt templates, VCR response cassettes, or hybrid LLM fallback routers that still invoke neural APIs when handling unseen states.

---

## 6. Heuristic Learning Synthesis

Verified findings from **`Trinkle23897/beating-neural-nets`** (audited in `data/catalog.json` at commit `5f1ed960873378e78cd0995acb91299dd13faecc`) anchor CodeModels' empirical case for compile-time search plus deterministic runtime code:

1. **CIFAR-100 (No-Imports)** (`beating-neural-nets-cifar100`): the 1.62 MB (`1,624,148 B`) native C rule classifier pairs `native/rules.c` (525 lines) with learned vote table `weights/rules` (`1,616,308 B`) to reach **72.07%** official test accuracy (between ResNet-20 at 69.06% and ResNet-164 at 75.67%) without external imports or neural forward passes, alongside byte-constrained 758 B–69 KB Python/Wasm/assembly variants (`py42`: 1,704 B, `wasm42`: 1,696 B).
2. **ImageNet-1K Fisher + Ridge** (`beating-neural-nets-imagenet-go`): a 237-line Fisher-vector + closed-form Ridge regression recognizer (`imagenet/6.3/model/model.py` loading closed-form linear weights solved via `solve(X.T @ X + D, X.T @ Y)`) achieves **66.0% top-1 / 83.9% top-5** accuracy (surpassing AlexNet) with zero `nn.Module` layers and zero gradient descent.
3. **19×19 Go MCTS Pattern Tables** (`beating-neural-nets-imagenet-go`): C++ MCTS engine (`go/6.3/selected/solution.h`) paired with learned static Go shape/pattern policy tables (`policy.bin`: 34.86 MiB in v6.3; 42.23 MiB in v6.2).

**Core Heuristic Learning Principles for CodeModels**:
1. **Separate Compile-Time from Runtime**: search, measure, and solve offline; ship deterministic, inspectable pure code at runtime.
2. **Disclose Every Prior Honestly**: report exact table byte counts, `prior_schema`, `DLR`, and upstream licensing/LFS caveats — never disguise packed tables or training photos (`photos.c` variants) as pure symbolic rules.
3. **Prefer Intrinsic Generalization Over Memorization**: enforce explicit rules, mathematical operators, and `>= 2` non-camera semantic edit axes so artifacts generalize beyond cached inputs.

---

## 7. Automated Verification Commands

```bash
python3 scripts/audit_purity.py --repo-root . --min-entries 43
python3 scripts/audit_purity.py --repo-root . --min-entries 43 --json
python3 -m unittest tests/test_purity_gate.py
```

All thumbnails (`./assets/thumbs/*.svg`) must be valid XML SVGs with `viewBox="0 0 320 180"`, strictly `< 15360` bytes, zero `<image>`, zero `<script>`, zero `data:image`, zero external URLs (other than exact `xmlns="http://www.w3.org/2000/svg"`), zero banned colors (`#2d6b50`, `#090d16`, `#0d1117`, `#0f172a`), and zero green HSL hues (`80° <= H <= 170°` with `S > 0.12` and `0.08 < L < 0.92`).
