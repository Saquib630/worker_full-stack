const jwt=require("jsonwebtoken");
const multer=require("multer");
const {User}=require("../models/model");

async function auth(req,res,next){
  try{
    const token=req.cookies[process.env.COOKIE_NAME||"user_session"];
    if(!token) return res.status(401).json({success:false,message:"Please log in"});
    const decoded=jwt.verify(token,process.env.JWT_SECRET);
    const user=await User.findById(decoded.id);
    if(!user) return res.status(401).json({success:false,message:"User not found"});
    req.user=user; next();
  }catch(err){return res.status(401).json({success:false,message:"Invalid or expired session"});}
}
const upload=multer({
  storage:multer.memoryStorage(),limits:{fileSize:5*1024*1024},
  fileFilter(req,file,cb){
    if(!file.mimetype.startsWith("image/")) return cb(new Error("Only image files allowed"));
    cb(null,true);
  }
}).single("photo");
module.exports={auth,upload};