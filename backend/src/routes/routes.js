const router=require("express").Router();
const c=require("../controllers/controller");
const {auth,upload}=require("../middleware/middleware");

router.post("/auth/send-otp",c.sendOtp);
router.post("/auth/verify-otp",c.verifyOtp);
router.post("/auth/register",c.register);
router.post("/auth/login",c.login);
router.post("/auth/logout",c.logout);

router.get("/users/me",auth,c.getMe);
router.put("/users/profile",auth,upload,c.updateProfile);

router.get("/workers",c.getWorkers);
router.get("/workers/:id",c.getWorker);
router.post("/workers",auth,upload,c.saveWorker);

module.exports=router;