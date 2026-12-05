import { ButtonLink } from './ButtonLink'
import { buttonBaseStyles, buttonVariantStyles } from './buttonStyles'

export function HomeBanner() {
  return (
    <section
      aria-labelledby="home-banner-heading"
      className="grid grid-cols-1 overflow-hidden rounded-card border border-border bg-surface md:grid-cols-2"
    >
      <div className="flex flex-col justify-center p-6 sm:p-12">
        <p className="text-label text-muted uppercase">
          Made in small workshops
        </p>
        <h1
          id="home-banner-heading"
          className="mt-3 text-h1 text-ink sm:text-display"
        >
          Handmade things for a warm home
        </h1>
        <p className="mt-4 text-body text-muted">
          Ceramics, textiles and candles, made in Ukraine by people who sign
          their work.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink to="/products" variant="primary" className="no-underline">
            Browse all products
          </ButtonLink>
          <a
            href="#new-arrivals"
            className={`${buttonBaseStyles} ${buttonVariantStyles.secondary} no-underline`}
          >
            See what&apos;s new
          </a>
        </div>
      </div>

      <div className="flex min-h-48 flex-col items-center justify-center gap-2 bg-primary-tint p-8 text-primary md:min-h-full">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="h-8 w-8"
        >
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="9" cy="10" r="1.5" />
          <path d="M21 16l-5-5-4 4-2-2-7 7" />
        </svg>
        <span className="text-small font-semibold">Banner photo</span>
      </div>
    </section>
  )
}
