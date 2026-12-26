import { useEffect } from "react";
import { useSelector, useStore } from "react-redux";
import apiClient from "@/api/axiosInstance.js";
import { selectAccessToken, selectCurrentUser } from "@/features/auth/authSlice.js";
import { connectionChanged, matchMessagesReceived, selectMatchEntry } from "@/features/match/matchSlice.js";
import { chatMessagesReceived } from "@/features/chat/chatSlice.js";
import { leaderboardsReceived } from "@/features/prediction/predictionSlice";



const FIRST_WAIT_MS = 500;
const LONGEST_WAIT_MS = 10_000;
const SILENCE_MS = 12_000;

function socketUrl(matchId, since) {
    const url = new URL("/ws", "https://krikbuzz-live-dd.duckdns.org" || new URL(apiClient.defaults.baseURL ?? "", window.location.href));
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.searchParams.set("matchId", matchId);
    url.searchParams.set("since", since);
    return url;
}


const  useSocketHook = (matchId, ready) => {

    const store = useStore();
    const user = useSelector(selectCurrentUser);
    const userId = user?._id ?? null;

    useEffect(() => {

        if (!ready) return undefined;

        let socket = null;
        let retryTimer = null;
        let flushTimer = null;
        let attempt = 0;
        let lastMessageAt = Date.now();
        let inbox = [];

        const entry = () => selectMatchEntry(store.getState(), matchId);
        const setConnection = (connection) => store.dispatch(connectionChanged({matchId, connection}));

        function flush () {

            clearTimeout(flushTimer);
            flushTimer = null;
            const messages = inbox;
            inbox = [];

            const send = (action, ...types) => {
                const mine = messages.filter((message) => types.includes(message.type));
                if (mine.length) store.dispatch(action({ matchId, messages: mine }));
            };
            
            send(matchMessagesReceived, "ball", "scorecard", "commentary");
            send(chatMessagesReceived, "chat", "chatRemoved");
            send(leaderboardsReceived, "leaderboard");
        }

        function connect () {

            clearTimeout(retryTimer);
            flush();
            lastMessageAt = Date.now();
            const accessToken = selectAccessToken(store.getState());
            const current = new WebSocket(socketUrl(matchId, entry().lastSeq), accessToken ? ["auth", accessToken]: []);
            socket = current;

            current.onmessage = ((event) => {
                lastMessageAt = Date.now();
                attempt = 0;
                if (entry().connection !== "live") setConnection("live");
                inbox.push(JSON.parse(event.data));
                flushTimer ??= setTimeout(flush, 30);
            });

            current.onclose = reconnect;

        }

        function drop() {
            if (!socket) return;
            socket.onmessage = null;
            socket.onclose = null;
            socket.close();
            socket = null;
        }

        function reconnect() {
            drop();
            setConnection("reconnecting");
            const wait = Math.min(FIRST_WAIT_MS * 2 ** attempt, LONGEST_WAIT_MS);
            attempt += 1;
            clearTimeout(retryTimer);
            retryTimer = setTimeout(connect, wait * (0.75 + Math.random() / 2));
        }


        function connectNow() {
            attempt = 0;
            drop();
            setConnection("reconnecting");
            connect();
        }

        const watch = setInterval(() => {
            const silent = Date.now() - lastMessageAt > SILENCE_MS;
            if (socket && silent && entry().matchScore?.status === "live") reconnect();
        }, 3000);

        window.addEventListener("online", connectNow);
        connect();

        return () => {
            window.removeEventListener("online", connectNow);
            clearInterval(watch);
            clearTimeout(retryTimer);
            flush();
            drop();
            setConnection("connecting");
        };

    }, [store,matchId, ready, userId]);
}


export default useSocketHook;