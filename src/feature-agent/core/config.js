export const CONFIG = {
    geminiApiKey: localStorage.getItem("GEMINI_API_KEY") || "",
    modelName: "gemini-pro",
};

export const saveApiKey = (key) => {
    localStorage.setItem("GEMINI_API_KEY", key);
    CONFIG.geminiApiKey = key;
};
