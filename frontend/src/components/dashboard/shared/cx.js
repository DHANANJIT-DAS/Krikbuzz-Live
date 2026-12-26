// Joins class names and skips the empty ones: cx(shared.panel, isOn && styles.on)
export const cx = (...names) => names.filter(Boolean).join(" ");
