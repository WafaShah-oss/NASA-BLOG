const express = require('express');
const app = express();
const connection = require('./config/dbconnection');
const signModel = require('./Models/sign');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const otpModel = require('./Models/otp');
const sendMail = require('./config/sendMail');

app.set("view engine", "ejs");
app.set('views', __dirname + '/views');   
app.use(express.static("public"));
app.use(express.json());
app.use(express.urlencoded({extended: true}));
app.use(cookieParser());

//signup work....
app.get('/',(req,res)=>{
    res.render("signup",{message:undefined});
})

app.post('/', async(req,res)=>{
    const {name, email, password, confirmpassword}= req.body;
    try{
        //check two passwords are match...
     if(password !== confirmpassword){
      return  res.render("signup", { message: "Passwords do not match!", type: "error" });
     }

     //check email already registered?
     const existUser = await signModel.findOne({email: req.body.email})
     if(existUser) return res.render("signup", { message: "Email already exists!", type: "error" })

     //password convert for hash
      const salt = await bcrypt.genSalt(10)
      const hash = await bcrypt.hash(password,salt);

      // save for database
    const newUser = await signModel.create({
        name,
        email,
        password:hash
    });
       // Token generate
     const token = jwt.sign({email: newUser.email}, 'HelloSignUp')
     res.cookie('token',token);
    //  res.render("signup", { message: "Account Created Successfully!", type: "success" })  
    res.send(`
    <script>
        alert('Account Created Successfully!');
        window.location.href = '/nasa-blog';
    </script>
`);
    }catch(err){
         res.render("signup", { message: "Something went wrong!", type: "error" });
    }
});

//login work...
app.get('/login',(req,res)=>{
    res.render("login",{message:undefined});
})
app.post('/login', async(req,res)=>{
    try {
        const user = await signModel.findOne({email: req.body.email});
        if(!user) return res.render("login", {message: "User does not exist!", type: "error"});

    
        const result = await bcrypt.compare(req.body.password, user.password);
        if(result){
            const token = jwt.sign({email: user.email},'HelloSignUp');
            res.cookie('token', token);
            // res.render("login", {message: "Welcome Back... Success ", type: "success"});
            res.redirect('/nasa-blog');
        } else {
            res.render("login", {message: "Invalid password! ", type: "error"});
        }
    } catch(err) {
        res.render("login", {message: "Something went wrong! ", type: "error"});
    }
});

// forgot password
app.get('/forgot', (req, res) => {
    res.render('forgot', { message: undefined });
});

app.post('/forgot', async (req, res) => {
    console.log("1. POST /forgot route hit");
    const { email } = req.body;
    console.log("2. Email received:", email);
    
    try {
        console.log("3. Looking for user...");
        const user = await signModel.findOne({ email });
        console.log("4. User found:", user);
        
        if (!user) {
            console.log("5. User NOT found");
            return res.render('forgot', { message: "Email not found! ", type: "error" });
        }
        
        console.log("6. Generating OTP...");
        const otpCode = Math.floor(100000 + Math.random() * 900000);
        console.log("7. OTP generated:", otpCode);
        
        console.log("8. Saving OTP to database...");
        await otpModel.create({
            otp: otpCode,
            email: email
        });
        
        console.log("9. Sending email...");
        await sendMail(email, "Password Reset OTP", `Your OTP code is: ${otpCode}. Valid for 5 minutes.`);
        
        console.log("10. Rendering verify-otp page...");
        res.render('verify-otp', { email: email, message: "OTP sent to your email! " });
        
    } catch (error) {
        console.error("ERROR:", error);
        res.render('forgot', { message: "Something went wrong! ", type: "error" });
    }
});

// Verify OTP - Show form
app.get('/verify-otp', (req, res) => {
    res.render('verify-otp', { email: "", message: undefined });
});

// Verify OTP - Check OTP
app.post('/verify-otp', async (req, res) => {
    const { email, otp } = req.body;
    
    try {
        const otpRecord = await otpModel.findOne({ email, otp: Number(otp) });
        
        if (!otpRecord) {
            return res.render('verify-otp', { email: email, message: "Invalid OTP! ", type: "error" });
        }
        
        // Check if OTP expired (5 minutes = 300000 ms)
        const timeDiff = Date.now() - new Date(otpRecord.createdAt).getTime();
        if (timeDiff > 300000) {
            await otpModel.deleteOne({ _id: otpRecord._id });
            return res.render('verify-otp', { email: email, message: "OTP expired! Request new one. ", type: "error" });
        }
        
        // OTP is valid - delete it and go to reset password
        await otpModel.deleteOne({ _id: otpRecord._id });
        res.render('reset-password', { email: email, message: "OTP verified! Set new password. " });
        
    } catch (error) {
        console.error(error);
        res.render('verify-otp', { email: email, message: "Verification failed! ", type: "error" });
    }
});

// Reset password - Show form
app.get('/reset-password', (req, res) => {
    res.render('reset-password', { email: "", message: undefined });
});

// Reset password - Update password
app.post('/reset-password', async (req, res) => {
    const { email, newPassword, confirmPassword } = req.body;
    
    try {
        if (newPassword !== confirmPassword) {
            return res.render('reset-password', { email: email, message: "Passwords do not match!", type: "error" });
        }
        
        if (newPassword.length < 6) {
            return res.render('reset-password', { email: email, message: "Password must be at least 6 characters!", type: "error" });
        }
        
        // Hash new password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(newPassword, salt);
        
        // Update user password
        await signModel.findOneAndUpdate(
            { email: email },
            { password: hashedPassword }
        );
        
        res.render('login', { message: "Password reset successful! Login with new password. ", type: "success" });
        
    } catch (error) {
        console.error(error);
        res.render('reset-password', { email: email, message: "Password reset failed! ", type: "error" });
    }
});

// Update Password - Show form
app.get('/update-password', (req, res) => {
    res.render('update-password', { message: undefined });
});

// Update Password - Update in database
app.post('/update-password', async (req, res) => {
    const { email, oldPassword, newPassword, confirmPassword } = req.body;
    
    try {
        // Check if new passwords match
        if (newPassword !== confirmPassword) {
            return res.render('update-password', { 
                message: "New passwords do not match! ", 
                type: "error" 
            });
        }
        
        // Check password length
        if (newPassword.length < 6) {
            return res.render('update-password', { 
                message: "Password must be at least 6 characters! ", 
                type: "error" 
            });
        }
        
        // Find user by email
        const user = await signModel.findOne({ email });
        if (!user) {
            return res.render('update-password', { 
                message: "User not found! ", 
                type: "error" 
            });
        }
        
        // Verify old password
        const isOldPasswordValid = await bcrypt.compare(oldPassword, user.password);
        if (!isOldPasswordValid) {
            return res.render('update-password', { 
                message: "Old password is incorrect! ", 
                type: "error" 
            });
        }
        
        // Hash new password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(newPassword, salt);
        
        // Update password in database
        await signModel.findOneAndUpdate(
            { email: email },
            { password: hashedPassword }
        );
        
        // Success - redirect to login
        res.render('login', { 
            message: "Password updated successfully! Login with new password.", 
            type: "success" 
        });
        
    } catch (error) {
        console.error(error);
        res.render('update-password', { 
            message: "Something went wrong! ", 
            type: "error" 
        });
    }
});
// NASA Blog Route
app.get('/nasa-blog', (req, res) => {
    res.render('nasa-blog');
});
// app.listen(3000,()=>{
//     console.log("server running on port 3000");
// });
module.export = app;