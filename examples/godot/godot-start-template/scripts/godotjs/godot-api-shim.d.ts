/**
 * GodotJS 生成的完整 typings 位于本地 typings/，不会提交到仓库。
 * 这个 shim 只覆盖启动模板脚本用到的最小 API，让 npm run check 在新克隆环境也能通过。
 */
declare module "godot" {
    export class Node {
        name: string;
        visible: boolean;
        z_index: number;
        add_child(child: Node): void;
        remove_child(child: Node): void;
        get_parent(): Node | null;
        get_child_count(): number;
        get_child(index: number): Node;
        queue_free(): void;
        set_process(enable: boolean): void;
        _ready(): void;
        _process(delta: number): void;
        _exit_tree(): void;
    }

    export class Control extends Node {
        layout_mode: number;
        anchors_preset: number;
        anchor_left: number;
        anchor_top: number;
        anchor_right: number;
        anchor_bottom: number;
        grow_horizontal: number;
        grow_vertical: number;
        custom_minimum_size: Vector2;
    }

    export class Label extends Control {
        text: string;
    }

    export class VBoxContainer extends Control {
    }

    export class Vector2 {
        constructor(x?: number, y?: number);
        x: number;
        y: number;
    }

    export class ResourceLoader {
        static exists(path: string): boolean;
        static load(path: string): unknown;
    }

    export class Engine {
        static get_frames_per_second(): number;
        static get_version_info(): Record<string, unknown>;
    }

    export namespace Performance {
        enum Monitor {
            TIME_FPS = 0,
            TIME_PROCESS = 1,
            TIME_PHYSICS_PROCESS = 2,
            MEMORY_STATIC = 4,
            MEMORY_STATIC_MAX = 5,
            OBJECT_COUNT = 7,
            OBJECT_RESOURCE_COUNT = 8,
            OBJECT_NODE_COUNT = 9,
            OBJECT_ORPHAN_NODE_COUNT = 10,
            RENDER_TOTAL_OBJECTS_IN_FRAME = 11,
            RENDER_TOTAL_PRIMITIVES_IN_FRAME = 12,
            RENDER_TOTAL_DRAW_CALLS_IN_FRAME = 13,
            RENDER_VIDEO_MEM_USED = 14,
            RENDER_TEXTURE_MEM_USED = 15,
            RENDER_BUFFER_MEM_USED = 16
        }
    }

    export class Performance {
        static get_monitor(monitor: Performance.Monitor): number;
    }

    export class OS {
        static get_name(): string;
        static get_distribution_name(): string;
        static get_locale(): string;
        static get_model_name(): string;
        static get_static_memory_usage(): number;
        static get_static_memory_peak_usage(): number;
        static get_memory_info(): Record<string, unknown>;
    }

    export class RenderingServer {
        static get_video_adapter_name(): string;
        static get_video_adapter_vendor(): string;
        static get_video_adapter_api_version(): string;
    }
}
