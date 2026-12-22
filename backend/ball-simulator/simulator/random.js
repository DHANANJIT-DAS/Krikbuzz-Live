
export function pickWeighted(options, rng) {
    let total = 0;
    for (const [, weight] of options) total += weight;
    let r = rng() * total;
    for (const [value, weight] of options) {
        r -= weight;
        if (r < 0) return value;
    }
    return options[options.length - 1][0];
}

// Bell-curve number with mean 0 and spread 1 (Box-Muller method).
export function gaussian(rng) {
    return Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
}

export function seededRng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
