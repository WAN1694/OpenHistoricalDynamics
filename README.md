# Open Historical Dynamics

**山河之间** is the first playable prototype of **Open Historical Dynamics (OHD)**. It is a multi-scale historical simulation exploring social organization, information diffusion, individual agency, and emergent historical dynamics through grand strategy gameplay.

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

This repository is in an experimental setup stage. The downloadable implementation, test entry points, and runtime evidence should be recorded separately as they become available.

- **Verified:** only features that have repeatable commands and recorded results belong here.
- **Implemented, not formally verified:** require a direct description and a validation checklist.
- **Design hypotheses:** remain explicitly testable ideas, not assumptions presented as fact.

## Validation policy

Experiments must be reproducible and must not prewrite victory or defeat. Historical events can test simulation capability, but tests must not alter initial conditions merely to reproduce known outcomes.

Until imported runtime files are supplied and reviewed, no desktop launch or experiment command is claimed to work.

## License and contributions

- Project code is licensed under **GPL-3.0-only**. See [`LICENSE`](LICENSE).
- Original research, design documents, and experiment reports are intended for **CC BY-SA 4.0**. See [`LICENSE-CONTENT`](LICENSE-CONTENT).
- Third-party materials and rights status must be recorded in [`THIRD_PARTY.md`](THIRD_PARTY.md).

Contributions are governed by [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Topics

`historical-simulation` · `agent-based-modeling` · `computational-social-science` · `multi-agent-systems` · `information-diffusion` · `emergent-behavior` · `grand-strategy` · `social-simulation`

## 中文版

请参阅 [`README.zh-CN.md`](README.zh-CN.md)。
