// DB phone format is +91XXXXXXXXXX. 2Factor Indian SMS endpoint receives 10 digits.
async function sendOtpSms(phone,otp){
  const key=process.env.TWOFACTOR_API_KEY;
  const template=process.env.TWOFACTOR_TEMPLATE||"MyOtpSys";
  if(!key) throw new Error("TWOFACTOR_API_KEY missing");
  const mobile=phone.replace(/^\+91/,"");
  const url=`https://2factor.in/API/V1/${key}/SMS/${mobile}/${otp}/${template}`;
  const response=await fetch(url);
  const result=await response.json();
  if(!response.ok||(result.Status&&result.Status!=="Success"))
    throw new Error(result.Details||"2Factor OTP request failed");
  return result;
}
module.exports={sendOtpSms};