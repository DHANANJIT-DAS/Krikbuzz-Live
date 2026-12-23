import mongoose from "mongoose";


const TeamSchema = new mongoose.Schema({
    code: { 
        type: String, 
        required: true, 
        unique: true, 
    },
    name: { 
        type: String, 
        required: true,
    },
    players: { 
        type: [{
            id: {type: String, required: true},
            name: {type: String, required: true},
            bowls: {type: String, enum: ["pace", "spin", null], default: null},
            keeper: {type: Boolean, default: false},
        }], 
        required: true 
    },
},{ timestamps: true });


const Team = mongoose.model("Team", TeamSchema);
export default Team;