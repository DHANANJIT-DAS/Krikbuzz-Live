import { pickWeighted } from "./random.js";

const FIRST_ELEVEN = 11;
const BOWLING_OPTIONS = 6;
const LAST_BATTER_PLACE = 6;

export function pickXI(squad, rng) {
    const all = squad.players.map((player, place) => ({
        player,
        place,
        allRounder: Boolean(player.bowls) && place < FIRST_ELEVEN,
    }));
    if (all.length === 11) {
        const keeper = all.find((p) => p.player.keeper && !p.player.bowls) ?? all.find((p) => p.player.keeper);
        return asTeam(squad, all, keeper);
    }

    const chosen = [];
    // Picks up to `count` players of one kind who are not in the team yet.
    const pick = (count, isWanted) => {
        for (let i = 0; i < count; i++) {
            const options = all.filter((p) => !chosen.includes(p) && isWanted(p));
            if (!options.length) return;
            chosen.push(pickWeighted(options.map((p, rank) => [p, options.length - rank]), rng));
        }
    };

    // A keeper who also bowls is used as keeper only when there is no other.
    pick(1, (p) => p.player.keeper && !p.player.bowls);
    if (!chosen.length) pick(1, (p) => p.player.keeper);
    const keeper = chosen[0];

    pick(3, (p) => p.player.bowls === "pace" && !p.allRounder);
    pick(1, (p) => p.player.bowls === "spin" && !p.allRounder);
    pick(2, (p) => p.allRounder);
    pick(BOWLING_OPTIONS - (chosen.length - 1), (p) => p.player.bowls);
    pick(4, (p) => !p.player.bowls);
    pick(11 - chosen.length, () => true);

    const battingPlace = (p) => (p.player.bowls ? p.place : Math.min(p.place, LAST_BATTER_PLACE));
    chosen.sort((a, b) => battingPlace(a) - battingPlace(b) || a.place - b.place);
    return asTeam(squad, chosen, keeper);
}


function asTeam(squad, chosen, keeper) {
    return {
        id: squad.id,
        name: squad.name,
        players: chosen.map((p) => ({
            id: p.player.id,
            name: p.player.name,
            bowls: p === keeper ? null : p.player.bowls,
            keeper: p === keeper,
            ...(p.allRounder && squad.players.length > 11 && { allRounder: true }),
        })),
    };
}
