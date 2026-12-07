# TGN ASSIGNMENTS

A single-deployment task coordination application with a React/TypeScript frontend and an Express/TypeScript + MongoDB backend. The Express server serves the production frontend from `dist/client`.

## Requirements

- Node.js 20 or later
- MongoDB connection string

## Configure and run locally

1. Copy `.env.example` to `.env`.
2. Set `MONGODB_URI` to your MongoDB connection string, set `JWT_SECRET` to a random secret of at least 32 characters, and choose distinct `ADMIN_*` and `ASSIGNER_*` credentials.
3. To enable push notifications, generate VAPID keys with `npx web-push generate-vapid-keys` and set the output as `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`. Leave both unset to run without push notifications.
4. Install and start the development servers:

   ```sh
   npm install
   npm run dev
   ```

   The React app runs at `http://localhost:5173`; API requests are proxied to Express at port 3000. Set `PUBLIC_APP_URL=http://localhost:5173` when creating assignee links locally.

At startup, the backend creates the administrator and assigner users if they do not already exist. Passwords are hashed; changing environment passwords does not overwrite an existing user. No email service is used.

On the first successful sign-in, each account is issued a one-time recovery code. Copy and store it somewhere safe; it is only displayed once. Signed-in users can generate a replacement in **Settings**, which invalidates their previous code. If a password is forgotten, use **Forgot your password?** on the sign-in page and enter the username, recovery code, and new password. Recovery codes are stored as hashes and are invalidated after a successful password reset.

Managers can enable or disable push alerts in **Settings**; assignees can manage their own alerts from their public workspace. Managers are notified when an assignee submits a report, and assignees are notified when a new assignment is created for them. Push notifications require VAPID keys, a browser with Push API support, and HTTPS (localhost is supported for local development).

## Production deployment

Set the environment variables on the host, with `PUBLIC_APP_URL` set to the public application origin and both VAPID keys configured if push notifications are required. Then run:

```sh
npm install
npm run build
npm start
```

Deploy the project as one Node.js service. `npm run build` emits the React application to `dist/client` and compiled server code to `dist/server`; the backend serves the frontend and API from the same origin. The service listens on `PORT` (default `3000`).

## Features

- Admin and assigner sign-in with role-protected management APIs and recovery-code password resets.
- Assignee directory with the supported ministry positions and unique public links that managers can copy again at any time.
- Assignment categories and assignments with one or more assignees.
- Assignees can view assignments assigned to them and submit or update their individual completion reports through their public link; only admins and assigners can create assignments.
- Per-person assignment and completion dates, plus report status in the manager dashboard.
- Optional browser push notifications for new assignments and submitted completion reports.
- Assignment titles, details, and submitted reports are encrypted in the browser with AES-GCM using each assignee's secret public-link token. The database stores ciphertext for these fields; names, categories, assignment status, and timestamps remain visible. Managers need the assignee links to decrypt this data, so keep those links private. Push notifications do not include assignment text.

On the first manager sign-in after updating, the browser migrates existing assignment titles, details, and reports to encrypted storage. Keep the application open until migration finishes; errors are shown in the dashboard and the migration will retry on a later load. Serve the app over HTTPS (localhost is supported) so browser cryptography is available. Link tokens are the decryption keys: if an assignee link is lost or replaced, previously encrypted data for that assignee cannot be decrypted without the original link. Migrating live records does not remove plaintext from pre-existing database backups or logs; expire or securely remove those separately if needed.

Public-link tokens are stored as hashes for verification and encrypted for manager access. Keep `JWT_SECRET` stable between deployments so previously created links remain available. Existing assignee records created before encrypted link storage are automatically issued a replacement link when the manager directory is next loaded; share that updated link with the assignee.
