const fs = require("fs");
const path = require("path");

const repoRoot = path.resolve(__dirname, "..");
const DEFAULT_SCAN_TARGETS = [
    path.join(repoRoot, "dist"),
    path.join(repoRoot, "examples", "cocos", "cocos-start-template", "libs", "fl-framework"),
    path.join(repoRoot, "examples", "godot", "godot-start-template", "libs", "fl-framework"),
    path.join(repoRoot, "examples", "unity", "puerts-start-template", "Puer-Project", "libs", "fl-framework"),
    path.join(repoRoot, "examples", "unity", "puerts-start-template", "Assets", "Samples", "TSBehaviour", "Resources", "vendor")
];
const DYNAMIC_CODEGEN_PATTERNS = [
    { label: "eval()", regex: /\beval\s*\(/g },
    { label: "new Function()", regex: /\bnew\s+Function\s*\(/g },
    { label: "Function()", regex: /(?:^|[^\w$.])Function\s*\(/g },
    { label: "Function.apply/call()", regex: /\bFunction\.(?:apply|call)\s*\(/g }
];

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

function stripCommentsAndStrings(code) {
    // Replace comments & string literals with same-length spaces/newlines so line numbers stay accurate
    // and string descriptions do not trigger false positives.
    return code.replace(
        /\/\*[\s\S]*?\*\/|\/\/[^\r\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/g,
        (segment) => segment.replace(/[^\r\n]/g, " ")
    );
}

function findDynamicCodegenCalls(filePath) {
    const rawText = fs.readFileSync(filePath, "utf8");
    const sanitized = stripCommentsAndStrings(rawText);
    const failures = [];

    for (const { label, regex } of DYNAMIC_CODEGEN_PATTERNS) {
        regex.lastIndex = 0;
        for (const match of sanitized.matchAll(regex)) {
            const index = match.index ?? 0;
            const prefix = rawText.slice(0, index);
            const line = prefix.split(/\r?\n/).length;
            const lineStart = Math.max(rawText.lastIndexOf("\n", index - 1) + 1, 0);
            const lineEnd = rawText.indexOf("\n", index);
            const snippet = rawText.slice(lineStart, lineEnd < 0 ? rawText.length : lineEnd).trim().slice(0, 160);
            failures.push({
                file: formatRelative(filePath),
                line,
                label,
                snippet
            });
        }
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

    const failures = files.flatMap(findDynamicCodegenCalls);
    if (failures.length > 0) {
        console.error("[fl-framework] Dynamic codegen (eval / Function) artifact check failed:");
        for (const failure of failures) {
            console.error(`- [${failure.label}] ${failure.file}:${failure.line} ${failure.snippet}`);
        }
        process.exit(1);
    }

    console.log(`[fl-framework] No-eval / no-Function artifact check passed. Scanned ${files.length} file(s).`);
}

main();
