import React from 'react';
import prolingoLogoUrl from '../../assets/logo.svg';

/**
 * Official ProLingo brand mark rendered from src/assets/logo.svg.
 * Use decorative={true} (default) when paired with visible "ProLingo" text.
 */
export default function ProLingoLogo({ className = 'h-8 w-8', decorative = true, alt = 'ProLingo' }) {
  return (
    <img
      src={prolingoLogoUrl}
      alt={decorative ? '' : alt}
      aria-hidden={decorative || undefined}
      draggable={false}
      className={`shrink-0 select-none ${className}`}
    />
  );
}
