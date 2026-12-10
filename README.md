# SUSP.OS — Suspension Tuning Calculator

[![Live Demo](https://img.shields.io/badge/live%20demo-solocandy.github.io%2Fsusp--os-e2e8f0?style=flat-square)](https://solocandy.github.io/susp-os/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

A suspension tuning calculator for **Forza Horizon**, **Forza Motorsport** and **BeamNG.drive**.
Enter your car's stats and a handling target; SUSP.OS gives you springs, dampers, anti-roll bars,
alignment, brakes and differential, solved from suspension physics rather than guesswork.

![SUSP.OS PRO tier, Horizon mode — Balance Guide expanded in the sidebar beside the alignment, anti-roll bar, spring, damper, brake and differential output cards, with the Handling Balance bars below](docs/screenshot.png)

## Quick start

**[Open the live app](https://solocandy.github.io/susp-os/)**, or download `index.html` and open
it in a browser. No install, no server, no build step. After the first load it works offline.

## How it works

1. **Describe the car:** weight, front weight bias, drivetrain and build type (more geometry in higher tiers).
2. **Set a handling target:** ride stiffness, balance, damping character, differential intent.
3. **SUSP.OS solves it:** spring rates from ride frequency, dampers from damping ratio, an ARB
   split that hits your balance target, plus alignment, brake bias and diff lock.
4. **Type the values into the game.** Each card says how its values were reached, and warns
   when a target is out of reach.

Each tier has an in-app guide to what it adds (**?** → GUIDE), and **?** → GLOSSARY explains the terms.

## Tiers

| Tier | What it adds |
|---|---|
| **BEG** | Four feel sliders with a ★ preset per build, automatic ARB balance |
| **INT** | Per-axle ride and damping, ARB modes, alignment, brakes, diff type (Horizon), tyre sizes, custom layouts |
| **PRO** | Balance guide and mech-balance target, full chassis geometry, calibration, Vehicle DNA |

INT unlocks once you've opened the BEG guide, PRO once you've opened INT's. The full list is in
[TUTORIALS.md](docs/TUTORIALS.md#what-each-tier-adds).

## Games

The physics solve is the same in every game; only the output changes. **Horizon** and
**Motorsport** use the games' click scales (ARB / damper ceilings: Horizon 65 / 20, Motorsport
40 / 40). **BeamNG** outputs real units (N/m, N/m/s) snapped to its slider steps, with motion
ratios in PRO. Details: [PHYSICS.md](docs/PHYSICS.md#physical-unit-output-beamng-game-mode).

## Documentation

For maintainers:
- [CODE_MAP.md](docs/CODE_MAP.md) — how `index.html` is laid out, and which legacy code must not be deleted
- [SLIDERS.md](docs/SLIDERS.md) — every slider's range, tier, physical effect and balance direction
- [PHYSICS.md](docs/PHYSICS.md) — the Hz / spring / damper solve and the calibration constants
- [FORMULAS.md](docs/FORMULAS.md) — the handling-balance contributor formulas
- [ALIGNMENT.md](docs/ALIGNMENT.md) — camber / toe / caster targets and baselines
- [CODEC.md](docs/CODEC.md) — share codes and the field id table (never reuse an id)
- [PERSISTENCE.md](docs/PERSISTENCE.md) — localStorage keys and when to bump a version
- [PRESETS.md](docs/PRESETS.md) — factory presets and how to add one
- [VISUALS.md](docs/VISUALS.md) — the VISUALS column: each chart, scale, band, marker and colour
- [DNA.md](docs/DNA.md) — Vehicle DNA, a portable handling personality (PRO)
- [TUTORIALS.md](docs/TUTORIALS.md) — the guided tours, tier gating and what each tier adds
- [HINTS.md](docs/HINTS.md) — every ⓘ hint and piece of inline guidance, word for word
- [KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) — open gaps, deliberate limitations, rejected designs
- [IDEAS.md](docs/IDEAS.md) — parked designs, not scheduled
- [HISTORY.md](docs/HISTORY.md) — resolved incidents and why each one broke

## Development

Edit `index.html`, reload the browser. Run every test suite with:

```bash
f=0; for t in tests/*.js; do node "$t" || { echo "FAILED: $t"; f=1; }; done; [ $f = 0 ]
```

CI runs them, plus a browser smoke test, on every pull request. See [AGENTS.md](AGENTS.md) for
the working rules.

## Compatibility

- **Desktop:** Chrome/Edge 105+, Firefox 121+, Safari 15.4+
- **Mobile:** iOS Safari 15.4+, Android Chrome 105+
- Older browsers back to Chrome/Edge 87 and Safari 14.1 run the app, but the in-app guides
  can't fade the parts of the page they aren't pointing at (that needs CSS `:has()`)

## Feedback

[Open an issue](https://github.com/SoloCandy/susp-os/issues/new/choose) (a share code from
SHARE → COPY CODE helps), [start a discussion](https://github.com/SoloCandy/susp-os/discussions),
or email [soloc4ndy@gmail.com](mailto:soloc4ndy@gmail.com).

## AI use

Most of the code, tests and docs were written by [Claude](https://www.anthropic.com/claude)
through Claude Code; direction, review and in-game testing are the maintainer's. The physics
follows NumberlessMath's published calculator, and the key calibration constants come from
in-game measurement; the ones not calibrated yet are marked in [PHYSICS.md](docs/PHYSICS.md).
Tests check code against docs, not tunes against the game, so if a number looks wrong, please
[report it](https://github.com/SoloCandy/susp-os/issues/new/choose).

## Credits and license

Physics foundation: [NumberlessMath's Forza Suspension Calculator](https://docs.google.com/spreadsheets/d/1ySrVkgQpohIduhdLCwe99p3d6KmWXKgck5Uk-qDOlPw/edit?usp=sharing) (2020).
Released under the [MIT License](LICENSE).
