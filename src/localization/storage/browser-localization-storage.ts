import { ILocalizationStorage } from "../i-localization-storage";
import { LanguageType } from "../language-type";

export class BrowserLocalizationStorage implements ILocalizationStorage {
    constructor(private readonly _storageKey = "fl-framework.language") {
    }

    loadLanguage(): LanguageType | null {
        if (typeof localStorage === "undefined") {
            return null;
        }

        const rawValue = localStorage.getItem(this._storageKey);
        if (rawValue == null || rawValue === "") {
            return null;
        }

        const language = Number(rawValue);
        if (Number.isNaN(language)) {
            return null;
        }
        if (language < LanguageType.Unspecified || language > LanguageType.Vietnamese) {
            return null;
        }
        return language as LanguageType;
    }

    saveLanguage(language: LanguageType): void {
        if (typeof localStorage === "undefined") {
            return;
        }

        localStorage.setItem(this._storageKey, String(language));
    }
}
