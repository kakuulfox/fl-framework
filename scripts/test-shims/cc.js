class Asset {}

class ImageAsset extends Asset {}

class Prefab extends Asset {}

class AudioClip extends Asset {}

class AudioSource {
    constructor() {
        this.node = null;
        this.clip = null;
        this.volume = 1;
        this.loop = false;
        this.playOnAwake = false;
        this.currentTime = 0;
        this.playing = false;
    }

    play() {
        this.playing = true;
    }

    pause() {
        this.playing = false;
    }

    stop() {
        this.playing = false;
        this.currentTime = 0;
    }
}
AudioSource.EventType = {
    STARTED: "started",
    ENDED: "ended"
};

class Texture2D extends Asset {
    constructor() {
        super();
        this.image = null;
        this.destroyed = false;
    }

    destroy() {
        this.destroyed = true;
    }
}

class SpriteFrame extends Asset {
    constructor() {
        super();
        this.texture = null;
        this.destroyed = false;
    }

    destroy() {
        this.destroyed = true;
    }

    static createWithImage(imageAsset) {
        const texture = new Texture2D();
        texture.image = imageAsset;
        const spriteFrame = new SpriteFrame();
        spriteFrame.texture = texture;
        return spriteFrame;
    }
}

class Sprite {
    constructor() {
        this.spriteFrame = null;
    }
}

class Camera {
    constructor() {
        this.node = null;
        this.priority = 0;
        this.visibility = 0;
        this.clearFlags = 0;
        this.projection = Camera.ProjectionType.ORTHO;
        this.orthoHeight = 0;
        this.near = 0;
        this.far = 0;
    }
}
Camera.ClearFlag = {
    DEPTH_ONLY: 1
};
Camera.ProjectionType = {
    ORTHO: 1
};

class Canvas {
    constructor() {
        this.node = null;
        this.cameraComponent = null;
        this.alignCanvasWithScreen = false;
    }
}

class UITransform {
    constructor() {
        this.node = null;
        this.contentSize = { width: 0, height: 0 };
    }

    setContentSize(width, height) {
        this.contentSize = { width, height };
    }
}

class Node {
    constructor(name = "") {
        this.name = name;
        this.children = [];
        this.parent = null;
        this.active = true;
        this.layer = 0;
        this._components = new Map();
        this._position = { x: 0, y: 0, z: 0 };
        this._siblingIndex = 0;
    }

    addChild(child) {
        child.parent = this;
        this.children.push(child);
    }

    setParent(parent) {
        this.removeFromParent();
        if (parent) {
            parent.addChild(this);
        }
    }

    addComponent(componentType) {
        const component = new componentType();
        component.node = this;
        this._components.set(componentType, component);
        return component;
    }

    getChildByName(name) {
        return this.children.find(child => child.name === name) ?? null;
    }

    getComponent(componentType) {
        return this._components.get(componentType) ?? null;
    }

    once(_eventName, callback) {
        this._destroyCallback = callback;
    }

    on(eventName, callback) {
        if (!this._listeners) {
            this._listeners = new Map();
        }
        const set = this._listeners.get(eventName) ?? new Set();
        set.add(callback);
        this._listeners.set(eventName, set);
    }

    off(eventName, callback) {
        this._listeners?.get(eventName)?.delete(callback);
    }

    emit(eventName, ...args) {
        const set = this._listeners?.get(eventName);
        if (set) {
            for (const fn of Array.from(set)) {
                fn(...args);
            }
        }
    }

    removeFromParent() {
        if (!this.parent) {
            return;
        }

        const index = this.parent.children.indexOf(this);
        if (index >= 0) {
            this.parent.children.splice(index, 1);
        }
        this.parent = null;
    }

    destroy() {
        if (typeof this._destroyCallback === "function") {
            const callback = this._destroyCallback;
            this._destroyCallback = null;
            callback();
        }
    }

    setPosition(x, y, z = 0) {
        this._position = { x, y, z };
    }

    setSiblingIndex(index) {
        if (this.parent && Array.isArray(this.parent.children)) {
            const children = this.parent.children;
            const currentIdx = children.indexOf(this);
            if (currentIdx >= 0) {
                children.splice(currentIdx, 1);
                const clamped = Math.max(0, Math.min(index < 0 ? children.length : index, children.length));
                children.splice(clamped, 0, this);
                for (let i = 0; i < children.length; i += 1) {
                    children[i]._siblingIndex = i;
                }
                return;
            }
        }
        this._siblingIndex = index;
    }
}
Node.EventType = {
    NODE_DESTROYED: "node-destroyed"
};

class Component {
    constructor() {
        this.node = new Node();
    }
}

class BlockInputEvents extends Component {}

class Bundle {
    load(path, type, onProgress, onComplete) {
        if (typeof onProgress === "function") {
            onProgress(1, 1, null);
        }

        if (typeof onComplete === "function") {
            onComplete(null, new Asset());
        }
    }
}

class AssetManager {}
AssetManager.Bundle = Bundle;

const assetManager = {
    loadBundle(bundleName, onComplete) {
        if (typeof onComplete === "function") {
            onComplete(null, new Bundle());
        }
    },
    loadRemote(url, options, onComplete) {
        const callback = typeof options === "function" ? options : onComplete;
        if (typeof callback === "function") {
            callback(null, new Asset());
        }
    }
};

const resources = new Bundle();

function instantiate(prefab) {
    return new Node(prefab && typeof prefab.name === "string" ? prefab.name : "");
}

const _decorator = {
    ccclass() {
        return function identity(target) {
            return target;
        };
    },
    property() {
        return function noop() {
        };
    }
};

const Layers = {
    Enum: {
        DEFAULT: 0,
        UI_2D: 1 << 25
    },
    BitMask: {
        UI_2D: 1 << 25
    }
};

const view = {
    getDesignResolutionSize() {
        return { width: 1280, height: 720 };
    },
    getVisibleSize() {
        return { width: 1280, height: 720 };
    }
};

class LocalStorageShim {
    constructor() {
        this._items = new Map();
    }

    get length() {
        return this._items.size;
    }

    key(index) {
        return Array.from(this._items.keys())[index] ?? null;
    }

    getItem(key) {
        return this._items.get(key) ?? null;
    }

    setItem(key, value) {
        this._items.set(key, String(value));
    }

    removeItem(key) {
        this._items.delete(key);
    }

    clear() {
        this._items.clear();
    }
}

const sys = {
    localStorage: new LocalStorageShim()
};

const native = {};

module.exports = {
    _decorator,
    Asset,
    AssetManager,
    assetManager,
    AudioClip,
    AudioSource,
    BlockInputEvents,
    Bundle,
    Camera,
    Canvas,
    Component,
    ImageAsset,
    instantiate,
    Layers,
    native,
    Node,
    Prefab,
    Sprite,
    SpriteFrame,
    sys,
    Texture2D,
    UITransform,
    view,
    resources
};
