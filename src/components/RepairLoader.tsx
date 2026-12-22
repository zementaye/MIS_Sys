/** A laptop on the repair bench: a gear turns on screen while a scan beam sweeps it. */
export function RepairLoader({ message }: { message: string }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center gap-3">
      <svg width="132" height="96" viewBox="0 0 132 96" fill="none" aria-hidden>
        <rect x="22" y="8" width="88" height="62" rx="6" stroke="#22d3ee" strokeWidth="3" />
        <path d="M8 78h116l-6 9H14z" stroke="#22d3ee" strokeWidth="3" strokeLinejoin="round" />
        <g className="repair-gear">
          <circle cx="66" cy="39" r="11" stroke="#fb923c" strokeWidth="5" strokeDasharray="4.3 4.34" />
          <circle cx="66" cy="39" r="7" stroke="#fb923c" strokeWidth="3" />
        </g>
        <rect className="repair-beam" x="27" y="13" width="78" height="3" rx="1.5" fill="#67e8f9" />
      </svg>
      <p className="text-sm font-medium">{message}</p>
    </div>
  );
}
