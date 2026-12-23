# Design

A dark editing room. The recorded screen is the only bright thing in it, and color means something every time it appears.

**Sources, in order of authority**
1. This file
2. The Paper file "Trajectory replay" (three screens: Runs; Replay, failure; Replay, corrected). Pictures of them are in `docs/screens/`
3. `docs/prototype.html`, for how it should feel in use. Open it in a browser. Its code is a sketch, not something to copy

## 1. What we learned from the references

Seen on their public sites and docs on 23 December 2026, not inside signed-in accounts.

| Product | What it does well | What we do with it |
|---|---|---|
| **Linear** | Several near-black layers split by hairlines, not shadows. Small, quiet type. Fast, short transitions (0.1 to 0.25 s) | Same discipline, with our own colors and type |
| **Laminar** | A run is a readable transcript: type, text and duration on each row. The recording stays in sync with it | The step list on the left |
| **Replay** | A viewer with the recording, a timeline under it and a clickable list of events | The overall layout |

**What none of the public material showed:** a line from a failure back to the step that caused it. That arc is our signature. Keep everything around it quiet.

Borrow habits, never identity: no logos, brand colors, icons or copied screens.

## 2. Tokens

`web/src/tokens.css` holds these and nothing else defines a color. The values come from the tokens in the Paper file, which won on 23 December 2026. `--color-edge-strong`, the bar colors and the marks are used in Paper but aren't Paper tokens yet.

```css
:root {
  color-scheme: dark;
  --color-bg: #121212;          /* behind the recorded screen */
  --color-panel: #1e1e1e;       /* side panels, top bar, cards */
  --color-control: #2a2a2a;     /* buttons, inputs */
  --color-active: #363636;      /* hover and selected */
  --color-line: #2c2c2c;        /* 1px separators */
  --color-edge: #383838;        /* border of buttons and cards */
  --color-edge-strong: #454545; /* border of the chosen segment, checkboxes */
  --color-text: #eaeaea;
  --color-text-2: #a6a6a6;      /* secondary */
  --color-text-3: #949494;      /* step numbers, durations */
  --color-fail: #ee8175;        /* failure only */
  --color-human: #7fb0ea;       /* anything a person did, focus, element ids */
  --color-app-1: #a8925c;       /* apps on the timeline */
  --color-app-2: #5b9189;
  --color-bar: #6e6e6e;         /* timeline bars */
  --color-bar-after: #333333;   /* timeline bars after the critical step */

  /* drawn on top of recorded screens, which are usually light */
  --mark-hover: #3b82d6;
  --mark-fail: #d9483a;
  --mark-human: #3b82d6;

  --font-sans: "Geist", system-ui, sans-serif;
  --font-mono: "Geist Mono", ui-monospace, monospace;
  --text-sm: 13px;  /* line height 18px */
  --text-base: 14px;/* line height 20 or 21px */
  --text-lg: 20px;  /* line height 26px, weight 600 */
  --radius-sm: 4px; --radius-md: 5px; --radius-lg: 6px;
}
```

**Rules**
- Red means the run broke. Never use it for delete buttons or form errors.
- Blue means a person did it, or the keyboard is here. Never use it as decoration.
- App colors appear only in the timeline and its app buttons.
- On a selected row, use `--color-text-2` for what is otherwise `--color-text-3`.
- Nothing is smaller than 13px. Weights are 400, 500 and 600.
- Mono is for ids and code only. Numbers use Geist with `font-variant-numeric: tabular-nums`.
- No shadows inside the layout. Only the floating cards may have one.
- Ship the fonts with the app. It must work offline.

## 3. Replay page

At 1440 × 900:

```text
┌──────────────────────────── top bar, 48 ────────────────────────────┐
│ steps, 280 │            recorded screen             │ inspector, 320 │
│            │            controls under it           │                │
├──────────────────────────── timeline, 204 ──────────────────────────┤
```

- The recorded screen gets all the space that's left and keeps its proportions.
- Below 1100 px the step list folds away behind a button. Below 860 px the page stacks: screen, timeline, inspector.

### Step list
Rows are 32 px: number, summary, duration. A header names each phase and its range. The selected row uses `--color-active`; the critical step's number is in `--color-fail`. Steps after it are at 60% opacity, because they follow a wrong action. The list follows the player and centers the current step, but stops following while the person is scrolling it.

### Recorded screen
- Shows the screen **before** the action, with the pointer where the action lands. "Show after action" switches to the result.
- Hover draws a blue outline that glides between elements, and opens the element card beside it.
- **Element card:** name, id, role, value, state, last changed. Rows without data are left out, not shown empty.
- A line under the screen says where hover data comes from: "From page structure", "From accessibility tree", "Detected from image" or "This run has no element data".
- On the critical step, the element the agent used has a red outline. The person's choice has a blue one.

### Inspector
Always starts with the step, its summary and what the agent was thinking. Then one of:

| State | Shows |
|---|---|
| Nothing marked | "Correct this step" and "Mark as wrong" |
| Critical step | Failure card, then "Correct this step" as the main button |
| Cause step | Which step it explains, with a button to go there |
| Picking | "Click the right element on the screen" and Cancel |
| Corrected | Correction card: element, what went wrong, step that caused it, why |
| After the critical step | "This happened after the mistake, so it stays out of the export." |

Rows in the failure card are evidence. Pointing at one lights up that element on the screen, and a step row jumps there.

### Timeline
Laid out like a video editor, with few controls. Top to bottom:
- **Ruler:** step numbers, spaced at least 56 px apart, with finer ticks between.
- **Clips:** one per phase, with its name in the corner. The clip holding the current step has the `--color-edge-strong` border. Along its top runs a filmstrip of the screens before each action, each thumbnail showing the step at its middle. Under it, one bar per step, taller when the step took longer.
- **App track:** a colored line per step showing the app.
- **Playhead:** a `--color-text` line through every track, with a handle on the ruler. Never red.
- Track names (Screens, Steps, Apps) sit in a 56 px column on the left, under the current step number.
- The cause is a white bar, the critical step red, a corrected step blue. The arc joins the first two, with its label in the middle: "Forgotten for 156 steps".
- The label's words depend on the failure type. Use "Forgotten for…" for state drift only. For the rest, use "Caused 156 steps earlier".
- Pointing at it shows a preview of that step. Dragging scrubs.
- App buttons show each app's share of time. Pressing one dims the other apps, but never the cause or the critical step.

## 4. Runs page

One question, answered at the top: how many runs need me? Then filters and a table with task, what went wrong, a small timeline with its arc, steps, length and status.

**A run nobody has reviewed has no known failure.** The Paper screen shows failure types on runs marked "To review". That's where this goes once failures are suggested automatically. Until then, those rows say "Failed" or "2 of 12 checks failed" from the run's own result, and the small timeline has no marker.

## 5. Keyboard

| Key | Does |
|---|---|
| ← → | One step back or forward |
| Shift + ← → | Ten steps |
| Space | Play or pause |
| F | Go to the critical step |
| C | Correct this step |
| W | Mark this step as wrong |
| Esc | Cancel picking |
| Ctrl or Cmd + Z | Undo the last edit |

Keys do nothing while someone is typing in a field.

## 6. Motion

| What | Time | Curve |
|---|---|---|
| Hover outline moving | 100 ms | ease-out |
| Agent pointer moving | 200 ms | `cubic-bezier(.2,.8,.2,1)` |
| Hover color on buttons | 120 ms | linear |
| Panels and pages | none | |

Changing step is instant, with no fades. Everything stops under `prefers-reduced-motion`.

## 7. Words

- Sentence case, plain verbs, no exclamation marks.
- Say what happened, then what to do: "This file isn't a run. Choose a folder that contains run.json."
- A button says what it does and keeps that name everywhere.
- Say "step", "run", "correction" and "failure". Don't say "trajectory", "span", "event" or "annotation" in the interface.
- Failure types in the interface: Grounding, Timing, Domain knowledge, Verification, State drift.

## 8. Quality floor

- Text contrast is at least 4.5 to 1.
- Everything works by keyboard, with a visible 2 px focus ring in `--color-human`.
- The timeline is a slider for screen readers, and announces the step number and summary.
- Color is never the only signal. The critical step also has a card, and its number is in the text.
- Every page has an empty, a loading and an error state before it counts as finished.

## 9. Avoid

Cards inside cards, gradients, glow, uppercase labels, icons without text on main actions, dashboards on the replay page, and any number that doesn't help someone decide what to do next.
