const fs = require("fs");
const path = require("path");

const rootDir = path.resolve(__dirname, "..");
const adapterDir = path.join(rootDir, "adapter");
const targetIndexFiles = [
    path.join(adapterDir, "cocos", "index.ts"),
    path.join(adapterDir, "unity", "index.ts"),
    path.join(adapterDir, "godot", "index.ts"),
    path.join(adapterDir, "minigame", "index.ts")
];

function collectMissingExports(indexFilePath) {
    if (!fs.existsSync(indexFilePath)) {
        return [{ indexFilePath, importPath: "<index-file-missing>" }];
    }

    const content = fs.readFileSync(indexFilePath, "utf8");
    const exportMatches = content.matchAll(/export\s+\*\s+from\s+["'](.+?)["'];?/g);
    const missing = [];

    for (const match of exportMatches) {
        const importPath = match[1];
        const resolveBasePath = path.resolve(path.dirname(indexFilePath), importPath);
        const candidatePaths = [
            resolveBasePath,
            `${resolveBasePath}.ts`,
            `${resolveBasePath}.tsx`,
            path.join(resolveBasePath, "index.ts"),
            path.join(resolveBasePath, "index.tsx")
        ];

        const exists = candidatePaths.some(candidate => fs.existsSync(candidate));
        if (!exists) {
            missing.push({ indexFilePath, importPath });
        }
    }

    return missing;
}

function main() {
    const missingExports = [];
    for (const indexFilePath of targetIndexFiles) {
        missingExports.push(...collectMissingExports(indexFilePath));
    }

    if (missingExports.length === 0) {
        console.log("Adapter export check passed.");
        return;
    }

    for (const item of missingExports) {
        const relativeIndexPath = path.relative(rootDir, item.indexFilePath).replace(/\\/g, "/");
        console.error(`${relativeIndexPath} exports missing target: "${item.importPath}"`);
    }

    process.exitCode = 1;
}

main();
