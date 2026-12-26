import { useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { selectChat } from "@/features/chat/chatSlice";
import { fetchChat } from "@/features/chat/chatThunks";
import SignInLink from "../shared/SignInLink.jsx";
import { cx } from "../shared/cx.js";
import shared from "../shared/shared.module.css";
import styles from "./FanRoom.module.css";
import ChatForm from "./ChatForm.jsx";
import ChatMessages from "./ChatMessages.jsx";

export default function FanRoom({ matchId, user, fansCount, connection }) {
    const dispatch = useDispatch();
    const chat = useSelector((state) => selectChat(state, matchId));
    const log = useRef(null);

    // The box is upside down (column-reverse), so scrollTop 0 is the newest message.
    // Once there, it stays there while the new message is added.
    const showNewest = () => log.current?.scrollTo({ top: 0 });

    // Load the messages when the socket is live, and again after every lost connection. New
    // messages already arrive over the socket by then, so none is missed in between.
    useEffect(() => {
        if (connection === "live") dispatch(fetchChat(matchId));
    }, [dispatch, matchId, connection]);

    return (
        <section id="chat" tabIndex={-1} aria-labelledby="chat-title" className={cx(shared.panel, styles.room)} data-show="chat">
            <div className={shared.panelHead}>
                <h2 id="chat-title" className={shared.panelTitle}>Fan room</h2>
                {fansCount != null && <p className={cx(shared.panelMeta, shared.green)}>{fansCount} online</p>}
            </div>

            {/* In the CSS this box is turned upside down (column-reverse), so it opens at the newest
                message and stays there, but does not jump while a fan reads older ones. */}
            <div ref={log} className={styles.messages} role="log" aria-label="Messages" tabIndex={0}>
                <ChatMessages chat={chat} userId={user?._id ?? user?.id} onRetry={() => dispatch(fetchChat(matchId))} />
            </div>

            {/* Everybody can read the chat. Only fans with an account can write. */}
            {user
                ? <ChatForm matchId={matchId} onSend={showNewest} />
                : <p className={styles.send}><SignInLink className={styles.chatSignIn}>Sign in to chat</SignInLink></p>}
        </section>
    );
}
