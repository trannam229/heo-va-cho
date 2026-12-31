# Brief for the agents that write the sports games

Working folder: this git worktree. Four agents work here AT THE SAME TIME, each on its own games. The core (section 2 of `docs/the-thao-moi.md`) is finished.

## Read first
1. `docs/the-thao-moi.md` (the spec, Vietnamese): sections 1, 2.3, 2.4, your games in section 3, 4 and 5.
2. The comments at the top of `js/stroke.js`, `js/party/form.js`, `js/party/list.js`, `js/party/base.js`, `js/party/kit.js`, the pose comment in `js/party.js`, `fineOf`/`strokeOf` in `js/moves.js`.
3. Two finished games as the pattern: `js/party/keo.js` + `keo-view.js` + `test/keo.test.mjs` + `tools/clips/keo.js`, and `js/party/boi.js` + `boi-view.js`. Match their quality of scenery, light, crowd, particles, sound and camera work.
4. `test/party.mjs`, `test/acts.mjs` (people that play sports in front of a simulated camera), `test/human.mjs`, `test/show.js`.

## What the player must feel
- **Sensitivity.** The tool on the screen follows the real hand in every frame (`fine.at(hand, ahead)`), never only on an event. A `start` event gives motion and a whoosh at once. A `stroke` is judged by when it really happened (`age`), never by when it arrived: keep a ball that was let through alive for the late window (about 0.2 s) before calling a miss, then catch the picture up without a jump. Small, gentle swings count, with less power. Say what happened in one word at once (early, late, perfect).
- **Real movement.** What the player does is what one does in the real sport, and the hero shows it: wind-up before, legs and hips first, contact exactly where the ball is, follow-through, recovery, small adjusting steps, eyes on the ball. Blend `form()` with `follow()`: the player's arm decides where the arm is, the form adds what a camera cannot see. Tools never pass through the body, feet never slide while they are planted, nothing pops.
- **Real physics.** Balls and sticks fly with gravity, drag, spin and bounce, integrated or solved in the rules module, the same for both players.
- **Juice.** Impact freeze of a few hundredths, sparks or dust, a trail, camera kick, crowd, sound for each kind of hit. All with what kit.js has already.

## Known limits of the core
- A brisk wind-up (about 0.45 s) is told as its own `stroke` about once in three. Your rules must choose the right one by time, `side`, direction and speed; never punish a wind-up as a miss.
- Raising a hand quickly can give a false `stroke`: outside the window of a ball it must do nothing at all.
- Arms are short: thrusts and lunges look small, so help them with the body, the camera and a trail.
- From behind, the body hides the hands: put the camera to the side and above, or the hero off the middle of the picture, so that tool and contact point are always seen.

## Files
Yours: `js/party/<id>.js`, `js/party/<id>-view.js`, `test/<id>.test.mjs`, `tools/clips/<id>.js`, `guide/<id>-N.mp4|webp`, and one shared module for your pair of games if it saves code.
Shared, only your own lines, with small exact edits (others edit them too; if an edit fails because the file changed, read it again and retry; never rewrite the whole file): your slides in `js/slides.js`, your texts under `// -- <id>` in `js/en.js`, your entry in `js/party/list.js`, icons in `vi.html` if one is really missing (then `node tools/pages.mjs`).
Core files (`js/stroke.js`, `js/party/form.js`, `js/heroes.js`, `js/party.js`, `js/moves.js`, `test/acts.mjs`, …): fix a real bug there with the smallest edit, run `test/stroke`, `test/form`, `test/moves`, `test/pose` after it, and tell it in your report. No changes of taste: other games stand on them.

## Rules
- Nothing is committed, stashed, reset or switched. Uncommitted work of others is in the tree.
- Kind `vs`, 1 or 2 players; one player plays against `Bot({ skill, rand })` with skill 0.15, 0.4, 0.7 (levels) and 1.2 (cannot be beaten: quicker than any person, but it still has to look human and must not cheat the rules).
- Two players share one camera and stand side by side: every gesture must work in half the picture, for a left-hander as well.
- Keys: left, right, up, down only, the whole game playable, two on one keyboard.
- The style of the code base: compact, comments in plain English that say why. Texts for the player in natural Vietnamese inside vi`...`, English in `js/en.js`; no unused entries.
- `kit.say` only with lines that are already recorded (see `test/voice.test.mjs`); otherwise use sounds and the cue.
- Light on the machine: at most one headless browser at a time, closed when done; tests under about a minute each. No allocations per frame in hot loops where easy to avoid. Do not use the app's Browser pane; take pictures the way `tools/clips.mjs` does (`SHEET=folder` gives a sheet of frames), into a folder of your own under the scratch directory /private/tmp/claude-501/s/887468251139/scratchpad.
- LOOK at your pictures with the Read tool: wind-up, contact, follow-through, both players, a tall phone screen (390x844) and a wide one. Fix what does not look like people playing that sport.

## Done
`node test/<id>.test.mjs` passes: `basics`, every edge of the rules, keys, bots (skill 1.2 beats a 0.6 player in at least 6 of 8; a 0.6 player beats skill 0.15), and simulated people through a simulated camera at 60, 30 and 15 fps, alone and in pairs, with small swings too. Also `lang`, `links`, `moves`, `pose`, `form`, `stroke` pass (failures that come only from another agent's unfinished game are fine: name them). `prize` pays more for a harder level (see `test/scores.test.mjs` and `edge`). Three guide films per game are made and match the slides.

Report in under 350 words: what is in each game, the measured share of strokes that count at 60/30/15 fps and the timing error, win rates of the bots, what you saw in the pictures, core changes, anything not met. Say plainly what you did not test.
