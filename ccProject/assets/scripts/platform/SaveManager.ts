import { GAME_CONSTANTS } from '../config/LevelConfig';
import { getParcelsUnlockedAtLevel } from '../config/ParcelConfig';

export type PropKey = 'undo' | 'shuffle' | 'autoPack' | 'addTime';

export interface SaveData {
    version: number;
    currentLevel: number;
    levelStars: { [level: number]: number };
    levelBestScores: { [level: number]: number };
    endlessBestWave: number;
    endlessBestScore: number;
    coins: number;
    unlockedParcels: string[];
    items: {
        undo: number;
        shuffle: number;
        autoPack: number;
        addTime: number;
    };
    settings: {
        sfxEnabled: boolean;
        vibrateEnabled: boolean;
    };
}

const STORAGE_KEY = 'express_sort_save_v1';

export class SaveManager {
    private static instance: SaveManager | null = null;
    private data: SaveData;

    private constructor() {
        this.data = this.load();
    }

    public static getInstance(): SaveManager {
        if (!SaveManager.instance) {
            SaveManager.instance = new SaveManager();
        }
        return SaveManager.instance;
    }

    private createDefault(): SaveData {
        const initialParcels = getParcelsUnlockedAtLevel(1).map(function (p) {
            return p.id;
        });
        return {
            version: 1,
            currentLevel: 1,
            levelStars: {},
            levelBestScores: {},
            endlessBestWave: 0,
            endlessBestScore: 0,
            coins: GAME_CONSTANTS.INITIAL_COINS,
            unlockedParcels: initialParcels,
            items: {
                undo: GAME_CONSTANTS.INITIAL_PROP_COUNT,
                shuffle: GAME_CONSTANTS.INITIAL_PROP_COUNT,
                autoPack: GAME_CONSTANTS.INITIAL_PROP_COUNT,
                addTime: GAME_CONSTANTS.INITIAL_PROP_COUNT,
            },
            settings: {
                sfxEnabled: true,
                vibrateEnabled: true,
            },
        };
    }

    private load(): SaveData {
        const def = this.createDefault();
        try {
            const raw = cc.sys.localStorage.getItem(STORAGE_KEY);
            if (!raw) return def;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object') return def;
            return {
                version: 1,
                currentLevel: typeof parsed.currentLevel === 'number' && parsed.currentLevel >= 1 ? parsed.currentLevel : 1,
                levelStars: parsed.levelStars || {},
                levelBestScores: parsed.levelBestScores || {},
                endlessBestWave: typeof parsed.endlessBestWave === 'number' ? parsed.endlessBestWave : 0,
                endlessBestScore: typeof parsed.endlessBestScore === 'number' ? parsed.endlessBestScore : 0,
                coins: typeof parsed.coins === 'number' ? parsed.coins : GAME_CONSTANTS.INITIAL_COINS,
                unlockedParcels: Array.isArray(parsed.unlockedParcels) ? parsed.unlockedParcels : def.unlockedParcels,
                items: {
                    undo: parsed.items && typeof parsed.items.undo === 'number' ? parsed.items.undo : def.items.undo,
                    shuffle: parsed.items && typeof parsed.items.shuffle === 'number' ? parsed.items.shuffle : def.items.shuffle,
                    autoPack: parsed.items && typeof parsed.items.autoPack === 'number' ? parsed.items.autoPack : def.items.autoPack,
                    addTime: parsed.items && typeof parsed.items.addTime === 'number' ? parsed.items.addTime : def.items.addTime,
                },
                settings: {
                    sfxEnabled: parsed.settings && typeof parsed.settings.sfxEnabled === 'boolean' ? parsed.settings.sfxEnabled : true,
                    vibrateEnabled: parsed.settings && typeof parsed.settings.vibrateEnabled === 'boolean' ? parsed.settings.vibrateEnabled : true,
                },
            };
        } catch (e) {
            return def;
        }
    }

    public save(): void {
        try {
            cc.sys.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
        } catch (e) {
            cc.warn('SaveManager failed to persist save:', e);
        }
    }

    public getData(): SaveData {
        return this.data;
    }

    public recordLevelWin(level: number, stars: number, score: number): string[] {
        const prevStars = this.data.levelStars[level] || 0;
        if (stars > prevStars) {
            this.data.levelStars[level] = stars;
        }
        const prevScore = this.data.levelBestScores[level] || 0;
        if (score > prevScore) {
            this.data.levelBestScores[level] = score;
        }
        if (level >= this.data.currentLevel) {
            this.data.currentLevel = level + 1;
        }

        // Unlock any parcels newly introduced at the next level or this level
        const newlyUnlocked: string[] = [];
        const candidates = getParcelsUnlockedAtLevel(level).concat(getParcelsUnlockedAtLevel(level + 1));
        for (let i = 0; i < candidates.length; i++) {
            const pid = candidates[i].id;
            if (this.data.unlockedParcels.indexOf(pid) === -1) {
                this.data.unlockedParcels.push(pid);
                newlyUnlocked.push(pid);
            }
        }
        this.save();
        return newlyUnlocked;
    }

    public recordEndlessResult(clearedWaves: number, score: number): { isNewWaveRecord: boolean; isNewScoreRecord: boolean } {
        let isNewWave = false;
        let isNewScore = false;
        if (clearedWaves > this.data.endlessBestWave) {
            this.data.endlessBestWave = clearedWaves;
            isNewWave = true;
        }
        if (score > this.data.endlessBestScore) {
            this.data.endlessBestScore = score;
            isNewScore = true;
        }
        if (isNewWave || isNewScore) {
            this.save();
        }
        return { isNewWaveRecord: isNewWave, isNewScoreRecord: isNewScore };
    }

    public unlockParcelsForLevel(level: number): void {
        let changed = false;
        const list = getParcelsUnlockedAtLevel(level);
        for (let i = 0; i < list.length; i++) {
            if (this.data.unlockedParcels.indexOf(list[i].id) === -1) {
                this.data.unlockedParcels.push(list[i].id);
                changed = true;
            }
        }
        if (changed) this.save();
    }

    public getCoins(): number {
        return this.data.coins || 0;
    }

    public addCoins(amount: number): void {
        if (amount <= 0) return;
        this.data.coins = (this.data.coins || 0) + Math.floor(amount);
        this.save();
    }

    public spendCoins(amount: number): boolean {
        const cost = Math.max(0, Math.floor(amount));
        if ((this.data.coins || 0) < cost) return false;
        this.data.coins -= cost;
        this.save();
        return true;
    }

    public getPropCount(key: PropKey): number {
        return this.data.items[key] || 0;
    }

    public consumeProp(key: PropKey): boolean {
        if (this.data.items[key] <= 0) return false;
        this.data.items[key] -= 1;
        this.save();
        return true;
    }

    public addProp(key: PropKey, amount: number): void {
        this.data.items[key] = Math.max(0, (this.data.items[key] || 0) + amount);
        this.save();
    }

    public getTotalStars(): number {
        let total = 0;
        const keys = Object.keys(this.data.levelStars);
        for (let i = 0; i < keys.length; i++) {
            total += this.data.levelStars[Number(keys[i])] || 0;
        }
        return total;
    }

    public toggleSfx(): boolean {
        this.data.settings.sfxEnabled = !this.data.settings.sfxEnabled;
        this.save();
        return this.data.settings.sfxEnabled;
    }

    public toggleVibrate(): boolean {
        this.data.settings.vibrateEnabled = !this.data.settings.vibrateEnabled;
        this.save();
        return this.data.settings.vibrateEnabled;
    }
}
