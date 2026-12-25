// The parts that the login and signup pages share: the page around the form, the inputs,
// the error box and the submit button.

import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, Navigate, useLocation } from "react-router-dom";
import { clearError, selectIsAuthenticated } from "@/features/auth/authSlice";
import Logo from "./Logo";
import styles from "./AuthLayout.module.css";

const DESK = "/dashboard";

export function AuthLayout ({ title, text, socialText, switchText, switchLink, switchTo, children }) {
    const dispatch = useDispatch();
    const location = useLocation();
    const isAuthenticated = useSelector(selectIsAuthenticated);

    useEffect(() => {
        document.title = `${title} | Krikbuzz Live`;
    }, [title]);

    // Login, signup and refresh share one error in the slice. Clear it when the page opens and
    // closes, so an old login error never shows on the signup page.
    useEffect(() => {
        dispatch(clearError());
        return () => {
            dispatch(clearError());
        };
    }, [dispatch]);

    // After a successful login or signup, the slice sets isAuthenticated and this line sends the
    // fan on: back to the protected page that sent them here, or to the live desk.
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
                    <p className={styles.or}><span>or</span></p>
                    <SocialButtons text={socialText} />
                    <p className={styles.switch}>
                        {/* state keeps the page to return to, also when the fan changes form */}
                        {switchText} <Link to={switchTo} state={location.state} className={styles.link}>{switchLink}</Link>
                    </p>
                </div>
            </main>
        </div>
    );
}

// The server has no Google or Apple login yet, so a click only shows a message. When the server
// has the route, replace the onClick of that button with:
//     window.location.href = "http://localhost:8080/api/auth/google";
function SocialButtons({ text }) {
    const [clicked, setClicked] = useState(null);
    return (
        <div className={styles.social}>
            {["Google", "Apple"].map((name) => (
                <button key={name} type="button" className={styles.socialButton} onClick={() => setClicked(name)}>
                    {text} {name}
                </button>
            ))}
            <p role="status" className={styles.socialNote}>
                {clicked && `${clicked} is not ready yet. Please use your email for now.`}
            </p>
        </div>
    );
}

// One label, input and message. Everything else, like {...register("email")}, goes to the <input>.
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

// A problem that belongs to no single input, like "Wrong email or password".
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
