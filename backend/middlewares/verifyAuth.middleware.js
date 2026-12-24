import jwt from "jsonwebtoken";


const verifyAuth = async function (req, res, next) {

    const authHeader = req.headers["authorization"];

    if(!authHeader){
        return res.status(401).json({
            success: false,
            message: "Access denied. No token provided.",
        });
    }

    const parts = authHeader.split(" ");

    if (parts.length !== 2 || parts[0] !== "Bearer") {
        return res.status(401).json({
            success: false,
            message: "Token format invalid. Expected: Bearer <token>",
        });
    }

    const accessToken = parts[1];


    try{

        const decodedUserInfo = jwt.verify(accessToken, process.env.ACCESS_TOKEN_SECRET);
        req.user = decodedUserInfo;
        next();

    }catch(error){

        if (error.name === "TokenExpiredError") {
            return res.status(401).json({
                success: false,
                message: "Token expired.",
                code: "TOKEN_EXPIRED",
            });
        }

        else if (error.name === "JsonWebTokenError") {
            return res.status(401).json({
                success: false,
                message: "Invalid token.",
                code: "TOKEN_INVALID",
            });
        }

        else if (error.name === "NotBeforeError") {
            return res.status(401).json({
                success: false,
                message: "Token not yet active.",
                code: "TOKEN_NOT_ACTIVE",
            });
        }

        else{
            return res.status(500).json({
                success: false,
                message: "Token verification failed.",
            });
        }

    }


}

export default verifyAuth;


