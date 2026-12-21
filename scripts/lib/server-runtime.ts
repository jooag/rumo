/**
 * Lets a tsx script import modules under src/server (they `import "server-only"`,
 * which throws unless Node resolves with the "react-server" condition, like
 * Next does for server code).
 *
 * Call at the very top of a script, before any dynamic import of src/server:
 *   if (reexecWithReactServer()) return;   // parent process: child did the work
 *
 * Re-runs the same script (same tsx loader flags) with --conditions=react-server.
 */
import { spawnSync } from "node:child_process";

const FLAG = "--conditions=react-server";

export function reexecWithReactServer(): boolean {
  if (process.execArgv.includes(FLAG) || process.env.RUMO_REACT_SERVER === "1") return false;
  const child = spawnSync(process.execPath, [...process.execArgv, FLAG, ...process.argv.slice(1)], {
    stdio: "inherit",
    env: { ...process.env, RUMO_REACT_SERVER: "1" },
  });
  process.exitCode = child.status ?? 1;
  return true;
}
