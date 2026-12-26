import { useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { sendChatMessage } from "@/features/chat/chatThunks";
import Icon from "../shared/Icon.jsx";
import styles from "./FanRoom.module.css";

const CHAT_MAX_LENGTH = 300; // the same as in the ChatMessage model

export default function ChatForm({ matchId, onSend }) {
    const dispatch = useDispatch();
    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);
    const [problem, setProblem] = useState(null);
    const input = useRef(null);

    async function send(event) {
        event.preventDefault();
        if (sending || !text.trim()) return;
        setSending(true);
        setProblem(null);
        onSend(); // the fan sees his message come in, even if he had scrolled up to older ones
        try {
            await dispatch(sendChatMessage({ matchId, text })).unwrap();
            setText("");
            onSend();
        } catch (problem) {
            // The thunk rejects with a sentence (a string); anything else is an Error.
            // The text stays in the box, so the fan can change it or send it again.
            setProblem(typeof problem === "string" ? problem : problem?.message ?? "Message not sent.");
        }
        setSending(false);
        input.current?.focus(); // after a click on the button too, so a phone keeps its keyboard open
    }

    return (
        <form className={styles.send} onSubmit={send}>
            <p role="alert" className={styles.chatProblem}>{problem}</p>
            <input
                ref={input}
                className={styles.input}
                type="text"
                aria-label="Message the fan room"
                placeholder="Message fan room..."
                autoComplete="off"
                enterKeyHint="send"
                maxLength={CHAT_MAX_LENGTH}
                value={text}
                readOnly={sending}
                onChange={(event) => {
                    setText(event.target.value);
                    setProblem(null);
                }}
            />
            <button type="submit" className={styles.sendButton} aria-label="Send" disabled={sending}><Icon name="send" size={18} /></button>
        </form>
    );
}
