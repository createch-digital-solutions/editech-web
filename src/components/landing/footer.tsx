import Link from 'next/link';
import { Logo } from './logo';
import { FacebookIcon, LinkedinIcon, TwitterIcon, YoutubeIcon } from './social-icons';

const columns = [
  {
    heading: 'Explore',
    links: [
      { label: 'Courses', href: '/courses' },
      { label: 'Learning Paths', href: '/paths' },
      { label: 'AI Coach', href: '/aria' },
      { label: 'Community', href: '/community' },
      { label: 'Blog', href: '/blog' },
    ],
  },
  {
    heading: 'For instructors',
    links: [
      { label: 'Become an instructor', href: '/portal' },
      { label: 'Instructor Guide', href: '/portal/guide' },
      { label: 'Pricing', href: '/pricing' },
      { label: 'Resources', href: '/portal/resources' },
      { label: 'Success Stories', href: '/portal/success-stories' },
    ],
  },
  {
    heading: 'Company',
    links: [
      { label: 'About Us', href: '/about' },
      { label: 'Careers', href: '/careers' },
      { label: 'Contact Us', href: '/contact' },
      { label: 'Terms of Use', href: '/terms' },
      { label: 'Privacy Policy', href: '/privacy' },
    ],
  },
];

const socialLinks = [
  { label: 'Facebook', href: 'https://facebook.com', Icon: FacebookIcon },
  { label: 'Twitter', href: 'https://twitter.com', Icon: TwitterIcon },
  { label: 'LinkedIn', href: 'https://linkedin.com', Icon: LinkedinIcon },
  { label: 'YouTube', href: 'https://youtube.com', Icon: YoutubeIcon },
];

export function Footer() {
  return (
    <footer className="bg-[#101828] font-body text-[#99a1af]">
      <div className="mx-auto max-w-[1400px]">
        <div className="grid grid-cols-2 gap-x-6 gap-y-9 px-6 pb-10 pt-12 sm:gap-10 sm:pb-[45px] lg:grid-cols-4 lg:gap-x-0 lg:pl-[107px] lg:pr-[89px]">
          <div className="col-span-2 sm:col-span-1">
            <Logo tone="light" size="footer" />
            <p className="mt-5 max-w-[280px] text-[15px] leading-7 sm:mt-[24px] sm:max-w-[245px]">
              AI-powered learning for the next generation of African innovators
            </p>
          </div>

          {columns.map((column) => (
            <div key={column.heading}>
              <h3 className="text-[15px] font-semibold leading-6 text-white sm:text-[17px]">{column.heading}</h3>
              <ul className="mt-4 space-y-3 text-[14px] leading-[22px] sm:mt-[22px] sm:space-y-[12px] sm:text-[15px]">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link href={link.href} className="transition-colors hover:text-white">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex flex-col-reverse items-center justify-between gap-5 border-t border-[#1e2939] px-6 pb-8 pt-6 sm:flex-row sm:gap-4 sm:pb-3 sm:pt-[21px] lg:mr-[162px] lg:pl-[62px] lg:pr-[42px]">
          <p className="text-[13px] sm:text-[15px]">&copy; {new Date().getFullYear()} CreatechElevate. All rights reserved.</p>
          <div className="flex items-center gap-3 sm:gap-5">
            {socialLinks.map(({ label, href, Icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noreferrer"
                aria-label={label}
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl bg-[#1e2939] sm:h-12 sm:w-12 sm:rounded-lg text-white transition-colors hover:bg-[#2a3648]"
              >
                <Icon className="h-5 w-5" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
