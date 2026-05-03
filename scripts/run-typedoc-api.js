const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const rootDir = path.resolve(__dirname, "..");
const docsApiDir = path.join(rootDir, "docs", "api");
const typedocBin = path.join(rootDir, "node_modules", "typedoc", "bin", "typedoc");

function captureRootMarkdownFiles() {
    if (!fs.existsSync(docsApiDir)) {
        return [];
    }

    return fs.readdirSync(docsApiDir, { withFileTypes: true })
        .filter(entry => entry.isFile() && entry.name.endsWith(".md"))
        .map(entry => {
            const filePath = path.join(docsApiDir, entry.name);
            return {
                content: fs.readFileSync(filePath),
                filePath
            };
        });
}

function restoreRootMarkdownFiles(snapshots) {
    fs.mkdirSync(docsApiDir, { recursive: true });
    for (const snapshot of snapshots) {
        fs.writeFileSync(snapshot.filePath, snapshot.content);
    }
}

const snapshots = captureRootMarkdownFiles();
const args = [typedocBin, "--options", "typedoc.json", ...process.argv.slice(2)];
const child = spawn(process.execPath, args, {
    cwd: rootDir,
    shell: false,
    stdio: "inherit"
});

child.on("exit", code => {
    restoreRootMarkdownFiles(snapshots);
    process.exitCode = code ?? 1;
});

child.on("error", error => {
    restoreRootMarkdownFiles(snapshots);
    console.error(error);
    process.exitCode = 1;
});
