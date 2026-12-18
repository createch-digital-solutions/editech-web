import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QuestionRow, questionPreview } from '@/components/qa/question-row';
import { QUESTIONS } from '@/lib/qa-data';

const [asked, notAnswered] = QUESTIONS;

const renderRow = (question = asked, onOpen = vi.fn()) =>
  render(
    <ul>
      <QuestionRow question={question} onOpen={onOpen} />
    </ul>
  );

describe('Course Q&A — question row (SCRUM-81)', () => {
  it('shows the title, who asked, the lecture and how long ago', () => {
    renderRow();
    expect(screen.getByText(asked.title)).toBeInTheDocument();
    expect(screen.getByText('Tunde Bello')).toBeInTheDocument();
    expect(screen.getByText('Lecture 12')).toBeInTheDocument();
    expect(screen.getByText('2 hours ago')).toBeInTheDocument();
  });

  it('shows "Instructor replied" when an instructor has replied', () => {
    renderRow(asked);
    expect(screen.getByText('Instructor replied')).toBeInTheDocument();
  });

  it('leaves the label out when no instructor has replied', () => {
    renderRow(notAnswered);
    expect(screen.queryByText('Instructor replied')).not.toBeInTheDocument();
  });

  it('shows the upvotes and the replies', () => {
    renderRow();
    expect(screen.getByText('8')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
  });

  it('opens the question when the row is clicked', () => {
    const onOpen = vi.fn();
    renderRow(asked, onOpen);
    fireEvent.click(
      screen.getByRole('button', { name: /Why doesn't my child component/ })
    );
    expect(onOpen).toHaveBeenCalledWith('q1');
  });
});

describe('Course Q&A — question preview', () => {
  it('uses the first line of the details, without code formatting', () => {
    expect(
      questionPreview(
        "I'm passing `count` into a `Counter`.\n\n```\ncode here\n```\n\nWhat am I missing?"
      )
    ).toBe("I'm passing count into a Counter.");
  });

  it('skips a code block that comes first', () => {
    expect(questionPreview('```\nconst a = 1;\n```\nWhy is a not 2?')).toBe(
      'Why is a not 2?'
    );
  });

  it('shows plain details as they are', () => {
    expect(questionPreview(asked.content)).toContain('Counter');
    expect(questionPreview(asked.content)).not.toContain('`');
  });
});
