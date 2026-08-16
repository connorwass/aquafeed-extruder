import React from "react";
import { createRoot } from "react-dom/client";

import "@fontsource/archivo-narrow/400.css";
import "@fontsource/archivo-narrow/700.css";
import "./index.css";

import ExtrusionPlant from "./ExtrusionPlant.jsx";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ExtrusionPlant />
  </React.StrictMode>
);
