# Adversaria

Adversarial subnet simulator and incentive-gaming detector for Bittensor.

Built for the 2026 Bittensor Global Hackathon, Track 2: Tools and Infrastructure.

## What it does
- Deterministic simulation: 24 miners, 12 validators, stake-weighted median consensus, Yuma-style weight clipping, emissions.
- Attack scenarios: collusion, Sybil clones, weight-copying.
- Detectors: weight-vector distance, identical quality traces, collusion affinity versus consensus.
- Honest baseline produces zero findings; same seed reproduces the same evidence.

## Run
Open `public/index.html` via any static server, or run tests:
`node --test tests/sim.test.js`

## Mainnet readiness
Static zero-cost deployment. Live readout uses read-only public Bittensor RPC endpoints; no keys, no custody, no paid infrastructure.
