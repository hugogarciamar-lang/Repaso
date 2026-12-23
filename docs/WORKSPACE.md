# Workspace

The professional layout for Repaso. It replaces section 3 ("Replay page") of `DESIGN.md`. Colors, controls, words and motion in `DESIGN.md` still apply, with the changes in section 7 below.

Pictures: `docs/screens/workspace-review.jpg` and `docs/screens/workspace-map.jpg`. Source: the Paper file "Trajectory replay", screens "Workspace, Review" and "Workspace, Map".

## 1. Ideas we took, and what we didn't

| From | Idea | In Repaso |
|---|---|---|
| DaVinci Resolve | One workspace per job, and a node graph beside the timeline | Review, Map and Export |
| After Effects | Panels share a space through tabs, and timeline rows have fixed headers | Steps/Runs, Frames/Elements, and the tracks |
| FilmCraft | Viewer above a deep timeline, with a hint line at the bottom | The overall balance |

We take structure, never looks: no copied icons, colors, names or screens, and no code. **The memory track and the map are ours.** Keep everything else quiet around them.

## 2. Layout at 1440 × 900

```text
┌───────────────── top bar, 38: run name · workspaces · result ─────────────────┐
│ Steps | Runs   │                 Screen                  │ Step details        │
│ 272            │                 fills the rest          │ Time per app   288  │
│                │                 transport, 39           │                     │
├────────────────┼─────────────────────────────────────────┴─────────────────────┤
│ Frames |       │ Timeline: ruler, Phase, App, Actions, Memory, Checks          │
│ Elements       │                                                               │
└───────────────── hint line, 24: what you can do now · where data comes from ──┘
```

- Upper area 512, lower area 322. Panels are separated by a 2px gap showing `--color-bg`, with no borders around them.
- Every panel has a 32px header with its tabs or its name on the left and one fact or action on the right.
- **One selected step drives everything.** All panels read the same number from the player store.
- Dividers can be dragged, and sizes are remembered. Double-clicking a panel header fills the window with it, and doing it again restores it. No floating or dockable windows.
- Below 1100px the left panels fold away. Below 860px panels stack: screen, step details, timeline.

## 3. Review workspace

**Steps.** Phases fold. Rows are 25px. Steps after the critical one use `--color-text-3`.

**Runs.** Folders, one level deep, that the person makes. A dot shows the state: red to review, blue corrected, grey passed. A run lives in one folder. Folders are stored in the index database as names only. Files never move on disk.

**Screen.** As before: hover, element card, Before and After. Transport: previous failure, previous step, play, next step, next failure.

**Step details.** Name, reasoning, failure, correction. Then **Apps**: one bar split by time, and a row per app with steps, time and share. Pressing an app dims the others on the timeline.

**Frames.** Every screenshot as a small picture, 3 across, following the current step. Only visible ones exist on the page, and they use the 240px thumbnails.

**Elements.** The accessibility tree of the current screen. Pointing at a row outlines it on the screen, and pointing at the screen highlights the row. Only for runs with element data. Otherwise the tab says "This run has no element data".

## 4. Timeline

The track names stay fixed at the left, 104px wide. The playhead crosses every track.

| Track | Height | Shows |
|---|---|---|
| Phase | 28 | Blocks with names |
| App | 28 | Blocks in the app's color, darkened |
| Actions | 68 | One bar per step, taller when it took longer |
| Memory | 28 + 26 per extra fact, up to 3 visible, then it scrolls | Facts, see section 5 |
| Checks | 28 | A dot where each check can be tied to a step |

- "Steps" gives every step the same width. "Time" uses real durations, and is hidden when the run has none.
- Zoom with the slider or Ctrl + wheel. It zooms around the playhead.
- **A track without data isn't shown.** Never fill one with guesses.
- The red arc from the older design is gone. The memory track does its job.

## 5. Memory track

A fact is something the agent read and needed later.

- **Solid** from the step where it was read to the last step that used it.
- **Hollow, dashed and red** from there to the step where it was needed and not used. It ends with "not used for 156 steps".
- Facts that were never missed are grey. Failing ones come first.

**What it can and can't claim.** We don't see the model's memory. We see what its reasoning mentions and what its actions use. So the interface says "read", "used" and "not used", never "the agent remembered" or "forgot".

Version one is made by the reviewer: when marking a cause for a failure, they name the fact. That one sentence creates the bar. Finding facts automatically comes much later, and must be shown as a suggestion.

Add to `models.py`, stored in `edits.jsonl` with the other edits:

```python
class Fact(Model):
    kind: Literal["fact"] = "fact"
    id: str
    at: str
    author: str
    text: str                    # "Hold Norvik above its order total"
    read_step: str
    used_steps: list[str] = []
    needed_step: str | None = None   # set when it was needed and not used
```

`gap = needed_step - last(used_steps or read_step)`. For the sample: 218 - 62 = 156.

## 6. Map workspace

The run as a graph. **A node is a screen, and a line is a move from one to another.** It's computed from the steps, never stored.

**Building it**
1. Give each step a key: window title, the ids of its text boxes, buttons, links and rows, and the text of its status elements. Replace a number at the end of an id with `#`, so `queue-3` and `queue-7` count as the same.
2. Steps with the same key are one screen.
3. Hide screens seen for a single step behind "Show brief screens".
4. Count the moves between screens. Those are the lines.
5. Group screens by app.
6. The person can merge, split and rename screens. Save that as edits, so it survives.

Without element data, group by how similar the screenshots look, and say "Grouped by appearance".

**Checked on the sample run.** This finds 9 screens. Hiding the three brief ones and merging the message screen with its version without an attachment leaves the 5 in the picture: 77 message steps, 60 orders, 108 draft, 11 approved and 59 new message. The picture is slightly tidied: it counts 78, 60 and 12 approvals, while the code will find 77, 59 and 11 moves to "approved", because the sample switches to Mail right after the last one. The code's numbers are the right ones for tests.

**What it shows**
- The screen where it failed has a red line on the way out, with the step.
- The person's correction adds a dashed blue line, and a dashed screen if the agent never went there.
- A missed fact is a dashed red line from the screen where it was read to where it was needed.
- Clicking a screen shows its visits, steps, time, actions, and where it leads. The timeline highlights those steps.
- "Open step 218 in Review" goes back to the exact step.

Lay it out left to right in the order screens first appear, inside a box per app. Use a layout library (dagre or elkjs) before writing one. Draw at most 40 screens, then group the rest per app.

**This is a map of what the agent visited,** not of everything the app can do. Say "5 screens visited". Joining the maps of many runs into one map of an app is a later feature, and a valuable one.

## 7. Changes to DESIGN.md

- Panel text is 12px with a 16px line height. This replaces the 13px minimum, and nothing goes below 12.
- Fields and buttons inside panels are 26px tall. Transport buttons are 26px.
- Panels are separated by 2px gaps, not lines. Lines stay between sections inside a panel.
- New keys: `1` Review, `2` Map, `[` and `]` previous and next failure, `\` hide the left panels.

## 8. Build order

Finish the current milestone before starting this. Each part is its own PR.

| | Build | When |
|---|---|---|
| **W1** | Panel layout, tabs, hint line, Steps, Frames, step details with Apps. The Map and Export tabs are there, and say what they will hold | At the end of M1 |
| **W2** | Timeline tracks: Phase, App, Actions, with zoom | At the end of M1 |
| **W3** | Elements tab, linked both ways with the screen | With M3, hover |
| **W4** | Memory track, made by hand | With M4, corrections |
| **W5** | Run folders | With M6, the runs page |
| **W6** | Map | After M6. Its test is the sample numbers in section 6 |

**Test W1 with three runs:** the sample, the 12-step run with no times, apps or elements, and one real OSWorld run. Panels without data must explain themselves, not break.
