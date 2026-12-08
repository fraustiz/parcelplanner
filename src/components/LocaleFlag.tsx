import { useId } from 'react';
import type { Locale } from '@/i18n';

/**
 * The flags, drawn so they look the same everywhere. The hairline border
 * keeps their white from bleeding into the panel in light mode.
 */
function FlagFR() {
  return (
    <svg width="20" height="14" viewBox="0 0 60 40" aria-hidden="true" className="rounded-[2px]">
      <rect width="60" height="40" fill="#fff" />
      <rect width="20" height="40" fill="#0055A4" />
      <rect x="40" width="20" height="40" fill="#EF4135" />
      <rect width="60" height="40" fill="none" stroke="currentColor" strokeOpacity="0.25" />
    </svg>
  );
}

function FlagGB() {
  // The offset diagonals that make a Union Jack need a clip; useId keeps its
  // id unique if this renders twice.
  const clip = useId();
  return (
    <svg width="20" height="14" viewBox="0 0 60 40" aria-hidden="true" className="rounded-[2px]">
      <clipPath id={clip}>
        <path d="M30 20 H60 V40 z V40 H30 z H0 V20 z V0 H30 z" />
      </clipPath>
      <rect width="60" height="40" fill="#012169" />
      <path d="M0 0 L60 40 M60 0 L0 40" stroke="#fff" strokeWidth="8" />
      <path d="M0 0 L60 40 M60 0 L0 40" clipPath={`url(#${clip})`} stroke="#C8102E" strokeWidth="5" />
      <path d="M30 0 V40 M0 20 H60" stroke="#fff" strokeWidth="13" />
      <path d="M30 0 V40 M0 20 H60" stroke="#C8102E" strokeWidth="8" />
      <rect width="60" height="40" fill="none" stroke="currentColor" strokeOpacity="0.25" />
    </svg>
  );
}

function FlagDE() {
  return (
    <svg width="20" height="14" viewBox="0 0 60 40" aria-hidden="true" className="rounded-[2px]">
      <rect width="60" height="40" fill="#FFCE00" />
      <rect width="60" height="26.67" fill="#DD0000" />
      <rect width="60" height="13.33" fill="#000" />
      <rect width="60" height="40" fill="none" stroke="currentColor" strokeOpacity="0.25" />
    </svg>
  );
}

/** A language's flag, as flags on language controls do. */
export default function LocaleFlag({ locale }: { locale: Locale }) {
  if (locale === 'fr') return <FlagFR />;
  if (locale === 'de') return <FlagDE />;
  return <FlagGB />;
}
