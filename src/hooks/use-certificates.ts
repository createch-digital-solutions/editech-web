'use client';

import { useAuth } from '@clerk/nextjs';
import { useQuery } from '@tanstack/react-query';
import { API_BASE_URL, ApiClientError, apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import type { CertificateDetail, CertificateSummary, CertificateVerification } from '@/types/certificate';

/** Asking again won't help for a 4xx; anything else (a network blip, a cold server) gets one more try. */
const retryOnce = (count: number, err: unknown) => count < 1 && !(err instanceof ApiClientError && err.status < 500);

/** GET /certificates: the signed-in learner's certificates, newest first. */
export function useMyCertificates() {
  const { isSignedIn } = useAuth();
  return useQuery({
    queryKey: queryKeys.certificates.mine(),
    queryFn: () => apiClient.get<CertificateSummary[]>('/certificates'),
    enabled: !!isSignedIn,
    staleTime: 60 * 1000,
    retry: retryOnce,
  });
}

/** GET /certificates/:id: one certificate (by ID or verification ID) with the learner's results. */
export function useCertificate(id: string) {
  const { isSignedIn } = useAuth();
  return useQuery({
    queryKey: queryKeys.certificates.detail(id),
    queryFn: () => apiClient.get<CertificateDetail>(`/certificates/${encodeURIComponent(id)}`),
    enabled: !!isSignedIn && !!id,
    staleTime: 5 * 60 * 1000,
    retry: retryOnce,
  });
}

/** GET /certificates/verify/:uid (public): whether a verification ID belongs to a real, valid certificate. */
export function useVerifyCertificate(uid: string) {
  return useQuery({
    queryKey: queryKeys.certificates.verify(uid),
    queryFn: () => apiClient.get<CertificateVerification>(`/certificates/verify/${encodeURIComponent(uid)}`, { skipAuth: true }),
    enabled: !!uid,
    staleTime: 5 * 60 * 1000,
    retry: retryOnce,
  });
}

/** Certificate not found: a wrong ID, or one that belongs to someone else. */
export const certificateMissing = (err: unknown) =>
  err instanceof ApiClientError && (err.status === 404 || err.code === 'CERTIFICATE_NOT_FOUND' || err.code === 'CERTIFICATE_FORBIDDEN');

/**
 * GET /certificates/:id/pdf: the API draws the PDF (it works whether or not a copy is stored) and the
 * browser saves it. The response is a file, not JSON, so this uses fetch with the Clerk token directly.
 */
export async function downloadCertificatePdf(id: string, certificateUid: string) {
  const token = typeof window !== 'undefined' ? await window.Clerk?.session?.getToken().catch(() => null) : null;
  const res = await fetch(`${API_BASE_URL.replace(/\/$/, '')}/certificates/${encodeURIComponent(id)}/pdf`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      body = { message: res.statusText };
    }
    throw new ApiClientError(res.status, res.statusText, body);
  }
  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = `Createch-Certificate-${certificateUid}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Plain words for a failed download. */
export function downloadErrorText(err: unknown) {
  if (err instanceof ApiClientError) {
    if (err.code === 'CERTIFICATE_REVOKED') return 'This certificate has been revoked, so it can no longer be downloaded.';
    if (err.status === 401) return 'Your session has ended. Please sign in again.';
  }
  return "The PDF couldn't be downloaded. Please try again.";
}

/** "22 December 2026" */
export const certificateDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** Days from enrolling to finishing, in words: "Same day", "1 day", "12 days". */
export function completionTime(enrolledAt: string, completedAt: string) {
  const days = Math.max(0, Math.round((new Date(completedAt).getTime() - new Date(enrolledAt).getTime()) / 86_400_000));
  return days === 0 ? 'Same day' : `${days} ${days === 1 ? 'day' : 'days'}`;
}
