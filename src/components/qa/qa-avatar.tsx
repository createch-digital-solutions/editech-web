import { cn } from '@/lib/utils';
import { initialsOf } from '@/lib/learner-data';

/** The solid colours a person's circle can take. The same name always gets the same one. */
const COLOURS = ['bg-[#1e2a78]', 'bg-[#7a3a14]', 'bg-[#0d5c3a]'];

const colourFor = (name: string) =>
  COLOURS[
    [...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) %
      COLOURS.length
  ];

/** A person's initials in a coloured circle, as the Q&A designs show them. */
export function QaAvatar({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-body text-[14px] font-bold text-white sm:h-12 sm:w-12 lg:h-14 lg:w-14 lg:text-[17px]',
        colourFor(name),
        className
      )}
    >
      {initialsOf(name)}
    </span>
  );
}
