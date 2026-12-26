import { Link, useLocation } from "react-router-dom";
import styles from "./styles.js";

// Signing in brings the fan back to this match.
export default function SignInLink({ className, children }) {
    const location = useLocation();
    return <Link to="/login" state={{ from: location }} className={styles[className]}>{children}</Link>;
}
