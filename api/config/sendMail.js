const nodemailer = require('nodemailer');

const sendMail = async (email, subject, text) => {
    try {
        const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
             user: process.env.EMAIL_USER,
             pass: process.env.EMAIL_PASS,      
            }
        });

        await transporter.sendMail({
            from: 'wafabatoolshah94@gmail.com',
            to: email,
            subject: subject,
            text: text
        });
        
        console.log("Email sent to:", email);
        return true;
    } catch (error) {
        console.error("Email error:", error);
        return false;
    }
};

module.exports = sendMail;