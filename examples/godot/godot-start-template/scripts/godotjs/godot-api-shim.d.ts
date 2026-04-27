/**
 * GodotJS 生成的完整 typings 位于本地 typings/，不会提交到仓库。
 * 这个 shim 只覆盖启动模板脚本用到的最小 API，让 npm run check 在新克隆环境也能通过。
 */
declare module "godot" {
    export class Node {
        set_process(enable: boolean): void;
        _ready(): void;
        _process(delta: number): void;
        _exit_tree(): void;
    }
}
