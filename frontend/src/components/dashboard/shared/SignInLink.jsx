import { Link, useLocation } from "react-router-dom";

// Signing in brings the fan back to this match.
export default function SignInLink({ className, children }) {
    const location = useLocation();
    return <Link to="/login" state={{ from: location }} className={className}>{children}</Link>;
}
