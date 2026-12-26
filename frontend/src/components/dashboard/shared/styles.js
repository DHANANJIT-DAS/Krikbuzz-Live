// Every dashboard section shares the page stylesheet: its media queries and the
// phone tab layout reach across sections, so it stays one file.
import styles from "@/pages/Dashboard/Dashboard.module.css";

export const cx = (...names) => names.map((name) => name && styles[name]).filter(Boolean).join(" ");

export default styles;
