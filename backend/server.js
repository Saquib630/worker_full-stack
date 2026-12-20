require("dotenv").config();
const express=require("express");
const cors=require("cors");
const cookieParser=require("cookie-parser");
const connectDB=require("./src/config/db");
const routes=require("./src/routes/routes");
const app=express();
app.use(cors({origin:process.env.CLIENT_URL,credentials:true}));
app.use(express.json({limit:"2mb"}));
app.use(express.urlencoded({extended:true}));
app.use(cookieParser());
app.get("/api/health",(req,res)=>res.json({success:true,message:"API running"}));
app.use("/api",routes);
app.use((err,req,res,next)=>{
  console.error(err.message);
  res.status(err.status||500).json({success:false,message:err.status?err.message:"Internal server error"});
});
const PORT=process.env.PORT||3000;
connectDB().then(()=>app.listen(PORT,()=>console.log("Server running on",PORT)))
.catch(err=>{console.error("Database error:",err.message);process.exit(1);});