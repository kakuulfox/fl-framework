const path = require("path");
const { spawn } = require("child_process");

const profile = process.argv[2] || process.env.FRAMEWORK_PROFILE || "cocos";
const gulpBin = path.resolve(__dirname, "..", "node_modules", "gulp", "bin", "gulp.js");

const child = spawn(
    process.execPath,
    [gulpBin, "build"],
    {
        stdio: "inherit",
        shell: false,
        env: {
            ...process.env,
            FRAMEWORK_PROFILE: profile
        }
    }
);

child.on("exit", code => {
    process.exitCode = code ?? 1;
});

child.on("error", error => {
    console.error(error);
    process.exitCode = 1;
});
