
const { spawn, exec, execFileSync, execSync } = require("child_process");
const net = require("net");
const os = require("os");
const fs = require("fs");
const path = require("path");
const http = require("http");
const crypto = require("crypto");
const readline = require("readline");

const START_PORT = 3333;
const WORKER_URL = "https://nodetest.flaxixyboy.workers.dev";
const TOKEN_FILE = path.join(__dirname, ".admin_token.dpapi");

let nextServer = null;
let cloudflared = null;
let shuttingDown = false;

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function psQuote(value) {
  return "'" + String(value).replace(/'/g, "''") + "'";
}

function readStoredToken() {
  const readScript =
    "$secure = Get-Content -LiteralPath " + psQuote(TOKEN_FILE) +
    " -Raw | ConvertTo-SecureString; " +
    "$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure); " +
    "try { [Console]::Write([Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)) } " +
    "finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }";

  const token = execFileSync(
    "powershell.exe",
    ["-NoProfile", "-Command", readScript],
    { encoding: "utf8", windowsHide: true }
  ).trim();

  if (!token) throw new Error("ADMIN_TOKEN could not be read.");

  return token;
}

function promptAndSaveToken() {
  console.log("\nEnter your Worker ADMIN_TOKEN.");
  console.log("Your input will be hidden.");

  const saveScript =
    "do { " +
    "$secure = Read-Host 'ADMIN_TOKEN' -AsSecureString; " +
    "if ($secure.Length -eq 0) { Write-Host 'ADMIN_TOKEN cannot be empty.' } " +
    "} while ($secure.Length -eq 0); " +
    "ConvertFrom-SecureString $secure | Set-Content -LiteralPath " +
    psQuote(TOKEN_FILE) + " -NoNewline";

  execFileSync(
    "powershell.exe",
    ["-NoProfile", "-Command", saveScript],
    { stdio: "inherit" }
  );

  return readStoredToken();
}

function saveStoredToken(token) {
  const saveScript =
    "$secure = ConvertTo-SecureString -String $env:ADMIN_TOKEN -AsPlainText -Force; " +
    "ConvertFrom-SecureString $secure | Set-Content -LiteralPath " +
    psQuote(TOKEN_FILE) + " -NoNewline";

  execFileSync(
    "powershell.exe",
    ["-NoProfile", "-Command", saveScript],
    {
      encoding: "utf8",
      windowsHide: true,
      env: Object.assign({}, process.env, { ADMIN_TOKEN: token })
    }
  );
}

function waitForEnter(prompt) {
  const input = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise(resolve => {
    input.question(prompt, () => {
      input.close();
      resolve();
    });
  });
}

async function generateAndSaveToken() {
  const token = crypto.randomBytes(32).toString("hex");

  console.log("\nA new Worker ADMIN_TOKEN was generated:");
  console.log(token);
  console.log(
    "\nCopy it to the Cloudflare Worker secret named ADMIN_TOKEN, then save/deploy the Worker."
  );

  await waitForEnter(
    "After updating the Cloudflare secret, press Enter here to continue..."
  );

  saveStoredToken(token);
  console.log("[INFO] ADMIN_TOKEN saved securely for this Windows account.");

  return token;
}

// Securely save and load ADMIN_TOKEN on Windows
async function loadToken() {
  if (process.env.ADMIN_TOKEN) return process.env.ADMIN_TOKEN;

  if (process.platform !== "win32") {
    throw new Error("This automatic token storage requires Windows.");
  }

  if (fs.existsSync(TOKEN_FILE)) {
    try {
      return readStoredToken();
    } catch (error) {
      console.log(
        "\n[WARNING] Saved ADMIN_TOKEN could not be read. A new token will be generated.",
        error.message
      );
    }
  } else {
    console.log("\n[INFO] No saved ADMIN_TOKEN was found.");
  }

  return generateAndSaveToken();
}

function ensureGitIgnore() {
  const file = path.join(__dirname, ".gitignore");
  let content = "";

  try {
    content = fs.readFileSync(file, "utf8");
  } catch {}

  if (!content.split(/\r?\n/).includes(".admin_token.dpapi")) {
    fs.appendFileSync(
      file,
      (content && !content.endsWith("\n") ? "\n" : "") +
      ".admin_token.dpapi\n"
    );
  }
}

function checkPort(port) {
  return new Promise(resolve => {
    const server = net.createServer();

    server.once("error", () => resolve(false));
    server.once("listening", () => {
      server.close(() => resolve(true));
    });

    server.listen(port, "0.0.0.0");
  });
}

async function findAvailablePort(start = START_PORT) {
  for (let port = start; port < 65535; port++) {
    if (await checkPort(port)) return port;
  }

  throw new Error("No available port found.");
}

function getNetworkIP() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const item of list || []) {
      if (item.family === "IPv4" && !item.internal) {
        return item.address;
      }
    }
  }

  return "localhost";
}

function openBrowser(url) {
  const command =
    process.platform === "win32" ? `start "" "${url}"` :
    process.platform === "darwin" ? `open "${url}"` :
    `xdg-open "${url}"`;

  exec(command, error => {
    if (error) {
      console.log("Could not open browser automatically.");
      console.log("Open manually:", url);
    }
  });
}

function waitForServer(url, timeout = 60000) {
  const started = Date.now();

  return new Promise((resolve, reject) => {
    function check() {
      const req = http.get(url, res => {
        res.resume();
        resolve();
      });

      req.setTimeout(2000, () => req.destroy());

      req.on("error", () => {
        if (Date.now() - started >= timeout) {
          reject(new Error("Local server startup timed out."));
        } else {
          setTimeout(check, 700);
        }
      });
    }

    check();
  });
}

// Update Worker and verify its KV write
async function updateWorker(tunnelUrl, token) {
  let attempt = 0;
  let retries = 0;
  let tokenRejected = false;
  let promptedForToken = false;

  while (true) {
    attempt++;

    console.log(
      `\n[INFO] Updating Worker (attempt ${attempt}${attempt <= 12 ? "/12" : ""})...`
    );

    if (tokenRejected && (attempt > 12 || promptedForToken)) {
      console.log("[WARNING] Worker rejected the ADMIN_TOKEN.");
      token = promptAndSaveToken();
      tokenRejected = false;
      promptedForToken = true;
      retries = 0;
    }

    try {
      const response = await fetch(`${WORKER_URL}/__update`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ url: tunnelUrl }),
        signal: AbortSignal.timeout(15000)
      });

      const responseText = await response.text();

      if (response.status === 401 || response.status === 403) {
        console.log(
          `[WARNING] HTTP ${response.status}: ${responseText || "ADMIN_TOKEN rejected."}`
        );
        tokenRejected = true;

        if (attempt < 12) await delay(3000);
        continue;
      }

      let result;
      try {
        result = JSON.parse(responseText);
      } catch {
        throw new Error(
          `Worker returned invalid JSON (HTTP ${response.status}): ${responseText}`
        );
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${JSON.stringify(result)}`);
      }

      if (result.success === true && result.matches === true) {
        console.log("[SUCCESS] Worker KV verified!");
        return true;
      }

      throw new Error(
        `KV verification pending: ${JSON.stringify(result)}`
      );

    } catch (error) {
      console.log("[WARNING]", error.message);
      retries++;

      if (retries >= 12) {
        throw new Error(
          "Worker KV verification failed. Stable URL was not opened."
        );
      }

      await delay(3000);
    }
  }
}

// Start Cloudflare Tunnel and wait for actual connection
function startTunnel(port, token) {
  return new Promise((resolve, reject) => {
    console.log("\n[3/3] Starting Cloudflare Tunnel...");

    cloudflared = spawn(
      "cloudflared",
      ["tunnel", "--url", `http://localhost:${port}`],
      {
        stdio: ["inherit", "pipe", "pipe"],
        windowsHide: true
      }
    );

    let buffer = "";
    let tunnelUrl = null;
    let registered = false;
    let updating = false;
    let finished = false;

    const timeout = setTimeout(() => {
      if (!finished) {
        finished = true;
        reject(new Error("Cloudflare Tunnel connection timed out."));
      }
    }, 120000);

    async function tryUpdate() {
      if (!tunnelUrl || !registered || updating || finished) return;

      updating = true;

      try {
        await updateWorker(tunnelUrl, token);

        if (finished) return;

        finished = true;
        clearTimeout(timeout);
        resolve(tunnelUrl);

      } catch (error) {
        finished = true;
        clearTimeout(timeout);
        reject(error);
      }
    }

    function inspect(chunk) {
      const output = chunk.toString();
      process.stdout.write(output);

      buffer = (buffer + output).slice(-20000);

      const matches = buffer.match(
        /https:\/\/[a-z0-9-]+\.trycloudflare\.com/ig
      );

      if (matches && matches.length) {
        const found = matches[matches.length - 1];

        if (found !== tunnelUrl) {
          tunnelUrl = found;
          console.log("\n[INFO] Tunnel URL detected:", tunnelUrl);
        }
      }

      if (output.includes("Registered tunnel connection")) {
        registered = true;
        console.log("\n[INFO] Cloudflare Tunnel connection registered.");
      }

      tryUpdate();
    }

    cloudflared.stdout.on("data", inspect);
    cloudflared.stderr.on("data", inspect);

    cloudflared.on("error", error => {
      if (!finished) {
        finished = true;
        clearTimeout(timeout);
        reject(new Error("cloudflared: " + error.message));
      }
    });

    cloudflared.on("exit", code => {
      if (!finished) {
        finished = true;
        clearTimeout(timeout);
        reject(
          new Error(`Cloudflare Tunnel stopped. Exit code: ${code}`)
        );
      }
    });
  });
}

function killTree(child) {
  if (!child || !child.pid) return;

  if (process.platform === "win32") {
    try {
      execSync(
        `taskkill /pid ${child.pid} /T /F`,
        { stdio: "ignore" }
      );
    } catch {}
  } else {
    try {
      child.kill("SIGTERM");
    } catch {}
  }
}

function shutdown() {
  if (shuttingDown) return;

  shuttingDown = true;

  console.log("\nStopping Next.js and Cloudflare Tunnel...");

  killTree(cloudflared);
  killTree(nextServer);

  setTimeout(() => process.exit(0), 500);
}

async function main() {
  console.log("==============================================");
  console.log("       NEXT.JS + CLOUDFLARE STABLE URL");
  console.log("==============================================");

  const nodeMajor = Number(process.versions.node.split(".")[0]);

  if (nodeMajor < 18) {
    throw new Error("Node.js 18 or newer is required.");
  }

  ensureGitIgnore();

  const token = await loadToken();

  console.log("\n[1/3] Building Next.js project...");

  execSync("npm run build", {
    cwd: __dirname,
    stdio: "inherit"
  });

  console.log("\n[2/3] Starting Next.js server...");

  const port = await findAvailablePort();
  const networkIP = getNetworkIP();

  nextServer = spawn(
    "cmd.exe",
    [
      "/d",
      "/s",
      "/c",
      `npm run start -- -H 0.0.0.0 -p ${port}`
    ],
    {
      cwd: __dirname,
      stdio: ["inherit", "pipe", "pipe"],
      windowsHide: true
    }
  );

  nextServer.stdout.on("data", data => {
    process.stdout.write(data.toString());
  });

  nextServer.stderr.on("data", data => {
    process.stderr.write(data.toString());
  });

  nextServer.on("error", error => {
    console.log("[ERROR] Next.js:", error.message);
  });

  console.log("Waiting for local server...");

  await waitForServer(`http://127.0.0.1:${port}`);

  console.log("[SUCCESS] Local server is ready.");

  console.log("\n[3/3] Connecting Cloudflare Tunnel...");

  const tunnelUrl = await startTunnel(port, token);

  console.log("\n==============================================");
  console.log("           SERVER INFORMATION");
  console.log("==============================================");

  console.log("\nLOCALHOST:");
  console.log(`http://localhost:${port}`);

  console.log("\nNETWORK:");
  console.log(`http://${networkIP}:${port}`);

  console.log("\nSTABLE PUBLIC URL:");
  console.log(WORKER_URL);

  console.log("\nQUICK TUNNEL:");
  console.log(tunnelUrl);

  console.log("\n==============================================");
  console.log("[SUCCESS] All connection checks passed.");
  console.log("[SUCCESS] Opening Stable URL in browser...");
  console.log("Keep this window open.");
  console.log("Press CTRL+C to stop.");
  console.log("==============================================");

  // Open only the stable public URL
  await delay(2000);
  openBrowser(WORKER_URL);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

main().catch(error => {
  console.log("\n[FATAL ERROR]", error.message);
  shutdown();
});
