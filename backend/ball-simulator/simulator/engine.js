import { EventEmitter } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { nextOutcome } from "./outcome.js";
import { applyBall, createState, getOpenOver } from "./rules.js";

export class MatchSimulator extends EventEmitter {
    #intervalMs; #saveTimeoutMs; #retryMs; #rng; #store; #teams; #plan; #playOnce;
    #state = null;
    #draft = null;
    #starting = null;
    #abort = null;
    #loop = null;

    constructor({ matchId, teams, store, plan = null, playOnce = false, intervalMs = 2500, saveTimeoutMs, retryMs = 200, rng = Math.random }) {
        super();
        this.matchId = matchId;
        this.#teams = teams;
        this.#store = store;
        this.#plan = plan;
        this.#playOnce = playOnce;
        this.#intervalMs = intervalMs;
        this.#saveTimeoutMs = saveTimeoutMs;
        this.#retryMs = retryMs;
        this.#rng = rng;
    }

    get running() { 
        return this.#abort !== null && !this.#abort.signal.aborted; 
    }

    
    get finished() { 
        return this.#playOnce && this.#state?.status === "completed"; 
    }

    get state() { 
        return this.#state; 
    }

    
    getOpenOver() { 
        return getOpenOver(this.#draft ?? this.#state); 
    }

    start() {
        this.#starting ??= this.#boot();
        return this.#starting;
    }

    async #boot() {
        this.#abort = new AbortController();
        const { signal } = this.#abort;
        try {
            const saved = await this.#store.load(this.matchId);
            if (saved && this.#teams.length > 2) saved.state.pool = this.#teams;
            this.#state = saved ? catchUp(saved) : createState(this.matchId, this.#teams, this.#plan);
        } catch (error) {
            this.#abort = null;
            this.#starting = null;
            throw error;
        }
        if (!signal.aborted && !this.finished) this.#loop = this.#run(signal);
    }

    
    async stop() {
        this.#abort?.abort();
        await this.#loop;
        this.#abort = this.#loop = this.#starting = null;
    }

    async #run(signal) {
        let next = performance.now();
        while (!signal.aborted) {
            await this.#bowl(signal);
            next = Math.max(next + this.#intervalMs, performance.now());
            await sleep(next - performance.now(), undefined, { signal }).catch(() => {});
        }
    }

    async #bowl(signal) {
        
        const draft = structuredClone(this.#state);
        const outcome = nextOutcome(draft, this.#rng);
        const ball = applyBall(draft, outcome);
        ball.at = new Date().toISOString();
        this.#draft = draft;

        while (!(await this.#trySave({ ball, outcome, state: draft }))) {
            if (signal.aborted) { 
                this.#draft = null; 
                return; 
            }
            await sleep(this.#retryMs);
        }

        this.#state = draft;
        this.#draft = null;

        this.#send("ball", ball);
        if (ball.overSummary) this.#send("over", ball.overSummary);
        if (ball.inningsEnd) this.#send("innings", { ...ball.inningsEnd, cycle: ball.cycle });
        if (ball.matchEnd) this.#send("match", { ...ball.matchEnd, cycle: ball.cycle });
        if (ball.matchEnd && this.#playOnce) this.#abort?.abort();
    }

    async #trySave(record) {
        let timer;
        try {
            const timeout = new Promise((_, reject) => {
                timer = setTimeout(() => reject(new Error("Save timed out")), this.#saveTimeoutMs);
            });
            await Promise.race([this.#store.save(this.matchId, record), timeout]);
            return true;
        } catch (error) {
            this.#send("saveFailed", { seq: record.ball.seq, error });
            return false;
        } finally {
            clearTimeout(timer);
        }
    }


    #send(event, payload) {
        for (const listener of this.listeners(event)) {
            try {
                Promise.resolve(listener(payload)).catch((e) => console.error(`"${event}" listener failed:`, e));
            } catch (e) {
                console.error(`"${event}" listener failed:`, e);
            }
        }
    }
}


export function catchUp({ state, laterOutcomes = [] }) {
    const copy = structuredClone(state);
    for (const outcome of laterOutcomes) applyBall(copy, outcome);
    return copy;
}
