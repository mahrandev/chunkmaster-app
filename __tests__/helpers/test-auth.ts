/**
 * __tests__/helpers/test-auth.ts
 *
 * Helpers to control the mocked auth() session per test.
 * The actual mock is registered in __tests__/setup.ts via vi.mock('@/lib/auth').
 */

import { auth } from "@/lib/auth";
import type { Session } from "next-auth";

type AuthMock = {
  mockResolvedValue(value: Session | null): void;
};

function authMock(): AuthMock {
  return auth as unknown as AuthMock;
}

/**
 * Makes auth() return a valid session for the given userId.
 * Call this at the top of tests that require authentication.
 */
export function mockSession(userId: string) {
  authMock().mockResolvedValue({
    user: {
      id: userId,
      email: `test-${userId}@chunkmaster-test.invalid`,
      name: "Test User",
      image: null,
      migratedAt: null,
    },
    expires: new Date(Date.now() + 86_400_000).toISOString(),
  } satisfies Session);
}

/**
 * Makes auth() return null — simulates a logged-out user.
 * Use to test 401 responses.
 */
export function mockUnauthenticated() {
  authMock().mockResolvedValue(null);
}
