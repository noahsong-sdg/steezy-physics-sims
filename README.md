# atom planetarium

Interactive physics explainers that run in your browser. You can spin up a plasma centrifuge, fire a deuterium beam at a tritium target, walk through a microreactor, or store energy in a superconducting magnet, and watch what the physics does.

[Open atom planetarium](https://atom-planetarium.pages.dev/)

## What's inside

- **Single-particle mass filter.** Ions of two masses orbit in crossed electric and magnetic fields. You change the field, the voltage and the ion energy, and you see which species reaches the wall.
- **Marathon.** A plasma centrifuge that separates fuel isotopes, and a beam-driven neutron source. Both are based on Marathon Fusion's published work.
- **Antares.** A microreactor overview, recorded SiC material calculations, and particle-accelerator basics.
- **SMES.** A superconducting magnetic energy storage study: coil field, stress, quench and cost.

The project began with Marathon Fusion's papers and [this plasma mass-filter tutorial](https://w3.pppl.gov/~fisch/fischpapers/2018/Zweben_PMF_POP18.pdf).

Caveats:

- The models are teaching models. They do not predict the performance of any company's hardware.
- Animations show illustrative geometry and particle flight. They are not resolved fields or trajectories.
- A numerical check shows the code solves its equations. It does not show the equations match an experiment.

## Develop

```sh
npm ci
npm test
npm run typecheck
npm run build
```

Run the browser tests after a build:

```sh
npx playwright test --project=desktop
```

The [Rust particle kernel](scientific/rust-particles/README.md) runs the supported browser particle simulations. The TypeScript solver is the reference and handles the modes Rust does not support.

Writing rules for the site are in [AGENTS.md](AGENTS.md).
