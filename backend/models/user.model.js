import mongoose from "mongoose";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { SALT_ROUNDS } from "../constants.js";


const UserSchema = new mongoose.Schema({

    name : {
        type: String,
        required: [true, "Name is required."],
        trim: true,
    },
    email : {
        type: String,
        required: [true, "Email is required."],
        unique: true,
        trim: true,
        lowercase: true,
    },
    passwordHash : {
        type: String,
        required: true,
    },
    refreshToken: {
        type: String,
    },
    role : {
        type: String,
        enum: ["fan", "admin"],
        default: "fan",
        required: true,
    }

}, {
    timestamps: true,
    toJSON: {
        transform: (doc, { passwordHash, refreshToken, __v, ...user }) => user,
    },
});



UserSchema.pre("save", async function() {
    if (this.isModified("passwordHash")) {
        this.passwordHash = await bcrypt.hash(this.passwordHash, SALT_ROUNDS);
    }
});

UserSchema.methods.isPasswordCorrect = async function(password) {
    return await bcrypt.compare(password, this.passwordHash);
}

UserSchema.methods.generateAccessToken = function() {
    return jwt.sign(
        {
            _id: this._id,
            email: this.email,
            name: this.name,
        },
        process.env.ACCESS_TOKEN_SECRET,
        {
            expiresIn: process.env.ACCESS_TOKEN_EXPIRY,
        }
    );
}

UserSchema.methods.generateRefreshToken = function() {
    return jwt.sign(
        {
            _id: this._id,
        },
        process.env.REFRESH_TOKEN_SECRET,
        {
            expiresIn: process.env.REFRESH_TOKEN_EXPIRY,
        }
    );
}


const User = mongoose.model("User", UserSchema);
export default User;