// Harbor Cup — main: the game loop and the wiring.
// One job: own the frame, call input → match → crowd → render in that order,
// and set up a showcase state when the page is opened with ?shot=.
// The loop never changes a rule; the rules live in match.js and physics.js.

import { CANVAS_H, CANVAS_W } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { makeMatch, setupShot, updateMatch, PHASES } from './match.js';
import { makeCrowd, updateCrowd } from './crowd.js';
import { render } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const input = createInput(canvas);
const audio = createAudio();
const state = makeMatch();
const crowd = makeCrowd();

// A showcase state (?shot=kickoff|play|goal|fulltime) freezes the match so a
// screenshot always catches the same moment; the crowd still bounces.
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot && ['kickoff', 'play', 'goal', 'fulltime'].includes(shot)) {
  setupShot(state, shot, crowd);
}

const statusEl = document.getElementById('status');
let paused = false;
let last = performance.now();
let time = 0;

function announce() {
  if (!statusEl) return;
  const score = `${state.score[0]}–${state.score[1]}`;
  statusEl.textContent =
    state.phase === PHASES.FULLTIME
      ? `Full time. Harbor Blues ${state.score[0]}, Ember Reds ${state.score[1]}.`
      : `Harbor Blues ${state.score[0]}, Ember Reds ${state.score[1]}.`;
}

function frame(now) {
  const rawDt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += rawDt;

  input.poll(rawDt, now);
  const inp = input.state;

  if (inp.pausePressed && state.phase !== PHASES.TITLE) paused = !paused;
  if (inp.mutePressed) audio.toggleMute();
  if (inp.passPressed || inp.shootReleased || inp.click) audio.unlock();

  if (!paused) {
    updateMatch(state, inp, audio, crowd, rawDt);
    updateCrowd(crowd, rawDt);
  }
  render(ctx, state, crowd, time, audio.isMuted());
  announce();
  input.consume();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// For play-testing from the console: window.__harbor = { state, crowd }.
window.__harbor = { state, crowd };
