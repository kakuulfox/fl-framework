import * as assert from "node:assert/strict";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

import { FLFrameworkLaunch } from "../../../src/base/fl-framework-launch";
import { encodeUtf8 } from "../../../src/util/utf8-codec";
import * as coreExports from "../../../src/entries/fl-framework.core";
import * as datatableSubpathExports from "../../../src/entries/subpaths/fl-framework.datatable";
import * as godotHotUpdateSubpathExports from "../../../src/entries/subpaths/fl-framework.hot-update.godot";
import * as unityHotUpdateSubpathExports from "../../../src/entries/subpaths/fl-framework.hot-update.unity";
import * as allHotUpdateSubpathExports from "../../../src/entries/subpaths/fl-framework.hot-update.all";
import {
    composeDataTableKey,
    DataTableModule
} from "../../../src/datatable/index";
import {
    computeHotUpdateMd5Hex,
    HotUpdateHttpDownloader,
    InMemoryHotUpdateFileSystem,
    ManifestFileDownloadRequest,
    ManifestFileDownloadResponse,
    ParsedRemoteHotUpdateManifest
} from "../../../src/hot-update/manifest-file-hot-update-engine";
import { GodotHotUpdateHostLike } from "../../../adapter/godot/hot-update/godot-hot-update-fs";
import { UnityCSharpHotUpdateHostLike } from "../../../adapter/unity/hot-update/unity-hot-update-fs";
import {
    computeStorageHmacSha256Hex,
    computeStorageSha256Hex,
    MemoryStorageBackend,
    ResilientStorageBackend,
    StorageIntegrityFailureEvent,
    StorageModule,
    StorageScopeType
} from "../../../src/storage/index";
import { RegressionTestCase } from "./types";

interface ItemConfigRow {
    readonly id: number;
    readonly code: string;
    readonly category: string;
    readonly tags: readonly string[];
    readonly price: number;
}

interface ShopOfferRow {
    readonly id: number;
    readonly shopId: number;
    readonly slot: number;
    readonly itemId: number;
    readonly bonusItemIds: readonly number[];
}

async function testDataTableIndexesValidationAndTransactionalHotPatch(): Promise<void> {
    // 1. Subpath isolation check: lean core must NOT bundle datatable
    assert.equal("datatable" in (coreExports as Record<string, unknown>), false);
    assert.equal("DataTableModule" in (coreExports as Record<string, unknown>), false);
    assert.equal(typeof datatableSubpathExports.DataTableModule, "function");
    assert.equal(typeof datatableSubpathExports.DataTable, "function");
    assert.equal(typeof datatableSubpathExports.composeDataTableKey, "function");

    FLFrameworkLaunch.shutdown();
    try {
        const dt = FLFrameworkLaunch.getModule(DataTableModule);
        assert.equal(dt.diagnosticModuleId, "datatable");

        const itemTable = dt.registerTable<ItemConfigRow>(
            {
                name: "Item",
                uniqueIndexes: {
                    byCode: (row) => row.code
                },
                groupIndexes: {
                    byCategory: (row) => row.category,
                    byTag: (row) => row.tags
                },
                validateRow: (row) => (row.price < 0 ? "price must be >= 0" : undefined)
            },
            [
                { id: 101, code: "SWORD_IRON", category: "weapon", tags: ["melee", "starter"], price: 100 },
                { id: 102, code: "POTION_HP", category: "consumable", tags: ["heal", "starter"], price: 25 },
                { id: 103, code: "RING_JADE", category: "accessory", tags: ["rare"], price: 500 }
            ]
        );

        assert.equal(itemTable.size, 3);
        assert.equal(itemTable.has(101), true);
        assert.equal(itemTable.get(102)?.code, "POTION_HP");
        assert.equal(Object.isFrozen(itemTable.getOrThrow(101)), true);
        assert.equal(itemTable.getByUniqueIndex("byCode", "RING_JADE")?.id, 103);
        assert.equal(itemTable.getByGroupIndex("byTag", "starter").length, 2);

        // Missing group key must return shared frozen empty array (zero allocation)
        const missA = itemTable.getByGroupIndex("byTag", "non_existent");
        const missB = itemTable.getByGroupIndex("byCategory", "non_existent");
        assert.equal(missA.length, 0);
        assert.equal(missA, missB);
        assert.equal(Object.isFrozen(missA), true);

        // Lazy / async loader with concurrent in-flight deduplication
        let shopLoaderInvocations = 0;
        dt.registerLoader<ShopOfferRow>(
            {
                name: "ShopOffer",
                uniqueIndexes: {
                    byShopSlot: (row) => composeDataTableKey(row.shopId, row.slot)
                },
                foreignKeys: [
                    { name: "mainItem", targetTable: "Item", selector: (row) => row.itemId },
                    { name: "bonusItems", targetTable: "Item", selector: (row) => row.bonusItemIds }
                ]
            },
            async () => {
                shopLoaderInvocations++;
                await new Promise((resolve) => setTimeout(resolve, 5));
                return JSON.stringify({
                    version: "2026.12.04",
                    rows: [
                        { id: 1, shopId: 10, slot: 1, itemId: 101, bonusItemIds: [102, 0] },
                        { id: 2, shopId: 10, slot: 2, itemId: 103, bonusItemIds: [] }
                    ]
                });
            }
        );

        const [s1, s2, s3] = await Promise.all([
            dt.loadTableAsync<ShopOfferRow>("ShopOffer"),
            dt.loadTableAsync<ShopOfferRow>("ShopOffer"),
            dt.loadTableAsync<ShopOfferRow>("ShopOffer")
        ]);
        assert.equal(shopLoaderInvocations, 1, "Concurrent loadTableAsync calls must share one in-flight loader Promise");
        assert.equal(s1, s2);
        assert.equal(s2, s3);
        assert.equal(s1.version, "2026.12.04");
        assert.equal(s1.getByUniqueIndex("byShopSlot", composeDataTableKey(10, 2))?.itemId, 103);

        // Foreign-key & custom validation pass
        const okReport = dt.validateAllOrThrow();
        assert.equal(okReport.valid, true);
        assert.equal(okReport.checkedTables, 2);
        assert.equal(okReport.checkedRows, 5);

        // Transactional hot-patch: broken foreign key must abort WITHOUT mutating Item or ShopOffer
        let reloadNotifications = 0;
        const offGlobal = dt.onTableReload(() => {
            reloadNotifications++;
        });

        assert.throws(
            () => {
                dt.applyHotPatch({
                    ShopOffer: [
                        { id: 1, shopId: 10, slot: 1, itemId: 9999, bonusItemIds: [] }
                    ]
                });
            },
            /references missing "Item" key "9999"/
        );
        assert.equal(s1.revision, 1, "Failed hot patch must not mutate active table revision");
        assert.equal(s1.getOrThrow(1).itemId, 101, "Failed hot patch must keep previous valid rows intact");
        assert.equal(reloadNotifications, 0);

        // Valid multi-table transactional hot-patch (new Item 104 + ShopOffer referencing 104 in same transaction!)
        const updated = dt.applyHotPatch(
            {
                Item: [
                    { id: 101, code: "SWORD_IRON", category: "weapon", tags: ["melee"], price: 120 },
                    { id: 104, code: "ELIXIR_QI", category: "consumable", tags: ["cultivation"], price: 888 }
                ],
                ShopOffer: [
                    { id: 1, shopId: 10, slot: 1, itemId: 104, bonusItemIds: [101] }
                ]
            },
            { version: "2026.12.05" }
        );
        assert.deepEqual(updated, ["Item", "ShopOffer"]);
        assert.equal(itemTable.revision, 2);
        assert.equal(itemTable.version, "2026.12.05");
        assert.equal(dt.getRowOrThrow<ItemConfigRow>("Item", 104).code, "ELIXIR_QI");
        assert.equal(s1.getOrThrow(1).itemId, 104);
        assert.equal(reloadNotifications, 2);

        offGlobal();
    } finally {
        FLFrameworkLaunch.shutdown();
    }
}

class MockHttpCdn implements HotUpdateHttpDownloader {
    public readonly files = new Map<string, Uint8Array>();
    public readonly requestCounts = new Map<string, number>();
    public failOnceUrls = new Set<string>();

    public putText(url: string, content: string): string {
        const bytes = encodeUtf8(content);
        this.files.set(url, bytes);
        return computeHotUpdateMd5Hex(bytes);
    }

    public putBytes(url: string, bytes: Uint8Array): string {
        this.files.set(url, new Uint8Array(bytes));
        return computeHotUpdateMd5Hex(bytes);
    }

    public async download(request: ManifestFileDownloadRequest): Promise<ManifestFileDownloadResponse> {
        this.requestCounts.set(request.url, (this.requestCounts.get(request.url) ?? 0) + 1);
        if (this.failOnceUrls.has(request.url)) {
            this.failOnceUrls.delete(request.url);
            return { status: 503 };
        }
        const found = this.files.get(request.url);
        if (!found) {
            return { status: 404 };
        }
        if (request.responseType === "text") {
            return {
                status: 200,
                text: new TextDecoder().decode(found)
            };
        }
        return {
            status: 200,
            bytes: new Uint8Array(found)
        };
    }
}

function createMockGodotHost(backingFs: InMemoryHotUpdateFileSystem, mountedPacksLog: string[]): GodotHotUpdateHostLike {
    return {
        FileAccess: {
            file_exists: (p) => backingFs.fileExists(p),
            get_file_as_string: (p) => backingFs.readText(p) ?? "",
            get_file_as_bytes: (p) => backingFs.readBytes(p) ?? new Uint8Array(0),
            open: (p) => ({
                store_string: (txt) => backingFs.writeText(p, txt),
                store_buffer: (buf) => backingFs.writeBytes(p, buf),
                flush: () => {},
                close: () => {}
            })
        },
        DirAccess: {
            dir_exists_absolute: (p) => backingFs.directoryExists(p),
            make_dir_recursive_absolute: (p) => (backingFs.ensureDirectory(p) ? 0n : 1n),
            remove_absolute: (p) => {
                if (backingFs.fileExists(p)) {
                    backingFs.removeFile(p);
                } else {
                    backingFs.removeDirectory(p);
                }
                return 0n;
            },
            rename_absolute: (from, to) => (backingFs.rename(from, to) ? 0 : 1),
            get_directories_at: (p) => backingFs.listSubdirectories(p)
        },
        ProjectSettings: {
            load_resource_pack: (packPath) => {
                mountedPacksLog.push(packPath);
                return true;
            }
        }
    };
}

async function testGodotHotUpdatePckMountDifferentialAndAutoRollback(): Promise<void> {
    assert.equal(typeof godotHotUpdateSubpathExports.createGodotHotUpdateService, "function");
    assert.equal(typeof godotHotUpdateSubpathExports.applyGodotHotUpdateBoot, "function");
    assert.equal(typeof allHotUpdateSubpathExports.godotHotUpdateAdapter.createGodotHotUpdateService, "function");

    const backingFs = new InMemoryHotUpdateFileSystem("user://");
    const mountedPacks: string[] = [];
    const mountedScriptsLog: string[][] = [];
    const godotHost = createMockGodotHost(backingFs, mountedPacks);
    const cdn = new MockHttpCdn();

    const baseUrl = "https://cdn.example.com/godot";
    const pckBytesV1 = encodeUtf8("GODOT_PCK_BINARY_V1");
    const jsBytesV1 = encodeUtf8("export const patchVer = '1.1.0';");
    const pckMd5 = cdn.putBytes(`${baseUrl}/packs/content_base.pck`, pckBytesV1);
    const jsMd5V1 = cdn.putBytes(`${baseUrl}/scripts/godotjs/app.js`, jsBytesV1);

    const manifestV110: ParsedRemoteHotUpdateManifest = {
        version: "1.1.0",
        appId: "goumud",
        channel: "steam",
        packageUrl: baseUrl,
        assets: {
            "packs/content_base.pck": { path: "packs/content_base.pck", md5: pckMd5, size: pckBytesV1.byteLength },
            "scripts/godotjs/app.js": { path: "scripts/godotjs/app.js", md5: jsMd5V1, size: jsBytesV1.byteLength }
        }
    };
    cdn.putText(`${baseUrl}/project.manifest`, JSON.stringify(manifestV110));
    // Inject transient 503 on app.js to verify automatic asset retry
    cdn.failOnceUrls.add(`${baseUrl}/scripts/godotjs/app.js`);

    const service = godotHotUpdateSubpathExports.createGodotHotUpdateService({
        appId: "goumud",
        channel: "steam",
        godotHost,
        remoteManifestUrl: `${baseUrl}/project.manifest`,
        embeddedVersion: "1.0.0",
        downloader: cdn,
        maxAssetRetries: 2,
        onScriptsMounted: (scripts) => mountedScriptsLog.push([...scripts])
    });

    const check1 = await service.checkForUpdate();
    assert.equal(check1.hasUpdate, true);
    assert.equal(check1.totalFiles, 2);

    const dl1 = await service.preDownload();
    assert.equal(dl1.failedAssets.length, 0);
    assert.equal(cdn.requestCounts.get(`${baseUrl}/scripts/godotjs/app.js`), 2, "Should retry once after transient 503");

    await service.activate(dl1.versionId, { applyRuntime: true });
    await service.markActiveVersionHealthy();

    assert.equal(mountedPacks.length, 1);
    assert.ok(mountedPacks[0].endsWith("packs/content_base.pck"));
    assert.equal(mountedScriptsLog.length, 1);
    const resolvedScript = godotHotUpdateSubpathExports.resolveGodotHotUpdateOverlayPath("scripts/godotjs/app.js");
    assert.ok(resolvedScript.startsWith("user://"), `Expected user:// overlay path, got ${resolvedScript}`);
    assert.equal(
        godotHotUpdateSubpathExports.resolveGodotHotUpdateOverlayPath("scenes/main.tscn"),
        "res://scenes/main.tscn"
    );

    // 2. Differential update to v1.2.0: content_base.pck unchanged, only app.js updated!
    const jsBytesV2 = encodeUtf8("export const patchVer = '1.2.0-broken';");
    const jsMd5V2 = cdn.putBytes(`${baseUrl}/scripts/godotjs/app.js`, jsBytesV2);
    const manifestV120: ParsedRemoteHotUpdateManifest = {
        version: "1.2.0",
        appId: "goumud",
        channel: "steam",
        packageUrl: baseUrl,
        assets: {
            "packs/content_base.pck": { path: "packs/content_base.pck", md5: pckMd5, size: pckBytesV1.byteLength },
            "scripts/godotjs/app.js": { path: "scripts/godotjs/app.js", md5: jsMd5V2, size: jsBytesV2.byteLength }
        }
    };
    cdn.putText(`${baseUrl}/project.manifest`, JSON.stringify(manifestV120));

    const pckRequestsBefore = cdn.requestCounts.get(`${baseUrl}/packs/content_base.pck`) ?? 0;
    const check2 = await service.checkForUpdate();
    assert.equal(check2.hasUpdate, true);
    assert.equal(check2.totalFiles, 1, "Differential check must skip unchanged content_base.pck");

    const dl2 = await service.preDownload();
    assert.equal(cdn.requestCounts.get(`${baseUrl}/packs/content_base.pck`), pckRequestsBefore, "Unchanged .pck must be reused locally without HTTP request");
    await service.activate(dl2.versionId, { applyRuntime: true });

    // Simulate 2 crashed boots without confirmBootHealth() -> 3rd boot must auto-rollback to v1.1.0!
    const boot1 = godotHotUpdateSubpathExports.applyGodotHotUpdateBoot({
        appId: "goumud",
        channel: "steam",
        godotHost,
        maxPendingHealthBoots: 2
    });
    assert.equal(boot1.applied, true);
    assert.equal(boot1.activeVersionId, dl2.versionId);
    assert.equal(boot1.rolledBack, false);

    const boot2 = godotHotUpdateSubpathExports.applyGodotHotUpdateBoot({
        appId: "goumud",
        channel: "steam",
        godotHost,
        maxPendingHealthBoots: 2
    });
    assert.equal(boot2.activeVersionId, dl2.versionId);
    assert.equal(boot2.rolledBack, false);

    const boot3 = godotHotUpdateSubpathExports.applyGodotHotUpdateBoot({
        appId: "goumud",
        channel: "steam",
        godotHost,
        maxPendingHealthBoots: 2
    });
    assert.equal(boot3.applied, true);
    assert.equal(boot3.rolledBack, true);
    assert.equal(boot3.activeVersionId, dl1.versionId, "Must automatically roll back to healthy v1.1.0 slot");
}

function createMockUnityHost(backingFs: InMemoryHotUpdateFileSystem): UnityCSharpHotUpdateHostLike {
    return {
        Application: {
            persistentDataPath: backingFs.getWritableRoot()
        },
        File: {
            Exists: (p) => backingFs.fileExists(p),
            ReadAllText: (p) => backingFs.readText(p) ?? "",
            WriteAllText: (p, c) => {
                backingFs.writeText(p, c);
            },
            ReadAllBytes: (p) => backingFs.readBytes(p) ?? new Uint8Array(0),
            WriteAllBytes: (p, b) => {
                backingFs.writeBytes(p, b);
            },
            Delete: (p) => {
                backingFs.removeFile(p);
            },
            Move: (from, to) => {
                backingFs.rename(from, to);
            }
        },
        Directory: {
            Exists: (p) => backingFs.directoryExists(p),
            CreateDirectory: (p) => backingFs.ensureDirectory(p),
            Delete: (p) => {
                backingFs.removeDirectory(p);
            },
            Move: (from, to) => {
                backingFs.rename(from, to);
            },
            GetDirectories: (p) => backingFs.listSubdirectories(p).map((name) => `${p}/${name}`)
        }
    };
}

async function testUnityHotUpdatePuertsModuleResolutionAndHooks(): Promise<void> {
    assert.equal(typeof unityHotUpdateSubpathExports.createUnityHotUpdateService, "function");
    assert.equal(typeof unityHotUpdateSubpathExports.resolveUnityHotUpdateModulePath, "function");
    assert.equal(typeof allHotUpdateSubpathExports.unityHotUpdateAdapter.createUnityHotUpdateService, "function");

    const backingFs = new InMemoryHotUpdateFileSystem("/persistent/unity");
    const csharpHost = createMockUnityHost(backingFs);
    const cdn = new MockHttpCdn();
    const baseUrl = "https://cdn.example.com/unity";

    const mjsBytes = encodeUtf8("export const boot = 'patched';");
    const dllBytes = encodeUtf8("HYBRID_CLR_HOTFIX_DLL");
    const catalogBytes = encodeUtf8('{"catalog":"v2"}');

    const mjsMd5 = cdn.putBytes(`${baseUrl}/framework-entry.mjs`, mjsBytes);
    const dllMd5 = cdn.putBytes(`${baseUrl}/aot/Hotfix.dll.bytes`, dllBytes);
    const catMd5 = cdn.putBytes(`${baseUrl}/aa/catalog_2.json`, catalogBytes);

    cdn.putText(
        `${baseUrl}/project.manifest`,
        JSON.stringify({
            version: "2.0.0",
            appId: "unity-demo",
            channel: "android",
            packageUrl: baseUrl,
            assets: {
                "framework-entry.mjs": { path: "framework-entry.mjs", md5: mjsMd5, size: mjsBytes.byteLength },
                "aot/Hotfix.dll.bytes": { path: "aot/Hotfix.dll.bytes", md5: dllMd5, size: dllBytes.byteLength },
                "aa/catalog_2.json": { path: "aa/catalog_2.json", md5: catMd5, size: catalogBytes.byteLength }
            }
        } satisfies ParsedRemoteHotUpdateManifest)
    );

    const mountedDlls: string[] = [];
    const mountedCatalogs: string[] = [];

    const service = unityHotUpdateSubpathExports.createUnityHotUpdateService({
        appId: "unity-demo",
        channel: "android",
        csharpHost,
        remoteManifestUrl: `${baseUrl}/project.manifest`,
        embeddedVersion: "1.0.0",
        downloader: cdn,
        onMountAssemblies: (dlls) => mountedDlls.push(...dlls),
        onMountBundleCatalogs: (cats) => mountedCatalogs.push(...cats)
    });

    const check = await service.checkForUpdate();
    assert.equal(check.hasUpdate, true);
    assert.equal(check.totalFiles, 3);

    const dl = await service.preDownload();
    await service.activate(dl.versionId, { applyRuntime: true });

    const resolvedMjs = unityHotUpdateSubpathExports.resolveUnityHotUpdateModulePath("framework-entry");
    assert.ok(resolvedMjs && resolvedMjs.endsWith("/framework-entry.mjs"));
    assert.equal(unityHotUpdateSubpathExports.resolveUnityHotUpdateModulePath("non-existent-module"), null);
    assert.equal(mountedDlls.length, 1);
    assert.equal(mountedCatalogs.length, 1);
}

async function testCliEngineDetectionAndProjectScaffolding(): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const syncTool = require("../../../scripts/sync-framework-to-project.cjs") as {
        detectTargetEngineProfile: (dir: string) => string | null;
    };

    const tempBase = fs.mkdtempSync(path.join(os.tmpdir(), "fl-fw-cli-test-"));
    try {
        const godotDir = path.join(tempBase, "g");
        fs.mkdirSync(godotDir, { recursive: true });
        fs.writeFileSync(path.join(godotDir, "project.godot"), '[application]\nconfig/name="test"\n', "utf8");
        assert.equal(syncTool.detectTargetEngineProfile(godotDir), "godot");

        const unityDir = path.join(tempBase, "u");
        fs.mkdirSync(path.join(unityDir, "Puer-Project"), { recursive: true });
        assert.equal(syncTool.detectTargetEngineProfile(unityDir), "unity");

        const cocosDir = path.join(tempBase, "c");
        fs.mkdirSync(cocosDir, { recursive: true });
        fs.writeFileSync(path.join(cocosDir, "import-map.json"), '{"imports":{}}', "utf8");
        assert.equal(syncTool.detectTargetEngineProfile(cocosDir), "cocos");
    } finally {
        fs.rmdirSync(tempBase, { recursive: true });
    }
}

async function testResilientStorageDualSlotAndHmacTamperProtection(): Promise<void> {
    // 1. Standard NIST FIPS 180-4 & RFC 4231 test vectors
    assert.equal(
        computeStorageSha256Hex("abc"),
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
    assert.equal(
        computeStorageHmacSha256Hex("key", "The quick brown fox jumps over the lazy dog"),
        "f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8"
    );

    FLFrameworkLaunch.shutdown();
    try {
        const rawBackend = new MemoryStorageBackend();
        const alerts: StorageIntegrityFailureEvent[] = [];
        const resilient = new ResilientStorageBackend(rawBackend, {
            secret: "godmud-cultivation-secret-2026",
            enableDualSlotBackup: true,
            onIntegrityFailure: (evt) => alerts.push(evt)
        });

        const storageMod = FLFrameworkLaunch.getModule(StorageModule);
        storageMod.setNamespace("godmud");
        storageMod.setBackend(resilient);

        const roleCtx = { scope: StorageScopeType.Character, accountId: "acc_1", roleId: "role_1" };
        const walletFullKey = storageMod.resolveKey("wallet", roleCtx).fullKey;

        // First write v1 (spiritStones = 100), then second write v2 (spiritStones = 350)
        storageMod.setJson("wallet", { spiritStones: 100 }, roleCtx);
        storageMod.setJson("wallet", { spiritStones: 350 }, roleCtx);
        assert.deepEqual(storageMod.getJson("wallet", roleCtx), { spiritStones: 350 });

        // Simulate power-loss truncated write on primary slot -> must self-heal from v1 backup!
        rawBackend.setItem(walletFullKey, "{\"__fls\":1,\"seq\":2,\"truncated...");
        const recoveredAfterCrash = storageMod.getJson<{ spiritStones: number }>("wallet", roleCtx);
        assert.deepEqual(recoveredAfterCrash, { spiritStones: 100 });
        assert.equal(alerts.length, 1);
        assert.equal(alerts[0].reason, "corrupted_envelope");
        assert.equal(alerts[0].recoveredFromBackup, true);

        // Write v3 (spiritStones = 500) so backup now holds 100 and primary holds 500
        storageMod.setJson("wallet", { spiritStones: 500 }, roleCtx);
        const rawPrimary = JSON.parse(rawBackend.getItem(walletFullKey)!);
        // Simulate player manually editing "val" in notepad without HMAC secret!
        rawBackend.setItem(walletFullKey, JSON.stringify({
            ...rawPrimary,
            val: JSON.stringify({ spiritStones: 99999999 })
        }));

        const recoveredAfterTamper = storageMod.getJson<{ spiritStones: number }>("wallet", roleCtx);
        assert.deepEqual(recoveredAfterTamper, { spiritStones: 100 });
        assert.equal(alerts.length, 2);
        assert.equal(alerts[1].reason, "signature_mismatch");
        assert.equal(alerts[1].recoveredFromBackup, true);

        // Simulate cross-key replay attack: copy valid signed envelope from "cheapBuff" into "vipPass"
        storageMod.setString("cheapBuff", "true", roleCtx);
        const cheapFullKey = storageMod.resolveKey("cheapBuff", roleCtx).fullKey;
        const vipFullKey = storageMod.resolveKey("vipPass", roleCtx).fullKey;
        rawBackend.setItem(vipFullKey, rawBackend.getItem(cheapFullKey)!);
        assert.equal(storageMod.getString("vipPass", roleCtx), null, "Cross-key replay must fail key-bound HMAC check");

        // Verify clearScope deletes both primary and .__fl_bak slots cleanly
        storageMod.clearScope(roleCtx);
        assert.equal(rawBackend.getAllKeys().length, 0);
    } finally {
        FLFrameworkLaunch.shutdown();
    }
}

async function testOfflineManifestAndGenTableClisEndToEnd(): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { generateHotUpdateManifests } = require("../../../scripts/generate-manifest-cli.cjs") as {
        generateHotUpdateManifests: (opts: Record<string, unknown>) => {
            totalFiles: number;
            manifestHash: string;
            projectManifestPath: string;
            versionManifestPath: string;
        };
    };
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { generateDataTablesFromDir } = require("../../../scripts/generate-datatable-cli.cjs") as {
        generateDataTablesFromDir: (opts: Record<string, unknown>) => {
            tableCount: number;
            writtenJsonFiles: string[];
            generatedTsCode: string;
        };
    };

    const tempBase = fs.mkdtempSync(path.join(os.tmpdir(), "fl-fw-offline-cli-"));
    try {
        // 1. Offline manifest generator -> Godot hot-update service E2E
        const patchSrc = path.join(tempBase, "patch-src");
        const manifestOut = path.join(tempBase, "manifests");
        fs.mkdirSync(path.join(patchSrc, "packs"), { recursive: true });
        const pckContent = encodeUtf8("PCK_FROM_CLI_BUILD");
        fs.writeFileSync(path.join(patchSrc, "packs", "world.pck"), Buffer.from(pckContent));
        fs.writeFileSync(path.join(patchSrc, "packs", "world.pck.uid"), "uid://ignore-me", "utf8");

        const cdnUrl = "https://cdn.example.com/patch/1.5.0/";
        const built = generateHotUpdateManifests({
            srcDir: patchSrc,
            outDir: manifestOut,
            version: "1.5.0",
            packageUrl: cdnUrl,
            appId: "goumud",
            channel: "steam"
        });
        assert.equal(built.totalFiles, 1, ".uid files must be ignored automatically");

        const cdn = new MockHttpCdn();
        cdn.putText(`${cdnUrl}project.manifest`, fs.readFileSync(built.projectManifestPath, "utf8"));
        cdn.putText(`${cdnUrl}version.manifest`, fs.readFileSync(built.versionManifestPath, "utf8"));
        cdn.putBytes(`${cdnUrl}packs/world.pck`, pckContent);

        const mountedPacks: string[] = [];
        const backingFs = new InMemoryHotUpdateFileSystem("user://");
        const godotHost = createMockGodotHost(backingFs, mountedPacks);
        const hu = godotHotUpdateSubpathExports.createGodotHotUpdateService({
            appId: "goumud",
            channel: "steam",
            godotHost,
            remoteManifestUrl: `${cdnUrl}project.manifest`,
            remoteVersionUrl: `${cdnUrl}version.manifest`,
            embeddedVersion: "1.0.0",
            downloader: cdn
        });
        const check = await hu.checkForUpdate();
        assert.equal(check.hasUpdate, true);
        await hu.downloadAndActivate();
        assert.equal(mountedPacks.length, 1);

        // 2. Offline CSV gen-table compiler -> foreign-key error catch & DataTableModule E2E
        const csvDir = path.join(tempBase, "csv");
        const outJsonDir = path.join(tempBase, "json");
        const outTsFile = path.join(tempBase, "generated-tables.ts");
        fs.mkdirSync(csvDir, { recursive: true });

        fs.writeFileSync(
            path.join(csvDir, "Item.csv"),
            [
                "id,code,tags,price",
                "int:pk,string:unique,string[]:group,int",
                "主键,道具编码,标签列表,售价",
                "1001,SWORD_BRONZE,weapon|starter,50",
                "1002,PILL_HEAL,consumable|starter,20"
            ].join("\n"),
            "utf8"
        );

        // Broken foreign key CSV must fail offline at build time!
        fs.writeFileSync(
            path.join(csvDir, "Reward.csv"),
            [
                "id,mainItemId",
                "int:pk,int->Item",
                "主键,主奖励道具",
                "1,9999"
            ].join("\n"),
            "utf8"
        );
        assert.throws(
            () => generateDataTablesFromDir({ srcDir: csvDir, outJsonDir }),
            /Broken foreign key in "Reward#1\.mainItemId"/
        );

        // Fix Reward.csv and compile both JSON & TypeScript definitions
        fs.writeFileSync(
            path.join(csvDir, "Reward.csv"),
            [
                "id,mainItemId,bonusIds",
                "int:pk,int->Item,int[]->Item",
                "主键,主奖励道具,额外奖励",
                "1,1001,1002|0"
            ].join("\n"),
            "utf8"
        );

        const compiled = generateDataTablesFromDir({
            srcDir: csvDir,
            outJsonDir,
            outTsFile,
            version: "2026.12"
        });
        assert.equal(compiled.tableCount, 2);
        assert.ok(compiled.generatedTsCode.includes("export interface ItemRow"));
        assert.ok(compiled.generatedTsCode.includes("byCode: (row) => row.code"));
        assert.ok(compiled.generatedTsCode.includes("targetTable: \"Item\""));

        FLFrameworkLaunch.shutdown();
        const dtMod = FLFrameworkLaunch.getModule(DataTableModule);
        const itemLoaded = dtMod.registerTable<ItemConfigRow>(
            {
                name: "Item",
                uniqueIndexes: { byCode: (r) => r.code },
                groupIndexes: { byTags: (r) => r.tags }
            },
            fs.readFileSync(path.join(outJsonDir, "Item.json"), "utf8")
        );
        assert.equal(itemLoaded.version, "2026.12");
        assert.equal(itemLoaded.getByUniqueIndex("byCode", "SWORD_BRONZE")?.price, 50);
        assert.equal(itemLoaded.getByGroupIndex("byTags", "starter").length, 2);
        FLFrameworkLaunch.shutdown();
    } finally {
        fs.rmdirSync(tempBase, { recursive: true });
    }
}

/**
 * 汇总 v1.4.0 ~ v1.5.0 生态闭环（DataTable 按需子包、Godot/Unity 热更新后端、双槽防篡改存储与离线工程 CLI）回归测试集。
 */
export function createV4EcosystemCompletenessRegressionCases(): RegressionTestCase[] {
    return [
        {
            name: "v4-datatable-indexes-validation-and-transactional-hot-patch",
            run: testDataTableIndexesValidationAndTransactionalHotPatch
        },
        {
            name: "v4-godot-hot-update-pck-mount-differential-and-auto-rollback",
            run: testGodotHotUpdatePckMountDifferentialAndAutoRollback
        },
        {
            name: "v4-unity-hot-update-puerts-module-resolution-and-hooks",
            run: testUnityHotUpdatePuertsModuleResolutionAndHooks
        },
        {
            name: "v4-cli-engine-detection-and-project-scaffolding",
            run: testCliEngineDetectionAndProjectScaffolding
        },
        {
            name: "v5-resilient-storage-dual-slot-and-hmac-tamper-protection",
            run: testResilientStorageDualSlotAndHmacTamperProtection
        },
        {
            name: "v5-offline-manifest-and-gen-table-clis-e2e",
            run: testOfflineManifestAndGenTableClisEndToEnd
        }
    ];
}
