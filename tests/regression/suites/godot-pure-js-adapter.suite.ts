import * as assert from "node:assert/strict";

import { GodotAssetHelper } from "../../../adapter/godot/asset/godot-asset-helper";
import { GodotResourceLoaderAssetBridge } from "../../../adapter/godot/asset/godot-resource-loader-asset-bridge";
import { bootstrapGodotFramework } from "../../../adapter/godot/bootstrap/godot-framework-bootstrap";
import { GodotEntityHelper } from "../../../adapter/godot/entity/godot-entity-helper";
import { GodotJsonNetworkCodec, GodotNetworkChannelHelper } from "../../../adapter/godot/network/godot-network-channel-helper";
import { configureGodotHostBindings, getGodotHostBindings } from "../../../adapter/godot/runtime/godot-host-registry";
import { instantiateGodotNativeNode } from "../../../adapter/godot/runtime/godot-native-node-handle";
import { GodotUICtrlHelper } from "../../../adapter/godot/ui/godot-ui-ctrl-helper";
import { applyGodotMaskVisual, bindGodotMaskClose, ensureGodotMaskNode } from "../../../adapter/godot/ui/godot-ui-mask-helper";
import { FLFrameworkLaunch } from "../../../src/base/fl-framework-launch";
import { HttpCodeEnum } from "../../../src/http/http-enum";
import { StreamNetChannel } from "../../../src/network/impl/stream/stream-net-channel";
import { RegressionTestCase } from "./types";

class CamelCaseCustomGodotNode {
    public name: string;
    public visible = true;
    public zIndex = 0;
    public mouseFilter = 0;
    public color: { r: number; g: number; b: number; a: number } = { r: 0, g: 0, b: 0, a: 1 };

    private _parent: CamelCaseCustomGodotNode | null = null;
    private readonly _children: CamelCaseCustomGodotNode[] = [];
    private _queuedFree = false;
    private readonly _signals = new Map<string, (event?: unknown) => void>();

    constructor(name = "Node") {
        this.name = name;
    }

    addChild(child: CamelCaseCustomGodotNode): void {
        if (child._parent) {
            child._parent.removeChild(child);
        }
        child._parent = this;
        this._children.push(child);
    }

    removeChild(child: CamelCaseCustomGodotNode): void {
        const index = this._children.indexOf(child);
        if (index >= 0) {
            this._children.splice(index, 1);
            child._parent = null;
        }
    }

    moveChild(child: CamelCaseCustomGodotNode, toIndex: number): void {
        const index = this._children.indexOf(child);
        if (index < 0) {
            return;
        }
        this._children.splice(index, 1);
        this._children.splice(Math.max(0, Math.min(toIndex, this._children.length)), 0, child);
    }

    getParent(): CamelCaseCustomGodotNode | null {
        return this._parent;
    }

    getChildCount(): number {
        return this._children.length;
    }

    getChild(index: number): CamelCaseCustomGodotNode | null {
        return this._children[index] ?? null;
    }

    getNodeOrNull(path: string): CamelCaseCustomGodotNode | null {
        return this._children.find((item) => item.name === path) ?? null;
    }

    queueFree(): void {
        this._queuedFree = true;
        if (this._parent) {
            this._parent.removeChild(this);
        }
    }

    isQueuedForDeletion(): boolean {
        return this._queuedFree;
    }

    connect(signalName: string, listener: (event?: unknown) => void): void {
        this._signals.set(signalName, listener);
    }

    disconnect(signalName: string, listener: (event?: unknown) => void): void {
        if (this._signals.get(signalName) === listener) {
            this._signals.delete(signalName);
        }
    }

    emitSignal(signalName: string, payload?: unknown): void {
        this._signals.get(signalName)?.(payload);
    }
}

async function testCustomGodotJsPureInjectionCamelCaseRuntime(): Promise<void> {
    FLFrameworkLaunch.shutdown();
    configureGodotHostBindings(null);

    const resourceMap = new Map<string, Object>();
    resourceMap.set("res://ui/camel_home.tscn", {
        canInstantiate: () => true,
        instantiate: () => new CamelCaseCustomGodotNode("CamelHomePanel")
    });

    try {
        const pageRoot = new CamelCaseCustomGodotNode("PageRoot");
        const entityRoot = new CamelCaseCustomGodotNode("EntityRoot");

        const bridge = new GodotResourceLoaderAssetBridge({
            validateExists: true
        });
        const assetHelper = new GodotAssetHelper({ bridge });
        const uiCtrlHelper = new GodotUICtrlHelper({}, instantiateGodotNativeNode);
        const entityHelper = new GodotEntityHelper({}, instantiateGodotNativeNode);

        const context = bootstrapGodotFramework({
            assetHelper,
            uiCtrlHelper,
            entityHelper,
            pageRoot,
            entityGroupRoot: entityRoot,
            hostBindings: {
                resourceLoader: {
                    hasCached: (path) => resourceMap.has(path),
                    load: <T = Object>(path: string) => (resourceMap.get(path) as T | undefined) ?? null
                },
                createMaskNode: (name) => new CamelCaseCustomGodotNode(name) as any,
                createColor: (r, g, b, a) => ({ r, g, b, a }),
                mouseFilterStop: 10,
                mouseFilterIgnore: 20
            },
            httpTransportBackend: {
                send: () => Promise.resolve({
                    status: HttpCodeEnum.SUCCESS,
                    httpStatus: 200,
                    statusText: "OK",
                    headers: {},
                    data: { customGodotHttp: true }
                })
            },
            networkChannelHelper: new GodotNetworkChannelHelper(new GodotJsonNetworkCodec()),
            networkChannelId: 77,
            networkChannelOptions: {
                transportMode: "stream"
            }
        });

        // Lean default: profilerModule is null unless explicitly installed
        assert.equal(context.profilerModule, null);
        assert.equal(getGodotHostBindings() != null, true);

        // Verify resource loader bridge + camelCase node instantiation & reparenting
        const prefab = await bridge.loadPrefab({
            packageName: "resources",
            assetPath: "ui/camel_home",
            logicalAddress: "resources/ui/camel_home",
            cacheKey: "resources_ui/camel_home",
            sourceBundleName: "resources",
            sourceAssetName: "ui/camel_home",
            operation: "prefab",
            resourceKey: "res://ui/camel_home.tscn"
        });
        const handle = instantiateGodotNativeNode(prefab);
        handle.reparent(pageRoot);
        handle.setDepth(55);
        assert.equal((handle.node as unknown as CamelCaseCustomGodotNode).getParent(), pageRoot);
        assert.equal((handle.node as unknown as CamelCaseCustomGodotNode).zIndex, 55);

        // Verify pure-JS mask helper with camelCase node & custom mouseFilter constants
        const mask = ensureGodotMaskNode(pageRoot as any, "CustomMask") as unknown as CamelCaseCustomGodotNode;
        applyGodotMaskVisual(mask as any, {
            enabled: true,
            blockInput: true,
            color: "#ff8000",
            opacity: 255
        });
        let closed = 0;
        bindGodotMaskClose(mask as any, () => {
            closed += 1;
        }, { closeOnMaskTap: true } as any);
        mask.emitSignal("gui_input", { pressed: false });

        assert.equal(pageRoot.getChild(0), mask);
        assert.equal(mask.mouseFilter, 10);
        assert.equal(Math.round(mask.color.r * 255), 255);
        assert.equal(Math.round(mask.color.g * 255), 128);
        assert.equal(closed, 1);

        // Verify dispose calls camelCase queueFree()
        handle.dispose();
        assert.equal((handle.node as unknown as CamelCaseCustomGodotNode).isQueuedForDeletion(), true);

        // Verify bootstrap wired HTTP backend and StreamNetChannel
        const httpResp = await context.httpModule.get<{ customGodotHttp: boolean }>("https://example.com/status");
        assert.deepEqual(httpResp, { customGodotHttp: true });
        assert.equal(context.networkModule.getNetChannel(77) instanceof StreamNetChannel, true);
    } finally {
        configureGodotHostBindings(null);
        FLFrameworkLaunch.shutdown();
    }
}

export function createGodotPureJsAdapterRegressionCases(): RegressionTestCase[] {
    return [
        { name: "godot pure js host bindings support camelCase custom runtime without godot module", run: testCustomGodotJsPureInjectionCamelCaseRuntime }
    ];
}
