import { Navigate, Routes, Route } from "react-router-dom";


import Landing from "@/pages/Landing/Landing";
import SignUp from "@/pages/SignUp/SignUp.jsx";
import Dashboard from "@/pages/Dashboard/Dashboard.jsx";
import LogIn from "@/pages/LogIn/LogIn.jsx";


export default function App () {
    return (
        <Routes>
            <Route path = "/" element = {<Landing/>} />
            <Route path = "/signup" element = {<SignUp/>} />
            <Route path = "/login" element = {<LogIn/>} />
            <Route path = "/dashboard" element = {<Dashboard/>} />
            <Route path = "/match/:matchId" element = {<Dashboard/>} />
            <Route path = "*" element = {<Navigate to = "/" replace />} />
        </Routes>
    );
}