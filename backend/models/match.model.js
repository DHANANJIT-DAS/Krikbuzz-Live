import mongoose from "mongoose";

const MatchStateSchema = new mongoose.Schema({
  
    matchId: { 
        type: String, 
        required: true,
        unique: true,
    },

    state: { 
        type: mongoose.Schema.Types.Mixed, required: true,
    },

}, {timestamps: true, minimize: false});

const MatchState = mongoose.model("MatchState", MatchStateSchema);
export default MatchState;