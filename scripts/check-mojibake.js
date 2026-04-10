const fs = require("fs");
const path = require("path");

const ROOT = process.cwd();
const TARGETS = [
    "src",
    "adapter",
    "docs",
    "examples",
    "templates",
    "scripts",
    "tests",
    "README.md"
];
const IGNORE_DIRS = new Set([
    ".git",
    "node_modules",
    "dist",
    "build",
    "library",
    "Library"
]);
const TEXT_EXTENSIONS = new Set([
    ".ts",
    ".tsx",
    ".js",
    ".mjs",
    ".cjs",
    ".json",
    ".md",
    ".html",
    ".css",
    ".d.ts"
]);
const REPLACEMENT_CHAR = String.fromCharCode(0xfffd);
const SELF_FILE = path.join(ROOT, "scripts", "check-mojibake.js");
const IGNORED_PATH_PREFIXES = [
    path.join(ROOT, "docs", "api")
];
const MOJIBAKE_SNIPPETS = [
    "妗嗘灦",
    "璧勬簮",
    "鏃ュ織",
    "鍚嶇О",
    "寮傛",
    "鏄惁",
    "璋冭瘯",
    "鍙傛暟",
    "鍒嗙粍",
    "缁撴潫",
    "杩斿洖",
    "浣滅敤鍩",
    "鍙ユ焺",
    "璁板綍",
    "绛栫暐",
    "鍔犺浇",
    "鐣岄潰",
    "瀹炰綋",
    "妯″潡鎺ュ彛",
    "鍏抽棴",
    "鎵撳紑",
    "瀹炰緥",
    "浜嬩欢",
    "瀵硅薄",
    "褰撳墠",
    "榛樿",
    "缂栧彿",
    "鍒楄〃",
    "绀轰緥",
    "褰撳墠",
    "鍚姩",
    "閰嶇疆",
    "鐑洿",
    "缃戠粶",
    "鏍囧噯鍖",
    "妯℃嫙",
    "鍔犺浇",
    "鎻℃墜",
    "寮圭獥",
    "鍥為€€",
    "棰勭儹",
    "椤圭洰",
    "涓婁笅鏂",
    "鏃堕棿",
    "鍏抽棴",
    "鏈",
    "銆?"
];

function isTextFile(filePath) {
    return TEXT_EXTENSIONS.has(path.extname(filePath));
}

function shouldIgnorePath(filePath) {
    const normalizedPath = path.resolve(filePath);
    if (normalizedPath === path.resolve(SELF_FILE)) {
        return true;
    }

    return IGNORED_PATH_PREFIXES.some((prefix) => normalizedPath.startsWith(path.resolve(prefix)));
}

function collectFiles(entryPath, outFiles) {
    if (!fs.existsSync(entryPath)) {
        return;
    }

    if (shouldIgnorePath(entryPath)) {
        return;
    }

    const stat = fs.statSync(entryPath);
    if (stat.isFile()) {
        if (isTextFile(entryPath)) {
            outFiles.push(entryPath);
        }
        return;
    }

    for (const entry of fs.readdirSync(entryPath, { withFileTypes: true })) {
        if (entry.isDirectory() && IGNORE_DIRS.has(entry.name)) {
            continue;
        }

        collectFiles(path.join(entryPath, entry.name), outFiles);
    }
}

function scanFile(filePath) {
    if (shouldIgnorePath(filePath)) {
        return [];
    }

    const content = fs.readFileSync(filePath, "utf8");
    const lines = content.split(/\r?\n/u);
    const issues = [];

    for (let index = 0; index < lines.length; index++) {
        const line = lines[index];
        const matchedSnippet = MOJIBAKE_SNIPPETS.find((snippet) => line.includes(snippet));
        if (!line.includes(REPLACEMENT_CHAR) && !matchedSnippet) {
            continue;
        }

        issues.push({
            filePath,
            lineNumber: index + 1,
            content: line.trim(),
            reason: matchedSnippet ? `suspicious mojibake snippet: ${matchedSnippet}` : "replacement character"
        });
    }

    return issues;
}

const files = [];
for (const target of TARGETS) {
    collectFiles(path.join(ROOT, target), files);
}

const issues = files.flatMap(scanFile);
if (issues.length > 0) {
    console.error("Detected mojibake. Please fix encoding/content before build:");
    for (const issue of issues) {
        console.error(`- ${path.relative(ROOT, issue.filePath)}:${issue.lineNumber} [${issue.reason}] ${issue.content}`);
    }
    process.exitCode = 1;
} else {
    console.log("Mojibake check passed.");
}
