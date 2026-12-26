import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation } from "react-router-dom";
import { selectCurrentUser } from "@/features/auth/authSlice";
import { selectQuestions } from "@/features/ask/askSlice";
import { askMatch, fetchQuestions } from "@/features/ask/askThunks";
import useVoice from "@/hooks/voice.hooks.js";
import styles from "./AskMatch.module.css";

const MAX_QUESTION = 200; // the same as in question.model.js
const EXAMPLES = ["Who is the top scorer?", "What happened in the last over?", "What is my rank?"];

// The answers come only from the saved data of this match.
// Wide screen: a card that opens a small window. Phone: a tab of its own, `isOpen` when it is the open tab.
export default function AskMatch({ matchId, isOpen = false }) {
    const dispatch = useDispatch();
    const location = useLocation();
    const user = useSelector(selectCurrentUser);
    const { status, questions } = useSelector((state) => selectQuestions(state, matchId)); // saved in the database

    // The question that has no answer yet: { question, problem }. It is not saved, so it stays here.
    const [current, setCurrent] = useState(null);
    const [text, setText] = useState("");
    const dialog = useRef(null);
    const input = useRef(null);
    const log = useRef(null);
    const isPhone = useIsPhone();
    // A question that was asked by voice also gets its answer by voice.
    const voice = useVoice((question) => ask(question.slice(0, MAX_QUESTION), true));
    const { cancel: cancelVoice } = voice;

    const userId = user?._id ?? null;
    const waiting = Boolean(current) && !current.problem;
    const isEmpty = status === "ready" && questions.length === 0 && !current;

    // Load the old questions when the page opens, and after a login.
    useEffect(() => {
        if (userId) dispatch(fetchQuestions(matchId));
    }, [dispatch, matchId, userId]);

    // Show the newest question and answer, also when the tab opens.
    useEffect(() => {
        log.current?.scrollTo({ top: log.current.scrollHeight });
    }, [questions, current, isOpen, isPhone]);

    // Can the fan see the answers now? On a phone: the tab is open. On a wide screen: the window is open.
    const shown = useRef(false);
    useEffect(() => {
        if (!isPhone) return undefined;
        shown.current = isOpen;
        return () => { // he goes to another tab: close the microphone and stop reading
            shown.current = false;
            cancelVoice();
        };
    }, [isPhone, isOpen, cancelVoice]);

    const open = () => {
        shown.current = true;
        dialog.current.showModal();
        log.current.scrollTo({ top: log.current.scrollHeight });
        // Not on a touch screen: there the keyboard would cover the example questions.
        if (window.matchMedia("(pointer: fine)").matches) input.current?.focus();
    };

    const close = () => { // also runs when he presses Escape
        shown.current = false;
        cancelVoice();
    };

    const ask = async (question, byVoice = false) => {
        if (!question || waiting) return;
        voice.stopSpeaking();
        setCurrent({ question });
        setText("");
        try {
            const { answered } = await dispatch(askMatch({ matchId, question })).unwrap(); // the slice adds the question and its answer
            setCurrent(null);
            if (byVoice && shown.current && answered?.answer) voice.speak(answered.answer);
        } catch (problem) {
            // The thunk rejects with a sentence (a string); anything else is an Error.
            setCurrent({ question, problem: typeof problem === "string" ? problem : problem?.message ?? "Something went wrong." });
            setText(question); // so he can send it again without typing
        }
    };

    // The same questions and form for both places.
    const conversation = (
        <>
            <div ref={log} role="log" aria-label="Questions and answers" tabIndex={0} className={styles.log}>
                {(!user || isEmpty) && (
                    <p className={styles.note}>
                        Ask about the score, a player, an over or a wicket. If the match data does not have the answer, I will say so.
                    </p>
                )}
                {user && status === "loading" && <p className={styles.note}>Loading your questions…</p>}
                {user && status === "failed" && (
                    <p className={styles.problem}>
                        Could not load your old questions.{" "}
                        <button type="button" className={styles.retry} onClick={() => dispatch(fetchQuestions(matchId))}>Try again</button>
                    </p>
                )}
                {questions.map((item) => (
                    <div key={item.id}>
                        <p className={styles.question}>{item.question}</p>
                        <p className={styles.answer}>{item.answer}</p>
                        <p className={styles.asked}>{whenAsked(item)}</p>
                    </div>
                ))}
                {current && (
                    <div>
                        <p className={styles.question}>{current.question}</p>
                        {current.problem
                            ? <p className={styles.problem}>{current.problem}</p>
                            : <p className={styles.note}>Looking at the scorecard…</p>}
                    </div>
                )}
            </div>

            {user ? (
                <>
                    {isEmpty && (
                        <div className={styles.examples}>
                            {EXAMPLES.map((question) => (
                                <button key={question} type="button" onClick={() => ask(question)}>{question}</button>
                            ))}
                        </div>
                    )}
                    <p role="alert" className={styles.voiceProblem}>{voice.problem}</p>
                    <form
                        className={styles.form}
                        onSubmit={(event) => {
                            event.preventDefault();
                            ask(text.trim());
                        }}
                    >
                        <input
                            ref={input}
                            type="text"
                            aria-label="Your question"
                            placeholder={voice.isListening ? "Listening… speak now" : "Who is the top scorer?"}
                            autoComplete="off"
                            enterKeyHint="send"
                            maxLength={MAX_QUESTION}
                            value={voice.isListening ? voice.heard : text}
                            readOnly={voice.isListening}
                            onChange={(event) => setText(event.target.value)}
                        />
                        {voice.canListen && <VoiceButton voice={voice} disabled={waiting} />}
                        <button type="submit" className={styles.button} disabled={!text.trim() || waiting || voice.isListening}>Ask</button>
                    </form>
                </>
            ) : (
                <div className={styles.form}>
                    <Link to="/login" state={{ from: location }} className={styles.button}>Sign in to ask</Link>
                </div>
            )}
        </>
    );

    if (isPhone) {
        return (
            <section aria-labelledby="ask-title" className={styles.tab} data-show="ask">
                <div className={styles.window}>
                    <div className={styles.head}>
                        <h2 id="ask-title" className={styles.title}>Ask the match</h2>
                        <p className={styles.note}>From the match data</p>
                    </div>
                    {conversation}
                </div>
            </section>
        );
    }

    return (
        <section aria-labelledby="ask-title" className={styles.section}>
            <div className={styles.card}>
                <span className={styles.icon} aria-hidden="true">AI</span>
                <div className={styles.cardText}>
                    <h2 id="ask-title" className={styles.title}>Ask the match</h2>
                    <p className={styles.note}>Answers from the match data</p>
                </div>
                <button type="button" className={styles.button} aria-haspopup="dialog" onClick={open}>Ask</button>
            </div>

            <dialog
                ref={dialog}
                className={styles.dialog}
                aria-labelledby="ask-window-title"
                onClose={close}
                onClick={(event) => event.target === dialog.current && dialog.current.close()} // a click outside the window
            >
                <div className={styles.window}>
                    <div className={styles.head}>
                        <h2 id="ask-window-title" className={styles.title}>Ask the match</h2>
                        <button type="button" className={styles.close} aria-label="Close" onClick={() => dialog.current.close()}>×</button>
                    </div>
                    {conversation}
                </div>
            </dialog>
        </section>
    );
}

// One button with three jobs: start the microphone, finish the question, or stop reading the answer.
function VoiceButton({ voice, disabled }) {
    const { isListening, isSpeaking, listen, finish, stopSpeaking } = voice;
    const label = isListening ? "Finish speaking" : isSpeaking ? "Stop reading the answer" : "Ask by voice";
    const onClick = isListening ? finish : isSpeaking ? stopSpeaking : listen;

    return (
        <button
            type="button"
            className={`${styles.voice} ${isListening ? styles.listening : ""}`}
            aria-label={label}
            title={label}
            disabled={disabled}
            onClick={onClick}
        >
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                {isListening || isSpeaking
                    ? <rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" />
                    : <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></>}
            </svg>
        </button>
    );
}

// true on a phone. It changes by itself when the screen is turned or resized.
const PHONE = "(max-width: 760px)"; // the same width as in Dashboard.module.css
const watchScreen = (onChange) => {
    const query = window.matchMedia(PHONE);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
};
const useIsPhone = () => useSyncExternalStore(watchScreen, () => window.matchMedia(PHONE).matches);

// An old answer is true only for its own moment, so the fan must see when he asked it.
function whenAsked({ teams, innings, overs }) {
    if (!innings) return `${teams}, before the first ball`;
    return `${teams}, ${innings === 1 ? "1st" : "2nd"} innings, after ${overs} overs`;
}
