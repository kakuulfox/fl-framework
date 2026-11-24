const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const repoRoot = path.resolve(__dirname, "..");
const defaultProjectRoot = path.join(repoRoot, "examples", "godot", "godot-start-template");
const editorScanStubMarker = "FL_FRAMEWORK_GODOTJS_EDITOR_SCAN_STUB";

function parseArgs(argv) {
    const args = {
        project: defaultProjectRoot,
        godotBin: process.env.GODOT_BIN || ""
    };

    for (let index = 0; index < argv.length; index += 1) {
        const arg = argv[index];
        if (arg === "--project") {
            args.project = argv[index + 1] || args.project;
            index += 1;
            continue;
        }
        if (arg === "--godot-bin") {
            args.godotBin = argv[index + 1] || args.godotBin;
            index += 1;
            continue;
        }
        if (!arg.startsWith("-") && !args.godotBin && fs.existsSync(arg)) {
            args.godotBin = arg;
        }
    }

    args.project = path.resolve(args.project);
    return args;
}

function hasFile(root, relPath) {
    return fs.existsSync(path.join(root, relPath));
}

function readText(root, relPath) {
    return fs.readFileSync(path.join(root, relPath), "utf8");
}

function run(command, args, cwd) {
    const result = spawnSync(command, args, {
        cwd,
        encoding: "utf8",
        shell: process.platform === "win32"
    });
    if (result.stdout) {
        process.stdout.write(result.stdout);
    }
    if (result.stderr) {
        process.stderr.write(result.stderr);
    }
    if (result.status !== 0) {
        throw new Error(`Command failed: ${command} ${args.join(" ")}`);
    }
}

function walkFiles(dirPath) {
    if (!fs.existsSync(dirPath)) {
        return [];
    }

    const result = [];
    for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
        const fullPath = path.join(dirPath, entry.name);
        if (entry.isDirectory()) {
            result.push(...walkFiles(fullPath));
        } else {
            result.push(fullPath);
        }
    }
    return result;
}

function checkFiles(projectRoot) {
    const failures = [];
    const requiredFiles = [
        "project.godot",
        "package.json",
        "tsconfig.json",
        "tsconfig.godotjs.json",
        "tools/.gdignore",
        "tools/build-godotjs-bundle.cjs",
        "scenes/main.tscn",
        "scripts/app/framework-entry.ts",
        "scripts/app/template-config.ts",
        "scripts/app/services/godot-template-runtime-options.ts",
        "scripts/godotjs/framework_entry_node.ts",
        "scripts/godotjs/godot-runtime-bridge.ts",
        "ui/template-home.tscn",
        "ui/template-profiler-panel.tscn",
        "libs/fl-framework/.gdignore",
        "libs/fl-framework/fl-framework.mjs",
        "libs/fl-framework/fl-framework.d.ts",
        "libs/fl-framework/fl-framework.internal.d.ts"
    ];

    for (const relPath of requiredFiles) {
        if (!hasFile(projectRoot, relPath)) {
            failures.push(`缺少 ${relPath}`);
        }
    }

    if (hasFile(projectRoot, "scripts/build-godotjs-bundle.cjs")) {
        failures.push("Godot 工程目录内不应包含 Node 构建脚本 scripts/build-godotjs-bundle.cjs");
    }

    if (hasFile(projectRoot, "project.godot")) {
        const projectText = readText(projectRoot, "project.godot");
        for (const needle of [
            'run/main_scene="res://scenes/main.tscn"',
            "window/size/viewport_width=1280",
            "window/size/viewport_height=720"
        ]) {
            if (!projectText.includes(needle)) {
                failures.push(`project.godot 缺少 ${needle}`);
            }
        }
    }

    if (hasFile(projectRoot, "scripts/app/framework-entry.ts")) {
        const entryText = readText(projectRoot, "scripts/app/framework-entry.ts");
        for (const needle of [
            "GodotTemplateRuntimeOptionsStore.configure",
            "enableRuntimeDiagnostics",
            "registerRuntimeProfilerDefaultDiagnosticBundleSinks",
            "new GodotFrameworkDriver()"
        ]) {
            if (!entryText.includes(needle)) {
                failures.push(`framework-entry.ts 缺少 ${needle}`);
            }
        }
    }

    if (hasFile(projectRoot, "libs/fl-framework/.gdignore")) {
        const ignoreText = readText(projectRoot, "libs/fl-framework/.gdignore");
        if (ignoreText.trim().length !== 0) {
            failures.push("libs/fl-framework/.gdignore 必须为空文件，避免 Godot 直接加载 fl-framework.mjs / d.ts");
        }
    }

    if (hasFile(projectRoot, "scripts/godotjs/godot-runtime-bridge.ts")) {
        const bridgeText = readText(projectRoot, "scripts/godotjs/godot-runtime-bridge.ts");
        for (const needle of [
            "dispatchGodotRuntimeItemListPress",
            "dispatchGodotRuntimeScroll",
            "setVirtualListByName",
            "GodotRuntimeProfilerHostAdapter"
        ]) {
            if (!bridgeText.includes(needle)) {
                failures.push(`godot-runtime-bridge.ts 缺少 ${needle}`);
            }
        }
    }

    if (failures.length > 0) {
        throw new Error(`Godot commercial readiness failed:\n- ${failures.join("\n- ")}`);
    }
}

function checkGodotJsCache(projectRoot) {
    const scriptsRoot = path.join(projectRoot, ".godot", "GodotJS", "scripts");
    const entryPath = path.join(scriptsRoot, "godotjs", "framework_entry_node.js");
    const failures = [];

    if (!fs.existsSync(entryPath)) {
        failures.push("缺少 GodotJS bundle 入口 .godot/GodotJS/scripts/godotjs/framework_entry_node.js");
    }

    for (const filePath of walkFiles(scriptsRoot)) {
        const isScriptOutput = filePath.endsWith(".js") || filePath.endsWith(".js.map");
        if (!isScriptOutput || path.resolve(filePath) === path.resolve(entryPath)) {
            continue;
        }

        if (filePath.endsWith(".js.map")) {
            failures.push(`GodotJS cache contains source map ${path.relative(projectRoot, filePath)}`);
            continue;
        }

        const text = fs.readFileSync(filePath, "utf8");
        if (!text.includes(editorScanStubMarker)) {
            failures.push(`GodotJS cache contains non-stub intermediate module ${path.relative(projectRoot, filePath)}`);
        }
    }

    if (failures.length > 0) {
        throw new Error(`GodotJS cache readiness failed:\n- ${failures.join("\n- ")}`);
    }
}

function main() {
    const args = parseArgs(process.argv.slice(2));
    checkFiles(args.project);
    run("npm", ["run", "check"], args.project);
    run("npm", ["run", "build:godotjs"], args.project);
    run("npm", [
        "run",
        "check:no-eval",
        "--",
        "dist",
        path.join("examples", "godot", "godot-start-template", "libs", "fl-framework"),
        path.join("examples", "godot", "godot-start-template", ".godot", "GodotJS", "scripts")
    ], repoRoot);
    checkGodotJsCache(args.project);

    if (args.godotBin) {
        run(args.godotBin, ["--path", args.project, "--headless", "--quit-after", "8", "--no-header"], args.project);
    } else {
        console.log("[fl-framework] Skip Godot headless check. Pass --godot-bin or set GODOT_BIN to enable it.");
    }

    console.log("[fl-framework] Godot commercial readiness check passed.");
}

main();
