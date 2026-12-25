// The Krikbuzz Live logo: a K made from a stump, with a red cricket ball flying off its arm.
// Decoration only: put the name in text next to it, or an aria-label on the link around it.
export default function Logo({ size = 36, className }) {
    return (
        <svg className={className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
            <rect width="64" height="64" rx="12" fill="#f59e0b" />
            <g transform="translate(-1.6 1.6)">
                <path fill="#090b0e" stroke="#090b0e" strokeWidth="2" strokeLinejoin="round" d="M14 13h7.5v22.5L34.5 22.5l5.5 5.3-4.8 5L49.5 51h-9.8L29.5 38l-8 8v5H14z" />
                <circle cx="46.5" cy="17" r="8.2" fill="#e11d48" />
                <path fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" transform="rotate(38 46.5 17)" d="M43.4 23.5C48.2 20.4 48.2 13.6 43.4 10.5" />
            </g>
        </svg>
    );
}
