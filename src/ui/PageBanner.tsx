import type { ReactNode } from 'react';

export function PageBanner({
  art,
  children,
}: {
  art: 'library' | 'jianghu' | 'tournament' | 'graveyard';
  children: ReactNode;
}) {
  return (
    <header className={`page-banner page-banner--${art}`}>
      <img
        src={`${import.meta.env.BASE_URL}art/banner-${art}.webp`}
        alt=""
        width={1536}
        height={384}
        decoding="async"
      />
      <h2 className="title-slip">{children}</h2>
    </header>
  );
}
