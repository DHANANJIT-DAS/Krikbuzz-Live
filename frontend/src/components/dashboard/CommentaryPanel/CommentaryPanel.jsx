import { useState } from "react";
import Icon from "../shared/Icon.jsx";
import { ballTone, headline, plural, whoToWhom } from "../shared/format.js";
import styles, { cx } from "../shared/styles.js";

const FIRST_BALLS = 6;

export default function CommentaryPanel({ balls }) {
    const [shown, setShown] = useState(FIRST_BALLS);
    const latest = balls[0];

    return (
        <section aria-labelledby="commentary-title" className={styles.panel} data-show="live">
            <div className={styles.panelHead}>
                <h2 id="commentary-title" className={styles.panelTitle}>
                    <span className={styles.cyan}><Icon name="mic" /></span> Live commentary
                </h2>
                {latest && (
                    <p className={styles.panelMeta}>
                        Over {latest.over}
                        <span className={styles.panelDetail}> · {whoToWhom(latest)}</span>
                    </p>
                )}
            </div>

            {balls.length === 0 ? (
                <p className={styles.empty}>The first ball is on its way.</p>
            ) : (
                <ol className={styles.feed}>
                    {balls.slice(0, shown).map((ball, index) => (
                        <li
                            key={ball.seq}
                            className={cx("feedRow", (index === 0 || ball.boundary) && "feedBright", ball.wicket && "feedWicket")}
                        >
                            <span className={styles.feedAt}>{ball.over - 1}.{ball.ball}</span>
                            <span aria-hidden="true" className={cx("ball", "feedBall", ballTone(ball))}>{ball.label}</span>
                            <p className={styles.feedText}>
                                {ball.commentary ? (
                                    <>
                                        <span className={styles.srOnly}>{headline(ball)}</span>
                                        {ball.commentary.text}
                                    </>
                                ) : (
                                    <>
                                        <strong>{headline(ball)}</strong> {ball.wicket?.howOut}
                                    </>
                                )}
                                {ball.overSummary?.complete && (
                                    <span className={styles.overEnd}>
                                        {" "}End of over {ball.overSummary.over} · {plural(ball.overSummary.runs, "run")}
                                    </span>
                                )}
                            </p>
                        </li>
                    ))}
                </ol>
            )}

            {shown < balls.length && (
                <button type="button" className={styles.more} onClick={() => setShown((n) => n + 12)}>
                    Show older balls
                </button>
            )}
        </section>
    );
}
