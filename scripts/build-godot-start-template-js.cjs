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
const godotJsOutputRoot = path.join(projectRoot, ".godot", "GodotJS");
const scriptsRoot = path.join(godotJsOutputRoot, "scripts");
const entryPath = path.join(scriptsRoot, "godotjs", "framework_entry_node.js");
const bundlePath = path.join(scriptsRoot, "godotjs", "framework_entry_node.bundle.js");
const editorScanStubMarker = "FL_FRAMEWORK_GODOTJS_EDITOR_SCAN_STUB";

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
                if (input == null) {
                    return "";
                }
                const bytes = input instanceof Uint8Array
                    ? input
                    : ArrayBuffer.isView(input)
                        ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
                        : input instanceof ArrayBuffer
                            ? new Uint8Array(input)
                            : new Uint8Array(input);
                const chunks = [];
                const codeUnits = [];
                for (let index = 0; index < bytes.length;) {
                    const first = bytes[index++];
                    if (first < 0x80) {
                        codeUnits.push(first);
                    } else if ((first & 0xe0) === 0xc0) {
                        const second = bytes[index++] ?? 0;
                        const cp = ((first & 0x1f) << 6) | (second & 0x3f);
                        codeUnits.push((second & 0xc0) === 0x80 && cp >= 0x80 ? cp : 0xfffd);
                    } else if ((first & 0xf0) === 0xe0) {
                        const second = bytes[index++] ?? 0;
                        const third = bytes[index++] ?? 0;
                        const cp = ((first & 0x0f) << 12) | ((second & 0x3f) << 6) | (third & 0x3f);
                        codeUnits.push(
                            (second & 0xc0) === 0x80 && (third & 0xc0) === 0x80 && cp >= 0x800 && (cp < 0xd800 || cp > 0xdfff)
                                ? cp
                                : 0xfffd
                        );
                    } else {
                        const second = bytes[index++] ?? 0;
                        const third = bytes[index++] ?? 0;
                        const fourth = bytes[index++] ?? 0;
                        const codePoint = ((first & 0x07) << 18) | ((second & 0x3f) << 12) | ((third & 0x3f) << 6) | (fourth & 0x3f);
                        if (
                            (first & 0xf8) === 0xf0
                            && (second & 0xc0) === 0x80
                            && (third & 0xc0) === 0x80
                            && (fourth & 0xc0) === 0x80
                            && codePoint >= 0x10000
                            && codePoint <= 0x10ffff
                        ) {
                            const offset = codePoint - 0x10000;
                            codeUnits.push(0xd800 + (offset >> 10), 0xdc00 + (offset & 0x3ff));
                        } else {
                            codeUnits.push(0xfffd);
                        }
                    }
                    if (codeUnits.length >= 4096) {
                        chunks.push(String.fromCharCode.apply(null, codeUnits));
                        codeUnits.length = 0;
                    }
                }
                if (codeUnits.length > 0) {
                    chunks.push(String.fromCharCode.apply(null, codeUnits));
                }
                return chunks.join("");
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

function removePathIfExists(targetPath) {
    if (fs.existsSync(targetPath)) {
        fs.rmSync(targetPath, { recursive: true, force: true });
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

function collectGodotJsSourceFiles() {
    const roots = [
        path.join(projectRoot, "scripts", "app"),
        path.join(projectRoot, "scripts", "godotjs")
    ];
    return roots.flatMap((root) => walkFiles(root))
        .filter((filePath) => filePath.endsWith(".ts") && !filePath.endsWith(".d.ts"));
}

function compiledJsPathForSource(sourcePath) {
    const relativePath = path.relative(projectRoot, sourcePath);
    return path.join(godotJsOutputRoot, relativePath).replace(/\.ts$/i, ".js");
}

function writeGodotJsEditorScanStub(filePath, sourcePath) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const sourceResourcePath = `res://${path.relative(projectRoot, sourcePath).replace(/\\/g, "/")}`;
    writeUtf8NoBom(filePath, [
        '"use strict";',
        `// ${editorScanStubMarker}`,
        `// Source ${sourceResourcePath} is bundled into res://.godot/GodotJS/scripts/godotjs/framework_entry_node.js.`,
        'Object.defineProperty(exports, "__esModule", { value: true });',
        "module.exports = {};",
        ""
    ].join("\n"));
}

function cleanIntermediateGodotJsModules() {
    const entryFullPath = path.resolve(entryPath);
    const sourceFiles = collectGodotJsSourceFiles();
    const allowedJsOutputs = new Set([entryFullPath]);
    const stubOutputs = [];

    for (const sourcePath of sourceFiles) {
        const outputPath = compiledJsPathForSource(sourcePath);
        const normalizedOutput = path.resolve(outputPath);
        if (normalizedOutput === entryFullPath) {
            continue;
        }

        allowedJsOutputs.add(normalizedOutput);
        stubOutputs.push({
            outputPath,
            sourcePath
        });
    }

    for (const filePath of walkFiles(scriptsRoot)) {
        const normalized = path.resolve(filePath);
        if (filePath.endsWith(".js.map")) {
            removePathIfExists(filePath);
            continue;
        }

        if (filePath.endsWith(".js") && !allowedJsOutputs.has(normalized)) {
            removePathIfExists(filePath);
        }
    }

    for (const stub of stubOutputs) {
        writeGodotJsEditorScanStub(stub.outputPath, stub.sourcePath);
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
    cleanIntermediateGodotJsModules();
    console.log(`[fl-framework] GodotJS bundle ready: ${path.relative(projectRoot, entryPath)}; editor scan stubs generated for GodotJS CommonJS loader.`);
}

main().catch((error) => {
    console.error("[fl-framework] GodotJS bundle failed:");
    console.error(error);
    process.exitCode = 1;
});
