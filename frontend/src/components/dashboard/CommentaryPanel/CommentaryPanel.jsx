import { useState } from "react";
import Icon from "../shared/Icon.jsx";
import { ballTone, headline, plural, whoToWhom } from "../shared/format.js";
import { cx } from "../shared/cx.js";
import shared from "../shared/shared.module.css";
import styles from "./CommentaryPanel.module.css";

const FIRST_BALLS = 6;

export default function CommentaryPanel({ balls }) {
    const [shown, setShown] = useState(FIRST_BALLS);
    const latest = balls[0];

    return (
        <section aria-labelledby="commentary-title" className={shared.panel} data-show="live">
            <div className={shared.panelHead}>
                <h2 id="commentary-title" className={shared.panelTitle}>
                    <span className={shared.cyan}><Icon name="mic" /></span> Live commentary
                </h2>
                {latest && (
                    <p className={shared.panelMeta}>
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
                            className={cx(styles.feedRow, (index === 0 || ball.boundary) && styles.feedBright, ball.wicket && styles.feedWicket)}
                        >
                            <span className={styles.feedAt}>{ball.over - 1}.{ball.ball}</span>
                            <span aria-hidden="true" className={cx(shared.ball, styles.feedBall, shared[ballTone(ball)])}>{ball.label}</span>
                            <p className={styles.feedText}>
                                {ball.commentary ? (
                                    <>
                                        <span className={shared.srOnly}>{headline(ball)}</span>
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
