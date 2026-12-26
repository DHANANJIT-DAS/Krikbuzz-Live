import axios from "axios";
import store from "@/store/store.js";
import { selectAccessToken, clearError } from "@/features/auth/authSlice.js";
import { refreshUser } from "@/features/auth/authThunks";

const BASE_URL = import.meta.env.SERVER_BASE_URL || "http://localhost:8080/api";

const apiClient = axios.create({
    baseURL: BASE_URL,
    withCredentials: true,
    headers: {"Content-Type": "application/json"},
    timeout: 15000,
});

apiClient.interceptors.request.use(
    (config) => {
        const accessToken = selectAccessToken(store.getState());
        if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
        return config;
    },
    (error) => Promise.reject(error)
);

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, accessToken = null) => {
    failedQueue.forEach ((prom) => {
        error ? prom.reject(error): prom.resolve(accessToken);
    });
    failedQueue = [];
}


apiClient.interceptors.response.use(

    (response) => response,

    async (error) => {

        const originalRequest = error.config;


        if (error.response?.status !== 401 || 
            originalRequest._retry || 
            originalRequest.url?.includes("/auth/refresh") ||
            originalRequest.url?.includes("/auth/login")
        ) return Promise.reject(error);

        if (isRefreshing) {

            return new Promise((resolve, reject) => {
                failedQueue.push({resolve, reject});
            })
            .then((newAccessToken) => {
                originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
                return apiClient(originalRequest);
            })
            .catch((error) => Promise.reject(error));

        }

        originalRequest._retry = true;
        isRefreshing = true;

        const result = await store.dispatch(refreshUser());

        if (refreshUser.fulfilled.match(result)) {
            const accessToken = result.payload.accessToken;
            processQueue(null, accessToken);
            isRefreshing = false;
            originalRequest.headers.Authorization = `Bearer ${accessToken}`;
            return apiClient(originalRequest);
        } else if (refreshUser.rejected.match(result)) {
            processQueue(new Error("Session Expired"), null);
            isRefreshing = false;
            store.dispatch(clearError());
            window.location.href = "/login";
            return Promise.reject(new Error("Session Expired"));
        }
        isRefreshing = false;

    }

);


export default apiClient;