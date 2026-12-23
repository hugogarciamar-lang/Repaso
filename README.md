
<p align="center">
  <img alt="Repaso logo" src="docs/media/logo.svg" width="112" height="112">
</p>

<h1 align="center">Repaso</h1>

<p align="center">
  <b>Find the step that broke your agent.</b><br>
  Replay a computer-use agent's run, see where it went wrong, and turn the fix into training data.
</p>

<p align="center">
  Built by <a href="https://github.com/hugogarciamar-lang">Hugo García</a> at The CUA Company
</p>

<p align="center">
  <img alt="Built with TypeScript" src="https://img.shields.io/badge/built_with-TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white&labelColor=1e1e1e&color=3178C6">
  <img alt="React" src="https://img.shields.io/badge/React-1e1e1e?style=flat-square&logo=react&logoColor=white&labelColor=1e1e1e&color=3a3a3a">
  <img alt="Python 3.12" src="https://img.shields.io/badge/Python_3.12-1e1e1e?style=flat-square&logo=python&logoColor=white&labelColor=1e1e1e&color=3776AB">
  <img alt="FastAPI" src="https://img.shields.io/badge/FastAPI-1e1e1e?style=flat-square&logo=fastapi&logoColor=white&labelColor=1e1e1e&color=009688">
</p>

<p align="center">
  <img alt="Scrubbing through a 318-step run, jumping to the failure at step 218, then to its cause at step 62" src="docs/media/tour.gif" width="100%">
</p>

<p align="center"><sub>The real app, on an invented run that a reviewer has already marked.</sub></p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#what-works-today">What works today</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="docs/ARCHITECTURE.md">Architecture</a> ·
  <a href="docs/DESIGN.md">Design</a>
</p>

## Why

Computer-use agents are starting to take on jobs that last hours. When one fails, the log is hundreds of screenshots long, and **the step that broke it is often not the step that caused it.**

In the run above, the agent approves an invoice it should have held at **step 218**. The reason is at **step 62**, where it read the rule and then never used it again. Repaso is built to find that link quickly, and to let a person fix it.

The one number we care about: **human minutes per verified run.**

## Quick start

You need [uv](https://docs.astral.sh/uv/) and [Node.js](https://nodejs.org).

```shell
git clone https://github.com/hugogarciamar-lang/Repaso.git
cd Repaso/web
npm install
npm run build
cd ../backend
uv run replay open ../samples/sample_run
```

Your browser opens on a sample run: 318 steps, 41 minutes and 12 invoices, all invented. Go to step 218, read the agent's reasoning, then look at step 62.

| Key | Does |
|---|---|
| <kbd>←</kbd> <kbd>→</kbd> | One step back or forward |
| <kbd>Shift</kbd> + <kbd>←</kbd> <kbd>→</kbd> | Ten steps |
| <kbd>Space</kbd> | Play or pause |
| <kbd>F</kbd> | Go to the failure, once the run has one marked |

## What works today

Repaso is early and changing fast. It opens runs saved in its own format. Importing from other tools comes next.

| | | |
|---|---|---|
| ✅ | **Replay** | The screen before and after every action, with the agent's pointer and reasoning |
| ✅ | **Timeline** | Phases, screenshots, time per step and time per app. Drag to scrub |
| ✅ | **Cause and failure** | A line from the step that failed back to the step that caused it |
| ⬜ | **Import** | Next up: real runs from OSWorld 2.0 |
| ⬜ | **Inspect** | Point at anything on the screen to see its name, value and state |
| ⬜ | **Correct** | Mark the failure and pick the right action, inside the app |
| ⬜ | **Export** | Clean JSONL for fine-tuning, with a reason for everything left out |
| ⬜ | **Redact** | Remove personal data from images and text before anything is shared |

## How it works

```mermaid
flowchart LR
    A[Agent run] --> B[Importer]
    B --> C[(Run folder)]
    C --> D[Repaso]
    D -- your corrections --> C
    C --> E[Training data]
```

A run is a folder you can open, copy and delete:

```text
sample_run/
  run.json       the task, the phases and the checks
  steps.jsonl    what the agent did, never edited
  edits.jsonl    what people changed, only ever added to
  blobs/         screenshots and screen elements
```

Three ideas hold it together:

- **A correction is a branch.** If you fix step 218, the steps after it still followed the wrong action, so they must never be exported as if they came from your fix.
- **Missing data stays missing.** Repaso never invents a time, an element or a reason.
- **Every source is named.** You can always see whether text was written by the model or by a person.

The full schema and rules are in [ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Privacy

Runs can contain anything that was on a screen, so Repaso is local by design. The server listens only on `127.0.0.1`, refuses requests from other websites, sends no telemetry and calls no outside service. Your own runs belong in `data/`, which Git ignores.

## Development

```shell
cd backend
uv run pytest

cd ../web
npm test
```

Developed on Windows. The commands above also work on Linux.

Found a bug, or have a failed run that would make a good test? [Open an issue](https://github.com/hugogarciamar-lang/Repaso/issues). Please don't attach runs that show real people's data.

---

<p align="center"><sub><b>Repaso</b> is Spanish for going back over something to check it. It also contains <i>paso</i>, a step.</sub></p>
