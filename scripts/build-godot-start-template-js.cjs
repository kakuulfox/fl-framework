const fs = require("fs");
const { createRequire } = require("module");
const path = require("path");

const repoRoot = path.resolve(__dirname, "..");
const projectRoot = process.env.GODOT_START_TEMPLATE_ROOT
    ? path.resolve(process.env.GODOT_START_TEMPLATE_ROOT)
    : path.join(repoRoot, "examples", "godot", "godot-start-template");
const projectRequire = createRequire(path.join(projectRoot, "package.json"));
const { rollup } = projectRequire("rollup");
const { nodeResolve } = projectRequire("@rollup/plugin-node-resolve");
const scriptsRoot = path.join(projectRoot, ".godot", "GodotJS", "scripts");
const entryPath = path.join(projectRoot, ".godot", "GodotJS", "scripts", "godotjs", "framework_entry_node.js");
const bundlePath = path.join(projectRoot, ".godot", "GodotJS", "scripts", "godotjs", "framework_entry_node.bundle.js");

const runtimeBanner = `
(function () {
    if (typeof globalThis.TextEncoder === "undefined") {
        globalThis.TextEncoder = class TextEncoder {
            encode(input) {
                const text = String(input ?? "");
                const bytes = [];
                for (let index = 0; index < text.length; index += 1) {
                    let codePoint = text.charCodeAt(index);
                    if (codePoint >= 0xd800 && codePoint <= 0xdbff && index + 1 < text.length) {
                        const trail = text.charCodeAt(index + 1);
                        if (trail >= 0xdc00 && trail <= 0xdfff) {
                            index += 1;
                            codePoint = 0x10000 + ((codePoint - 0xd800) << 10) + (trail - 0xdc00);
                        }
                    }
                    if (codePoint <= 0x7f) {
                        bytes.push(codePoint);
                    } else if (codePoint <= 0x7ff) {
                        bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
                    } else if (codePoint <= 0xffff) {
                        bytes.push(0xe0 | (codePoint >> 12), 0x80 | ((codePoint >> 6) & 0x3f), 0x80 | (codePoint & 0x3f));
                    } else {
                        bytes.push(0xf0 | (codePoint >> 18), 0x80 | ((codePoint >> 12) & 0x3f), 0x80 | ((codePoint >> 6) & 0x3f), 0x80 | (codePoint & 0x3f));
                    }
                }
                return new Uint8Array(bytes);
            }
        };
    }
    if (typeof globalThis.TextDecoder === "undefined") {
        globalThis.TextDecoder = class TextDecoder {
            decode(input) {
                const bytes = input instanceof Uint8Array ? input : new Uint8Array(input ?? []);
                let output = "";
                for (let index = 0; index < bytes.length;) {
                    const first = bytes[index++];
                    if (first < 0x80) {
                        output += String.fromCharCode(first);
                    } else if ((first & 0xe0) === 0xc0) {
                        const second = bytes[index++] ?? 0x80;
                        output += String.fromCharCode(((first & 0x1f) << 6) | (second & 0x3f));
                    } else if ((first & 0xf0) === 0xe0) {
                        const second = bytes[index++] ?? 0x80;
                        const third = bytes[index++] ?? 0x80;
                        output += String.fromCharCode(((first & 0x0f) << 12) | ((second & 0x3f) << 6) | (third & 0x3f));
                    } else {
                        const second = bytes[index++] ?? 0x80;
                        const third = bytes[index++] ?? 0x80;
                        const fourth = bytes[index++] ?? 0x80;
                        const codePoint = ((first & 0x07) << 18) | ((second & 0x3f) << 12) | ((third & 0x3f) << 6) | (fourth & 0x3f);
                        output += String.fromCodePoint(codePoint);
                    }
                }
                return output;
            }
        };
    }
})();
var TextEncoder = globalThis.TextEncoder;
var TextDecoder = globalThis.TextDecoder;
`;

function writeUtf8NoBom(filePath, content) {
    fs.writeFileSync(filePath, Buffer.from(content, "utf8"));
}

function patchOptionalNodeRequires(filePath) {
    const original = fs.readFileSync(filePath, "utf8");
    const patched = original.replace(
        'var mod = eval("quire".replace(/^/,"re"))(moduleName); // eslint-disable-line no-eval',
        "var mod = null;"
    );
    writeUtf8NoBom(filePath, patched);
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

function removeEmptyDirs(dirPath) {
    if (!fs.existsSync(dirPath) || dirPath === scriptsRoot) {
        return;
    }

    for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
        if (entry.isDirectory()) {
            removeEmptyDirs(path.join(dirPath, entry.name));
        }
    }

    if (dirPath !== path.dirname(entryPath) && fs.readdirSync(dirPath).length === 0) {
        fs.rmSync(dirPath, { recursive: true, force: true });
    }
}

function pruneIntermediateScriptOutputs() {
    const keepEntry = path.resolve(entryPath);
    for (const filePath of walkFiles(scriptsRoot)) {
        const normalized = path.resolve(filePath);
        if (normalized === keepEntry) {
            continue;
        }
        if (normalized.endsWith(".js") || normalized.endsWith(".js.map")) {
            fs.rmSync(normalized, { force: true });
        }
    }

    for (const entry of fs.readdirSync(scriptsRoot, { withFileTypes: true })) {
        if (entry.isDirectory()) {
            removeEmptyDirs(path.join(scriptsRoot, entry.name));
        }
    }
}

async function main() {
    if (!fs.existsSync(entryPath)) {
        throw new Error(`Missing GodotJS compiled entry: ${entryPath}`);
    }

    const bundle = await rollup({
        input: entryPath,
        external: ["godot"],
        plugins: [
            nodeResolve({
                browser: false,
                preferBuiltins: false,
                extensions: [".mjs", ".js", ".json"]
            })
        ],
        onwarn(warning, warn) {
            if (warning.code === "CIRCULAR_DEPENDENCY") {
                return;
            }
            warn(warning);
        }
    });

    try {
        await bundle.write({
            file: bundlePath,
            format: "cjs",
            exports: "named",
            banner: runtimeBanner,
            sourcemap: false
        });
    } finally {
        await bundle.close();
    }

    fs.copyFileSync(bundlePath, entryPath);
    fs.unlinkSync(bundlePath);
    patchOptionalNodeRequires(entryPath);
    pruneIntermediateScriptOutputs();
    console.log(`[fl-framework] GodotJS bundle ready: ${path.relative(projectRoot, entryPath)}; intermediate ES modules pruned.`);
}

main().catch((error) => {
    console.error("[fl-framework] GodotJS bundle failed:");
    console.error(error);
    process.exitCode = 1;
});
