import { AssetConfig } from '../config/AssetConfig';
import { PARCEL_LIST } from '../config/ParcelConfig';

export class ResourceManager {
    private static instance: ResourceManager | null = null;
    private spriteFrames: { [path: string]: cc.SpriteFrame } = {};
    private audioClips: { [path: string]: cc.AudioClip } = {};
    private loaded = false;

    public static getInstance(): ResourceManager {
        if (!ResourceManager.instance) {
            ResourceManager.instance = new ResourceManager();
        }
        return ResourceManager.instance;
    }

    public isLoaded(): boolean {
        return this.loaded;
    }

    public loadSingleSprite(path: string, onDone: (frame: cc.SpriteFrame | null) => void): void {
        if (this.spriteFrames[path]) {
            onDone(this.spriteFrames[path]);
            return;
        }
        const self = this;
        cc.resources.load(path, cc.SpriteFrame, function (err: Error, frame: cc.SpriteFrame) {
            if (!err && frame) {
                self.spriteFrames[path] = frame;
                onDone(frame);
            } else {
                onDone(null);
            }
        });
    }

    public preloadAll(onComplete: () => void, onProgress?: (ratio: number) => void): void {
        if (this.loaded) {
            if (onProgress) onProgress(1);
            onComplete();
            return;
        }

        const texturePaths: string[] = [
            AssetConfig.MYSTERY_TEXTURE,
            AssetConfig.SHELF_CELL,
            AssetConfig.SHELF_LOCK_TAPE,
            AssetConfig.SHELF_CABINET_FRAME,
            AssetConfig.BUFFER_TRAY,

            AssetConfig.BG_HOME,
            AssetConfig.BG_GAME_DAY,
            AssetConfig.BG_GAME_NIGHT,
            AssetConfig.BG_GAME_RAIN,
            AssetConfig.HOME_TITLE_BANNER,
            AssetConfig.chapterBanner(1),
            AssetConfig.chapterBanner(2),
            AssetConfig.chapterBanner(3),
            AssetConfig.chapterBanner(4),
            AssetConfig.chapterBanner(5),
            AssetConfig.chapterBanner(6),

            AssetConfig.UI_STAR_ON,
            AssetConfig.UI_STAR_OFF,
            AssetConfig.UI_PANEL,
            AssetConfig.UI_TITLE_RIBBON,
            AssetConfig.UI_BTN_PRIMARY,
            AssetConfig.UI_BTN_SECONDARY,
            AssetConfig.UI_BTN_GREEN,
            AssetConfig.UI_BTN_CREAM,
            AssetConfig.UI_BTN_CLOSE,

            AssetConfig.UI_LASER,
            AssetConfig.UI_SPARKLE,
            AssetConfig.FX_SEALED_BOX,
            AssetConfig.FX_TAPE_RIP,

            AssetConfig.ICON_PROP_UNDO,
            AssetConfig.ICON_PROP_SHUFFLE,
            AssetConfig.ICON_PROP_AUTOPACK,
            AssetConfig.ICON_PROP_ADDTIME,
            AssetConfig.ICON_PAUSE,
            AssetConfig.ICON_CODEX,
            AssetConfig.ICON_TIMER,
            AssetConfig.ICON_AD_VIDEO,
            AssetConfig.ICON_HAND_POINTER,
            AssetConfig.ICON_LOCK_SMALL,
            AssetConfig.ICON_SFX_ON,
            AssetConfig.ICON_SFX_OFF,
            AssetConfig.ICON_VIBRATE_ON,
            AssetConfig.ICON_VIBRATE_OFF,
            AssetConfig.ICON_COMBO_FIRE,

            AssetConfig.BADGE_BOSS,
            AssetConfig.BADGE_RUSH,
            AssetConfig.BADGE_BONUS,
            AssetConfig.BADGE_THEME,

            AssetConfig.ICON_LEADERBOARD,
            AssetConfig.ICON_FRIENDS,
            AssetConfig.ICON_TOTAL_STARS,
            AssetConfig.ICON_ENDLESS,
            AssetConfig.ICON_SHARE,
            AssetConfig.MEDAL_GOLD,
            AssetConfig.MEDAL_SILVER,
            AssetConfig.MEDAL_BRONZE,
            AssetConfig.tierBadge(1),
            AssetConfig.tierBadge(2),
            AssetConfig.tierBadge(3),
            AssetConfig.tierBadge(4),
            AssetConfig.tierBadge(5),

            AssetConfig.HOME_HERO_COUNTER,
            AssetConfig.HOME_BOTTOM_DOCK,
            AssetConfig.UI_CIRCLE_BTN,
            AssetConfig.ICON_CAT_COIN,
            AssetConfig.ICON_NAV_LEVELS,
            AssetConfig.ICON_NAV_RANK,
            AssetConfig.ICON_NAV_CODEX,

            AssetConfig.MASCOT_HAPPY,
            AssetConfig.MASCOT_SWEAT,
            AssetConfig.MASCOT_LOADING,
        ];
        for (let i = 0; i < PARCEL_LIST.length; i++) {
            texturePaths.push(AssetConfig.parcelTexture(PARCEL_LIST[i].id));
        }

        const audioPaths: string[] = [
            AssetConfig.AUDIO.PICKUP,
            AssetConfig.AUDIO.PLACE,
            AssetConfig.AUDIO.SCAN_MATCH,
            AssetConfig.AUDIO.COMBO_HIGH,
            AssetConfig.AUDIO.REPLENISH,
            AssetConfig.AUDIO.UNLOCK,
            AssetConfig.AUDIO.CLICK,
            AssetConfig.AUDIO.VICTORY,
            AssetConfig.AUDIO.FAIL,
            AssetConfig.AUDIO.TICK,
        ];

        const self = this;
        const total = texturePaths.length + audioPaths.length;
        let finished = 0;
        const doneOne = function () {
            finished += 1;
            if (onProgress) {
                onProgress(finished / Math.max(1, total));
            }
            if (finished >= total) {
                self.loaded = true;
                onComplete();
            }
        };

        for (let i = 0; i < texturePaths.length; i++) {
            (function (path: string) {
                cc.resources.load(path, cc.SpriteFrame, function (err: Error, frame: cc.SpriteFrame) {
                    if (!err && frame) {
                        self.spriteFrames[path] = frame;
                    } else {
                        cc.warn('Failed to load SpriteFrame:', path, err);
                    }
                    doneOne();
                });
            })(texturePaths[i]);
        }

        for (let i = 0; i < audioPaths.length; i++) {
            (function (path: string) {
                cc.resources.load(path, cc.AudioClip, function (err: Error, clip: cc.AudioClip) {
                    if (!err && clip) {
                        self.audioClips[path] = clip;
                    } else {
                        cc.warn('Failed to load AudioClip:', path, err);
                    }
                    doneOne();
                });
            })(audioPaths[i]);
        }
    }

    public getSpriteFrame(path: string): cc.SpriteFrame | null {
        return this.spriteFrames[path] || null;
    }

    public getAudioClip(path: string): cc.AudioClip | null {
        return this.audioClips[path] || null;
    }
}
