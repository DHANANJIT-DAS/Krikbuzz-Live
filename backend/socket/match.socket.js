import { randomUUID } from "node:crypto";
import EventEmitter from "node:events";
import jwt from "jsonwebtoken";
import { WebSocketServer } from "ws";
import Ball from "../models/ball.model.js";
import { loadScorecard } from "../controllers/match.controller.js";
import { scorecardOf } from "../ball-simulator/simulator/scorecard.js";


const PING_MS = 30_000;
const MAX_WAITING_BYTES = 1_000_000;
const REMEMBERED_BALLS = 150; 
const REMEMBERED_LINES = 60;

export const eventHandler = new EventEmitter({captureRejections: true});
eventHandler.on("error", (error) => console.error("A match listener failed:", error));

const liveMatch = new Map();

export const isWatched = (matchId) => liveMatch.has(matchId);

export function startMatchSocket(server) {

    const sockets = new Map();
    const onlineUsers = new Map();
    const recent = new Map();

    const wss = new WebSocketServer({
        server,
        path: "/ws",
        maxPayload: 1024,
        handleProtocols: (offered) => (offered.has("auth") ? "auth" : false), 
    });

    wss.on("connection", async (socket, request) => {

        const query = new URL(request.url, "http://localhost").searchParams;
        const matchId = query.get("matchId");
        const since = query.has("since") ? Number(query.get("since")) : null;

        socket.on("error", () => socket.terminate());

        if (!matchId || (since !== null && !(Number.isInteger(since) && since >= 0))) {
            return socket.close(1008, "Use /ws?matchId=<id>&since=<seq>");
        }

        socket.id = randomUUID();
        socket.matchId = matchId;
        socket.waiting = [];
        socket.alive = true;
        socket.user = authenticateSocket(request);
        socket.userId = socket.user?._id ?? `guest-${socket.id}`;

        socket.on("pong", () => { socket.alive = true; });
        socket.on("close", () => disconnect(socket));
        
        connect(socket);

        try {
            await catchUp(socket, since);
        } catch (error) {
            console.error("Replay failed:", error.message);
            socket.close(1011, "Please connect again");
        }
    });


    function connect(socket) {
        sockets.set(socket.id, socket);
        addTo(onlineUsers, socket.userId, socket.id);
        addTo(liveMatch, socket.matchId, socket.userId);
    }

    function disconnect(socket) {
        sockets.delete(socket.id);
        removeFrom(onlineUsers, socket.userId, socket.id);
        if (!socketsOfUser(socket.userId, socket.matchId).length) removeFrom(liveMatch, socket.matchId, socket.userId);
    }

    function socketsOfUser(userId, matchId) {
        return [...(onlineUsers.get(userId) ?? [])]
            .map((socketId) => sockets.get(socketId))
            .filter((socket) => socket.matchId === matchId);
    }


    function broadcast(matchId, type, seq, text) {
        for (const userId of liveMatch.get(matchId) ?? []) {
            for (const socket of socketsOfUser(userId, matchId)) {
                if (socket.waiting) socket.waiting.push({ type, seq, text });
                else if (socket.bufferedAmount > MAX_WAITING_BYTES) socket.terminate();
                else socket.send(text);
            }
        }
    }

    function scorecardMessage(matchScore) {
        return JSON.stringify({ 
            type: "scorecard", 
            seq: matchScore.seq, 
            matchScore, 
            fansCount: liveMatch.get(matchScore.id)?.size ?? 0,
        });
    }

    async function catchUp(socket, since) {
        if (catchUpFromMemory(socket, since)) return;
        let last = since ?? 0;
        if (since !== null) {
            for (const ball of await Ball.since(socket.matchId, since, REMEMBERED_BALLS)) {
                if (socket.readyState !== socket.OPEN) return;
                await sendAndWait(socket, JSON.stringify(ball));
                last = ball.seq;
            }
        }
        
        const matchScore = recent.get(socket.matchId)?.matchScore ?? await loadScorecard(socket.matchId);
        
        if (matchScore) socket.send(scorecardMessage(matchScore));
        if (since !== null) sendLines(socket);
        for (const message of socket.waiting) { // step 3
            if (message.type !== "ball" || message.seq > last) socket.send(message.text);
        }
        socket.waiting = null;
    }


    function catchUpFromMemory(socket, since) {
        const memory = recent.get(socket.matchId);
        if (!memory?.matchScore) return false;
        
        if (since !== null && since < memory.balls[0].seq - 1) return false;
        if (since !== null) {
            for (const ball of memory.balls) if (ball.seq > since) socket.send(ball.text);
        }
        socket.send(scorecardMessage(memory.matchScore));
        if (since !== null) sendLines(socket);
        socket.waiting = null;
        return true;
    }


    function sendLines(socket) {
        const lines = recent.get(socket.matchId)?.lines ?? [];
        if (lines.length) socket.send(JSON.stringify({ type: "commentary", lines }));
    }

    function remember(matchId, seq, text, matchScore) {
        if (!recent.has(matchId)) recent.set(matchId, { balls: [], lines: [], matchScore: null });
        const memory = recent.get(matchId);
        memory.balls.push({ seq, text });
        if (memory.balls.length > REMEMBERED_BALLS) memory.balls.shift();
        if (matchScore) memory.matchScore = matchScore;
    }

    
    eventHandler.on("ball", (matchId, ball, state) => {
        const text = JSON.stringify({ ...ball, commentary: null });
        let matchScore = null;
        try {
            matchScore = scorecardOf(state);
        } catch (error) {
            console.error("Scorecard not made:", error.message);
        }
        remember(matchId, ball.seq, text, matchScore);
        if (!liveMatch.has(matchId)) return; // nobody is watching
        broadcast(matchId, "ball", ball.seq, text);
        if (matchScore) broadcast(matchId, "scorecard", matchScore.seq, scorecardMessage(matchScore));
    });

    
    eventHandler.on("commentary", (matchId, lines) => {
        const memory = recent.get(matchId);
        if (memory) {
            for (const { seq, commentary } of lines) {
                const saved = memory.balls.find((ball) => ball.seq === seq);
                if (saved) saved.text = JSON.stringify({ ...JSON.parse(saved.text), commentary });
            }
            memory.lines = [...memory.lines, ...lines].slice(-REMEMBERED_LINES);
        }
        broadcast(matchId, "commentary", null, JSON.stringify({ type: "commentary", lines }));
    });

    eventHandler.on("chat", (matchId, message) => {
        broadcast(matchId, "chat", null, JSON.stringify(message));
    });

    eventHandler.on("chatRemoved", (matchId, _id) => {
        broadcast(matchId, "chat", null, JSON.stringify({ type: "chatRemoved", _id }));
    });

    eventHandler.on("leaderboard", (matchId, message) => {
        broadcast(matchId, "leaderboard", null, JSON.stringify(message));
    });

   
    const pings = setInterval(() => {
        for (const socket of sockets.values()) {
            if (!socket.alive) { socket.terminate(); continue; }
            socket.alive = false;
            socket.ping();
        }
    }, PING_MS);
    wss.on("close", () => clearInterval(pings));

    return wss;
}


function authenticateSocket(request) {
    const [name, token] = (request.headers["sec-websocket-protocol"] ?? "").split(",").map((part) => part.trim());
    if (name !== "auth" || !token) return null;
    try {
        const user = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
        return user;
    } catch (error) {
        console.warn("Socket token refused, the fan joins as a guest:", error.message);
        return null;
    }
}


function addTo(map, key, value) {
    if (!map.has(key)) map.set(key, new Set());
    map.get(key).add(value);
}

function removeFrom(map, key, value) {
    const set = map.get(key);
    set?.delete(value);
    if (set?.size === 0) map.delete(key);
}

const sendAndWait = (socket, text) => new Promise((resolve) => { socket.send(text, resolve); });


