# Open Historical Dynamics

It is the first playable prototype of **Open Historical Dynamics (OHD)**. It is a multi-scale historical simulation exploring social organization, information diffusion, individual agency, and emergent historical dynamics through grand strategy gameplay.

> **Repository status:** Experimental prototype. Implementation status and verification requirements are documented below; no result should be interpreted as a completed game or a reproduced historical outcome.

## Project overview

The prototype places the player in the Omi and neighboring regions of Sengoku Japan. The player can influence the campaign as Oda Nobunaga through appointments, communication, recruitment, provisions, and military operations. Other forces act under the same world clock.

The project aims to examine how people, households, organizations, and polities interact at different scales, while preserving observable traces of how social change emerged.

## Research questions

- How can group statistics coexist with a small number of concrete people in large populations without making long-run simulation costly?
- How do a person's information, motivations, and attention affect decisions, and how does communication disruption affect player and AI command?
- How do shared claims and coordinated action lead organizations to form, split, and merge?
- How do warfare, requisition, and local governance interact, and how can logs expose rules defects and imbalance?

## Current scope

The first import ships a runnable desktop prototype and its verification harnesses under [`game/`](game/). Design principles are under [`docs/theory/`](docs/theory/). Strategic-layer and battlefield experiment results are not published yet; they will be added only once reproducible and conclusive.

- **Verified (repeatable commands below):** hourly battlefield progression, base-camp relocation, ordinary-flag night return, village raiding, and save/load parity.
- **Implemented, not formally verified:** BOT-driven base-camp relocation, rescue behind enemy lines, and part of the intelligence concealment still need dedicated tests.
- **Design hypotheses:** kept in [`docs/theory/`](docs/theory/) and marked as proposals, not facts.

## Run the prototype

Open `game/index.html` in a browser (Edge or Chromium tested; no build step or local server required).

## Reproduce the experiments

```sh
cd game
node tasks22.cjs     # battlefield tasks: advance / recall / search / raid / night return
node parity22.cjs    # same-seed, same-input parity across nine concurrent battles
python ui22.py       # Edge UI walkthrough; requires Python 3 + Playwright + Edge
                     # regenerates noon22.png and dawn22.png
```

Seed 17 is used only for reproduction and is not part of the normal opening.

## Validation policy

Experiments must be reproducible and must not prewrite victory or defeat. Historical events can test simulation capability, but tests must not alter initial conditions merely to reproduce known outcomes.

## License and contributions

- Project code is licensed under **GPL-3.0-only**. See [`LICENSE`](LICENSE).
- Original research, design documents, and experiment reports are intended for **CC BY-SA 4.0**. See [`LICENSE-CONTENT`](LICENSE-CONTENT).
- Third-party materials and rights status must be recorded in [`THIRD_PARTY.md`](THIRD_PARTY.md).

Contributions are governed by [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Topics

`historical-simulation` · `agent-based-modeling` · `computational-social-science` · `multi-agent-systems` · `information-diffusion` · `emergent-behavior` · `grand-strategy` · `social-simulation`
