const fs = require("fs");
const path = require("path");

const rootDir = path.resolve(__dirname, "..");
const packageJsonPath = path.join(rootDir, "package.json");
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, "utf8"));
const releaseProfiles = ["core", "unity", "godot", "all", "cocos"];
const subpathNames = ["mvvm", "protobuf", "profiler", "hot-update", "minigame", "datatable", "full"];
const requireDist = process.argv.includes("--require-dist");
const failures = [];

function fail(message) {
    failures.push(message);
}

function hasFileEntry(entry) {
    return Array.isArray(packageJson.files) && packageJson.files.includes(entry);
}

function readExport(pathKey) {
    return packageJson.exports?.[pathKey];
}

function requireFile(relativeFilePath) {
    const absoluteFilePath = path.join(rootDir, relativeFilePath);
    if (!fs.existsSync(absoluteFilePath)) {
        fail(`missing release artifact ${relativeFilePath}`);
        return null;
    }

    const stat = fs.statSync(absoluteFilePath);
    if (!stat.isFile() || stat.size <= 0) {
        fail(`empty release artifact ${relativeFilePath}`);
        return null;
    }

    return stat;
}

function checkExportEntry(exportKey, expectedRuntime, expectedTypes) {
    const exportConfig = readExport(exportKey);
    if (!exportConfig) {
        fail(`package.json exports missing ${exportKey}`);
        return;
    }
    if (exportConfig.types !== expectedTypes) {
        fail(`${exportKey} types must be ${expectedTypes}`);
    }
    if (exportConfig.import !== expectedRuntime) {
        fail(`${exportKey} import must be ${expectedRuntime}`);
    }
    if (exportConfig.default !== expectedRuntime) {
        fail(`${exportKey} default must be ${expectedRuntime}`);
    }
}

function checkPackageMetadata() {
    if (!hasFileEntry("dist/profiles/**")) {
        fail('package.json files must include "dist/profiles/**"');
    }
    if (!hasFileEntry("dist/fl-framework.internal.d.ts")) {
        fail('package.json files must include "dist/fl-framework.internal.d.ts"');
    }

    const manifestExport = readExport("./profiles/manifest.json");
    if (manifestExport?.default !== "./dist/profiles/manifest.json") {
        fail('package.json exports must expose "./profiles/manifest.json"');
    }

    for (const subpath of subpathNames) {
        checkExportEntry(`./${subpath}`, `./dist/${subpath}.mjs`, `./dist/${subpath}.d.ts`);
        for (const ext of ["mjs", "min.mjs", "d.ts"]) {
            const rootSubpathFile = `dist/${subpath}.${ext}`;
            if (!hasFileEntry(rootSubpathFile)) {
                fail(`package.json files must include "${rootSubpathFile}"`);
            }
        }
    }

    for (const profile of releaseProfiles) {
        checkExportEntry(
            `./profiles/${profile}`,
            `./dist/profiles/${profile}/fl-framework.mjs`,
            `./dist/profiles/${profile}/fl-framework.d.ts`
        );
        for (const subpath of subpathNames) {
            checkExportEntry(
                `./profiles/${profile}/${subpath}`,
                `./dist/profiles/${profile}/${subpath}.mjs`,
                `./dist/profiles/${profile}/${subpath}.d.ts`
            );
        }
    }
}

function checkDistArtifacts() {
    const manifestPath = "dist/profiles/manifest.json";
    const manifestAbsolutePath = path.join(rootDir, manifestPath);
    if (!fs.existsSync(manifestAbsolutePath)) {
        if (requireDist) {
            fail(`missing release profile manifest ${manifestPath}`);
        }
        return;
    }

    let manifest;
    try {
        manifest = JSON.parse(fs.readFileSync(manifestAbsolutePath, "utf8"));
    } catch (error) {
        fail(`invalid release profile manifest: ${error.message}`);
        return;
    }

    if (manifest.packageName !== packageJson.name) {
        fail(`manifest packageName must be ${packageJson.name}`);
    }
    if (manifest.version !== packageJson.version) {
        fail(`manifest version must be ${packageJson.version}`);
    }
    if (manifest.rootDistProfile !== "cocos") {
        fail('manifest rootDistProfile must be "cocos"');
    }

    for (const profile of releaseProfiles) {
        if (!manifest.releaseProfiles?.includes(profile)) {
            fail(`manifest releaseProfiles missing ${profile}`);
        }

        const profileManifest = manifest.profiles?.[profile];
        if (!profileManifest) {
            fail(`manifest profiles missing ${profile}`);
            continue;
        }

        const expectedRuntime = `dist/profiles/${profile}/fl-framework.mjs`;
        const expectedRuntimeMin = `dist/profiles/${profile}/fl-framework.min.mjs`;
        const expectedTypes = `dist/profiles/${profile}/fl-framework.d.ts`;
        const expectedInternalTypes = `dist/profiles/${profile}/fl-framework.internal.d.ts`;
        for (const relativeFilePath of [expectedRuntime, expectedRuntimeMin, expectedTypes, expectedInternalTypes]) {
            requireFile(relativeFilePath);
        }

        for (const subpath of subpathNames) {
            requireFile(`dist/profiles/${profile}/${subpath}.mjs`);
            requireFile(`dist/profiles/${profile}/${subpath}.min.mjs`);
            requireFile(`dist/profiles/${profile}/${subpath}.d.ts`);
        }

        if (profileManifest.runtimeEntry !== expectedRuntime) {
            fail(`manifest ${profile}.runtimeEntry must be ${expectedRuntime}`);
        }
        if (profileManifest.runtimeMinEntry !== expectedRuntimeMin) {
            fail(`manifest ${profile}.runtimeMinEntry must be ${expectedRuntimeMin}`);
        }
        if (profileManifest.typesEntry !== expectedTypes) {
            fail(`manifest ${profile}.typesEntry must be ${expectedTypes}`);
        }
    }

    for (const relativeFilePath of [
        "dist/fl-framework.mjs",
        "dist/fl-framework.min.mjs",
        "dist/fl-framework.d.ts",
        "dist/fl-framework.internal.d.ts"
    ]) {
        requireFile(relativeFilePath);
    }

    for (const subpath of subpathNames) {
        requireFile(`dist/${subpath}.mjs`);
        requireFile(`dist/${subpath}.min.mjs`);
        requireFile(`dist/${subpath}.d.ts`);
    }
}

function main() {
    checkPackageMetadata();
    checkDistArtifacts();

    if (failures.length > 0) {
        console.error("[fl-framework] Release profile package check failed:");
        for (const failure of failures) {
            console.error(`- ${failure}`);
        }
        process.exitCode = 1;
        return;
    }

    console.log("[fl-framework] Release profile package check passed.");
}

main();
