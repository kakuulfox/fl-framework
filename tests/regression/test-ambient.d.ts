declare module "node:assert/strict" {
    import assert = require("assert");
    export = assert;
}

declare module "node:crypto" {
    import crypto = require("crypto");
    export = crypto;
}

declare module "node:fs" {
    import fs = require("fs");
    export = fs;
}

declare module "node:path" {
    import path = require("path");
    export = path;
}

declare module "godot" {
    export class Object {
    }

    export class RefCounted extends Object {
    }

    export class Resource extends RefCounted {
        resource_path?: string;
    }

    export class Node extends Object {
        name: string;
        visible: boolean;
        z_index: number;
        process_mode: number;
        position?: Vector2 | Vector3 | Object;
        rotation?: number | Vector3 | Object;
        scale?: Vector2 | Vector3 | Object;
        transform?: Object;
        modulate?: Color | Object;

        constructor(name?: string);

        add_child(node: Node, force_readable_name?: boolean, internal?: number): void;
        remove_child(node: Node): void;
        get_parent(): Node | null;
        get_child_count(): number;
        get_child(index: number): Node | null;
        move_child(node: Node, to_position: number): void;
        queue_free(): void;
        is_queued_for_deletion(): boolean;
        get_node_or_null(path: string): Node | null;
        find_child(pattern: string, recursive?: boolean, owned?: boolean): Node | null;
        set_process_input(enable: boolean): void;
        connect(signal: string, callable: unknown, flags?: number): number;
        disconnect(signal: string, callable: unknown): void;
        emit_signal(signal: string, ...args: unknown[]): void;
        play?(animationName: string, customBlend?: number, customSpeed?: number, fromEnd?: boolean): void;
        stop?(reset?: boolean): void;
    }

    export class CanvasLayer extends Node {
        layer: number;
    }

    export class Control extends Node {
        mouse_filter: Control.MouseFilter;
        anchor_left: number;
        anchor_top: number;
        anchor_right: number;
        anchor_bottom: number;
        offset_left: number;
        offset_top: number;
        offset_right: number;
        offset_bottom: number;
        grow_horizontal: number;
        grow_vertical: number;
        custom_minimum_size?: Vector2;
        size?: Vector2;
    }

    export namespace Control {
        export enum MouseFilter {
            MOUSE_FILTER_STOP = 0,
            MOUSE_FILTER_PASS = 1,
            MOUSE_FILTER_IGNORE = 2
        }
    }

    export class Color {
        r: number;
        g: number;
        b: number;
        a: number;

        constructor(r?: number, g?: number, b?: number, a?: number);
    }

    export class ColorRect extends Control {
        color: Color;
    }

    export class InputEvent extends Object {
    }

    export class InputEventMouseButton extends InputEvent {
        button_index: number;
        pressed: boolean;
    }

    export class PackedScene<TNode extends Node = Node> extends Resource {
        constructor(factory?: () => TNode);
        can_instantiate(): boolean;
        instantiate(edit_state?: number): TNode;
    }

    export class ResourceLoader extends Object {
        static exists(path: string, type_hint?: string): boolean;
        static has_cached(path: string): boolean;
        static load<T extends Resource = Resource>(path: string, type_hint?: string, cache_mode?: ResourceLoader.CacheMode | number): T | null;
        static load_threaded_request(path: string, type_hint?: string, use_sub_threads?: boolean, cache_mode?: ResourceLoader.CacheMode | number): number;
        static load_threaded_get_status(path: string, progress?: number[]): number;
        static load_threaded_get<T extends Resource = Resource>(path: string): T | null;
    }

    export namespace ResourceLoader {
        export enum CacheMode {
            CACHE_MODE_IGNORE = 0,
            CACHE_MODE_REUSE = 1,
            CACHE_MODE_REPLACE = 2
        }
    }

    export class Vector2 {
        x: number;
        y: number;

        constructor(x?: number, y?: number);
    }

    export class Vector3 {
        x: number;
        y: number;
        z: number;

        constructor(x?: number, y?: number, z?: number);
    }
}
