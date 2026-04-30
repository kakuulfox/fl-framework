import { Node } from "godot";
import {
    createGodotStartTemplateEntry,
    type GodotStartTemplateEntry
} from "../app/index.js";
import {
    createGodotRuntimeRoots,
    dispatchGodotRuntimePointerPress,
    disposeGodotRuntimeHandles,
    GodotRuntimeAssetBridge,
    GodotRuntimeProfilerHostAdapter,
    instantiateGodotRuntimeNode
} from "./godot-runtime-bridge.js";
import type { GodotTemplateRuntimeRoots } from "../app/host/godot-template-host.js";

/**
 * GodotJS 场景脚本入口。
 * 这个节点挂在 main.tscn 里，负责把 Godot 生命周期转成 fl-framework 的 start/update/shutdown。
 */
export default class FrameworkEntryNode extends Node {
    private _entry: GodotStartTemplateEntry | null = null;
    private _roots: GodotTemplateRuntimeRoots | null = null;
    private _started = false;

    _ready(): void {
        this.startFramework();
        this.set_process(true);
        (this as unknown as { set_process_input?(enabled: boolean): void }).set_process_input?.(true);
        (this as unknown as { set_process_unhandled_input?(enabled: boolean): void }).set_process_unhandled_input?.(true);
    }

    _process(delta: number): void {
        if (!this._started || !this._entry) {
            return;
        }

        this._entry.update(delta);
    }

    _input(event: unknown): void {
        dispatchGodotRuntimePointerPress(event);
    }

    _unhandled_input(event: unknown): void {
        dispatchGodotRuntimePointerPress(event);
    }

    _exit_tree(): void {
        this.shutdownFramework();
    }

    startFramework(): void {
        if (this._entry) {
            return;
        }

        this._entry = createGodotStartTemplateEntry();
        this._roots = createGodotRuntimeRoots(this);
        this._entry.start({
            roots: this._roots,
            assetBridge: new GodotRuntimeAssetBridge(),
            instantiateNode: instantiateGodotRuntimeNode,
            profilerHostAdapter: new GodotRuntimeProfilerHostAdapter(this._roots)
        });
        this._started = true;
        console.log("[fl-framework][godot-start-template] GodotJS FrameworkEntryNode started.");
    }

    shutdownFramework(): void {
        if (!this._entry) {
            return;
        }

        this._entry.shutdown();
        disposeGodotRuntimeHandles();
        this._entry = null;
        this._roots = null;
        this._started = false;
        console.log("[fl-framework][godot-start-template] GodotJS FrameworkEntryNode shutdown.");
    }

    captureProfilerText(): string {
        return this._entry?.captureProfilerText() ?? "GodotStartTemplateEntry has not started.";
    }

    dumpRuntimeTree(): string {
        return this._roots?.runtimeRoot.dumpTree?.().join("\n")
            ?? this._entry?.dumpRuntimeTree()
            ?? "GodotStartTemplateEntry has not started.";
    }
}
