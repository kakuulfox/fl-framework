#!/usr/bin/env node
const { spawnSync } = require("child_process");
const fs = require("fs");
const https = require("https");
const path = require("path");

const TARGET_REPO = process.env.GITHUB_TARGET_REPO || "feelnorth/fl-framework";
const TARGET_PUBLIC_URL = `https://github.com/${TARGET_REPO}.git`;
const CNB_REPO_SLUG = process.env.CNB_REPO_SLUG || "godmud-2026/fl-framework";
const BARE_MIRROR_DIR = path.resolve(process.cwd(), ".cnb-mirror-tmp.git");
const ALLOWED_GIT_NAMES = new Set(
    (process.env.GITHUB_ALLOWED_NAMES || "feelnorth")
        .split(",")
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean)
);
const ALLOWED_GIT_EMAILS = new Set(
    (process.env.GITHUB_ALLOWED_EMAILS || "347823584+feelnorth@users.noreply.github.com")
        .split(",")
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean)
);

function getTrimmedToken() {
    const raw = process.env.GITHUB_TOKEN || "";
    return raw.trim().replace(/^["']|["']$/g, "");
}

function redactSecrets(text, secrets) {
    let out = String(text || "");
    for (const secret of secrets) {
        if (secret && secret.length >= 4) {
            out = out.split(secret).join("***");
        }
    }
    return out;
}

function sleepMs(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function runGitSafe(args, secretsToRedact = []) {
    const res = spawnSync("git", ["-c", "safe.directory=*", "-c", "credential.helper=", ...args], {
        encoding: "utf8",
        env: {
            ...process.env,
            GIT_TERMINAL_PROMPT: "0",
            GCM_INTERACTIVE: "never"
        },
        maxBuffer: 32 * 1024 * 1024
    });

    if (res.stdout) {
        process.stdout.write(redactSecrets(res.stdout, secretsToRedact));
    }
    if (res.stderr) {
        process.stderr.write(redactSecrets(res.stderr, secretsToRedact));
    }

    return res;
}

function httpsGetOnce(options) {
    return new Promise((resolve, reject) => {
        const req = https.request(
            {
                ...options,
                method: "GET",
                timeout: 20000
            },
            (res) => {
                let body = "";
                res.on("data", (chunk) => {
                    body += chunk;
                });
                res.on("end", () => {
                    resolve({
                        statusCode: res.statusCode || 0,
                        headers: res.headers,
                        body
                    });
                });
            }
        );
        req.on("timeout", () => {
            req.destroy(new Error(`HTTPS request to ${options.hostname}${options.path} timed out.`));
        });
        req.on("error", reject);
        req.end();
    });
}

async function httpsGetWithRetry(options, maxAttempts = 3) {
    let lastError = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            const resp = await httpsGetOnce(options);
            if (resp.statusCode >= 500 && attempt < maxAttempts) {
                await sleepMs(2000 * attempt);
                continue;
            }
            return resp;
        } catch (err) {
            lastError = err;
            if (attempt < maxAttempts) {
                console.warn(`[mirror] Network error on attempt ${attempt}/${maxAttempts}: ${err.message}. Retrying...`);
                await sleepMs(2000 * attempt);
            }
        }
    }
    throw lastError || new Error("HTTPS request failed.");
}

async function checkGitHubRepoAccess(token) {
    const resp = await httpsGetWithRetry({
        hostname: "api.github.com",
        path: `/repos/${TARGET_REPO}`,
        headers: {
            "User-Agent": "fl-framework-cnb-mirror",
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${token}`
        }
    });

    if (resp.statusCode !== 200) {
        throw new Error(`GitHub REST API returned HTTP ${resp.statusCode} for ${TARGET_REPO}.`);
    }

    const json = JSON.parse(resp.body);
    if (!json.permissions || json.permissions.push !== true) {
        throw new Error(`GitHub REST API reports push permission is not enabled on ${TARGET_REPO}.`);
    }

    console.log(`[mirror] GitHub REST API verified repository ${TARGET_REPO}.`);
}

async function checkReceivePackWriteScope(token) {
    const basicAuth = Buffer.from(`x-access-token:${token}`, "utf8").toString("base64");
    const resp = await httpsGetWithRetry({
        hostname: "github.com",
        path: `/${TARGET_REPO}.git/info/refs?service=git-receive-pack`,
        headers: {
            "User-Agent": "git/2.39.5",
            Accept: "*/*",
            Authorization: `Basic ${basicAuth}`
        }
    });

    if (resp.statusCode === 401) {
        throw new Error("GitHub git-receive-pack returned HTTP 401 (GITHUB_TOKEN is invalid or expired).");
    }
    if (resp.statusCode === 403) {
        throw new Error(
            `GitHub git-receive-pack returned HTTP 403 for ${TARGET_REPO}. ` +
            "GITHUB_TOKEN is missing write scope ('repo' for Classic PAT, or 'Contents: Read and write' for Fine-grained PAT)."
        );
    }
    if (resp.statusCode !== 200) {
        throw new Error(`GitHub git-receive-pack returned unexpected HTTP ${resp.statusCode}.`);
    }

    console.log(`[mirror] Verified git-receive-pack write scope (HTTP 200) on ${TARGET_PUBLIC_URL}`);
}

function cloneCleanBareFromCnb() {
    fs.rmSync(BARE_MIRROR_DIR, { recursive: true, force: true });

    const publicCnbUrl = `https://cnb.cool/${CNB_REPO_SLUG}.git`;
    console.log(`[mirror] Cloning clean bare repository from ${publicCnbUrl} ...`);
    let res = runGitSafe(["clone", "--bare", publicCnbUrl, BARE_MIRROR_DIR]);

    if (res.status !== 0 && process.env.CNB_TOKEN) {
        fs.rmSync(BARE_MIRROR_DIR, { recursive: true, force: true });
        const cnbToken = process.env.CNB_TOKEN.trim();
        const encodedCnbToken = encodeURIComponent(cnbToken);
        const authedCnbUrl = `https://cnb:${encodedCnbToken}@cnb.cool/${CNB_REPO_SLUG}.git`;
        console.log("[mirror] Retrying bare clone using CNB_TOKEN ...");
        res = runGitSafe(["clone", "--bare", authedCnbUrl, BARE_MIRROR_DIR], [cnbToken, encodedCnbToken]);
    }

    if (res.status !== 0) {
        throw new Error(`Failed to clone clean bare repository from CNB (exit=${res.status}).`);
    }

    const showRef = runGitSafe(["--git-dir", BARE_MIRROR_DIR, "show-ref"]);
    if (showRef.status !== 0) {
        throw new Error(`Bare repository verification failed (exit=${showRef.status}).`);
    }
    console.log("[mirror] Clean bare repository with full commit history and tags is ready.");
    verifyRepositoryIdentityPrivacy(BARE_MIRROR_DIR);
}

function verifyRepositoryIdentityPrivacy(gitDir) {
    if (!fs.existsSync(gitDir)) {
        throw new Error(`Git directory not found for privacy check: ${gitDir}`);
    }

    const logRes = spawnSync(
        "git",
        [
            "-c",
            "safe.directory=*",
            "--git-dir",
            gitDir,
            "log",
            "--branches",
            "--tags",
            "--format=%H%x09%an%x09%ae%x09%cn%x09%ce"
        ],
        {
            encoding: "utf8",
            maxBuffer: 32 * 1024 * 1024
        }
    );
    if (logRes.status !== 0) {
        throw new Error(`Privacy check failed to inspect commit history (exit=${logRes.status}): ${logRes.stderr || ""}`);
    }

    const commitLines = String(logRes.stdout || "")
        .split(/\r?\n/)
        .filter(Boolean);
    for (const line of commitLines) {
        const [sha, authorName, authorEmail, committerName, committerEmail] = line.split("\t");
        const anOk = ALLOWED_GIT_NAMES.has(String(authorName || "").trim().toLowerCase());
        const aeOk = ALLOWED_GIT_EMAILS.has(String(authorEmail || "").trim().toLowerCase());
        const cnOk = ALLOWED_GIT_NAMES.has(String(committerName || "").trim().toLowerCase());
        const ceOk = ALLOWED_GIT_EMAILS.has(String(committerEmail || "").trim().toLowerCase());
        if (!anOk || !aeOk || !cnOk || !ceOk) {
            throw new Error(
                `Privacy gate blocked GitHub sync: commit ${String(sha || "").slice(0, 8)} contains non-allowlisted identity ` +
                `(author="${authorName} <${authorEmail}>", committer="${committerName} <${committerEmail}>").`
            );
        }
    }

    const tagRes = spawnSync(
        "git",
        [
            "-c",
            "safe.directory=*",
            "--git-dir",
            gitDir,
            "for-each-ref",
            "refs/tags",
            "--format=%(refname:short)\t%(objecttype)\t%(taggername)\t%(taggeremail)"
        ],
        {
            encoding: "utf8",
            maxBuffer: 8 * 1024 * 1024
        }
    );
    if (tagRes.status !== 0) {
        throw new Error(`Privacy check failed to inspect tags (exit=${tagRes.status}): ${tagRes.stderr || ""}`);
    }

    const tagLines = String(tagRes.stdout || "")
        .split(/\r?\n/)
        .filter(Boolean);
    let annotatedTagCount = 0;
    for (const line of tagLines) {
        const [tagName, objectType, taggerName, rawTaggerEmail] = line.split("\t");
        if (objectType !== "tag") {
            continue;
        }
        annotatedTagCount++;
        const taggerEmail = String(rawTaggerEmail || "").trim().replace(/^<|>$/g, "");
        const tnOk = ALLOWED_GIT_NAMES.has(String(taggerName || "").trim().toLowerCase());
        const teOk = ALLOWED_GIT_EMAILS.has(taggerEmail.toLowerCase());
        if (!tnOk || !teOk) {
            throw new Error(
                `Privacy gate blocked GitHub sync: annotated tag ${tagName} contains non-allowlisted tagger ` +
                `("${taggerName} <${taggerEmail}>").`
            );
        }
    }

    console.log(
        `[mirror] Identity privacy check passed (${commitLines.length} commit(s), ${annotatedTagCount} annotated tag(s) verified).`
    );
}

async function pushBareToGitHub(token, mode) {
    if (!fs.existsSync(BARE_MIRROR_DIR)) {
        cloneCleanBareFromCnb();
    } else {
        verifyRepositoryIdentityPrivacy(BARE_MIRROR_DIR);
    }

    const encodedToken = encodeURIComponent(token);
    const authedGitHubUrl = `https://x-access-token:${encodedToken}@github.com/${TARGET_REPO}.git`;
    const refspecs =
        mode === "tags-only"
            ? ["+refs/tags/*:refs/tags/*"]
            : ["+refs/heads/*:refs/heads/*", "+refs/tags/*:refs/tags/*"];

    const gitArgs = [
        "-c",
        "http.version=HTTP/1.1",
        "-c",
        "http.postBuffer=524288000",
        "-c",
        "http.lowSpeedLimit=1000",
        "-c",
        "http.lowSpeedTime=60",
        "--git-dir",
        BARE_MIRROR_DIR,
        "push",
        "--force",
        authedGitHubUrl,
        ...refspecs
    ];

    try {
        const maxAttempts = 3;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            console.log(`[mirror] Pushing (${mode}) to ${TARGET_PUBLIC_URL} (attempt ${attempt}/${maxAttempts}) ...`);
            const res = runGitSafe(gitArgs, [token, encodedToken]);
            if (res.status === 0) {
                console.log(`[mirror] Successfully mirrored ${mode} to ${TARGET_PUBLIC_URL}`);
                return;
            }
            if (attempt < maxAttempts) {
                console.warn(`[mirror] git push exited with ${res.status}; retrying in ${3 * attempt}s...`);
                await sleepMs(3000 * attempt);
            } else {
                throw new Error(`git push failed after ${maxAttempts} attempts (exit=${res.status}).`);
            }
        }
    } finally {
        fs.rmSync(BARE_MIRROR_DIR, { recursive: true, force: true });
    }
}

async function main() {
    const stepArg = (process.argv.find((a) => a.startsWith("--step=")) || "--step=all").slice("--step=".length);
    const modeArg = (process.argv.find((a) => a.startsWith("--mode=")) || "--mode=branch-and-tags").slice("--mode=".length);
    const gitDirArg = process.argv.find((a) => a.startsWith("--git-dir="));
    const customGitDir = gitDirArg ? path.resolve(process.cwd(), gitDirArg.slice("--git-dir=".length)) : BARE_MIRROR_DIR;

    if (stepArg === "check-privacy") {
        verifyRepositoryIdentityPrivacy(customGitDir);
        return;
    }

    const token = getTrimmedToken();

    if (stepArg === "check-env" || stepArg === "all") {
        if (!token || token.includes("你的") || token.length < 10) {
            throw new Error("GITHUB_TOKEN is missing or placeholder in secrets/github.yml.");
        }
        const tokenKind = token.startsWith("github_pat_")
            ? "fine-grained-pat"
            : token.startsWith("ghp_")
              ? "classic-pat"
              : "custom-token";
        console.log(`[mirror] GITHUB_TOKEN detected (${tokenKind}, length=${token.length}).`);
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

    if (stepArg === "check-receive-pack" || stepArg === "all") {
        await checkReceivePackWriteScope(token);
        if (stepArg === "check-receive-pack") {
            return;
        }
    }

    if (stepArg === "clone-bare" || stepArg === "all") {
        cloneCleanBareFromCnb();
        if (stepArg === "clone-bare") {
            return;
        }
    }

    if (stepArg === "push" || stepArg === "all") {
        await pushBareToGitHub(token, modeArg);
    }
}

main().catch((err) => {
    console.error(`[mirror] ERROR: ${err.message}`);
    process.exit(1);
});
