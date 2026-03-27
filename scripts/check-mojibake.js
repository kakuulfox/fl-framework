const fs = require("fs");
const path = require("path");

const ROOT = process.cwd();
const TARGETS = [
    "src",
    "adapter",
    "docs",
    "templates",
    "scripts",
    "tests",
    "README.md"
];
const IGNORE_DIRS = new Set([
    ".git",
    "node_modules",
    "dist",
    "build"
]);
const LEGACY_IGNORE_FILES = new Set([
    path.normalize("src/ui/ui-module.ts"),
    path.normalize("src/entity/entity-module.ts")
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

function isTextFile(filePath) {
    return TEXT_EXTENSIONS.has(path.extname(filePath));
}

function collectFiles(entryPath, outFiles) {
    if (!fs.existsSync(entryPath)) {
        return;
    }

    const stat = fs.statSync(entryPath);
    if (stat.isFile()) {
        if (isTextFile(entryPath)) {
            const relativePath = path.normalize(path.relative(ROOT, entryPath));
            if (!LEGACY_IGNORE_FILES.has(relativePath)) {
                outFiles.push(entryPath);
            }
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
    const content = fs.readFileSync(filePath, "utf8");
    const lines = content.split(/\r?\n/u);
    const issues = [];

    for (let index = 0; index < lines.length; index++) {
        const line = lines[index];
        if (!line.includes(REPLACEMENT_CHAR)) {
            continue;
        }

        issues.push({
            filePath,
            lineNumber: index + 1,
            content: line.trim()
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
    console.error("Detected replacement-character mojibake. Please fix encoding/content before build:");
    for (const issue of issues) {
        console.error(`- ${path.relative(ROOT, issue.filePath)}:${issue.lineNumber} ${issue.content}`);
    }
    process.exitCode = 1;
} else {
    console.log("Mojibake check passed.");
}
