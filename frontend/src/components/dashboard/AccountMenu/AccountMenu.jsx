import { useEffect, useId, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { logOutUser } from "@/features/auth/authThunks";
import styles from "./AccountMenu.module.css";

export default function AccountMenu({ user }) {
    const [open, setOpen] = useState(false);
    const box = useRef(null);
    const button = useRef(null);
    const menuId = useId();
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const initials = user?.name?.trim().slice(0, 2).toUpperCase() || "YO";

    // While it is open, Escape or a click outside closes it.
    useEffect(() => {
        if (!open) return undefined;
        function onKey(event) {
            if (event.key !== "Escape") return;
            setOpen(false);
            button.current?.focus();
        }
        function onPointer(event) {
            if (!box.current?.contains(event.target)) setOpen(false);
        }
        document.addEventListener("keydown", onKey);
        document.addEventListener("pointerdown", onPointer);
        return () => {
            document.removeEventListener("keydown", onKey);
            document.removeEventListener("pointerdown", onPointer);
        };
    }, [open]);

    function handleLogOut() {
        dispatch(logOutUser());
        navigate("/", { replace: true });
    }

    return (
        <div ref={box} className={styles.account}>
            <button
                ref={button}
                type="button"
                className={styles.avatar}
                aria-label={user ? `Account menu for ${user.name}` : "Account menu"}
                aria-expanded={open}
                aria-controls={menuId}
                onClick={() => setOpen((value) => !value)}
            >
                {initials}
            </button>
            {open && (
                <div id={menuId} className={styles.menu}>
                    <p className={styles.menuName}>{user?.name ?? "Guest"}</p>
                    <p className={styles.menuMeta}>{user?.email ?? "Not signed in"}</p>
                    {user
                        ? <button type="button" className={styles.menuItem} onClick={handleLogOut}>Log out</button>
                        : <Link to="/login" className={styles.menuItem}>Log in</Link>}
                </div>
            )}
        </div>
    );
}
