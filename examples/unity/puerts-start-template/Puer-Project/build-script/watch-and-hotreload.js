const fs = require("fs");
const path = require("path");
const teaCup = require("./@puer/tsc");
const Watcher = require("./@puer/v8-hotreload").Watcher;
const { ensureDirectory, getResourcesRoot, syncUnityFrameworkVendor } = require("./framework-vendor");

const hotReloader = new Watcher();
const resourcesRoot = getResourcesRoot();
const outputRoot = path.join(__dirname, "../output");

const jsEnvs = CS.Puerts.JsEnv.jsEnvs;
for (let i = 0; i < jsEnvs.Count; i++) {
    const item = jsEnvs.get_Item(i);
    if (item && item.debugPort !== -1) {
        hotReloader.addDebugger(item.debugPort);
    }
}

CS.NodeTSCAndHotReload.addDebugger = hotReloader.addDebugger.bind(hotReloader);
CS.NodeTSCAndHotReload.removeDebugger = hotReloader.removeDebugger.bind(hotReloader);

syncUnityFrameworkVendor();

teaCup.watch(path.join(__dirname, "../tsconfig.json"), (fileName, fileContent) => {
    const relativePath = path.relative(outputRoot, fileName);
    const targetPath = path.join(resourcesRoot, relativePath).replace(/\.js$/i, ".mjs");

    ensureDirectory(path.dirname(targetPath));
    fs.writeFileSync(targetPath, fileContent, "utf8");
    hotReloader.emitFileChanged(targetPath);
});
