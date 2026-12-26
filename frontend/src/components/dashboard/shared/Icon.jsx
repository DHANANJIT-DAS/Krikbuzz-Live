import shared from "./shared.module.css";

const ICONS = {
    live: <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M8.5 16v-4M12 16V8M15.5 16v-6" /></>,
    predict: <path d="M13 3 5.5 13.5H11L10 21l8-11h-5.5z" />,
    board: <path d="M4 20v-8h5v8M9 20V5h6v15M15 20v-6h5v6zM3 20h18" />,
    chat: <><path d="M3.5 4.5h12v8.5H7l-3.5 3z" /><path d="M18.5 9h2v11l-3-2.5H9V16" /></>,
    ask: <><rect x="5" y="8" width="14" height="11" rx="2" /><path d="M12 8V4.5M9 12.5h.01M15 12.5h.01M9.5 16h5M2.5 12v3M21.5 12v3" /></>,
    mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></>,
    send: <path d="M5 4.5 20 12 5 19.5l2.5-7.5zM7.5 12H20" />,
};

export default function Icon({ name, size = 20 }) {
    return (
        <svg className={shared.icon} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
            {ICONS[name]}
        </svg>
    );
}
