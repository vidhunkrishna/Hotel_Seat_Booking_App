# Development handover

## Initial inspection

The local branch was clean before development. React Router, Axios, Express, Mongoose and the existing controllers and services already formed the application. Registration, login, refresh rotation, logout, customer bookings, notifications, reviews, QR scanning, analytics, hotel creation and editing had implementations. Their presence was established by inspection. The initial frontend production build passed and ESLint reported ten errors.

| Area | Initial state | Planned files |
| --- | --- | --- |
| Hotel management | Managed list, form and status menu existed. Public queries and reservations ignored hotel status. Deletion ignored dependencies. | Hotel service/controller, booking service, ManageHotels |
| Table management | CRUD routes existed. Updates accepted unrestricted fields. Deletion ignored history. No administrator screen. | Table service/controller/routes/schema, new ManageTables and TableForm, hotel API client |
| Reservation management | Existing locks, cancellation, checkout, history and scanner. Admin status endpoint allowed arbitrary transitions. Calendar, hours and past times needed validation. | Booking, lock, payment and QR services, booking API client, new ManageReservations |
| Super administrator | Role and delete endpoints existed. No assignment UI, last-admin safeguard or immediate role enforcement. | Auth service/controller/routes/middleware, hotel service/route, new ManageUsers |
| Profile | The profile link displayed the hotel list. Profile update supported name/email. Password change was missing. Registration returned a password hash. | Auth and user schema, frontend auth API, new Profile |
| Session and deployment | Per-tab refresh promise, rotating hashed tokens and scoped HttpOnly cookies existed. API/CORS used localhost. Cross-tab refresh and logout lacked coordination. No auth rate limit. Backend listened before MongoDB was ready. Lock-model import case differed from the filename. | Axios/auth utilities, Express app/config/startup, environment examples, Dockerfile |
| Verification and handover | No project test scripts or root setup guide. | Backend integration tests, root README and this handover |

Other findings included unvalidated review updates, a non-idempotent payment callback, a Razorpay receipt longer than the supported length, and an unusable standalone hotel form route. The existing pages, dashboard cards, route guards, stat cards and modal hotel form provide the UI conventions for the changes.

## Interview notes

The final frontend production build and ESLint check passed. The full integration run passed all 12 tests with the browser test enabled, using a disposable MongoDB replica set and mocked Razorpay responses. Edge exercised the management screens at 390 px, profile persistence after reload, shared session restoration and logout across two tabs. A separate process tested the production backend entry point and cookie settings. Vite reported a main bundle size warning (about 477 kB gzipped). External checkout, physical camera scanning and hosted infrastructure were outside this verification.

| Interview question | How to explain the implementation |
| --- | --- |
| Why deactivate a restaurant or table? | It stops new bookings while retaining records referenced by customers, payments and reports. An empty restaurant or unused table can be deleted. |
| How do you protect against two reservations for one table? | Each table has a lock document for a date. Overlapping intervals conflict. The booking and its locks commit together, so a failed multi-table reservation cannot hold only some tables. Touching the hotel document inside the transaction also orders competing booking, deletion and status changes. |
| How do the new screens reuse the application? | The dashboard links use the existing role guard. The table and reservation pages share the managed-hotel selector. One table form handles creation and editing. The reservation list filters the selected hotel's rows by date and status. |
| What makes checkout safe to retry? | A short database claim lets one request prepare an order. The server compares the callback signature, provider order, captured amount and currency. A repeated successful callback returns the existing result. Booking confirmation, lock updates and the notification commit together. |
| How is a visit completed? | A paid customer gets a random QR pass. MongoDB stores its digest. Reissuing a pass replaces the digest. A manager must check it in at the right hotel before marking the visit complete. Reviews require a completed booking and its owner controls edits. |
| How do roles and ownership differ? | A role allows a category of action. Hotel ownership limits which records the manager can change. A super administrator can assign a hotel. Changing a user's role takes effect on the next protected API request. |
| How do you protect the last super administrator? | Another active super administrator must perform removal or demotion. The transaction writes the acting account and the target, so two admins attempting to remove each other's access cannot both succeed. A removed account stays in the database for history. |
| How does a password change work? | Verify the current password, hash the new one with bcrypt, increment the account version and revoke refresh sessions together. The version makes JWTs issued before the change fail. Older records default to version zero. |
| What happens when two tabs refresh? | One shared promise groups requests in a tab. Web Locks serialize operations across tabs in supported browsers. The waiting tab can reuse the updated access token. A session identifier prevents retrying a request under a different login. The server rotates a hashed refresh token atomically. |
| What do CORS, the custom header and rate limits do? | CORS permits the configured frontend to read credentialed responses. Session POSTs require a custom header and check browser origins. The server limits credential attempts per IP. HttpOnly keeps JavaScript from reading the refresh cookie. |
| How did you test it? | Real HTTP requests pass through Express and a fresh MongoDB replica set. This exercises authorization, database transactions and concurrent writes. Razorpay methods use local fixtures. A separate browser test uses the production bundle and two tabs. |

## Created files

- `README.md`
- `backend/.env.example`
- `backend/src/config/environment.js`
- `backend/src/middleware/errors.js`
- `backend/src/middleware/rateLimit.js`
- `backend/src/services/bookingtime.js`
- `backend/test/management.test.js`
- `docs/development.md`
- `frontend/.env.example`
- `frontend/src/components/hotel/ManagedHotelSelect.jsx`
- `frontend/src/components/hotel/TableForm.jsx`
- `frontend/src/pages/Admin/ManageReservations.jsx`
- `frontend/src/pages/Admin/ManageTables.jsx`
- `frontend/src/pages/Admin/ManageUsers.jsx`
- `frontend/src/pages/Profile.jsx`

## Modified files

| File | Reason |
| --- | --- |
| `.gitignore` | Track placeholder examples while ignoring real configuration. |
| `backend/.dockerignore` | Exclude test files and private environment variants from the image. |
| `backend/Dockerfile` | Install locked production dependencies and run as the node user. |
| `backend/package.json` | Expose the Node integration test runner. |
| `backend/src/app.js` | Configure credentialed CORS, session request checks, bounded JSON requests and JSON errors. |
| `backend/src/config/Razorpay.js` | Allow startup with checkout disabled when credentials are absent. |
| `backend/src/config/db.js` | Wait for a transaction-capable database and model indexes. |
| `backend/src/controllers/auth.controller.js` | Return safe registration fields, apply cookie settings and expose password changes. |
| `backend/src/controllers/hotel.controller.js` | Expose ownership transfer and propagate meaningful hotel errors. |
| `backend/src/controllers/payments.controller.js` | Return checkout conflict statuses and handle provider errors. |
| `backend/src/controllers/qr.controller.js` | Prevent caching of QR pass responses. |
| `backend/src/controllers/reviews.controller.js` | Return authorization and validation statuses for review changes. |
| `backend/src/controllers/table.controller.js` | Expose the managed table list and propagate validation failures. |
| `backend/src/middleware/auth.authentication.middleware.js` | Check current role, account status and password version on protected requests. |
| `backend/src/routes/auth.route.js` | Mount password changes and limit authentication requests. |
| `backend/src/routes/hotel.route.js` | Restrict hotel reassignment to super administrators. |
| `backend/src/routes/table.route.js` | Protect the manager-specific table listing. |
| `backend/src/schemas/bookings.schema.js` | Store the short-lived checkout claim. |
| `backend/src/schemas/refreshToken.schema.js` | Keep the previous token digest for logout races and record password versions. |
| `backend/src/schemas/table.schema.js` | Validate positive integer table numbers, integer capacities and trimmed locations. |
| `backend/src/schemas/user.schema.js` | Validate email and store account removal and token version. |
| `backend/src/server.js` | Start listening only after successful configuration and database checks. |
| `backend/src/services/auth.service.js` | Protect role changes and removal, change passwords and revoke outdated sessions. |
| `backend/src/services/bookings.service.js` | Check active hotels, dates, capacity and permitted booking transitions. |
| `backend/src/services/hotel.service.js` | Enforce active visibility, ownership, dependencies and administrator assignment. |
| `backend/src/services/payments.service.js` | Reuse checkout orders and verify captured amounts and repeated callbacks. |
| `backend/src/services/qr.service.js` | Reissue unused passes and commit check-in atomically. |
| `backend/src/services/reservationlock.service.js` | Keep lock creation and booking status updates in the same transaction. |
| `backend/src/services/reviews.service.js` | Limit editable fields and update the hotel's average rating. |
| `backend/src/services/table.service.js` | Scope table changes to their hotel, validate numbers and preserve reservation history. |
| `frontend/README.md` | Point frontend setup to the complete project guide. |
| `frontend/index.html` | Name the site and load the payment SDK asynchronously. |
| `frontend/src/App.jsx` | Connect management and profile pages and repair placeholder routes. |
| `frontend/src/components/security/ProtectedRoutes.jsx` | Recheck protected navigation when another tab changes the session. |
| `frontend/src/components/ui/NotificationBell.jsx` | Handle loading errors and open notifications from the legacy route. |
| `frontend/src/components/ui/button.jsx` | Preserve the calendar's shared variant export with a scoped Fast Refresh exception. |
| `frontend/src/components/ui/popover.jsx` | Remove an unused React import. |
| `frontend/src/pages/Admin/ManageHotels.jsx` | Confirm deletion/status changes, expose API failures and show list states. |
| `frontend/src/pages/Analytics.jsx` | Match the Statcard filename on case-sensitive hosts. |
| `frontend/src/pages/Booking.jsx` | Allow retrying payment verification on the current checkout screen. |
| `frontend/src/pages/Dashboard.jsx` | Link to role-appropriate management pages, invoke the logout handler and wrap navigation on small screens. |
| `frontend/src/pages/Hotel.jsx` | Show distinct loading, error and empty states. |
| `frontend/src/pages/Login.jsx` | Use coordinated session storage and remove logging of login responses. |
| `frontend/src/pages/MyBookings.jsx` | Request a current QR pass on reopening the pass dialog. |
| `frontend/src/pages/Register.jsx` | Show registration feedback and match password length validation. |
| `frontend/src/services/api.js` | Configure the API origin, attach CSRF headers and coordinate refresh across tabs. |
| `frontend/src/services/authservice.js` | Add profile/user operations and coordinate login with refresh/logout. |
| `frontend/src/services/bookingservice.js` | Call the existing reservation list and status endpoints. |
| `frontend/src/services/hotelservice.js` | Expose table management and hotel assignment through the existing client. |
| `frontend/src/utils/auth.js` | Coordinate logout with rotating refresh credentials and signal session changes. |
