/**
 * Certificates (editech-api `src/modules/certificates`, SCRUM-79 / SCRUM-80).
 * The contract file in editech-docs is empty, so these mirror the service's return values.
 */

/** GET /certificates: one of the learner's valid certificates, newest first. */
export interface CertificateSummary {
  id: string;
  /** The public verification ID printed on the certificate, e.g. "CRT-2026-A3F9B2C1". */
  certificateUid: string;
  courseId: string;
  enrolmentId: string;
  learnerName: string;
  courseTitle: string;
  instructorName: string;
  /** The stored PDF, when the API has uploaded one. */
  pdfUrl: string | null;
  issuedAt: string;
  isValid: boolean;
  /** `${FRONTEND_URL}/verify/${certificateUid}`: the page the QR code opens. */
  verificationUrl: string;
}

/** GET /certificates/:id (UUID or certificateUid): the certificate and how the learner did on the course. */
export interface CertificateDetail extends CertificateSummary {
  courseSlug: string;
  performance: {
    lessonsCompleted: number;
    totalLessons: number;
    /** Average quiz score in percent; null when the course had no quiz attempts. */
    quizAverage: number | null;
    enrolledAt: string;
    completedAt: string;
  };
}

/** GET /certificates/verify/:certificateUid (public). */
export interface CertificateVerification {
  /** False once the certificate has been revoked. */
  valid: boolean;
  certificateUid: string;
  learnerName: string;
  courseTitle: string;
  instructorName: string;
  issuedAt: string;
  pdfUrl: string | null;
}
