import { spawn } from "node:child_process";

const apiPort = Number(process.env.API_PORT || 3001);
const webPort = Number(process.env.WEB_PORT || 5173);
const apiUrl = `http://127.0.0.1:${apiPort}/api/health`;
const webCandidates = [`http://localhost:${webPort}`, `http://127.0.0.1:${webPort}`];
const browserUrl = `http://localhost:${webPort}`;

async function isReady(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

async function isWebReady() {
  for (const url of webCandidates) {
    if (await isReady(url)) return true;
  }
  return false;
}

function openUrl(url) {
  if (process.platform === "win32") {
    spawn("cmd", ["/c", "start", "", url], { detached: true, stdio: "ignore" }).unref();
  } else if (process.platform === "darwin") {
    spawn("open", [url], { detached: true, stdio: "ignore" }).unref();
  } else {
    spawn("xdg-open", [url], { detached: true, stdio: "ignore" }).unref();
  }
}

const deadline = Date.now() + 45000;
while (Date.now() < deadline) {
  const [apiOk, webOk] = await Promise.all([isReady(apiUrl), isWebReady()]);
  if (apiOk && webOk) {
    console.log(`Mở trình duyệt tại ${browserUrl}`);
    openUrl(browserUrl);
    process.exit(0);
  }
  await new Promise((r) => setTimeout(r, 300));
}

console.log(`Hết thời gian chờ FE/BE sẵn sàng — vui lòng mở thủ công: ${browserUrl}`);
