// Ember Clash — the match.
// Owns the round flow: title, round intro, the fight itself, the round end
// and the match end. It never moves a fighter; it only decides when rounds
// start and end, who won them, and what the banner should say. It also holds
// the match mode ('versus', 'cpu-rival', 'cpu-rookie'), set by the main loop
// when a match starts, so the HUD can say how the match is being played.
//
// The deciding round is announced as FINAL ROUND, not ROUND 3, so the stakes
// read at a glance; when the match is won, the winner's `victory` flag is set
// and the renderer draws the victory pose on the match-end screen.

import { ROUND_TIME_SECONDS, ROUNDS_TO_WIN } from './config.js';

const INTRO_FRAMES = 95;
const FIGHT_WORD_AT = 55;
const ROUND_END_FRAMES = 150;

export class Match {
  constructor(fighters) {
    this.fighters = fighters;
    this.state = 'title';
    this.stateTime = 0;
    this.round = 1;
    this.wins = [0, 0];
    this.timerFrames = ROUND_TIME_SECONDS * 60;
    this.banner = null;
    this.winner = -1;
    this.roundWinner = -1;
    this.roundEndReason = '';
    this.draws = 0;
    // How the match is played: 'versus' for two humans on one keyboard,
    // 'cpu-rival' or 'cpu-rookie' when Player 2 is the CPU. The HUD reads it.
    this.mode = 'versus';
  }

  startMatch() {
    this.wins = [0, 0];
    this.round = 1;
    this.winner = -1;
    this.fighters[0].wins = 0;
    this.fighters[1].wins = 0;
    this.startRound();
  }

  startRound() {
    const [a, b] = this.fighters;
    a.reset(300, 1);
    b.reset(660, -1);
    this.timerFrames = ROUND_TIME_SECONDS * 60;
    this.state = 'intro';
    this.stateTime = 0;
    // Round 3 only ever happens at one round each, so it is the decider.
    // (A draw replays the same round number, so `round >= 3` also covers a
    // replayed decider after a drawn FINAL ROUND.)
    const deciding = this.round >= 3;
    this.banner = deciding
      ? { main: 'FINAL ROUND', sub: 'One round each — winner takes the rooftop' }
      : { main: `ROUND ${this.round}`, sub: 'First to 2 rounds takes the rooftop' };
    this.roundWinner = -1;
    this.roundEndReason = '';
  }

  // One logic frame. Returns nothing; the main loop reads state and banner.
  update() {
    this.stateTime++;
    if (this.state === 'intro') {
      if (this.stateTime === FIGHT_WORD_AT) this.banner = { main: 'FIGHT!', sub: '' };
      if (this.stateTime >= INTRO_FRAMES) {
        this.state = 'fight';
        this.stateTime = 0;
        this.banner = null;
      }
      return;
    }
    if (this.state === 'fight') {
      this.timerFrames--;
      const [a, b] = this.fighters;
      if (a.state === 'ko' || b.state === 'ko') {
        this.endRound(a.state === 'ko' ? 1 : 0, 'K.O.!');
        return;
      }
      if (this.timerFrames <= 0) {
        if (a.health === b.health) {
          this.draws++;
          this.endRound(-1, 'DRAW');
        } else {
          this.endRound(a.health > b.health ? 0 : 1, 'TIME UP');
        }
      }
      return;
    }
    if (this.state === 'roundEnd') {
      if (this.stateTime >= ROUND_END_FRAMES) {
        if (this.winner >= 0) {
          this.state = 'matchEnd';
          this.stateTime = 0;
        } else {
          this.startRound();
        }
      }
    }
  }

  endRound(winnerIndex, reason) {
    this.roundWinner = winnerIndex;
    this.roundEndReason = reason;
    if (winnerIndex >= 0) {
      const banner = {
        main: reason,
        sub: `${this.fighters[winnerIndex].name} takes round ${this.round}`,
      };
      this.wins[winnerIndex]++;
      this.fighters[winnerIndex].wins++;
      if (this.wins[winnerIndex] >= ROUNDS_TO_WIN) {
        this.winner = winnerIndex;
        // The winner strikes the victory pose on the match-end screen.
        this.fighters[winnerIndex].victory = true;
        banner.sub = `${this.fighters[winnerIndex].name} takes the rooftop!`;
      } else {
        this.round++;
      }
      this.banner = banner;
    } else {
      this.banner = {
        main: reason,
        sub: this.draws > 1
          ? `No round won — the round is fought again (draw ${this.draws})`
          : 'No round won — the round is fought again',
      };
    }
    this.state = 'roundEnd';
    this.stateTime = 0;
  }

  get timerSeconds() {
    return Math.max(0, Math.ceil(this.timerFrames / 60));
  }
}
