const fs = require("fs");
const path = require("path");
const { ensureDirectory, getResourcesRoot, syncUnityFrameworkVendor } = require("./framework-vendor");

const resourcesRoot = getResourcesRoot();
const outputRoot = path.join(__dirname, "../output");

if (globalThis.CS == null) {
    globalThis.CS = {
        UnityEditor: {
            EditorUtility: {
                DisplayProgressBar() {},
                ClearProgressBar() {}
            }
        }
    };
}

syncUnityFrameworkVendor();
require("./@puer/tsc").compileTS(path.join(__dirname, "../tsconfig.json"));

syncCompiledOutput();
fs.rmSync(outputRoot, { recursive: true, force: true });

/**
 * 同步 TypeScript 编译产物到 Unity Resources 目录。
 * 会保留相对目录结构，并把 `.js` 改写为 `.mjs`。
 */
function syncCompiledOutput() {
    if (!fs.existsSync(outputRoot)) {
        return;
    }

    walkDirectory(outputRoot, (sourceFile) => {
        const relativePath = path.relative(outputRoot, sourceFile);
        const targetRelativePath = relativePath.replace(/\.js$/i, ".mjs");
        const targetFile = path.join(resourcesRoot, targetRelativePath);

        ensureDirectory(path.dirname(targetFile));
        fs.copyFileSync(sourceFile, targetFile);
    });
}

/**
 * 递归遍历目录下的所有文件。
 * @param {string} currentDirectory 当前目录。
 * @param {(filePath: string) => void} visitor 文件访问回调。
 */
function walkDirectory(currentDirectory, visitor) {
    for (const entry of fs.readdirSync(currentDirectory, { withFileTypes: true })) {
        const absolutePath = path.join(currentDirectory, entry.name);

        if (entry.isDirectory()) {
            walkDirectory(absolutePath, visitor);
            continue;
        }

        visitor(absolutePath);
    }
}
