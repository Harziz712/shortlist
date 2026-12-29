// Runs the app with made-up jobs and a separate database, on any operating system.
import { spawn } from "node:child_process";
spawn("npm run dev", { shell: true, stdio: "inherit", env: { ...process.env, DATA_DIR: ".data-demo", SHORTLIST_DEMO: "1" } });
