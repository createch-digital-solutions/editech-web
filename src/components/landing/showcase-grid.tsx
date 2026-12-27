import Image from 'next/image';
import { CenteredRow } from './centered-row';

const showcases = [
  {
    src: '/showcase-learning-on-the-go.png',
    alt: 'A young man looking out the window of a bus',
    title: 'Learning on the go',
    description: 'Offline-first, so Lagos traffic is\nnever wasted time',
  },
  {
    src: '/showcase-build-creative-career.png',
    alt: 'A designer working on a laptop at her desk',
    title: 'Build your creative\ncareer',
    description: 'Design systems, UI/UX and\nbrand strategy courses',
  },
  {
    src: '/showcase-community-powered-learning.png',
    alt: 'Learners collaborating together in a study group',
    title: 'Community-powered\nlearning',
    description: 'Study groups, forums and\npeer reviews that actually\nwork',
  },
];

export function ShowcaseGrid() {
  return (
    <section className="bg-[#fdf6ec] pb-10 pt-16 sm:px-6 sm:pb-[72px] sm:pt-[72px]">
      {/* Phones: a row to swipe through, opening on the middle card with the others peeking in. Tablets and up: three side by side. */}
      <CenteredRow
        label="Highlights"
        className="mx-auto flex max-w-[1090px] snap-x snap-mandatory gap-3 overflow-x-auto px-6 [scrollbar-width:none] sm:grid sm:grid-cols-3 sm:gap-5 sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden"
      >
        {showcases.map((item) => (
          <div key={item.title} className="group relative w-[78%] shrink-0 snap-center overflow-hidden rounded-2xl sm:w-auto sm:rounded-xl">
            <Image
              src={item.src}
              alt={item.alt}
              width={350}
              height={200}
              sizes="(min-width: 640px) 350px, 78vw"
              className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-105 sm:aspect-[7/4]"
            />
            {/* Warm dark panel over the left 61% only — its hard right edge is part of the design. Phones: full width. */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#1c1008]/85 via-[#1c1008]/20 to-transparent sm:inset-y-0 sm:right-auto sm:w-[61%] sm:from-[#1c1008]/[0.72] sm:via-transparent sm:to-50%" />
            <div className="absolute bottom-0 left-0 px-5 pb-5 sm:pb-[18px]">
              <h3 className="font-display text-[17px] font-bold leading-6 text-white sm:whitespace-pre-line sm:text-[15px] sm:leading-[22px]">
                {item.title}
              </h3>
              <p className="mt-0.5 font-body text-[13px] leading-[18px] text-white/75 sm:mt-0 sm:whitespace-pre-line sm:text-xs sm:text-white/70">
                {item.description}
              </p>
            </div>
          </div>
        ))}
      </CenteredRow>
    </section>
  );
}
