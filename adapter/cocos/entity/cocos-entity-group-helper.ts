import { Node } from "cc";
import { Entity } from "../../../src/fl-framework-core";

export class CocosEntityGroupHelper implements Entity.IEntityGroupHelper {
    constructor(public readonly root: Node) {
    }
}

