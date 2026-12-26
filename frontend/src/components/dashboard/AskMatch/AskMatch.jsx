import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation } from "react-router-dom";
import { selectCurrentUser } from "@/features/auth/authSlice";
import { selectQuestions } from "@/features/ask/askSlice";
import { askMatch, fetchQuestions } from "@/features/ask/askThunks";
import styles from "./AskMatch.module.css";

const MAX_QUESTION = 200; // the same as in question.model.js
const EXAMPLES = ["Who is the top scorer?", "What happened in the last over?", "Who has the most wickets?"];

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

    const open = () => {
        dialog.current.showModal();
        log.current.scrollTo({ top: log.current.scrollHeight });
        // Not on a touch screen: there the keyboard would cover the example questions.
        if (window.matchMedia("(pointer: fine)").matches) input.current?.focus();
    };

    const ask = async (question) => {
        if (!question || waiting) return;
        setCurrent({ question });
        setText("");
        try {
            await dispatch(askMatch({ matchId, question })).unwrap(); // the slice adds the question and its answer
            setCurrent(null);
        } catch (problem) {
            setCurrent({ question, problem });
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
                            placeholder="Who is the top scorer?"
                            autoComplete="off"
                            enterKeyHint="send"
                            maxLength={MAX_QUESTION}
                            value={text}
                            onChange={(event) => setText(event.target.value)}
                        />
                        <button type="submit" className={styles.button} disabled={!text.trim() || waiting}>Ask</button>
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
