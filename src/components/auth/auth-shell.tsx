import { ReactNode } from 'react';
import { heroTrianglePattern } from '@/lib/patterns';
import { DiamondMotif } from '@/components/landing/diamond-motif';
import { Logo } from '@/components/landing/logo';
import { FitHeight } from './fit-height';
import { HomeLink } from './home-link';
import { WakeApi } from './wake-api';

interface AuthShellProps {
  leftContent: ReactNode;
  /** Phones and tablets: the short version of the brand panel, shown in the brown band at the top. */
  mobileIntro?: ReactNode;
  children: ReactNode;
}

/**
 * Split auth layout: dark brand panel (39% on desktop) on the left, cream form panel on the right. It
 * always fills exactly one screen at full size: on shorter laptop screens the empty space around the
 * content gives way first, and only very short ones shrink it (FitHeight). Phones and tablets get a brown
 * band (the logo, which leads home or to their dashboard, and a short intro) with the form on a cream sheet that overlaps its bottom edge,
 * a thin gold line along the sheet's rounded top.
 */
export function AuthShell({ leftContent, mobileIntro, children }: AuthShellProps) {
  return (
    <main
      data-page-bg="cream"
      className="flex min-h-dvh flex-col bg-[#fdf6ec] font-body lg:h-dvh lg:flex-row lg:overflow-hidden"
    >
      <WakeApi />

      {/*
        Phones and tablets: the logo, pinned to the top in solid brown. iPhone Safari colours the strip behind
        the clock and battery from a solid bar pinned there (without one it uses the page's cream); theme-color is
        the same for Android and older iPhones. The block above it is what shows when the page is pulled down.
      */}
      <meta name="theme-color" content="#1a0e05" media="(max-width: 1023px)" />
      <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center bg-[#1a0e05] px-6 lg:hidden">
        <div className="absolute inset-x-0 bottom-full h-[60vh] bg-[#1a0e05]" aria-hidden="true" />
        <HomeLink>
          <Logo tone="light" size="sm" />
        </HomeLink>
      </header>

      {/* Phones and tablets: the rest of the brown band. */}
      <div className="relative shrink-0 overflow-hidden bg-[linear-gradient(180deg,#1a0e05_0%,#2a1808_100%)] lg:hidden">
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-[140px] opacity-60"
          style={{
            backgroundImage: heroTrianglePattern,
            backgroundPosition: 'right -4px top 4px',
            maskImage: 'linear-gradient(to right, transparent 0, black 100px)',
          }}
          aria-hidden="true"
        />
        {/* pb-14: room for the sheet's rounded top, which overlaps the band by 24px. */}
        {mobileIntro ? <div className="relative px-6 pb-14 pt-5">{mobileIntro}</div> : <div className="h-8" />}
      </div>

      {/* Laptops and desktops: the brand panel. */}
      <div className="relative hidden overflow-hidden bg-brand-night lg:flex lg:w-[39.3%] lg:shrink-0 lg:flex-col lg:pb-[clamp(14px,calc(50vh-303px),55px)]">
        <DiamondMotif className="-left-2 -top-1 h-[55px] w-[55px] opacity-10" />
        {/* Triangle field starts 26px down and fades in from the left, as in the design. */}
        <div
          className="pointer-events-none absolute bottom-0 right-0 top-[26px] w-[200px]"
          style={{
            backgroundImage: heroTrianglePattern,
            backgroundPosition: 'right 8px top 0',
            maskImage: 'linear-gradient(to right, transparent 0, black 110px)',
          }}
          aria-hidden="true"
        />

        <div className="relative min-h-0 flex-1 pb-3">
          {/* pb: keeps the content clear of the © line when it has to shrink. */}
          <FitHeight>{leftContent}</FitHeight>
        </div>

        <p className="relative pl-[48px] text-sm text-white/85">&copy; {new Date().getFullYear()} Createch Elevate</p>
      </div>

      <div className="flex flex-1 justify-center overflow-y-auto px-6 py-5 max-lg:relative max-lg:-mt-6 max-lg:rounded-t-[28px] max-lg:border-t max-lg:border-[#d4920a]/80 max-lg:bg-[#fdf6ec] max-lg:pb-12 max-lg:pt-8 lg:items-center lg:py-8">
        <FitHeight className="flex w-full justify-center">{children}</FitHeight>
      </div>
    </main>
  );
}
