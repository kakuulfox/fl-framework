const fs = require("fs");
const path = require("path");

const repoRoot = path.resolve(__dirname, "..");
const DEFAULT_SCAN_TARGETS = [
    path.join(repoRoot, "dist"),
    path.join(repoRoot, "examples", "cocos", "cocos-start-template", "libs", "fl-framework"),
    path.join(repoRoot, "examples", "godot", "godot-start-template", "libs", "fl-framework")
];
const EVAL_CALL_PATTERN = /\beval\s*\(/g;

function collectFiles(targetPath, outFiles) {
    if (!fs.existsSync(targetPath)) {
        return;
    }

    const stat = fs.statSync(targetPath);
    if (stat.isFile()) {
        if (targetPath.endsWith(".mjs") || targetPath.endsWith(".js")) {
            outFiles.push(targetPath);
        }
        return;
    }

    if (!stat.isDirectory()) {
        return;
    }

    for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
        collectFiles(path.join(targetPath, entry.name), outFiles);
    }
}

function formatRelative(filePath) {
    return path.relative(repoRoot, filePath).replace(/\\/g, "/");
}

function findEvalCalls(filePath) {
    const text = fs.readFileSync(filePath, "utf8");
    const failures = [];
    for (const match of text.matchAll(EVAL_CALL_PATTERN)) {
        const index = match.index ?? 0;
        const prefix = text.slice(0, index);
        const line = prefix.split(/\r?\n/).length;
        const lineStart = Math.max(text.lastIndexOf("\n", index - 1) + 1, 0);
        const lineEnd = text.indexOf("\n", index);
        const snippet = text.slice(lineStart, lineEnd < 0 ? text.length : lineEnd).trim();
        failures.push({
            file: formatRelative(filePath),
            line,
            snippet
        });
    }
    return failures;
}

function main() {
    const args = process.argv.slice(2);
    const targets = args.length > 0
        ? args.map((arg) => path.resolve(process.cwd(), arg))
        : DEFAULT_SCAN_TARGETS;
    const files = [];
    for (const target of targets) {
        collectFiles(target, files);
    }

    const failures = files.flatMap(findEvalCalls);
    if (failures.length > 0) {
        console.error("[fl-framework] No-eval artifact check failed:");
        for (const failure of failures) {
            console.error(`- ${failure.file}:${failure.line} ${failure.snippet}`);
        }
        process.exit(1);
    }

    console.log(`[fl-framework] No-eval artifact check passed. Scanned ${files.length} file(s).`);
}

main();
