const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const puerProjectRoot = path.resolve(__dirname, "..");
const resourcesRoot = path.join(__dirname, "../../Assets/Samples/TSBehaviour/Resources");
const localLibsFrameworkRoot = path.join(puerProjectRoot, "libs", "fl-framework");
const BUNDLE_BASE_NAMES = ["fl-framework", "mvvm", "protobuf", "profiler", "hot-update", "minigame", "datatable", "full"];

/**
 * 获取 Unity 示例的 Resources 根目录。
 * @returns {string} Resources 目录绝对路径。
 */
function getResourcesRoot() {
    return resourcesRoot;
}

/**
 * 生成稳定 Unity DefaultImporter `.meta` 文件（若已存在则保留原 GUID）。
 * @param {string} assetFilePath 资源文件绝对路径。
 */
function ensureUnityDefaultMeta(assetFilePath) {
    const metaPath = `${assetFilePath}.meta`;
    if (fs.existsSync(metaPath)) {
        return;
    }

    const relativeSeed = path.relative(path.resolve(puerProjectRoot, ".."), assetFilePath).replace(/\\/g, "/");
    const guid = crypto.createHash("md5").update(`fl-framework-unity:${relativeSeed}`).digest("hex");
    const metaContent = [
        "fileFormatVersion: 2",
        `guid: ${guid}`,
        "DefaultImporter:",
        "  externalObjects: {}",
        "  userData: ",
        "  assetBundleName: ",
        "  assetBundleVariant: ",
        ""
    ].join("\n");
    fs.writeFileSync(metaPath, metaContent, "utf8");
}

/**
 * 写入示例工程本地 `libs/fl-framework/package.json` 描述清单。
 * @param {string} version 框架版本号。
 */
function writeLocalFrameworkPackageJson(version) {
    const manifest = {
        name: "fl-framework",
        version,
        description: "Engine-agnostic TypeScript game framework core (Unity profile)",
        type: "module",
        sideEffects: ["./full.mjs", "./full.min.mjs"],
        main: "./fl-framework.mjs",
        module: "./fl-framework.mjs",
        types: "./fl-framework.d.ts",
        exports: {
            ".": {
                types: "./fl-framework.d.ts",
                import: "./fl-framework.mjs",
                default: "./fl-framework.mjs"
            },
            "./mvvm": {
                types: "./mvvm.d.ts",
                import: "./mvvm.mjs",
                default: "./mvvm.mjs"
            },
            "./protobuf": {
                types: "./protobuf.d.ts",
                import: "./protobuf.mjs",
                default: "./protobuf.mjs"
            },
            "./profiler": {
                types: "./profiler.d.ts",
                import: "./profiler.mjs",
                default: "./profiler.mjs"
            },
            "./hot-update": {
                types: "./hot-update.d.ts",
                import: "./hot-update.mjs",
                default: "./hot-update.mjs"
            },
            "./minigame": {
                types: "./minigame.d.ts",
                import: "./minigame.mjs",
                default: "./minigame.mjs"
            },
            "./datatable": {
                types: "./datatable.d.ts",
                import: "./datatable.mjs",
                default: "./datatable.mjs"
            },
            "./full": {
                types: "./full.d.ts",
                import: "./full.mjs",
                default: "./full.mjs"
            }
        }
    };
    fs.writeFileSync(
        path.join(localLibsFrameworkRoot, "package.json"),
        `${JSON.stringify(manifest, null, 2)}\n`,
        "utf8"
    );
}

/**
 * 同步 Unity profile 的 `fl-framework` 全量产物与按需子包到 `Puer-Project/libs/fl-framework` 及 `Resources/vendor`。
 * 自动注入 `TextEncoder` / `TextDecoder` 兼容层，使 PuerTS `DefaultLoader` 开箱可运行。
 */
function syncUnityFrameworkVendor() {
    const repositoryRoot = path.resolve(__dirname, "../../../../..");
    const unityProfileDir = path.join(repositoryRoot, "dist/profiles/unity");
    const rootPackageJsonPath = path.join(repositoryRoot, "package.json");
    const sourceRoot = fs.existsSync(path.join(unityProfileDir, "fl-framework.mjs"))
        ? unityProfileDir
        : localLibsFrameworkRoot;

    if (!fs.existsSync(path.join(sourceRoot, "fl-framework.mjs"))) {
        throw new Error(`Missing Unity profile runtime in ${unityProfileDir} (run "npm run build-script:unity" or "npm run build-script:release" first).`);
    }

    ensureDirectory(localLibsFrameworkRoot);
    if (sourceRoot !== localLibsFrameworkRoot) {
        for (const baseName of BUNDLE_BASE_NAMES) {
            for (const ext of ["mjs", "min.mjs", "d.ts"]) {
                const fileName = `${baseName}.${ext}`;
                fs.copyFileSync(path.join(sourceRoot, fileName), path.join(localLibsFrameworkRoot, fileName));
            }
        }
        fs.copyFileSync(
            path.join(sourceRoot, "fl-framework.internal.d.ts"),
            path.join(localLibsFrameworkRoot, "fl-framework.internal.d.ts")
        );
        let version = "1.4.0";
        if (fs.existsSync(rootPackageJsonPath)) {
            try {
                version = JSON.parse(fs.readFileSync(rootPackageJsonPath, "utf8")).version || version;
            } catch {
                // Keep fallback version.
            }
        }
        writeLocalFrameworkPackageJson(version);
    }

    const vendorDirectory = path.join(resourcesRoot, "vendor");
    ensureDirectory(vendorDirectory);

    const shimPath = path.join(vendorDirectory, "text-encoding-shim.mjs");
    fs.writeFileSync(shimPath, createTextEncodingShim(), "utf8");
    ensureUnityDefaultMeta(shimPath);

    const protobufStubPath = path.join(vendorDirectory, "protobufjs.mjs");
    fs.writeFileSync(protobufStubPath, "const protobufjs = {};\nexport default protobufjs;\n", "utf8");
    ensureUnityDefaultMeta(protobufStubPath);

    for (const baseName of BUNDLE_BASE_NAMES) {
        const rawSource = fs.readFileSync(path.join(localLibsFrameworkRoot, `${baseName}.mjs`), "utf8");
        const normalized = rawSource.startsWith("import './text-encoding-shim';")
            ? rawSource
            : `import './text-encoding-shim';\n${rawSource}`;
        const targetMjsPath = path.join(vendorDirectory, `${baseName}.mjs`);
        fs.writeFileSync(targetMjsPath, normalized, "utf8");
        ensureUnityDefaultMeta(targetMjsPath);
    }
}

/**
 * 确保目标目录存在。
 * @param {string} targetDirectory 目标目录。
 */
function ensureDirectory(targetDirectory) {
    fs.mkdirSync(targetDirectory, { recursive: true });
}

/**
 * 生成最小 TextEncoder / TextDecoder 兼容层。
 * 当前示例运行在 `puerts` 环境下，默认没有浏览器/Node 的 Encoding API。
 * @returns {string} shim 模块源码。
 */
function createTextEncodingShim() {
    return `const globalScope = globalThis;

function toUint8Array(input) {
    if (input instanceof Uint8Array) {
        return input;
    }

    if (input instanceof ArrayBuffer) {
        return new Uint8Array(input);
    }

    if (ArrayBuffer.isView(input)) {
        return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    }

    return new Uint8Array(0);
}

function encodeUtf8(text) {
    const output = [];

    for (let i = 0; i < text.length; i++) {
        let codePoint = text.charCodeAt(i);

        if (codePoint >= 0xd800 && codePoint <= 0xdbff && i + 1 < text.length) {
            const next = text.charCodeAt(i + 1);
            if (next >= 0xdc00 && next <= 0xdfff) {
                codePoint = ((codePoint - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
                i++;
            }
        }

        if (codePoint <= 0x7f) {
            output.push(codePoint);
            continue;
        }

        if (codePoint <= 0x7ff) {
            output.push(0xc0 | (codePoint >> 6));
            output.push(0x80 | (codePoint & 0x3f));
            continue;
        }

        if (codePoint <= 0xffff) {
            output.push(0xe0 | (codePoint >> 12));
            output.push(0x80 | ((codePoint >> 6) & 0x3f));
            output.push(0x80 | (codePoint & 0x3f));
            continue;
        }

        output.push(0xf0 | (codePoint >> 18));
        output.push(0x80 | ((codePoint >> 12) & 0x3f));
        output.push(0x80 | ((codePoint >> 6) & 0x3f));
        output.push(0x80 | (codePoint & 0x3f));
    }

    return new Uint8Array(output);
}

function decodeUtf8(bytes) {
    let result = "";

    for (let i = 0; i < bytes.length; i++) {
        const byte1 = bytes[i];

        if (byte1 < 0x80) {
            result += String.fromCharCode(byte1);
            continue;
        }

        if ((byte1 & 0xe0) === 0xc0) {
            const byte2 = bytes[++i] ?? 0;
            result += String.fromCharCode(((byte1 & 0x1f) << 6) | (byte2 & 0x3f));
            continue;
        }

        if ((byte1 & 0xf0) === 0xe0) {
            const byte2 = bytes[++i] ?? 0;
            const byte3 = bytes[++i] ?? 0;
            result += String.fromCharCode(
                ((byte1 & 0x0f) << 12) |
                ((byte2 & 0x3f) << 6) |
                (byte3 & 0x3f)
            );
            continue;
        }

        const byte2 = bytes[++i] ?? 0;
        const byte3 = bytes[++i] ?? 0;
        const byte4 = bytes[++i] ?? 0;
        const codePoint =
            ((byte1 & 0x07) << 18) |
            ((byte2 & 0x3f) << 12) |
            ((byte3 & 0x3f) << 6) |
            (byte4 & 0x3f);
        const normalized = codePoint - 0x10000;
        result += String.fromCharCode(
            0xd800 + (normalized >> 10),
            0xdc00 + (normalized & 0x3ff)
        );
    }

    return result;
}

if (typeof globalScope.TextEncoder === "undefined") {
    globalScope.TextEncoder = class TextEncoder {
        encoding = "utf-8";

        encode(input = "") {
            return encodeUtf8(String(input));
        }
    };
}

if (typeof globalScope.TextDecoder === "undefined") {
    globalScope.TextDecoder = class TextDecoder {
        encoding = "utf-8";

        decode(input = new Uint8Array(0)) {
            return decodeUtf8(toUint8Array(input));
        }
    };
}
`;
}

module.exports = {
    BUNDLE_BASE_NAMES,
    ensureDirectory,
    getResourcesRoot,
    syncUnityFrameworkVendor
};
