# Admin sign-in on the same screen

## What changes
- The existing sign-in page (/auth) also works for admins. After signing in, admins are sent straight to the admin dashboard; shoppers keep going to the store.
- Create the account admin18@swayamvar.com with the password you gave, marked as verified, and give it Super Admin access.
- Add a small "Admin" link in the header that appears only for signed-in admins.

## Security notes
- The password is never written into the app's code; it only lives in Firebase sign-in.
- Because the password was shared in chat, change it after first sign-in (I'll add a "Change password" option on the account page if you want).

## Technical details
- Create the Firebase Auth user server-side via the service account (Identity Toolkit REST), with emailVerified=true.
- Add the email to OWNER_EMAILS in firebase-auth.server.ts (owner emails need verified email → Super Admin), plus write user_roles/{uid}.
- In auth.tsx, after sign-in call the existing roles server fn; if any admin section is allowed, navigate to /admin, else to the redirect target.
- Verify end-to-end: sign in with the admin account in a test browser and confirm the dashboard opens.
