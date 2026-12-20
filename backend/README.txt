KAAMCONNECT BACKEND

FOLDER STRUCTURE
backend/
  src/
    config/
      db.js                    MongoDB connection
    models/
      model.js                 User and Worker schemas
    controllers/
      controller.js            Request/business logic
    routes/
      routes.js                API route definitions
    middleware/
      middleware.js            Authentication and image upload middleware
    services/
      cloudinary.js             Cloudinary image upload service
      twofactor.js              2Factor SMS service
  server.js                     Express app entry point
  .env                          Local environment variables (create this)
  .env.example                  Environment variable template
  .gitignore
  package.json

GETTING STARTED
1) Rename .env.example to .env and fill in your NEW credentials.
2) Install Node.js 18+.
3) Run: npm install
4) Run: npm run dev

API base URL: http://localhost:3000/api
Frontend origin must match CLIENT_URL exactly (default http://localhost:8080).

OTP: 4 numeric digits, held in a temporary in-memory Map, expires in 5 minutes,
maximum 5 wrong attempts, 30-second resend cooldown. Restarting the server clears
pending OTPs. For multiple production server instances use Redis instead.

Phone number is normalized to +91XXXXXXXXXX for MongoDB. The 2Factor helper sends
the 10-digit Indian mobile number to the SMS endpoint. MyOtpSys must be configured
and active in your 2Factor account.

API:
POST /auth/send-otp       { phone }
POST /auth/verify-otp     { phone, otp }
POST /auth/register       { registrationToken, password, name, city }
POST /auth/login          { phone, password }
POST /auth/logout
GET  /users/me            (auth)
PUT  /users/profile       (auth, multipart: name, city, optional photo)
GET  /workers
GET  /workers/:id
POST /workers             (auth, multipart worker fields and optional photo)

User and Worker are separate MongoDB collections defined in src/models/model.js.
Keep controllers focused on request handling; put reusable external integrations in
src/services. When the app grows, split controller.js and model.js by feature rather
than creating one giant file.

SECURITY
Credentials previously pasted into chat are compromised. Rotate the MongoDB password,
2Factor API key and Cloudinary API secret. Never commit .env to GitHub.
