const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const { spawn } = require("child_process");

const rootDir = path.resolve(__dirname, "..");
const runBuildScriptPath = path.join(rootDir, "scripts", "run-gulp-build.js");
const releaseProfileCheckPath = path.join(rootDir, "scripts", "check-release-profile-package.cjs");
const packageJsonPath = path.join(rootDir, "package.json");
const distProfilesDir = path.join(rootDir, "dist", "profiles");
const packageJson = require(packageJsonPath);
const releaseProfiles = ["core", "unity", "godot", "all", "cocos"];

function runProfileBuild(profile) {
    return new Promise((resolve, reject) => {
        const child = spawn(
            process.execPath,
            [runBuildScriptPath, profile],
            {
                cwd: rootDir,
                stdio: "inherit",
                shell: false,
                env: {
                    ...process.env,
                    FRAMEWORK_PROFILE: profile,
                    FRAMEWORK_RELEASE_BUILD: "true"
                }
            }
        );

        child.on("exit", code => {
            if (code === 0) {
                resolve();
                return;
            }

            reject(new Error(`Profile build failed: ${profile} (exit code ${code ?? 1})`));
        });

        child.on("error", reject);
    });
}

function runReleaseProfilePackageCheck() {
    return new Promise((resolve, reject) => {
        const child = spawn(
            process.execPath,
            [releaseProfileCheckPath, "--require-dist"],
            {
                cwd: rootDir,
                stdio: "inherit",
                shell: false
            }
        );

        child.on("exit", code => {
            if (code === 0) {
                resolve();
                return;
            }

            reject(new Error(`Release profile package check failed (exit code ${code ?? 1})`));
        });

        child.on("error", reject);
    });
}

function getFileMetadata(relativeFilePath) {
    const absoluteFilePath = path.join(rootDir, relativeFilePath);
    const buffer = fs.readFileSync(absoluteFilePath);

    return {
        path: relativeFilePath.replace(/\\/g, "/"),
        bytes: buffer.byteLength,
        sha256: crypto.createHash("sha256").update(buffer).digest("hex")
    };
}

function createProfileManifest() {
    const generatedAt = new Date().toISOString();
    const rootRuntimeEntry = "dist/fl-framework.mjs";
    const rootRuntimeMinEntry = "dist/fl-framework.min.mjs";
    const rootTypesEntry = "dist/fl-framework.d.ts";
    const manifest = {
        packageName: packageJson.name,
        version: packageJson.version,
        generatedAt,
        rootDistProfile: "cocos",
        releaseProfiles,
        rootDist: {
            distDir: "dist",
            runtimeEntry: rootRuntimeEntry,
            runtimeMinEntry: rootRuntimeMinEntry,
            typesEntry: rootTypesEntry,
            typesDir: "dist/types",
            artifacts: {
                runtime: getFileMetadata(rootRuntimeEntry),
                runtimeMin: getFileMetadata(rootRuntimeMinEntry),
                types: getFileMetadata(rootTypesEntry)
            }
        },
        profiles: {}
    };

    for (const profile of releaseProfiles) {
        const runtimeEntry = `dist/profiles/${profile}/fl-framework.mjs`;
        const runtimeMinEntry = `dist/profiles/${profile}/fl-framework.min.mjs`;
        const typesEntry = `dist/profiles/${profile}/fl-framework.d.ts`;

        manifest.profiles[profile] = {
            profile,
            generatedAt,
            distDir: `dist/profiles/${profile}`,
            runtimeEntry,
            runtimeMinEntry,
            typesEntry,
            typesDir: `dist/profiles/${profile}/types`,
            mirroredToRootDist: profile === "cocos",
            artifacts: {
                runtime: getFileMetadata(runtimeEntry),
                runtimeMin: getFileMetadata(runtimeMinEntry),
                types: getFileMetadata(typesEntry)
            }
        };
    }

    fs.mkdirSync(distProfilesDir, { recursive: true });
    fs.writeFileSync(
        path.join(distProfilesDir, "manifest.json"),
        `${JSON.stringify(manifest, null, 2)}\n`,
        "utf8"
    );
}

async function main() {
    console.log(`Release build profiles: ${releaseProfiles.join(", ")}`);

    for (const profile of releaseProfiles) {
        console.log(`\n[release] building profile: ${profile}`);
        await runProfileBuild(profile);
    }

    createProfileManifest();
    await runReleaseProfilePackageCheck();
    console.log("\nRelease profile build completed. Root dist is restored to cocos.");
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
