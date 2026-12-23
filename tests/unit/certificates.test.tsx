import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CertificateLoader } from '@/app/(learner)/(app)/certificates/[id]/certificate-view';
import { VerifyView } from '@/app/(public)/verify/[uid]/verify-view';
import { AchievementsView } from '@/app/(learner)/(app)/dashboard/achievements/achievements-view';
import { ApiClientError, apiClient } from '@/lib/api-client';
import type { CertificateDetail, CertificateSummary, CertificateVerification } from '@/types/certificate';

vi.mock('next/navigation', () => ({ usePathname: () => '/certificates/c1', useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock('@clerk/nextjs', () => ({ useAuth: () => ({ isLoaded: true, isSignedIn: true }) }));
vi.mock('@/hooks/auth/use-current-user', () => ({
  useCurrentUser: () => ({ user: { firstName: 'QA', learnerProfile: { xpTotal: 0, streakDays: 0 } }, isLoading: false, isSignedIn: true }),
}));
vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api-client')>();
  return { ...actual, apiClient: { get: vi.fn() } };
});

/** The certificate the live API issued to the QA learner. */
const SUMMARY: CertificateSummary = {
  id: 'c1',
  certificateUid: 'CRT-2026-3C098E12',
  courseId: 'course-1',
  enrolmentId: 'en-1',
  learnerName: 'QA Learner',
  courseTitle: 'Node.js & NestJS Fundamentals: Scalable Enterprise APIs',
  instructorName: 'Bola James',
  pdfUrl: 'https://pub.example.r2.dev/certificates/CRT-2026-3C098E12.pdf',
  issuedAt: '2026-12-22T21:49:21.774Z',
  isValid: true,
  verificationUrl: 'https://editech-web-kohl.vercel.app/verify/CRT-2026-3C098E12',
};
const DETAIL: CertificateDetail = {
  ...SUMMARY,
  courseSlug: 'nodejs-fundamentals',
  performance: { lessonsCompleted: 2, totalLessons: 2, quizAverage: 85, enrolledAt: '2026-12-14T10:00:00.000Z', completedAt: '2026-12-22T21:49:21.774Z' },
};
const VERIFIED: CertificateVerification = {
  valid: true,
  certificateUid: SUMMARY.certificateUid,
  learnerName: SUMMARY.learnerName,
  courseTitle: SUMMARY.courseTitle,
  instructorName: SUMMARY.instructorName,
  issuedAt: SUMMARY.issuedAt,
  pdfUrl: SUMMARY.pdfUrl,
};

const apiError = (status: number, code: string) => new ApiClientError(status, 'Error', { success: false, error: { code, message: code } });

let detail: CertificateDetail | Error = DETAIL;
let verification: CertificateVerification | Error = VERIFIED;
let mine: CertificateSummary[] = [SUMMARY];

beforeEach(() => {
  detail = DETAIL;
  verification = VERIFIED;
  mine = [SUMMARY];
  vi.mocked(apiClient.get).mockReset();
  vi.mocked(apiClient.get).mockImplementation(async (path: string) => {
    const answer =
      path === '/certificates' ? mine
      : path.startsWith('/certificates/verify/') ? verification
      : path.startsWith('/certificates/') ? detail
      : path === '/gamification/badges' ? { earnedCount: 1, totalCount: 5, earned: [{ id: 'b5', name: 'Certified Graduate', description: 'Finished a course.', iconUrl: null, triggerType: 'COURSE_COMPLETE', xpBonus: 500, earnedAt: '2026-12-22T21:49:21.774Z' }], available: [] }
      : path === '/gamification/summary' ? undefined
      : path.startsWith('/gamification/xp/history') ? { items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } }
      : undefined;
    if (answer instanceof Error) throw answer;
    return answer;
  });
});
afterEach(() => vi.unstubAllGlobals());

const withQuery = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

describe('Certificate page', () => {
  it('shows the certificate, the results and a link to verify it', async () => {
    withQuery(<CertificateLoader id="c1" />);
    expect(await screen.findByText('Certificate Earned!')).toBeInTheDocument();
    const card = screen.getByRole('region', { name: 'Certificate' });
    expect(within(card).getByText('QA Learner')).toBeInTheDocument();
    expect(within(card).getByText(SUMMARY.courseTitle)).toBeInTheDocument();
    expect(within(card).getByText('Taught by Bola James')).toBeInTheDocument();
    expect(within(card).getByText('Issued: 22 December 2026')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Verify online' })).toHaveAttribute('href', '/verify/CRT-2026-3C098E12');

    const results = screen.getByRole('region', { name: 'Your Performance' });
    expect(within(results).getByText('8 days')).toBeInTheDocument();
    expect(within(results).getByText('85%')).toBeInTheDocument();
    expect(within(results).getByText('2 of 2')).toBeInTheDocument();
    expect(within(results).getByRole('link', { name: /View the course/ })).toHaveAttribute('href', '/courses/nodejs-fundamentals');
    expect(await screen.findByText('Certified Graduate')).toBeInTheDocument();
  });

  it('downloads the PDF from the API with the learner signed in', async () => {
    // A plain string body: on Node 22 (CI) a jsdom Blob can't be used as a Response body.
    const fetchMock = vi.fn().mockResolvedValue(new Response('%PDF-1.4', { status: 200, headers: { 'Content-Type': 'application/pdf' } }));
    vi.stubGlobal('fetch', fetchMock);
    window.Clerk = { session: { getToken: vi.fn().mockResolvedValue('jwt-1') } } as unknown as typeof window.Clerk;
    URL.createObjectURL = vi.fn(() => 'blob:pdf');
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    withQuery(<CertificateLoader id="c1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Download PDF' }));
    await vi.waitFor(() => expect(click).toHaveBeenCalled());
    expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/certificates\/c1\/pdf$/), { headers: { Authorization: 'Bearer jwt-1' } });
    expect((click.mock.instances[0] as unknown as HTMLAnchorElement).download).toBe('Createch-Certificate-CRT-2026-3C098E12.pdf');
    click.mockRestore();
  });

  it('says so when the download fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: false, error: { code: 'INTERNAL' } }), { status: 500 })));
    withQuery(<CertificateLoader id="c1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Download PDF' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("The PDF couldn't be downloaded. Please try again.");
  });

  it('marks a revoked certificate and hides the download and share buttons', async () => {
    detail = { ...DETAIL, isValid: false, pdfUrl: null };
    withQuery(<CertificateLoader id="c1" />);
    expect(await screen.findByText('Certificate Revoked')).toBeInTheDocument();
    expect(screen.getByText('Revoked')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Download PDF' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Share to LinkedIn/ })).not.toBeInTheDocument();
  });

  it("says the certificate can't be found for a wrong ID or someone else's", async () => {
    detail = apiError(403, 'CERTIFICATE_FORBIDDEN');
    withQuery(<CertificateLoader id="c9" />);
    expect(await screen.findByText('Certificate not found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to Achievements' })).toHaveAttribute('href', '/dashboard/achievements');
  });
});

describe('Verify page (public)', () => {
  it('confirms a valid certificate with who earned it, for which course, and the PDF', async () => {
    withQuery(<VerifyView uid="CRT-2026-3C098E12" />);
    expect(await screen.findByRole('heading', { name: 'Valid certificate' })).toBeInTheDocument();
    expect(screen.getByText('QA Learner')).toBeInTheDocument();
    expect(screen.getByText(SUMMARY.courseTitle)).toBeInTheDocument();
    expect(screen.getByText('22 December 2026')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /View the certificate/ })).toHaveAttribute('href', SUMMARY.pdfUrl);
    expect(apiClient.get).toHaveBeenCalledWith('/certificates/verify/CRT-2026-3C098E12', { skipAuth: true });
  });

  it('warns that a revoked certificate is no longer valid', async () => {
    verification = { ...VERIFIED, valid: false, pdfUrl: null };
    withQuery(<VerifyView uid="CRT-2026-3C098E12" />);
    expect(await screen.findByRole('heading', { name: 'This certificate has been revoked' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /View the certificate/ })).not.toBeInTheDocument();
  });

  it('says no certificate has an unknown ID', async () => {
    verification = apiError(404, 'CERTIFICATE_NOT_FOUND');
    withQuery(<VerifyView uid="CRT-2026-NOPE0000" />);
    expect(await screen.findByRole('heading', { name: 'No certificate found' })).toBeInTheDocument();
    expect(screen.getByText('CRT-2026-NOPE0000')).toBeInTheDocument();
  });
});

describe('Achievements certificates', () => {
  it('counts and lists certificates, each linking to its page', async () => {
    withQuery(<AchievementsView />);
    const list = screen.getByRole('region', { name: 'Your Certificates' });
    const link = await within(list).findByRole('link', { name: /Node\.js & NestJS/ });
    expect(link).toHaveAttribute('href', '/certificates/c1');
    expect(link).toHaveTextContent('Issued 22 Dec 2026 · CRT-2026-3C098E12');
    expect(screen.getAllByText('Certificates')[0].closest('div')).toHaveTextContent('1');
  });

  it('explains how to earn one when there are none', async () => {
    mine = [];
    withQuery(<AchievementsView />);
    expect(await screen.findByText('Finish every lesson in a course to earn its certificate. It will appear here.')).toBeInTheDocument();
  });
});
