import type { Metadata } from 'next';
import { VerifyView } from './verify-view';

export const metadata: Metadata = {
  title: 'Verify a Certificate — Createch Elevate',
  description: 'Check that a Createch certificate of completion is genuine.',
};

/**
 * /verify/[uid] — public check of a certificate by its verification ID (GET /certificates/verify/{uid}).
 * The QR code on every certificate PDF opens this page.
 */
export default async function VerifyPage({ params }: { params: Promise<{ uid: string }> }) {
  const { uid } = await params;
  return <VerifyView uid={decodeURIComponent(uid)} />;
}
