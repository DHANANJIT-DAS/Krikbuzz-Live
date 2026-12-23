import { matchEvents, startDemo, startMatch, stopAll } from "./runSimulator.js";

let stopping = false;
async function stop(exitCode = 0) {
    if (stopping) return;
    stopping = true;
    await stopAll();
    process.exit(exitCode);
}
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());

matchEvents.on("ball", (id, b) => {
    console.log(`#${b.seq}  ${b.score.overs.padStart(4)}  ${b.label.padEnd(5)} ${b.score.runs}/${b.score.wickets}  ${b.text}`);
});
matchEvents.on("saveFailed", (id, { seq, error }) => console.error(`Ball #${seq} was not saved, trying again: ${error.message}`));
matchEvents.on("match", (id, result) => {
    console.log(`MATCH OVER: ${result.text}`);
    if (matchId) stop(); 
});


const startSimulation = async (matchId, teamA, teamB, winner, decision) => {
    try {
        const simulator = (matchId && teamA && teamB)
            ? await startMatch({ matchId, teamIds: [teamA, teamB], toss: winner && { winner, decision } })
            : await startDemo(matchId);
        console.log(`Match "${simulator.matchId}" is running.`);
    } catch (error) {
        console.error(`Could not start: ${error.message}`);
        await stop(1);
    }
}

export default startSimulation;


