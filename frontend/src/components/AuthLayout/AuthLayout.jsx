import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, Navigate, useLocation } from "react-router-dom";
import { clearError, selectIsAuthenticated } from "@/features/auth/authSlice";
import Logo from "./Logo";
import styles from "./AuthLayout.module.css";

const DESK = "/dashboard";

export function AuthLayout ({ title, text, switchText, switchLink, switchTo, children }) {
    const dispatch = useDispatch();
    const location = useLocation();
    const isAuthenticated = useSelector(selectIsAuthenticated);

    useEffect(() => {
        document.title = `${title} | Krikbuzz Live`;
    }, [title]);


    useEffect(() => {
        dispatch(clearError());
        return () => {
            dispatch(clearError());
        };
    }, [dispatch]);

    if (isAuthenticated) return <Navigate to={location.state?.from?.pathname ?? DESK} replace />;

    return (
        <div className={styles.page}>
            <header className={styles.header}>
                <Link to="/" className={styles.brand} aria-label="Krikbuzz Live, home">
                    <Logo className={styles.logo} />
                    <span>
                        <span className={styles.brandName}>Krikbuzz Live</span>
                        <span className={styles.brandText}>Broadcast Telemetry Desk</span>
                    </span>
                </Link>
                <Link to={DESK} className={styles.deskLink}>
                    <span className={styles.live}>Live</span>
                    <span><span className={styles.wideOnly}>View </span>Live Desk<span className={styles.wideOnly} aria-hidden="true"> →</span></span>
                </Link>
            </header>

            <main className={styles.main}>
                <div className={styles.card}>
                    <div>
                        <h1 className={styles.title}>{title}</h1>
                        <p className={styles.text}>{text}</p>
                    </div>
                    {children}
                    <p className={styles.switch}>
                        {switchText} <Link to={switchTo} state={location.state} className={styles.link}>{switchLink}</Link>
                    </p>
                </div>
            </main>
        </div>
    );
}

export function Field({ id, label, error, hint, action, children, ...input }) {
    const messageId = `${id}-message`;
    return (
        <div>
            <label htmlFor={id} className={styles.label}>{label}</label>
            <div className={styles.control}>
                <input
                    id={id}
                    className={`${styles.input} ${error ? styles.inputError : ""} ${action ? styles.withAction : ""}`}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error || hint ? messageId : undefined}
                    {...input}
                />
                {action}
            </div>
            {error && <p id={messageId} className={styles.error}>{error.message} {children}</p>}
            {!error && hint && <p id={messageId} className={styles.hint}>{hint}</p>}
        </div>
    );
}

export function PasswordField(props) {
    const [shown, setShown] = useState(false);
    return (
        <Field
            {...props}
            type={shown ? "text" : "password"}
            action={(
                <button
                    type="button"
                    className={styles.eye}
                    aria-label={shown ? "Hide password" : "Show password"}
                    onClick={() => setShown((value) => !value)}
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
                        <circle cx="12" cy="12" r="3" />
                        {shown && <path d="M4 20 20 4" />}
                    </svg>
                </button>
            )}
        />
    );
}


export function FormAlert({ error }) {
    if (!error) return null;
    return <p role="alert" className={styles.alert}>{error.message}</p>;
}

export function SubmitButton({ busy, busyText, children }) {
    return (
        <button type="submit" className={styles.submit} disabled={busy}>
            {busy ? busyText : children}
        </button>
    );
}

export { styles as authStyles };
