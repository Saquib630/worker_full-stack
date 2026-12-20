const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { User, Worker } = require("../models/model");
const { uploadImage } = require("../services/cloudinary");
const { sendOtpSms } = require("../services/twofactor");

// Temporary OTP memory store. Restarting Node clears all pending OTPs.
const otpStore = new Map();
const OTP_TTL = 5 * 60 * 1000;
function phoneNumber(value) {
  let p = String(value || "").trim().replace(/[\s()-]/g, "");
  if (p.startsWith("+91")) p = p.slice(3);
  else if (p.startsWith("91") && p.length === 12) p = p.slice(2);
  if (!/^[6-9]\d{9}$/.test(p)) {
    const e = new Error("Enter a valid 10-digit Indian mobile number"); e.status = 400; throw e;
  }
  return "+91" + p;
}
function cookie(res, userId) {
  const token = jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: "7d" });
  res.cookie(process.env.COOKIE_NAME || "user_session", token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}
function publicUser(u) { return { id: u._id, phone: u.phone, name: u.name, city: u.city, photo: u.photo }; }

// POST /api/auth/send-otp
exports.sendOtp = async (req, res, next) => {
  try {
    const phone = phoneNumber(req.body.phone);
    // Block OTP if phone number is already registered
    const existingUser = await User.exists({ phone });

    if (existingUser) {
      otpStore.delete(phone);

      return res.status(409).json({
        success: false,
        code: "PHONE_ALREADY_REGISTERED",
        message: "This phone number is already registered. Please log in instead."
      });
    }
    const old = otpStore.get(phone);
    if (old && Date.now() - old.createdAt < 30000)
      return res.status(429).json({ success: false, message: "Wait 30 seconds before requesting another OTP" });
    const otp = String(crypto.randomInt(1000, 10000));
    const otpHash = await bcrypt.hash(otp, 10);
    await sendOtpSms(phone, otp);
    otpStore.set(phone, { otpHash, attempts: 0, createdAt: Date.now(), expiresAt: Date.now() + OTP_TTL });
    res.json({ success: true, message: "4-digit OTP sent" });
  } catch (e) { next(e); }
};

// POST /api/auth/verify-otp
exports.verifyOtp = async (req, res, next) => {
  try {
    const phone = phoneNumber(req.body.phone), otp = String(req.body.otp || "");
    if (!/^\d{4}$/.test(otp)) return res.status(400).json({ success: false, message: "OTP must be exactly 4 digits" });
    const session = otpStore.get(phone);
    if (!session || Date.now() > session.expiresAt) { otpStore.delete(phone); return res.status(400).json({ success: false, message: "OTP expired. Request a new one" }); }
    if (session.attempts >= 5) { otpStore.delete(phone); return res.status(429).json({ success: false, message: "Too many attempts. Request a new OTP" }); }
    if (!(await bcrypt.compare(otp, session.otpHash))) { session.attempts++; return res.status(400).json({ success: false, message: "Incorrect OTP" }); }
    otpStore.delete(phone);
    const registrationToken = jwt.sign({ phone, purpose: "register" }, process.env.JWT_SECRET, { expiresIn: "10m" });
    res.json({ success: true, message: "Phone verified", registrationToken });
  } catch (e) { next(e); }
};

// POST /api/auth/register
exports.register = async (req, res, next) => {
  try {
    let decoded;
    try { decoded = jwt.verify(req.body.registrationToken || "", process.env.JWT_SECRET); }
    catch { return res.status(400).json({ success: false, message: "Phone verification expired. Verify again" }); }
    if (decoded.purpose !== "register") return res.status(400).json({ success: false, message: "Invalid verification token" });
    const phone = phoneNumber(decoded.phone), password = String(req.body.password || "");
    if (password.length < 8) return res.status(400).json({ success: false, message: "Password must be at least 8 characters" });
    if (await User.exists({ phone })) return res.status(409).json({ success: false, message: "Account already exists" });
    const user = await User.create({ phone, password: await bcrypt.hash(password, 12), name: String(req.body.name || "").trim(), city: String(req.body.city || "").trim() });
    cookie(res, user._id);
    res.status(201).json({ success: true, message: "Registration successful", user: publicUser(user) });
  } catch (e) { next(e); }
};

// POST /api/auth/login
exports.login = async (req, res, next) => {
  try {
    const phone = phoneNumber(req.body.phone);
    const user = await User.findOne({ phone }).select("+password");
    if (!user || !(await bcrypt.compare(String(req.body.password || ""), user.password)))
      return res.status(401).json({ success: false, message: "Invalid phone number or password" });
    cookie(res, user._id);
    res.json({ success: true, message: "Login successful", user: publicUser(user) });
  } catch (e) { next(e); }
};

// POST /api/auth/logout
exports.logout = (req, res) => {
  res.clearCookie(process.env.COOKIE_NAME || "user_session", {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax"
  });
  res.json({ success: true, message: "Logged out" });
};

// GET /api/users/me
exports.getMe = async (req, res, next) => {
  try { const worker = await Worker.findOne({ user: req.user._id }); res.json({ success: true, user: publicUser(req.user), worker }); }
  catch (e) { next(e); }
};

// PUT /api/users/profile (multipart form; photo field optional)
exports.updateProfile = async (req, res, next) => {
  try {
    const updates = { name: String(req.body.name || "").trim(), city: String(req.body.city || "").trim() };
    if (req.file) updates.photo = await uploadImage(req.file.buffer);
    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
    res.json({ success: true, user: publicUser(user) });
  } catch (e) { next(e); }
};

// POST /api/workers (multipart form)
exports.saveWorker = async (req, res, next) => {
  try {
    const data = {
      user: req.user._id, phone: req.user.phone,
      name: String(req.body.name || req.user.name || "").trim(),
      profession: String(req.body.profession || "").trim(),
      city: String(req.body.city || req.user.city || "").trim(),
      experience: Math.max(0, Number(req.body.experience) || 0),
      price: Math.max(0, Number(req.body.price) || 0),
      services: String(req.body.services || "").split(",").map(s => s.trim()).filter(Boolean),
      description: String(req.body.description || "").trim(),
      availability: String(req.body.availability || "Available").trim()
    };
    if (req.file) data.photo = await uploadImage(req.file.buffer);
    if (!data.name || !data.profession || !data.city)
      return res.status(400).json({ success: false, message: "Name, profession and city are required" });
    const worker = await Worker.findOneAndUpdate({ user: req.user._id }, data, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true });
    res.status(201).json({ success: true, worker });
  } catch (e) { next(e); }
};

// GET /api/workers
exports.getWorkers = async (req, res, next) => {
  try {
    const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const filter = {};
    if (req.query.city) filter.city = new RegExp(esc(req.query.city), "i");
    if (req.query.profession) filter.profession = new RegExp(esc(req.query.profession), "i");
    if (req.query.search) {
      const r = new RegExp(esc(req.query.search), "i");
      filter.$or = [{ name: r }, { profession: r }, { city: r }, { services: r }];
    }
    const workers = await Worker.find(filter).sort({ createdAt: -1 }).limit(100);
    res.json({ success: true, workers });
  } catch (e) { next(e); }
};

// GET /api/workers/:id
exports.getWorker = async (req, res, next) => {
  try {
    const worker = await Worker.findById(req.params.id);
    if (!worker) return res.status(404).json({ success: false, message: "Worker not found" });
    res.json({ success: true, worker });
  } catch (e) { next(e); }
};