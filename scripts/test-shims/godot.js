class GodotObject {
}

class RefCounted extends GodotObject {
}

class Resource extends RefCounted {
    constructor(path = "") {
        super();
        this.resource_path = path;
    }
}

class Node extends GodotObject {
    constructor(name = "") {
        super();
        this.name = name;
        this.visible = true;
        this.z_index = 0;
        this.process_mode = 0;
        this._children = [];
        this._parent = null;
        this._queuedForDeletion = false;
        this._signals = new Map();
    }

    add_child(node) {
        if (node._parent) {
            node._parent.remove_child(node);
        }
        node._parent = this;
        this._children.push(node);
    }

    remove_child(node) {
        const index = this._children.indexOf(node);
        if (index >= 0) {
            this._children.splice(index, 1);
            node._parent = null;
        }
    }

    get_parent() {
        return this._parent;
    }

    get_child_count() {
        return this._children.length;
    }

    get_child(index) {
        return this._children[index] || null;
    }

    move_child(node, toPosition) {
        const index = this._children.indexOf(node);
        if (index < 0) {
            return;
        }
        this._children.splice(index, 1);
        const clamped = Math.max(0, Math.min(toPosition, this._children.length));
        this._children.splice(clamped, 0, node);
    }

    queue_free() {
        this._queuedForDeletion = true;
        if (this._parent) {
            this._parent.remove_child(this);
        }
    }

    is_queued_for_deletion() {
        return this._queuedForDeletion;
    }

    get_node_or_null(path) {
        return this._children.find(child => child.name === path) || null;
    }

    find_child(pattern) {
        return this._children.find(child => child.name === pattern) || null;
    }

    set_process_input() {
    }

    connect(signal, callable) {
        this._signals.set(signal, callable);
        return 0;
    }

    disconnect(signal, callable) {
        if (this._signals.get(signal) === callable) {
            this._signals.delete(signal);
        }
    }

    emit_signal(signal, ...args) {
        const callable = this._signals.get(signal);
        if (typeof callable === "function") {
            callable(...args);
        }
    }
}

class CanvasLayer extends Node {
}

class Control extends Node {
    constructor(name = "") {
        super(name);
        this.mouse_filter = Control.MouseFilter.MOUSE_FILTER_STOP;
        this.anchor_left = 0;
        this.anchor_top = 0;
        this.anchor_right = 0;
        this.anchor_bottom = 0;
        this.offset_left = 0;
        this.offset_top = 0;
        this.offset_right = 0;
        this.offset_bottom = 0;
        this.grow_horizontal = 0;
        this.grow_vertical = 0;
        this.size = null;
        this.gui_input = {
            connect: listener => {
                this._signals.set("gui_input", listener);
            },
            disconnect: listener => {
                if (this._signals.get("gui_input") === listener) {
                    this._signals.delete("gui_input");
                }
            }
        };
    }
}

Control.MouseFilter = {
    MOUSE_FILTER_STOP: 0,
    MOUSE_FILTER_PASS: 1,
    MOUSE_FILTER_IGNORE: 2
};

class Color {
    constructor(r = 0, g = 0, b = 0, a = 1) {
        this.r = r;
        this.g = g;
        this.b = b;
        this.a = a;
    }
}

class ColorRect extends Control {
    constructor(name = "") {
        super(name);
        this.color = new Color();
    }
}

class InputEvent extends GodotObject {
}

class InputEventMouseButton extends InputEvent {
    constructor() {
        super();
        this.button_index = 1;
        this.pressed = false;
    }
}

class PackedScene extends Resource {
    constructor(factory = () => new Control("PackedSceneInstance")) {
        super();
        this._factory = factory;
    }

    can_instantiate() {
        return true;
    }

    instantiate() {
        return this._factory();
    }
}

class ResourceLoader extends GodotObject {
    static _registry = new Map();

    static exists(path) {
        return this._registry.has(path);
    }

    static has_cached(path) {
        return this._registry.has(path);
    }

    static load(path) {
        return this._registry.get(path) || null;
    }

    static load_threaded_request() {
        return 0;
    }

    static __setResource(path, resource) {
        this._registry.set(path, resource);
    }

    static __clear() {
        this._registry.clear();
    }
}

ResourceLoader.CacheMode = {
    CACHE_MODE_IGNORE: 0,
    CACHE_MODE_REUSE: 1,
    CACHE_MODE_REPLACE: 2
};

class Vector2 {
    constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
    }
}

class Vector3 {
    constructor(x = 0, y = 0, z = 0) {
        this.x = x;
        this.y = y;
        this.z = z;
    }
}

module.exports = {
    Object: GodotObject,
    RefCounted,
    Resource,
    Node,
    CanvasLayer,
    Control,
    Color,
    ColorRect,
    InputEvent,
    InputEventMouseButton,
    PackedScene,
    ResourceLoader,
    Vector2,
    Vector3
};
