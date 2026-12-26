import { useEffect } from "react";
import { Link } from "react-router-dom";
import Logo from "@/components/Logo.jsx";
import styles from "./Landing.module.css";

export default function Landing() {
    useEffect(() => {
        document.title = "Krikbuzz Live";
    }, []);

    return (
        <main className={styles.page}>
            <Logo size={96} />
            <p className={styles.brand}>Krikbuzz Live</p>
            <h1 className={styles.title}>Every ball. Every call.</h1>
            <p className={styles.text}>
                Follow live cricket, predict the next over and chat with other fans.
            </p>
            <div className={styles.actions}>
                <Link to="/dashboard" className={`${styles.button} ${styles.primary}`}>Enter Live Desk</Link>
                <Link to="/signup" className={styles.button}>Create Account</Link>
            </div>
            <p className={styles.signIn}>
                Already have an account? <Link to="/login" className={styles.link}>Sign in</Link>
            </p>
        </main>
    );
}
