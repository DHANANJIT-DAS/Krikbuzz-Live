import User from "../models/user.model.js";
import jwt from "jsonwebtoken";


const generateAccessAndRefressToken = async function (userId) {
    try{
        const user = await User.findById(userId);
        const accessToken = user.generateAccessToken();
        const refreshToken = user.generateRefreshToken();
        user.refreshToken = refreshToken;
        await user.save();
        return {accessToken, refreshToken};
    } catch(error) {
        console.error("[AUTH] Token generation error:", error);
        return {accessToken: null, refreshToken: null} ;
    }
}


function sanitise (val) {
    return typeof val === "string" ? val.trim() : "";
}
function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}
function isStrongPassword(pw) {
    return pw.length >= 8 && /[A-Z]/.test(pw) && /\d/.test(pw) && /[^a-zA-Z0-9]/.test(pw);
}

const cookieOptions = {
    httpOnly: true, 
    secure : true,
    sameSite: "none",
    maxAge: 30 * 24 * 60 * 60 * 1000,
}


const signUpUser = async function (req, res) {

    const name = sanitise(req.body?.name);
    const email = sanitise(req.body?.email).toLowerCase();
    const password = req.body?.password;

    const errors = [];
    if (!name) 
        errors.push("A name is required");
    if (!email || !isValidEmail(email)) 
        errors.push("A valid email address is required.");
    if (typeof password !== "string" || !isStrongPassword(password)) 
        errors.push("Password must be 8+ chars with uppercase, a number, and a symbol.");

    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: errors[0],
        });
    }

    try {

        const existingUser = await User.findOne({ email }).select("_id");

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists.",
            });
        }

        const newUser = new User({
            name,
            email,
            passwordHash: password,
        });

        await newUser.save();

        const {accessToken, refreshToken} = await generateAccessAndRefressToken(newUser._id);

        if(!accessToken || !refreshToken){
            return res.status(500).json({ 
                success: false, 
                message: "Server error. Please try again." 
            });
        }
        

        res.status(200).cookie("refreshToken", refreshToken, cookieOptions).json({
            success: true,
            token: accessToken,
            user: newUser,
        });

    } catch (error) {

        if (error.code === 11000) { // two sign ups with the same email at the same moment
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists.",
            });
        }

        console.error("[Auth] Register error:", error);
        return res.status(500).json({ 
            success: false, 
            message: "Server error. Please try again." 
        });

    }

}


const logInUser = async function (req, res) {

    const email = sanitise(req.body?.email).toLowerCase();
    const password = req.body?.password;

    const errors = [];
    if (!email) errors.push("A email address is required.");
    if (!password || typeof password !== "string") errors.push("A password is required.");

    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: errors[0],
        });
    }

    try{

        const user = await User.findOne({ email });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password.",  
            });
        }

        const isPasswordCorrect = await user.isPasswordCorrect(password);

        if (!isPasswordCorrect) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password.",
            });
        }

        const { accessToken , refreshToken } = await generateAccessAndRefressToken(user._id);

        if(!accessToken || !refreshToken){
            return res.status(500).json({ 
                success: false, 
                message: "Server error. Please try again." 
            });
        }

        res.status(200).cookie("refreshToken", refreshToken, cookieOptions).json({
            success: true,
            token: accessToken,
            user,
        });

    }catch(error){

        console.error("[Auth] Login error:", error);
        res.status(500).json({ 
            success: false, 
            message: "Server error. Please try again ." 
        });

    }

}


const logOutUser = async function (req, res) {

    const refreshToken = req.cookies?.refreshToken;

    if (refreshToken) {

        try {

            const decodedUserInfo = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET);
            const user = await User.findById(decodedUserInfo._id).select("-passwordHash"); 

            if (user) {
                user.refreshToken = null;
                await user.save();
            }

        } catch (error) {
            console.log("[Auth] Log out error:", error);
        }
    }


    res.status(200).clearCookie("refreshToken", cookieOptions).json({ 
        success: true, 
        message: "Logged out." 
    });

}


const refreshUser = async function (req, res) {

    const refreshToken = req.cookies?.refreshToken;

    if (!refreshToken) {
        return res.status(401).json({
            success: false,
            message: "No refresh token.",
        });
    }

    try{

        const decodedUserInfo = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET);
        const user = await User.findById(decodedUserInfo._id).select("-passwordHash"); 

        if (!user || !user.refreshToken) {
            return res.status(401).clearCookie("refreshToken", cookieOptions).json({
                success: false,
                message: "Refresh token revoked.",
            });
        }

        const isValidRefreshToken = user.refreshToken === refreshToken;

        if (!isValidRefreshToken) {
        
            user.refreshToken = null;
            await user.save();

            return res.status(401).clearCookie("refreshToken", cookieOptions).json({
                success: false,
                message: "Token reuse detected. Please log in again.",
            });
        }

        const { accessToken: newAccessToken , refreshToken: newRefreshToken } = await generateAccessAndRefressToken(user._id);

        if(!newAccessToken || !newRefreshToken){
            return res.status(500).clearCookie("refreshToken", cookieOptions).json({ 
                success: false, 
                message: "Server error. Please try again." 
            });
        }

        res.status(200).cookie("refreshToken", newRefreshToken, cookieOptions).json({
            success: true,
            token: newAccessToken,
            user,
        });


    } catch (error) {

        console.log("[Auth] Refresh token error:", error);

        if (error.name === "TokenExpiredError") {
            return res.status(401).clearCookie("refreshToken", cookieOptions).json({
                success: false,
                message: "Refresh token expired. Please login again.",
            });
        }

        return res.status(401).clearCookie("refreshToken", cookieOptions).json({ 
            success: false, 
            message: "Invalid refresh token." 
        });

    }

}


export {signUpUser, logInUser, logOutUser, refreshUser};