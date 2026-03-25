# Backend Review Required

This file tracks every API where the backend is not following good practices or has implementation issues that make it wrong to integrate. These APIs must NOT be integrated until the backend fixes them.

---

## Currently No Issues Found

After reviewing all API contracts in `api_readme.md` and `dependencies_and_limitations.md`, no APIs were found that violate good practices to a degree that blocks integration. All integrated APIs follow the standard response envelope `{success, message, data}`, use proper JWT authentication, and have consistent error handling.

---

## Notes for Future Review

The following areas should be monitored as more integration happens:

1. **Token Refresh Race Condition:** The backend uses JTI-based token blacklisting. If two concurrent requests trigger a token refresh at the same time, the first refresh might blacklist the old refresh token before the second request completes. The frontend has implemented a refresh queue to handle this, but the backend should consider allowing a short grace period for the old refresh token after issuing a new one.

2. **Deactivate Account Endpoint:** `DELETE /users/me` currently deactivates the account (sets `is_active: false`). This is fine, but the naming suggests permanent deletion. If the backend intends to support permanent deletion in the future, a separate endpoint should be created. The current behavior is acceptable for now.

3. **Email Verification Flow:** The `POST /auth/verify` and `POST /auth/resend-verification` endpoints exist but are functionally dead since email delivery is disabled. These are not a bad practice issue—they're just incomplete. Tracked in `backend_limitations.md`.

---

**Last Updated:** Backend Changes Integration task — March 2026
