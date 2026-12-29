/**
 * Firestore Security Rules Test Spec — Dirty Dozen Verification
 * Run against Firebase Emulator Suite with @firebase/rules-unit-testing.
 */
export interface DirtyDozenCase {
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid?: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    name: '1. Unauthenticated read on /users/alice',
    path: '/users/alice',
    operation: 'get',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Cross-user profile read (Bob reads Alice)',
    path: '/users/alice',
    operation: 'get',
    auth: { uid: 'bob', email: 'bob@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Cross-user PII read (Bob reads Alice private account)',
    path: '/users/alice/private/account',
    operation: 'get',
    auth: { uid: 'bob', email: 'bob@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. UID spoofing on create',
    path: '/users/alice',
    operation: 'create',
    auth: { uid: 'alice', email: 'alice@example.com', email_verified: true },
    payload: { uid: 'bob', displayName: 'Alice', cash: 1500, inventory: [], equippedSkins: {}, loadout: ['ak47', 'm4a1s', 'awp', 'mp9', 'p92'] },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Shadow field injection (isAdmin: true)',
    path: '/users/alice',
    operation: 'create',
    auth: { uid: 'alice', email: 'alice@example.com', email_verified: true },
    payload: { uid: 'alice', displayName: 'Alice', cash: 1500, inventory: [], equippedSkins: {}, loadout: ['ak47', 'm4a1s', 'awp', 'mp9', 'p92'], isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Unverified email write',
    path: '/users/alice',
    operation: 'create',
    auth: { uid: 'alice', email: 'alice@example.com', email_verified: false },
    payload: { uid: 'alice', displayName: 'Alice', cash: 1500, inventory: [], equippedSkins: {}, loadout: ['ak47', 'm4a1s', 'awp', 'mp9', 'p92'] },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Blanket list scraping on /users',
    path: '/users',
    operation: 'list',
    auth: { uid: 'alice', email: 'alice@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. ID poisoning (oversized path ID)',
    path: `/users/${'a'.repeat(200)}`,
    operation: 'get',
    auth: { uid: 'alice', email: 'alice@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Client timestamp forgery',
    path: '/users/alice',
    operation: 'create',
    auth: { uid: 'alice', email: 'alice@example.com', email_verified: true },
    payload: { uid: 'alice', displayName: 'Alice', cash: 1500, inventory: [], equippedSkins: {}, loadout: ['ak47', 'm4a1s', 'awp', 'mp9', 'p92'], createdAt: '2020-01-01T00:00:00Z', updatedAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Immutable field mutation (uid change on update)',
    path: '/users/alice',
    operation: 'update',
    auth: { uid: 'alice', email: 'alice@example.com', email_verified: true },
    payload: { uid: 'mallory' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Value poisoning (negative cash)',
    path: '/users/alice',
    operation: 'update',
    auth: { uid: 'alice', email: 'alice@example.com', email_verified: true },
    payload: { cash: -500 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Invalid private docId or provider',
    path: '/users/alice/private/other',
    operation: 'create',
    auth: { uid: 'alice', email: 'alice@example.com', email_verified: true },
    payload: { uid: 'alice', email: 'alice@example.com', provider: 'password' },
    expected: 'PERMISSION_DENIED',
  },
];
