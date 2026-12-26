import { ballTone, oversOf, plural, strikeRate } from "../shared/format.js";
import { cx } from "../shared/cx.js";
import shared from "../shared/shared.module.css";
import styles from "./ScorePanel.module.css";

export default function ScorePanel({ matchScore, balls }) {
    const { score, partnership, batters, bowler } = matchScore;
    const latest = balls[0];
    // The over in progress: every ball with the same innings and over as the latest one.
    // When a new innings is about to start, the latest ball belongs to the old one, so it is empty.
    const current = latest?.innings === matchScore.innings && latest.cycle === matchScore.cycle;
    const over = current ? balls.filter((b) => b.innings === latest.innings && b.over === latest.over).reverse() : [];
    const overRuns = over.reduce((sum, ball) => sum + ball.runs.total, 0);
    const legalLeft = Math.max(0, 6 - over.filter((ball) => ball.delivery === "legal").length);
    const projected = Math.round(score.runRate * 20);
    // Six balls make a neat 3 × 2 grid. With wides and no-balls the grid gets wider.
    const slots = over.length + legalLeft;
    const grid = { "--half": Math.max(3, Math.ceil(slots / 2)), "--row": slots <= 8 ? slots : Math.ceil(slots / 2) };

    return (
        <section id="live" tabIndex={-1} aria-label="Score" className={cx(shared.panel, styles.score)} data-show="live">
            <div className={styles.scoreMain}>
                <p className={cx(styles.label, shared.cyan)}>Score telemetry</p>
                <p className={styles.runs}>
                    {score.runs}/{score.wickets} <span className={styles.overs}>{score.overs} ov</span>
                </p>
                <dl className={styles.rates}>
                    <div><dt><abbr title="Current run rate">CRR</abbr></dt><dd>{score.runRate.toFixed(2)}</dd></div>
                    {score.target
                        ? <div><dt><abbr title="Required run rate">REQ</abbr></dt><dd>{score.requiredRunRate.toFixed(2)}</dd></div>
                        : <div><dt><abbr title="Projected score at this run rate">PROJ</abbr></dt><dd>{projected}</dd></div>}
                    <div><dt><abbr title="Partnership: runs (balls)">P&apos;SHIP</abbr></dt><dd>{partnership.runs}({partnership.balls})</dd></div>
                </dl>
            </div>

            <div className={styles.players}>
                {batters.map((batter) => (
                    <p key={batter.id} className={cx(styles.player, batter.onStrike && styles.striker)}>
                        <span className={styles.playerName}>
                            {batter.name}
                            {batter.onStrike && <><span aria-hidden="true"> *</span><span className={shared.srOnly}> (on strike)</span></>}
                        </span>
                        <span className={styles.figures}>{batter.runs} ({batter.balls}) · SR {strikeRate(batter)}</span>
                    </p>
                ))}
                {bowler && (
                    <p className={cx(styles.player, styles.bowler)}>
                        <span className={styles.playerName}>{bowler.name}<span className={shared.srOnly}> (bowling)</span></span>
                        <span className={styles.figures}>{bowler.wickets}/{bowler.runs} ({oversOf(bowler.legalBalls)})</span>
                    </p>
                )}
            </div>

            <div className={styles.over}>
                <p className={styles.overHead}>
                    <span>Over {current ? latest.over : 1}</span>
                    <strong className={shared.green}>{plural(overRuns, "run")}</strong>
                </p>
                <ol className={styles.overBalls} style={grid} aria-label="Balls in this over">
                    {over.map((ball) => (
                        <li key={ball.seq} className={cx(shared.ball, shared[ballTone(ball)])}>{ball.label}</li>
                    ))}
                    {Array.from({ length: legalLeft }, (_, i) => (
                        <li key={`next-${i}`} aria-hidden="true" className={cx(shared.ball, i === 0 ? shared.ballNext : shared.ballEmpty)}>·</li>
                    ))}
                </ol>
            </div>
        </section>
    );
}
