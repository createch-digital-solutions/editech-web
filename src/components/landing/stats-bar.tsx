import { heroTrianglePattern } from '@/lib/patterns';

const stats = [
  { value: '50k', plus: true, label: 'Learners' },
  { value: '500k', plus: true, label: 'Courses' },
  { value: '4.9', plus: false, label: 'Average rating' },
  { value: '100', plus: true, label: 'Instructors' },
];

export function StatsBar() {
  return (
    <section className="bg-[#fdf6ec] px-0 lg:px-[31px]">
      {/* Phones: edge to edge, with the hero's triangle field fading in on the right and a thin gold line on top. */}
      <div className="relative mx-auto max-w-[1338px] overflow-hidden bg-brand-night max-sm:border-t max-sm:border-[#d4920a]/70">
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-[150px] opacity-40 sm:hidden"
          style={{ backgroundImage: heroTrianglePattern, backgroundPosition: 'right -6px top 0', maskImage: 'linear-gradient(to right, transparent 0, black 110px)' }}
          aria-hidden="true"
        />
        {/* Phones: two by two, split by hairlines. */}
        <dl className="relative grid max-w-[1220px] grid-cols-2 gap-y-6 py-6 text-center max-sm:gap-y-0 max-sm:px-4 max-sm:py-3 sm:grid-cols-4 lg:px-[18px]">
          {stats.map((stat, i) => (
            <div
              key={stat.label}
              className={[i % 2 === 0 ? 'max-sm:border-r' : '', i < 2 ? 'max-sm:border-b' : '', 'max-sm:border-white/10 max-sm:py-5'].join(' ')}
            >
              <dt className="sr-only">{stat.label}</dt>
              <dd className="font-body text-[34px] font-bold leading-[48px] text-white max-sm:text-[32px] max-sm:leading-10 max-sm:tracking-[-0.02em] sm:text-[44px]">
                {stat.value}
                {stat.plus && <span className="max-sm:text-[#e8a33d]">+</span>}
                {!stat.plus && <span className="text-[#e8a33d] sm:hidden">★</span>}
              </dd>
              <div className="mt-[11px] font-body text-lg leading-6 text-white/85 max-sm:mt-2.5 max-sm:text-[12px] max-sm:font-medium max-sm:uppercase max-sm:leading-4 max-sm:tracking-[0.12em] max-sm:text-white/60">
                {stat.label}
              </div>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
