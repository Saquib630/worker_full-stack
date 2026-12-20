const mongoose=require("mongoose");
const userSchema=new mongoose.Schema({
  phone:{type:String,required:true,unique:true,index:true},
  password:{type:String,required:true,select:false},
  name:{type:String,trim:true,default:""},
  city:{type:String,trim:true,default:""},
  photo:{type:String,default:""}
},{timestamps:true});

const workerSchema=new mongoose.Schema({
  user:{type:mongoose.Schema.Types.ObjectId,ref:"User",required:true,unique:true},
  phone:{type:String,required:true,index:true},
  name:{type:String,required:true,trim:true},
  profession:{type:String,required:true,trim:true},
  city:{type:String,required:true,trim:true},
  experience:{type:Number,default:0,min:0},
  price:{type:Number,default:0,min:0},
  photo:{type:String,default:""},
  services:[{type:String,trim:true}],
  description:{type:String,default:""},
  availability:{type:String,default:"Available"}
},{timestamps:true});

const User=mongoose.models.User||mongoose.model("User",userSchema);
const Worker=mongoose.models.Worker||mongoose.model("Worker",workerSchema);
module.exports={User,Worker};