'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useUser } from '@clerk/nextjs';
import { ArrowRight, ChevronRight, Menu, Search, X } from 'lucide-react';
import { useSignOut } from '@/hooks/auth';
import { getRoleDashboard } from '@/lib/auth-redirect';
import { cn } from '@/lib/utils';
import { Logo } from './logo';

const navLinks = [
  { label: 'Courses', href: '/courses' },
  { label: 'For Instructors', href: '/portal' },
  { label: 'Pricing', href: '/pricing' },
];

const outlineButton =
  'flex h-7 cursor-pointer items-center justify-center whitespace-nowrap rounded-md border border-brand bg-white px-3 font-body text-xs font-medium text-brand transition-colors hover:bg-orange-50';
const gradientButton =
  'flex h-7 cursor-pointer items-center justify-center gap-0.5 whitespace-nowrap rounded-md bg-brand-gradient px-3 font-body text-xs font-semibold text-white shadow-md shadow-brand/30 transition-opacity hover:opacity-90';

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { user, isLoaded, isSignedIn } = useUser();

  useEffect(() => {
    // 30px: the hero's rounded top corners have gone under the bar by then.
    const onScroll = () => setScrolled(window.scrollY > 30);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Phones: at the top the bar is a band of lighter brown above the hero's rounded top; once scrolled, or with
  // the menu open, it is solid cream (solid, so iPhone Safari tints the status bar to match). Tablets and up keep
  // the solid bar from the design.
  const dark = !scrolled && !menuOpen;
  const frosted = scrolled && !menuOpen;

  const { signOut } = useSignOut();

  const role = user?.publicMetadata?.role as string | undefined;
  const dashboardHref = getRoleDashboard(role);
  const dashboardLabel =
    role === 'ADMIN' ? 'Admin Console' : role === 'INSTRUCTOR' ? 'Instructor Portal' : 'Dashboard';

  return (
    <header
      className={cn(
        'sticky top-0 z-50 bg-[#fffdf9] transition-[background-color,box-shadow] duration-300',
        dark && 'max-md:bg-[#2a1a0d]',
        frosted && 'max-md:shadow-[0_1px_0_#e8d5bb]'
      )}
    >
      {/* Phones: the browser's own bar (Android Chrome, older iPhones) follows this one. */}
      <meta name="theme-color" content={dark ? '#2a1a0d' : '#fffdf9'} media="(max-width: 767px)" />

      {/* Phones: logo on the left, search and menu on the right; both ends line up with the page content. */}
      <div className="mx-auto flex h-[60px] max-w-[1400px] items-center px-6 xl:pl-[68px] xl:pr-[59px]">
        <Link
          href="/"
          className="relative shrink-0"
          aria-label="Createch Elevate home"
        >
          <Logo className={cn('transition-opacity duration-300', dark && 'max-md:opacity-0')} />
          <Logo
            tone="light"
            className={cn('absolute inset-0 transition-opacity duration-300 md:hidden', !dark && 'opacity-0')}
          />
        </Link>

        <nav className="ml-8 hidden items-center gap-6 font-body text-[13px] font-medium text-[#3d2b1f] md:flex xl:ml-[58px] xl:gap-0">
          {navLinks.map((link, i) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                'whitespace-nowrap transition-colors hover:text-brand',
                i === 1 && 'xl:ml-[47px]',
                i === 2 && 'xl:ml-[25px]'
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto hidden items-center md:flex">
          <label className="relative hidden w-[200px] lg:block xl:w-[326px]">
            <span className="sr-only">Search courses</span>
            <Search
              className="pointer-events-none absolute left-[20px] top-1/2 h-[14px] w-[14px] -translate-y-1/2 text-[#64748b]"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Search"
              className="h-[30px] w-full rounded-lg border-2 border-[#64748b]/80 bg-white pl-[44px] pr-4 font-body text-[13px] text-[#0f172a] placeholder:text-[#0f172a] focus:border-brand focus:outline-none"
            />
          </label>

          {isLoaded && isSignedIn ? (
            <>
              <Link href={dashboardHref} className={cn(gradientButton, 'ml-6 h-10 gap-1 rounded-lg px-5 text-sm xl:ml-10')}>
                {dashboardLabel}
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => signOut()}
                className={cn(outlineButton, 'ml-4 h-10 rounded-lg px-5 text-sm font-semibold xl:ml-[30px]')}
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link href="/sign-in" className={cn(outlineButton, 'ml-6 h-10 rounded-lg px-5 text-sm font-semibold xl:ml-10')}>
                Log In
              </Link>
              <Link href="/sign-up" className={cn(gradientButton, 'ml-4 h-10 gap-1 rounded-lg px-5 text-sm xl:ml-[30px]')}>
                Get Started Free
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
              </Link>
            </>
          )}
        </div>

        <Link
          href="/courses"
          aria-label="Search courses"
          className={cn(
            'ml-auto flex h-10 w-10 items-center justify-center rounded-lg transition-colors md:hidden',
            dark ? 'text-white hover:bg-white/10' : 'text-[#3d2b1f] hover:bg-[#f5ebdd]'
          )}
        >
          <Search className="h-5 w-5" aria-hidden="true" />
        </Link>

        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          className={cn(
            '-mr-3 flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg transition-colors md:hidden',
            dark ? 'text-white hover:bg-white/10' : 'text-[#3d2b1f] hover:bg-[#f5ebdd]'
          )}
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {menuOpen && (
        <>
          {/* Phones: the menu opens over the page; tapping the dimmed page closes it. */}
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
            className="fixed inset-x-0 bottom-0 top-[60px] cursor-default bg-[#1c0e04]/50 backdrop-blur-[2px] md:hidden"
          />
          <div className="absolute inset-x-0 top-full border-t border-[#e8d5bb] bg-[#fffdf9] px-6 pb-6 pt-1 font-body shadow-[0_16px_32px_-12px_rgba(28,14,4,0.35)] md:hidden">
            <nav className="flex flex-col">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center justify-between border-b border-[#f0e4d4] py-4 text-[15px] font-medium text-[#1c0e04] transition-colors last:border-b-0 hover:text-brand"
                >
                  {link.label}
                  <ChevronRight className="h-4 w-4 text-[#ad9989]" aria-hidden="true" />
                </Link>
              ))}
            </nav>

            <div className="mt-3 grid grid-cols-2 gap-3">
              {isLoaded && isSignedIn ? (
                <>
                  <Link
                    href={dashboardHref}
                    onClick={() => setMenuOpen(false)}
                    className={cn(gradientButton, 'h-12 rounded-xl text-[15px]')}
                  >
                    {dashboardLabel}
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      signOut();
                    }}
                    className={cn(outlineButton, 'h-12 rounded-xl text-[15px]')}
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/sign-in"
                    onClick={() => setMenuOpen(false)}
                    className={cn(outlineButton, 'h-12 rounded-xl text-[15px]')}
                  >
                    Log In
                  </Link>
                  <Link
                    href="/sign-up"
                    onClick={() => setMenuOpen(false)}
                    className={cn(gradientButton, 'h-12 rounded-xl text-[15px]')}
                  >
                    Get Started Free
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                  </Link>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </header>
  );
}
