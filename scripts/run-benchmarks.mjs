#!/usr/bin/env node
import { performance } from "node:perf_hooks";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const argv = process.argv.slice(2);
const jsonMode = argv.includes("--json");
const checkMode = argv.includes("--check");

const godotEntryPath = path.join(root, "dist/profiles/godot/fl-framework.mjs");
const fallbackEntryPath = path.join(root, "dist/fl-framework.mjs");
const runtimeEntryPath = fs.existsSync(godotEntryPath) ? godotEntryPath : fallbackEntryPath;
const profileDir = path.dirname(runtimeEntryPath);

if (!fs.existsSync(runtimeEntryPath)) {
    console.error('[fl-framework][bench] Missing dist artifacts. Run "npm run build" or "npm run build-script:release" first.');
    process.exit(1);
}

const repoRequire = createRequire(path.join(root, "package.json"));
const protobufLight = repoRequire("protobufjs/light");

const fl = await import(pathToFileURL(runtimeEntryPath).href);
const mvvmMod = await import(pathToFileURL(path.join(profileDir, "mvvm.mjs")).href);
const pbMod = await import(pathToFileURL(path.join(profileDir, "protobuf.mjs")).href);
const dtMod = await import(pathToFileURL(path.join(profileDir, "datatable.mjs")).href);

fl.FLLogger.setMinLevel("warn");

const results = [];

function bench(name, iterations, fn) {
    const warmup = Math.min(2000, Math.max(100, iterations >> 3));
    for (let i = 0; i < warmup; i++) {
        fn(i);
    }
    if (typeof globalThis.gc === "function") {
        globalThis.gc();
    }
    const memBefore = process.memoryUsage().heapUsed;
    const t0 = performance.now();
    for (let i = 0; i < iterations; i++) {
        fn(i);
    }
    const elapsedMs = performance.now() - t0;
    const memAfter = process.memoryUsage().heapUsed;
    const opsPerSec = Math.round((iterations / elapsedMs) * 1000);
    const usPerOp = Number(((elapsedMs * 1000) / iterations).toFixed(3));
    const bytesPerOp = Math.max(0, Math.round((memAfter - memBefore) / iterations));

    const record = { name, iterations, opsPerSec, usPerOp, bytesPerOp };
    results.push(record);

    if (!jsonMode) {
        console.log(
            `${name.padEnd(54)} | ${String(opsPerSec).padStart(11)} ops/s | ${usPerOp.toFixed(3).padStart(8)} us/op | ~${String(bytesPerOp).padStart(4)} B/op`
        );
    }
    return record;
}

if (!jsonMode) {
    console.log(`=== fl-framework Hot-Path & Peak-Stress Benchmarks (Node ${process.version}, GC=${typeof globalThis.gc === "function" ? "exposed" : "auto"}) ===`);
}

let sink = 0;

// 1. ReferencePool
class BenchEventArgs extends fl.event.GameEventArgs {
    static EVENT_ID = Symbol("bench.evt");
    val = 0;
    get id() {
        return BenchEventArgs.EVENT_ID;
    }
    clear() {
        this.val = 0;
    }
    static create(v) {
        const e = fl.ReferencePool.acquire(BenchEventArgs);
        e.val = v;
        return e;
    }
}

bench("1. ReferencePool acquire + release", 500_000, () => {
    const item = fl.ReferencePool.acquire(BenchEventArgs);
    fl.ReferencePool.release(item);
});

// 2. EventModule.fireNow
fl.FLFrameworkLaunch.shutdown();
const eventMod = fl.FLFrameworkLaunch.getModule(fl.event.EventModule);
for (let k = 0; k < 4; k++) {
    eventMod.subscribe(BenchEventArgs.EVENT_ID, (_s, e) => {
        sink = (sink + e.val) | 0;
    });
}
bench("2. EventModule.fireNow (4 listeners + pool)", 300_000, (i) => {
    eventMod.fireNow(null, BenchEventArgs.create(i & 7));
});

// 3. ObjectPool O(1) small vs large
class BenchPoolObj extends fl.objectPool.FLObjectBase {
    release() {}
    static create(name, target) {
        const o = fl.ReferencePool.acquire(BenchPoolObj);
        o.init(target, name);
        return o;
    }
}
const poolMod = fl.FLFrameworkLaunch.getModule(fl.objectPool.FLObjectPoolModule);
const smallPool = poolMod.createSingleSpawnObjectPool(BenchPoolObj, "Small16", 0, 16, 600, 0);
for (let i = 0; i < 16; i++) {
    smallPool.register(BenchPoolObj.create("item", { id: i }), false);
}
const smallBench = bench("3a. ObjectPool spawn+unspawn (size=16)", 200_000, () => {
    const obj = smallPool.spawn("item");
    smallPool.unspawn(obj.target);
});

const largePool = poolMod.createSingleSpawnObjectPool(BenchPoolObj, "Large500", 0, 600, 600, 0);
for (let i = 0; i < 500; i++) {
    largePool.register(BenchPoolObj.create("item", { id: i }), false);
}
const held = [];
for (let i = 0; i < 490; i++) {
    held.push(largePool.spawn("item"));
}
const largeBench = bench("3b. ObjectPool spawn+unspawn (size=500, 490 busy)", 200_000, () => {
    const obj = largePool.spawn("item");
    largePool.unspawn(obj.target);
});

// 4. Full Frame Tick + Entity Lookup + Module Lookup
const timerMod = fl.FLFrameworkLaunch.getModule(fl.TimerModule);
for (let i = 0; i < 50; i++) {
    timerMod.everyFrame(() => {
        sink = (sink + 1) | 0;
    });
}
const audioMod = fl.FLFrameworkLaunch.getModule(fl.AudioModule);
audioMod.playBgm({ assetKey: "bgm", clip: {} }, { fadeInSeconds: 0 });

const entityMod = fl.FLFrameworkLaunch.getModule(fl.Entity.EntityModule);
entityMod.setObjectPoolModule(poolMod);
entityMod.setAssetModule({
    loadPrefab(_b, name, cb) {
        cb(fl.asset.FLAssetHandle.create({ name }, 0, null));
    }
});
const DummyEntityCtor = fl.GodotEntity ?? fl.CocosEntity ?? class {
    onInit() {}
    onRecycle() {}
    onShow() {}
    onHide() {}
    onAttachTo() {}
    onDetachFrom() {}
    onAttached() {}
    onDetached() {}
    onUpdate() {}
};
entityMod.setEntityHelper({
    instantiateEntity: (a) => ({ reparent() {}, setVisible() {}, raw: a }),
    createEntity: (inst) => new DummyEntityCtor(inst),
    releaseEntity: () => {}
});
entityMod.addEntityGroup("Actors", 0, 500, 60, 0, {});
for (let id = 1; id <= 200; id++) {
    entityMod.showEntity(id, "actor", "Actors");
}

const frameTickBench = bench("4a. Full 60fps Frame Tick (50 timers + 200 entities)", 50_000, () => {
    fl.FLFrameworkLaunch.update(0.016, 0.016);
});
bench("4b. EntityModule.getEntity(199) (200 entities)", 500_000, () => {
    if (entityMod.getEntity(199)) sink = (sink + 1) | 0;
});
bench("4c. FLFrameworkLaunch.getModule(EntityModule) cached", 500_000, () => {
    if (fl.FLFrameworkLaunch.getModule(fl.Entity.EntityModule) === entityMod) sink = (sink + 1) | 0;
});

// 5. MVVMDataBase
class BenchStore extends mvvmMod.MVVMDataBase {
    hp = 100; mp = 50; gold = 0; atk = 10; def = 5; spd = 12; exp = 0; lv = 1;
    constructor() {
        super({ batchUpdates: false });
    }
    pickProperties(m) {
        return { hp: m.hp, mp: m.mp, gold: m.gold, atk: m.atk, def: m.def, spd: m.spd, exp: m.exp, lv: m.lv };
    }
}
const store = new BenchStore();
store.subscribe("hp", (v) => {
    sink = (sink + v) | 0;
});
bench("5a. MVVMDataBase.set (single prop, 8-field store)", 200_000, (i) => {
    store.set("hp", (i & 127) + 1);
});
bench("5b. MVVMDataBase.patch (2 props, 8-field store)", 200_000, (i) => {
    store.patch({ hp: (i & 127) + 1, gold: i & 1023 });
});

// 6. Reflection Protobuf
pbMod.installProtobufReflectionRuntime(protobufLight);
const rootPb = protobufLight.Root.fromJSON({
    nested: {
        SubItem: { fields: { itemId: { type: "uint32", id: 1 }, count: { type: "int32", id: 2 } } },
        BattleSyncPush: {
            fields: {
                frameId: { type: "uint32", id: 1 },
                actorId: { type: "uint64", id: 2 },
                hp: { type: "int32", id: 3 },
                coords: { rule: "repeated", type: "int32", id: 4, options: { packed: true } },
                drops: { rule: "repeated", type: "SubItem", id: 5 }
            }
        }
    }
});
const SyncType = rootPb.lookupType("BattleSyncPush");
SyncType.setup();
const sampleMsg = {
    frameId: 1204,
    actorId: 90001,
    hp: 450,
    coords: [120, 340, -15],
    drops: [{ itemId: 101, count: 2 }, { itemId: 102, count: 1 }]
};
bench("6. Reflection Protobuf encode + decode", 100_000, () => {
    const bytes = SyncType.encode(sampleMsg).finish();
    const dec = SyncType.decode(bytes);
    sink = (sink + dec.hp) | 0;
});

// 7. VirtualListController
const vlist = new fl.VirtualListController();
vlist.setDataSource({ items: Array.from({ length: 10_000 }, (_, i) => i) });
const reusableViewport = { scrollOffset: 0, viewportSize: 600, itemSize: 100, columns: 4 };
bench("7a. VirtualList 10k Grid (intra-row cached scroll)", 500_000, (i) => {
    reusableViewport.scrollOffset = i % 40;
    vlist.render(reusableViewport);
});
bench("7b. VirtualList 10k Grid (row-crossing scroll)", 200_000, (i) => {
    reusableViewport.scrollOffset = (i % 500) * 100;
    vlist.render(reusableViewport);
});

// 8. PacketFramer zero-copy complete frame
const framer = new fl.net.LengthPrefixedPacketFramer({ headerBytes: 4 });
const encoded256 = framer.encodeFrame(new Uint8Array(256));
const outFrames = [];
bench("8. PacketFramer.push (complete 256B frame)", 500_000, () => {
    const res = framer.push(encoded256, outFrames);
    sink = (sink + res.length) | 0;
});

// 9. DataTable 10k rows O(1) primary + unique + group index
const dtModule = fl.FLFrameworkLaunch.getModule(dtMod.DataTableModule);
const itemRows = Array.from({ length: 10_000 }, (_, idx) => ({
    id: idx + 1,
    code: `ITEM_${idx + 1}`,
    rarity: (idx % 5) + 1
}));
const itemTable = dtModule.registerTable(
    {
        name: "ItemBench",
        uniqueIndexes: { byCode: (r) => r.code },
        groupIndexes: { byRarity: (r) => r.rarity }
    },
    itemRows
);
bench("9. DataTable 10k rows (pk + unique + group O(1))", 500_000, (i) => {
    const id = (i % 10_000) + 1;
    const row = itemTable.get(id);
    const byRarity = itemTable.getByGroupIndex("byRarity", (i % 5) + 1);
    if (row) sink = (sink + row.rarity + byRarity.length) | 0;
});

fl.FLFrameworkLaunch.shutdown();
if (sink === -999999999) {
    console.log(sink);
}

if (jsonMode) {
    console.log(JSON.stringify({ node: process.version, results }, null, 2));
}

if (checkMode) {
    const failures = [];
    if (largeBench.usPerOp > Math.max(2.5, smallBench.usPerOp * 3.5)) {
        failures.push(
            `ObjectPool(500) regressed vs ObjectPool(16): ${largeBench.usPerOp} us/op vs ${smallBench.usPerOp} us/op`
        );
    }
    if (frameTickBench.usPerOp > 35) {
        failures.push(`Full 60fps Frame Tick exceeded 35 us/op threshold: ${frameTickBench.usPerOp} us/op`);
    }
    if (failures.length > 0) {
        console.error("[fl-framework][bench] Sanity check failed:");
        for (const f of failures) {
            console.error(`  - ${f}`);
        }
        process.exit(1);
    }
}
