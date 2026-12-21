# Retirement Portfolio Lab

Interactive historical retirement portfolio research and Monte Carlo simulations. This repository preserves the website source from the ChatGPT Site.

## Run locally

No application build, backend, API key, database or Node.js dependency is needed.

The full source and data are in `retirement-portfolio-lab.zip`. After cloning this repository, extract the archive into the repository root before running the site.

```sh
python -m zipfile -e retirement-portfolio-lab.zip .
python -m http.server 8000 --directory dist
```

Visit http://localhost:8000. All historical calculations and Monte Carlo simulations run locally in the browser.

## Files

- `dist/index.html`, `dist/style.css`, `dist/app.js`: interactive dashboard.
- `dist/data.js`: historical inputs and precomputed data.
- `dist/model.js`: retirement portfolio calculations.
- `dist/worker.js`: browser background worker for Monte Carlo simulations.
- `dist/plotly.min.js`: bundled charting library.
- `scripts/`: QQQI update and mixed-income model test scripts from the original Site checkout.

The historical sources and assumptions are documented on the dashboard's Methodology tab. The original full historical data-generation pipeline is not included in the published Site checkout; the supplied dashboard is usable as-is.

Run the mixed-income test with Node.js from the project directory:

```sh
node scripts/test_mix.cjs
```

## Hosting

Serve the contents of `dist/` at the desired site root using any static web server.
Keep this repository private until you verify third-party market-data redistribution terms and library licenses. No automatic public deployment is configured.
