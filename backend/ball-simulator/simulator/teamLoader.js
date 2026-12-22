import { TEAMS } from "./teams.js";

const STYLES = ["pace", "spin"];

export function toSimTeam(doc) {
    const id = String(doc.code);
    return {
        id,
        name: doc.name,
        players: doc.players.map((p, i) => ({
            id: String(p.id ?? p._id ?? `${id}-${i + 1}`),
            name: p.name,
            bowls: p.bowls ?? null,
            keeper: Boolean(p.keeper),
        })),
    };
}


const problem = (status, message) => Object.assign(new Error(message), { status });

export function checkTeam(team) {
    const fail = (why) => { throw problem(400, `Team "${team.id}" cannot play: ${why}`); };
    if (!team.name) fail("it has no name");
    if (team.players.length < 11) fail(`it needs at least 11 players, it has ${team.players.length}`);
    if (new Set(team.players.map((p) => p.id)).size !== team.players.length) fail("two players share an id");
    if (team.players.some((p) => !p.name)) fail("a player has no name");
    if (!team.players.some((p) => p.keeper)) fail("it needs a wicketkeeper");
    const bad = team.players.find((p) => p.bowls && !STYLES.includes(p.bowls));
    if (bad) fail(`${bad.name} has bowls "${bad.bowls}", use "pace" or "spin"`);
    const keeper = team.players.find((p) => p.keeper && !p.bowls) ?? team.players.find((p) => p.keeper);
    if (team.players.filter((p) => p.bowls && p !== keeper).length < 5) fail("it needs at least 5 bowlers (one bowler may bowl 4 of the 20 overs)");
    return team;
}


export const allTeams = () => TEAMS.map((team) => checkTeam(toSimTeam(team)));


export async function loadTeams(Team, ids) {
    const isObjectId = (id) => /^[0-9a-f]{24}$/i.test(id);
    const others = ids.filter((id) => !TEAMS.some((team) => team.code === id));
    const docs = others.length
        ? await Team.find({ $or: [{ code: { $in: others } }, { _id: { $in: others.filter(isObjectId) } }] }).lean()
        : [];
    return ids.map((id) => {
        const team = TEAMS.find((t) => t.code === id) ?? docs.find((d) => d.code === id || String(d._id) === id);
        if (!team) throw problem(404, `There is no team "${id}"`);
        return checkTeam(toSimTeam(team));
    });
}


