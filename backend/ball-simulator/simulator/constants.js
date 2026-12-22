export const OVERS = 20;
export const BALLS_PER_INNINGS = OVERS * 6;
export const MAX_WICKETS = 10;
export const MAX_OVERS_PER_BOWLER = 4;


export const phaseOf = (legalBalls) => {
    if (legalBalls <= 36) return "powerplay";
    else if (legalBalls <= 90) return "middle";
    else return "death";
}

export const oversText = (legalBalls) => `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

export const runRate = (runs, legalBalls) => legalBalls === 0 ? 0 : Math.round((runs * 600) / legalBalls) / 100;

export const bucketFor = (runs) => (runs <= 5 ? "0-5" : runs <= 10 ? "6-10" : "11+");