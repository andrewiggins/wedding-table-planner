import { render } from "preact";
import "./index.css";

const root = document.getElementById("root");
if (!root) throw new Error("Root element not found");
render(<h1>Wedding Table Planner</h1>, root);
