"use client"

import { ComponentProps, useEffect, useState } from "react"
import Link from "next/link"
import { navigation, siteConfig } from "@/config"

import { Icons } from "@/components/icons"
import { InstallAppButton } from "@/components/install-app-button"

export const SiteFooter: React.FC<ComponentProps<"footer">> = () => {
  const [disclaimerUrl, setDisclaimerUrl] = useState(
    siteConfig.links.disclaimer
  )

  useEffect(() => {
    if (typeof window !== "undefined") {
      const currentSiteUrl = window.location.origin
      setDisclaimerUrl(
        siteConfig.links.disclaimer.replace(
          "{current.site.url}",
          currentSiteUrl
        )
      )
    }
  }, [])

  return (
    <footer className="relative mt-28 overflow-hidden border-t border-[var(--nf-line)] bg-black pb-28 pt-16 lg:pb-12">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 left-1/2 h-64 w-[720px] -translate-x-1/2 rounded-full bg-gold/10 blur-[120px]"
      />
      <div className="nf-container relative z-10">
        <div className="flex flex-col gap-12 md:flex-row md:items-start md:justify-between">
          <div className="flex max-w-xs flex-col gap-5">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/icons/mark.png"
                alt=""
                className="size-10 drop-shadow-[0_0_16px_rgba(212,175,55,0.45)]"
              />
              <span className="leading-none">
                <span className="block text-lg font-extrabold tracking-[-0.03em] text-nf-text">
                  Nightfall
                </span>
                <span className="mt-1 block text-[9px] font-extrabold uppercase tracking-[0.32em] text-gold">
                  A Batcave project
                </span>
              </span>
            </div>
            <p className="text-sm leading-relaxed text-nf-muted">
              Movies, shows and anime — stream tonight, download for offline,
              and pick up right where you left off.
            </p>
            <a
              href="https://www.themoviedb.org"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-nf-muted transition-colors hover:text-gold"
            >
              <Icons.Tmdb className="size-3.5 fill-current" />
              This product uses the TMDB API but is not endorsed or certified
              by TMDB.
            </a>
          </div>

          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 sm:gap-16">
            {navigation.items
              .slice(1)
              .filter((item) => item.title !== "People" && item.title !== "My Library")
              .map((item) => (
                <div className="flex flex-col gap-4" key={item.title}>
                  <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-nf-text">
                    <span aria-hidden className="h-[2px] w-4 rounded-full bg-gold" />
                    {item.title}
                  </p>
                  <ul className="flex flex-col gap-2.5">
                    {item.items?.map((subitem) => (
                      <li key={subitem.href}>
                        <Link
                          href={subitem.href}
                          prefetch={false}
                          className="inline-block text-sm text-nf-muted transition-all duration-300 ease-out hover:translate-x-1 hover:text-gold"
                        >
                          {subitem.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>
        </div>

        <div aria-hidden className="my-10 select-none overflow-hidden text-center">
          <p className="bg-gradient-to-b from-nf-text via-nf-text/70 to-transparent bg-clip-text text-[13vw] font-extrabold uppercase leading-[0.9] tracking-tighter text-transparent lg:text-[104px]">
            Nightfall
          </p>
        </div>

        <div className="flex flex-col items-center justify-between gap-5 border-t border-[var(--nf-line)] pt-6 sm:flex-row">
          <p className="text-center text-xs text-nf-muted sm:text-left">
            &copy; 2026 Nightfall &mdash; Built by{" "}
            <a
              href={siteConfig.author.web}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-nf-text transition-colors hover:text-gold"
            >
              {siteConfig.author.name}
            </a>
            . All rights reserved.{" "}
            A{" "}
            <a href={siteConfig.links.batcavelab} target="_blank" rel="noopener noreferrer" className="font-semibold text-gold hover:text-gold-strong">
              Batcave
            </a>{" "}
            project — visit{" "}
            <a href={siteConfig.links.batcavelab} target="_blank" rel="noopener noreferrer" className="font-semibold text-gold hover:text-gold-strong">
              BatcaveLab
            </a>
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <Link
              href="/subscribe"
              className="inline-flex items-center justify-center rounded-xl bg-gold px-4 py-2 text-xs font-extrabold text-gold-ink shadow-[0_8px_28px_rgba(212,175,55,0.35)] transition hover:brightness-110"
            >
              ♥ Support Nightfall — from ₹39/mo
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center justify-center rounded-xl border border-[var(--nf-gold-line)] bg-[var(--nf-gold-soft)] px-4 py-2 text-xs font-bold text-gold transition hover:bg-gold hover:text-gold-ink"
            >
              Contact / Credits
            </Link>
            <InstallAppButton />
            <Link
              href="/status"
              className="inline-flex items-center justify-center rounded-xl border border-[var(--nf-line)] px-4 py-2 text-xs font-medium text-nf-muted transition hover:border-[var(--nf-gold-line)] hover:text-gold"
            >
              Provider status
            </Link>
            <a
              href={disclaimerUrl}
              className="inline-flex items-center justify-center rounded-xl border border-[var(--nf-line)] px-4 py-2 text-xs font-medium text-nf-muted transition hover:border-[var(--nf-gold-line)] hover:text-gold"
              target="_blank"
              rel="noopener noreferrer"
            >
              Disclaimer
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
