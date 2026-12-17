import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import Admin from "./Admin.jsx";
import QrPreview from "./QrPreview.jsx";
import "./styles.css";

const normalizedPath = window.location.pathname.replace(/\/+$/, "");
const isAdminRoute = normalizedPath === "/admin" || normalizedPath === "/admin/qr";
const isQrPreviewRoute = normalizedPath === "/qr-preview";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {isQrPreviewRoute ? (
      <QrPreview />
    ) : isAdminRoute ? (
      <Admin />
    ) : (
      <App />
    )}
  </React.StrictMode>,
);
