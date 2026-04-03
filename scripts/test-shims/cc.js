class Asset {}

class ImageAsset extends Asset {}

class Prefab extends Asset {}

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

class Node {
    constructor(name = "") {
        this.name = name;
        this.children = [];
        this.parent = null;
        this.active = true;
    }

    addChild(child) {
        child.parent = this;
        this.children.push(child);
    }

    once(_eventName, callback) {
        this._destroyCallback = callback;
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
}
Node.EventType = {
    NODE_DESTROYED: "node-destroyed"
};

class Component {
    constructor() {
        this.node = new Node();
    }
}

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

function instantiate() {
    return new Node();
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

module.exports = {
    _decorator,
    Asset,
    AssetManager,
    assetManager,
    Bundle,
    Component,
    ImageAsset,
    instantiate,
    Node,
    Prefab,
    Sprite,
    SpriteFrame,
    Texture2D,
    resources
};
