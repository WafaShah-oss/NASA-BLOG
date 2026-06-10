// const mongoose = require('mongoose');
// const connection = mongoose.connect('mongodb://0.0.0.0/Project1').then(()=>{
//     console.log("Connection for data base...")
// })
// module.exports=connection
const mongoose = require('mongoose');

mongoose.connect(process.env.MONGODB_URI)
    .then(() => {
        console.log("Database connected successfully");
    })
    .catch((error) => {
        console.error("Database connection error:", error);
    });

module.exports = mongoose;