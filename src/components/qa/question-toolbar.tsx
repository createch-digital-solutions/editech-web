'use client';

import { ChevronDown, Search } from 'lucide-react';
import type { QaFilter, QaLecture, QaSort } from '@/types/qa';

/** "Search all course questions" with its dark search button. The search runs when it is sent. */
export function QuestionSearch({
  text,
  onTextChange,
  onSearch,
}: {
  text: string;
  onTextChange: (text: string) => void;
  onSearch: () => void;
}) {
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch();
      }}
      className="flex"
    >
      <input
        type="search"
        value={text}
        onChange={(e) => onTextChange(e.target.value)}
        placeholder="Search all course questions"
        aria-label="Search all course questions"
        className="h-12 min-w-0 flex-1 rounded-l-lg border border-r-0 border-[#1c0e04] bg-[#fffdf9] px-4 font-body text-[15px] text-[#1c0e04] placeholder:text-[#7a6655] focus:outline-none focus-visible:border-brand"
      />
      <button
        type="submit"
        aria-label="Search"
        className="flex h-12 w-14 shrink-0 cursor-pointer items-center justify-center rounded-r-lg bg-[#1c0e04] text-white transition-opacity hover:opacity-90"
      >
        <Search className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
      </button>
    </form>
  );
}

export interface Option {
  value: string;
  label: string;
}

/** A named dropdown in the Q&A design's style: dark border, white box, bold text, chevron on the right. */
export function QaSelect({
  id,
  label,
  value,
  onChange,
  options,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Option[];
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-2 block font-body text-[14px] font-bold text-[#1c0e04]"
      >
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-12 w-full cursor-pointer appearance-none truncate rounded-lg border border-[#1c0e04] bg-[#fffdf9] pl-4 pr-10 font-body text-[15px] font-bold text-[#1c0e04] focus:outline-none focus-visible:border-brand"
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#1c0e04]"
          strokeWidth={2}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

const SORT_OPTIONS: Option[] = [
  { value: 'recommended', label: 'Sort by recommended' },
  { value: 'newest', label: 'Sort by newest' },
  { value: 'upvotes', label: 'Sort by most upvoted' },
];

const FILTER_OPTIONS: Option[] = [
  { value: 'all', label: 'All questions' },
  { value: 'following', label: "Questions I'm following" },
  { value: 'mine', label: 'Questions I asked' },
  { value: 'no-replies', label: 'Questions without replies' },
];

/** The three dropdowns under the search: which lecture, how to sort, and which questions to show. */
export function QuestionFilters({
  lectures,
  lectureId,
  sort,
  filter,
  onLectureChange,
  onSortChange,
  onFilterChange,
}: {
  lectures: QaLecture[];
  /** A lecture's id, or '' for all lectures. */
  lectureId: string;
  sort: QaSort;
  filter: QaFilter;
  onLectureChange: (lectureId: string) => void;
  onSortChange: (sort: QaSort) => void;
  onFilterChange: (filter: QaFilter) => void;
}) {
  const lectureOptions: Option[] = [
    { value: '', label: 'All lectures' },
    ...lectures.map((l) => ({ value: l.id, label: `Lecture ${l.number}` })),
  ];

  return (
    <div className="mt-5 grid gap-4 sm:grid-cols-3">
      <QaSelect
        id="qa-lecture"
        label="Filters:"
        value={lectureId}
        onChange={onLectureChange}
        options={lectureOptions}
      />
      <QaSelect
        id="qa-sort"
        label="Sort by:"
        value={sort}
        onChange={(value) => onSortChange(value as QaSort)}
        options={SORT_OPTIONS}
      />
      <QaSelect
        id="qa-filter"
        label="Filter questions:"
        value={filter}
        onChange={(value) => onFilterChange(value as QaFilter)}
        options={FILTER_OPTIONS}
      />
    </div>
  );
}
