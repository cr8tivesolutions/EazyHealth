import { createRoot } from "react-dom/client";
import { setAuthTokenGetter } from "@workspace/api-client-react";
import App from "./App";
import { getSessionToken } from "./lib/auth-session";
import "./index.css";

setAuthTokenGetter(getSessionToken);

createRoot(document.getElementById("root")!).render(<App />);
