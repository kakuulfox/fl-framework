#!/usr/bin/env node
const { spawnSync } = require("child_process");
const https = require("https");

const TARGET_REPO = process.env.GITHUB_TARGET_REPO || "kakuulfox/fl-framework";
const TARGET_URL = `https://github.com/${TARGET_REPO}.git`;

function getTrimmedToken() {
    const raw = process.env.GITHUB_TOKEN || "";
    return raw.trim().replace(/^["']|["']$/g, "");
}

function runGitWithAuth(args, token) {
    const basicPayload = Buffer.from(`x-access-token:${token}`, "utf8").toString("base64");
    const env = {
        ...process.env,
        GIT_TERMINAL_PROMPT: "0",
        GIT_CONFIG_COUNT: "1",
        GIT_CONFIG_KEY_0: "http.https://github.com/.extraheader",
        GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${basicPayload}`
    };

    const res = spawnSync("git", args, {
        stdio: "inherit",
        env
    });

    if (res.status !== 0) {
        process.exit(res.status ?? 1);
    }
}

function checkGitHubRepoAccess(token) {
    return new Promise((resolve, reject) => {
        const req = https.request(
            {
                hostname: "api.github.com",
                path: `/repos/${TARGET_REPO}`,
                method: "GET",
                headers: {
                    "User-Agent": "fl-framework-cnb-mirror",
                    Accept: "application/vnd.github+json",
                    Authorization: `Bearer ${token}`
                },
                timeout: 15000
            },
            (res) => {
                let body = "";
                res.on("data", (chunk) => {
                    body += chunk;
                });
                res.on("end", () => {
                    if (res.statusCode !== 200) {
                        reject(new Error(`GitHub API returned HTTP ${res.statusCode} for ${TARGET_REPO}.`));
                        return;
                    }
                    try {
                        const json = JSON.parse(body);
                        if (json.permissions && json.permissions.push === false) {
                            reject(new Error(`GITHUB_TOKEN has read access to ${TARGET_REPO}, but push/write permission is false.`));
                            return;
                        }
                        console.log(`[mirror] Verified write permission on github.com/${TARGET_REPO}.`);
                        resolve();
                    } catch (err) {
                        reject(err);
                    }
                });
            }
        );
        req.on("timeout", () => {
            req.destroy(new Error("GitHub API check timed out."));
        });
        req.on("error", reject);
        req.end();
    });
}

async function main() {
    const stepArg = (process.argv.find((a) => a.startsWith("--step=")) || "--step=all").slice("--step=".length);
    const modeArg = (process.argv.find((a) => a.startsWith("--mode=")) || "--mode=branch-and-tags").slice("--mode=".length);
    const token = getTrimmedToken();

    if (stepArg === "check-env" || stepArg === "all") {
        if (!token || token.includes("你的") || token.length < 10) {
            console.error("[mirror] GITHUB_TOKEN is missing or placeholder in secrets/github.yml.");
            process.exit(1);
        }
        console.log(`[mirror] GITHUB_TOKEN detected (length=${token.length}).`);
        if (stepArg === "check-env") {
            return;
        }
    }

    if (stepArg === "check-api" || stepArg === "all") {
        await checkGitHubRepoAccess(token);
        if (stepArg === "check-api") {
            return;
        }
    }

    if (stepArg === "fetch" || stepArg === "all") {
        const unshallow = spawnSync("git", ["fetch", "--unshallow", "--tags"], { stdio: "inherit" });
        if (unshallow.status !== 0) {
            spawnSync("git", ["fetch", "--tags"], { stdio: "inherit" });
        }
        if (stepArg === "fetch") {
            return;
        }
    }

    if (stepArg === "push" || stepArg === "all") {
        if (modeArg === "tags-only") {
            runGitWithAuth(["push", "--force", TARGET_URL, "--tags"], token);
        } else {
            const targetBranch = process.env.CNB_BRANCH || "master";
            runGitWithAuth(["push", "--force", TARGET_URL, `HEAD:refs/heads/${targetBranch}`, "--tags"], token);
        }
        console.log(`[mirror] Successfully mirrored to ${TARGET_URL}`);
    }
}

main().catch((err) => {
    console.error(`[mirror] ${err.message}`);
    process.exit(1);
});
