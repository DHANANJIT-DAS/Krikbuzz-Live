import { cx } from "../shared/cx.js";
import shared from "../shared/shared.module.css";
import styles from "./FanRoom.module.css";

export default function ChatMessages({ chat, userId, onRetry }) {
    if (chat?.messages.length) {
        return (
            <ul className={styles.messageList}>
                {chat.messages.map((message) => (
                    <li key={message._id}>
                        <span className={cx(styles.sender, message.userId === userId ? shared.green : shared.cyan)}>{message.name}:</span>{" "}
                        {message.removed
                            ? <span className={styles.removed}>This message was deleted.</span>
                            : message.text}
                    </li>
                ))}
            </ul>
        );
    }
    if (chat?.status === "ready") return <p className={styles.chatNote}>No messages yet. Say hello!</p>;
    if (chat?.status === "failed") {
        return (
            <p className={styles.chatNote}>
                Could not load the chat. <button type="button" className={styles.chatRetry} onClick={onRetry}>Try again</button>
            </p>
        );
    }
    return <p className={styles.chatNote}>Loading messages…</p>;
}
