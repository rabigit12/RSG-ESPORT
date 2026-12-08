/**
 * RSG ESPORT Firestore Security Rules Verification Matrix
 * Documents expected ALLOW / PERMISSION_DENIED outcomes for the Dirty Dozen payloads.
 * Execute against a local Firestore emulator when @firebase/rules-unit-testing is installed.
 */

export interface SecurityTestCase {
  id: string;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: 'anonymous' | 'verifiedUser' | 'unverifiedAdminEmail' | 'verifiedAdmin';
  expected: 'ALLOW' | 'PERMISSION_DENIED';
  rationale: string;
}

export const DIRTY_DOZEN_MATRIX: SecurityTestCase[] = [
  {
    id: 'DD-01',
    name: 'Self-assigned admin privilege escalation',
    collection: '/admins/{uid}',
    operation: 'create',
    actor: 'verifiedUser',
    expected: 'PERMISSION_DENIED',
    rationale: 'Only existing verified admins may create documents in /admins.',
  },
  {
    id: 'DD-02',
    name: 'Unverified admin email spoof attack',
    collection: '/games/spoof-game',
    operation: 'create',
    actor: 'unverifiedAdminEmail',
    expected: 'PERMISSION_DENIED',
    rationale: 'isAdmin() strictly requires request.auth.token.email_verified == true.',
  },
  {
    id: 'DD-03',
    name: 'Shadow ghost field injection on game creation',
    collection: '/games/ghost-game',
    operation: 'create',
    actor: 'verifiedAdmin',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidGame enforces keys().hasAll(...) && keys().hasOnly(...).',
  },
  {
    id: 'DD-04',
    name: 'Unfiltered draft game list scraping',
    collection: '/games',
    operation: 'list',
    actor: 'anonymous',
    expected: 'PERMISSION_DENIED',
    rationale: 'allow list requires resource.data.published == true || isAdmin().',
  },
  {
    id: 'DD-05',
    name: 'Arbitrary downloadCount inflation (+500)',
    collection: '/games/cyber-vanguard',
    operation: 'update',
    actor: 'verifiedUser',
    expected: 'PERMISSION_DENIED',
    rationale: 'Non-admin update restricts affectedKeys to downloadCount and delta to +1.',
  },
  {
    id: 'DD-06',
    name: 'Orphaned download audit event for non-existent game',
    collection: '/downloads/dl-orphan',
    operation: 'create',
    actor: 'verifiedUser',
    expected: 'PERMISSION_DENIED',
    rationale: 'Rule checks exists(/games/$(incoming().gameId)) before permitting create.',
  },
  {
    id: 'DD-07',
    name: 'User ID spoofing in download audit record',
    collection: '/downloads/dl-spoof',
    operation: 'create',
    actor: 'verifiedUser',
    expected: 'PERMISSION_DENIED',
    rationale: 'incoming().userId must strictly equal request.auth.uid.',
  },
  {
    id: 'DD-08',
    name: 'Client-forged backdated createdAt timestamp',
    collection: '/categories/forged',
    operation: 'create',
    actor: 'verifiedAdmin',
    expected: 'PERMISSION_DENIED',
    rationale: 'incoming().createdAt must equal server request.time.',
  },
  {
    id: 'DD-09',
    name: 'Document ID poisoning with oversized/special string',
    collection: '/games/$$$invalid...300chars',
    operation: 'get',
    actor: 'anonymous',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidId enforces <= 128 chars and ^[a-zA-Z0-9_\\-]+$.',
  },
  {
    id: 'DD-10',
    name: 'Cross-user PII read on contact_messages',
    collection: '/contact_messages/other-user-msg',
    operation: 'get',
    actor: 'verifiedUser',
    expected: 'PERMISSION_DENIED',
    rationale: 'Reads restricted to isAdmin() or resource.data.userId == request.auth.uid.',
  },
  {
    id: 'DD-11',
    name: 'Oversized screenshots array (> 8 entries)',
    collection: '/games/array-bomb',
    operation: 'create',
    actor: 'verifiedAdmin',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidGame caps screenshots.size() <= 8 and features.size() <= 12.',
  },
  {
    id: 'DD-12',
    name: 'Non-admin tampering with contact message status',
    collection: '/contact_messages/msg-1',
    operation: 'update',
    actor: 'verifiedUser',
    expected: 'PERMISSION_DENIED',
    rationale: 'Only verified admins may update contact_messages status.',
  },
];
