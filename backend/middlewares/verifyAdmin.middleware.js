import User from "../models/user.model.js";


const verifyAdmin = async function (req, res, next) {

    if (!req.user?._id) {
        return res.status(401).json({
            success: false,
            message: "Access denied. Not logged in.",
        });
    }

    try {

        const user = await User.findById(req.user._id).select("role").lean();

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "User not found.",
            });
        }

        if (user.role !== "admin") {
            return res.status(403).json({
                success: false,
                message: "Access denied. Admins only.",
            });
        }

        req.user.role = user.role;
        next();

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Admin verification failed.",
        });
    }

}

export default verifyAdmin;
