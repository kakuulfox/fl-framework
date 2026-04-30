const fs = require("fs");
const path = require("path");

const repoRoot = path.resolve(__dirname, "..");
const templateRoot = path.join(repoRoot, "examples", "godot", "godot-start-template");

const excludedNames = new Set([
    ".git",
    ".godot",
    "android",
    "gen",
    "node_modules",
    "typings"
]);

function parseArgs(argv) {
    const result = {
        name: "",
        target: ""
    };

    for (let index = 0; index < argv.length; index += 1) {
        const arg = argv[index];
        if (arg === "--name") {
            result.name = argv[index + 1] || "";
            index += 1;
            continue;
        }
        if (arg === "--target") {
            result.target = argv[index + 1] || "";
            index += 1;
            continue;
        }
        if (!result.name) {
            result.name = arg;
            continue;
        }
        if (!result.target) {
            result.target = arg;
        }
    }

    return result;
}

function printUsage() {
    console.log("Usage:");
    console.log("  node scripts/create-godot-commercial-project.cjs --name my-game --target E:/workspace/my-game");
}

function toPackageName(name) {
    return name
        .trim()
        .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
        .replace(/[^a-zA-Z0-9._-]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .toLowerCase();
}

function ensureCleanTarget(targetRoot) {
    if (!fs.existsSync(targetRoot)) {
        fs.mkdirSync(targetRoot, { recursive: true });
        return;
    }

    const entries = fs.readdirSync(targetRoot).filter(entry => entry !== ".git");
    if (entries.length > 0) {
        throw new Error(`Target directory is not empty: ${targetRoot}`);
    }
}

function shouldCopy(entryName) {
    if (excludedNames.has(entryName)) {
        return false;
    }
    if (entryName.endsWith(".uid")) {
        return false;
    }
    return true;
}

function copyTemplate(sourceRoot, targetRoot) {
    for (const entry of fs.readdirSync(sourceRoot, { withFileTypes: true })) {
        if (!shouldCopy(entry.name)) {
            continue;
        }

        const sourcePath = path.join(sourceRoot, entry.name);
        const targetPath = path.join(targetRoot, entry.name);
        if (entry.isDirectory()) {
            fs.mkdirSync(targetPath, { recursive: true });
            copyTemplate(sourcePath, targetPath);
            continue;
        }

        fs.copyFileSync(sourcePath, targetPath);
    }
}

function updateJsonFile(filePath, updater) {
    if (!fs.existsSync(filePath)) {
        return;
    }

    const json = JSON.parse(fs.readFileSync(filePath, "utf8"));
    updater(json);
    fs.writeFileSync(filePath, `${JSON.stringify(json, null, 2)}\n`, "utf8");
}

function replaceText(filePath, replacer) {
    if (!fs.existsSync(filePath)) {
        return;
    }

    const original = fs.readFileSync(filePath, "utf8");
    const updated = replacer(original);
    fs.writeFileSync(filePath, updated, "utf8");
}

function patchProject(targetRoot, projectName, packageName) {
    replaceText(path.join(targetRoot, "project.godot"), text => text.replace(/config\/name="[^"]+"/, `config/name="${projectName}"`));

    updateJsonFile(path.join(targetRoot, "package.json"), json => {
        json.name = packageName;
        json.description = `${projectName} Godot commercial project based on fl-framework`;
    });

    updateJsonFile(path.join(targetRoot, "package-lock.json"), json => {
        json.name = packageName;
        if (json.packages?.[""]) {
            json.packages[""].name = packageName;
        }
    });

    for (const docName of ["README.zh-CN.md", "STARTUP-FLOW.zh-CN.md"]) {
        replaceText(path.join(targetRoot, docName), text => text
            .replace(/godot-start-template/g, packageName)
            .replace(/Godot Start Template/g, projectName));
    }
}

function writeBootstrapNotes(targetRoot, projectName) {
    const content = [
        `# ${projectName} 商业项目接入清单`,
        "",
        "1. 进入项目目录后执行 `npm install`。",
        "2. 执行 `npm run build:godotjs`，生成 GodotJS 运行时脚本。",
        "3. 用 Godot 4.6.1/GodotJS 打开本目录，运行 `res://scenes/main.tscn`。",
        "4. 保留 `scripts/app/framework-entry.ts` 作为唯一框架入口。",
        "5. 将项目 UI 配置替换到 `scripts/app/template-config.ts` 和 `scripts/app/ui/template-ui-controllers.ts`。",
        "6. release 构建调用 `createGodotStartTemplateEntry().start({ profile: \"release\" })`，默认关闭示例 Guide 和 Profiler HUD。",
        "7. 资源、网络、实体和 Profiler 的项目侧实现优先替换 adapter/bridge，不要绕过框架模块直接散落在 Godot 节点脚本里。",
        ""
    ].join("\n");
    fs.writeFileSync(path.join(targetRoot, "COMMERCIAL-CHECKLIST.zh-CN.md"), content, "utf8");
}
function main() {
    const args = parseArgs(process.argv.slice(2));
    if (!args.name || !args.target) {
        printUsage();
        process.exitCode = 1;
        return;
    }

    if (!fs.existsSync(templateRoot)) {
        throw new Error(`Missing Godot template: ${templateRoot}`);
    }

    const projectName = args.name.trim();
    const packageName = toPackageName(projectName);
    if (!packageName) {
        throw new Error(`Invalid project name: ${args.name}`);
    }

    const targetRoot = path.resolve(args.target);
    ensureCleanTarget(targetRoot);
    copyTemplate(templateRoot, targetRoot);
    patchProject(targetRoot, projectName, packageName);
    writeBootstrapNotes(targetRoot, projectName);

    console.log(`[fl-framework] Godot commercial project created: ${targetRoot}`);
    console.log(`[fl-framework] Project name: ${projectName}`);
    console.log("[fl-framework] Next: cd into the target, then run npm install && npm run build:godotjs");
}

main();

