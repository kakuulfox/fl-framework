import * as fl from "../../../src/fl-framework-core";

/**
 * Godot 实体分组帮助器。
 * 用于向框架暴露宿主实体分组根节点。
 */
export class GodotEntityGroupHelper implements fl.Entity.IEntityGroupHelper {
    /**
     * 创建 Godot 实体分组帮助器。
     * @param hostRoot 宿主分组根节点。
     */
    constructor(public readonly hostRoot?: Object) {
    }
}
