import { OVERS, MAX_OVERS_PER_BOWLER, phaseOf } from "./constants.js";
import { pickWeighted } from "./random.js";

// How much a captain wants each type of bowler in each phase (our own estimate).
const PREFERENCE = {
    powerplay: { pace: 3, spin: 1 },
    middle: { pace: 1, spin: 2 },
    death: { pace: 4, spin: 0.6 },
};

export function canBowlRemaining(left, quotas, justBowled) {
    let cover = 0;
    for (let i = 0; i < quotas.length; i++) {
        const most = i === justBowled ? Math.floor(left / 2) : Math.ceil(left / 2);
        cover += Math.min(quotas[i], most);
    }
    return cover >= left;
}

const ALL_ROUNDER_SHARE = 0.4;

// Returns the bowler's index in the team's player list.
export function chooseBowler(team, innings, rng) {
    const overIndex = innings.legalBalls / 6; // 0 for the first over
    const phase = phaseOf(innings.legalBalls);
    const left = OVERS - overIndex - 1;

    const quotas = team.players.map((p) => {
        if (!p.bowls) return 0;
        const figures = innings.bowling.find((b) => b.id === p.id);
        return MAX_OVERS_PER_BOWLER - (figures ? figures.legalBalls / 6 : 0);
    });

    const options = [];
    team.players.forEach((p, i) => {
        if (quotas[i] === 0 || p.id === innings.lastBowlerId) return;
        quotas[i] -= 1;
        if (canBowlRemaining(left, quotas, i)) {
            options.push([i, PREFERENCE[phase][p.bowls] * (quotas[i] + 1) * (p.allRounder ? ALL_ROUNDER_SHARE : 1)]);
        }
        quotas[i] += 1;
    });

    return pickWeighted(options, rng);
}
