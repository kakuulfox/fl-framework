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
    }

    export class Label extends Control {
        text: string;
    }

    export class ResourceLoader {
        static exists(path: string): boolean;
        static load(path: string): unknown;
    }
}
