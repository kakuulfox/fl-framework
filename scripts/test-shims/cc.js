class Asset {}

class Prefab extends Asset {}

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
}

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
    instantiate,
    Node,
    Prefab,
    resources
};
