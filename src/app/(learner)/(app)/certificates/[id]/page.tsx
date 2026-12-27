import type { Metadata } from 'next';
import { CertificateLoader } from './certificate-view';

export const metadata: Metadata = { title: 'Certificate — Createch Elevate' };

/** /certificates/[id] — a certificate of completion (GET /certificates/{id}, by ID or verification ID). */
export default async function CertificatePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CertificateLoader id={decodeURIComponent(id)} />;
}
