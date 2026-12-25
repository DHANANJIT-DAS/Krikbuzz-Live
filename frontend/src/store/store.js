import { configureStore } from "@reduxjs/toolkit";
import authReducer from "@/features/auth/authSlice.js";
import matchReducer from "@/features/match/matchSlice.js";
import chatReducer from "@/features/chat/chatSlice.js";
import predictionReducers from "@/features/prediction/predictionSlice.js";
import askReducers from "@/features/ask/askSlice.js";

const store = configureStore({

    reducer: {
        auth: authReducer,
        match: matchReducer,
        chat: chatReducer,
        prediction: predictionReducers,
        ask: askReducers,
    },
    
});

export default store;