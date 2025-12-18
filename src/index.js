import React from "react";
import { createRoot } from "react-dom/client";
import { FluentProvider, webLightTheme } from "@fluentui/react-components";
import "./index.css";

/* global document, Office */

import { ChatInterface } from "./feature-chat/components/ChatInterface";
import Logger from "./shared/Logger"; // Initialize Logger & debug toggle button

import ErrorBoundary from "./components/ErrorBoundary";

const App = () => {
    return (
        <ErrorBoundary>
            <FluentProvider theme={webLightTheme}>
                <ChatInterface />
            </FluentProvider>
        </ErrorBoundary>
    );
};

const title = "Excel AI Agent";

const render = (Component) => {
    const rootElement = document.getElementById("app-body");
    // Ensure element exists before rendering
    if (rootElement) {
        const root = createRoot(rootElement);
        root.render(
            <Component title={title} />
        );
    } else {
        console.error("Root element 'app-body' not found");
    }
};

Office.onReady((info) => {
    if (info.host === Office.HostType.Excel) {
        const sideloadMsg = document.getElementById("sideload-msg");
        const appBody = document.getElementById("app-body");

        if (sideloadMsg) sideloadMsg.style.display = "none";
        if (appBody) appBody.style.display = "flex";

        render(App);
    } else {
        // Fallback for browser testing (if not in Excel)
        // Check if we are in localhost to allow dev testing
        if (window.location.hostname === "localhost") {
            const sideloadMsg = document.getElementById("sideload-msg");
            if (sideloadMsg) sideloadMsg.style.display = "none";
            const appBody = document.getElementById("app-body");
            if (appBody) appBody.style.display = "flex";
            render(App);
        }
    }
});
