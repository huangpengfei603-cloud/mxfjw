import { AssetConfig } from './config/AssetConfig';
import { GAME_CONSTANTS, getEndlessWaveBonusSec, LevelDefinition } from './config/LevelConfig';
import { BoardEngine } from './core/BoardEngine';
import { LevelGenerator } from './core/LevelGenerator';
import { GameEvent, ParcelLocation } from './core/Types';
import { AudioManager } from './manager/AudioManager';
import { ResourceManager } from './manager/ResourceManager';
import { AdPlacement } from './platform/IPlatformAdapter';
import { PlatformManager } from './platform/PlatformManager';
import { PropKey, SaveManager } from './platform/SaveManager';
import { HomeView } from './ui/HomeView';
import { HudView } from './ui/HudView';
import { PopupManager } from './ui/Popups';
import { TutorialOverlay } from './ui/TutorialOverlay';
import { UIFactory } from './ui/UIFactory';
import { BoardView } from './view/BoardView';
import { FxLayer } from './view/FxLayer';

const { ccclass } = cc._decorator;

@ccclass
export default class GameApp extends cc.Component {
    private rootHomeLayer: cc.Node | null = null;
    private rootGameLayer: cc.Node | null = null;
    private gameBgNode: cc.Node | null = null;
    private loadingNode: cc.Node | null = null;

    private homeView: HomeView | null = null;
    private hudView: HudView | null = null;
    private boardView: BoardView | null = null;
    private fxLayer: FxLayer | null = null;
    private tutorialOverlay: TutorialOverlay | null = null;
    private popupManager: PopupManager | null = null;

    private engine: BoardEngine | null = null;
    private currentDef: LevelDefinition | null = null;

    private mode: 'loading' | 'home' | 'playing' = 'loading';
    private runMode: 'campaign' | 'endless' = 'campaign';
    private endlessWave = 1;
    private endlessClearedWaves = 0;
    private endlessAccumScore = 0;
    private endlessCoinsEarned = 0;
    private paused = false;
    private timeLeftSec = 0;
    private comboTimerSec = 0;
    private lastWholeSecWarned = -1;
    private revivesUsedThisRun = 0;

    protected onLoad(): void {
        const ws = UIFactory.getVisibleSize();
        const bg = UIFactory.createRoundRect('GlobalBg', ws.width + 240, ws.height + 400, cc.color(246, 239, 226), 0);
        this.node.addChild(bg);

        // Cozy loading screen with running orange cat courier mascot
        this.loadingNode = new cc.Node('LoadingOverlay');
        this.loadingNode.setContentSize(ws.width, ws.height);
        this.node.addChild(this.loadingNode);

        const mascotHolder = new cc.Node('LoadingMascot');
        mascotHolder.setContentSize(220, 220);
        mascotHolder.y = 70;
        const mascotSp = mascotHolder.addComponent(cc.Sprite);
        mascotSp.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        this.loadingNode.addChild(mascotHolder);

        const loadLblNode = UIFactory.createLabel('LoadingLbl', '分拣屋开张准备中... 0%', 28, cc.color(124, 58, 22), true);
        loadLblNode.y = -90;
        this.loadingNode.addChild(loadLblNode);
        const loadLbl = loadLblNode.getComponent(cc.Label);

        const barBg = UIFactory.createRoundRect('LoadBarBg', 420, 24, cc.color(230, 214, 190), 12, cc.color(184, 130, 78), 2);
        barBg.y = -142;
        this.loadingNode.addChild(barBg);
        const barFillNode = new cc.Node('LoadBarFill');
        const barFillG = barFillNode.addComponent(cc.Graphics);
        barBg.addChild(barFillNode);

        ResourceManager.getInstance().loadSingleSprite(AssetConfig.MASCOT_LOADING, function (frame) {
            if (frame && mascotHolder.isValid) {
                mascotSp.spriteFrame = frame;
                cc.tween(mascotHolder)
                    .repeatForever(
                        cc
                            .tween()
                            .to(0.28, { y: 84, angle: 3 }, { easing: 'sineOut' })
                            .to(0.28, { y: 66, angle: -2 }, { easing: 'sineIn' })
                    )
                    .start();
            }
        });

        const self = this;
        ResourceManager.getInstance().preloadAll(
            function () {
                if (self.loadingNode && self.loadingNode.isValid) {
                    self.loadingNode.destroy();
                    self.loadingNode = null;
                }
                self.bootstrapUI();
            },
            function (ratio: number) {
                if (!self.loadingNode || !self.loadingNode.isValid) return;
                const pct = Math.min(100, Math.round(ratio * 100));
                loadLbl.string = '分拣屋开张准备中... ' + pct + '%';
                barFillG.clear();
                const fw = Math.max(18, 412 * ratio);
                barFillG.roundRect(-206, -9, fw, 18, 9);
                barFillG.fillColor = cc.color(249, 115, 22);
                barFillG.fill();
            }
        );
    }

    private bootstrapUI(): void {
        this.fxLayer = new FxLayer();
        this.popupManager = new PopupManager();

        const platform = PlatformManager.getInstance();
        platform.setMockAdHandler((placement: AdPlacement, cb: (ok: boolean) => void) => {
            if (this.popupManager) {
                this.popupManager.showMockAdPopup(placement, cb);
            } else {
                cb(true);
            }
        });
        platform.setToastHandler((msg: string) => {
            if (this.fxLayer) {
                this.fxLayer.showToast(msg);
            }
        });
        platform.getAdapter().onHide(() => {
            if (this.mode === 'playing' && !this.paused) {
                this.openPause();
            }
        });

        const ws = UIFactory.getVisibleSize();
        this.rootHomeLayer = new cc.Node('HomeLayer');
        this.rootHomeLayer.setContentSize(ws.width, ws.height);
        this.node.addChild(this.rootHomeLayer);

        this.rootGameLayer = new cc.Node('GameLayer');
        this.rootGameLayer.setContentSize(ws.width, ws.height);
        this.rootGameLayer.active = false;
        this.node.addChild(this.rootGameLayer);

        // Dynamic chapter-themed gameplay background (aspect-cover full bleed)
        this.gameBgNode = UIFactory.createFullScreenBg('GameBg', AssetConfig.BG_GAME_DAY);
        this.rootGameLayer.addChild(this.gameBgNode);

        this.homeView = new HomeView({
            onStartCurrentLevel: () => {
                this.startLevel(SaveManager.getInstance().getData().currentLevel);
            },
            onOpenLevelSelect: () => {
                if (this.popupManager) {
                    this.popupManager.showLevelSelectPopup(
                        (lv: number) => this.startLevel(lv),
                        () => this.startEndlessMode()
                    );
                }
            },
            onStartEndless: () => {
                this.startEndlessMode();
            },
            onOpenLeaderboard: () => {
                this.syncCloudScore();
                if (this.popupManager) {
                    this.popupManager.showLeaderboardPopup((shareText: string) => {
                        PlatformManager.getInstance().shareGame(shareText);
                    });
                }
            },
            onOpenCodex: () => {
                if (this.popupManager) {
                    this.popupManager.showCodexPopup();
                }
            },
            onToggleSfx: () => {
                SaveManager.getInstance().toggleSfx();
            },
            onToggleVibrate: () => {
                SaveManager.getInstance().toggleVibrate();
            },
        });
        this.rootHomeLayer.addChild(this.homeView.node);

        this.boardView = new BoardView(this.fxLayer, {
            onRequestMove: (from: ParcelLocation, to: ParcelLocation) => this.handleMoveRequest(from, to),
            onRequestUnlockBuffer: (idx: number) => this.handleUnlockBufferRequest(idx),
        });
        this.rootGameLayer.addChild(this.boardView.node);

        this.hudView = new HudView({
            onPause: () => this.openPause(),
            onUseProp: (key: PropKey) => this.handlePropRequest(key),
        });
        this.rootGameLayer.addChild(this.hudView.node);

        this.tutorialOverlay = new TutorialOverlay();
        this.rootGameLayer.addChild(this.tutorialOverlay.node);

        this.node.addChild(this.fxLayer.node);
        this.node.addChild(this.popupManager.node);

        this.syncCloudScore();
        this.showHome();
    }

    private syncCloudScore(): void {
        const saveMgr = SaveManager.getInstance();
        const data = saveMgr.getData();
        PlatformManager.getInstance().uploadCloudScore({
            totalStars: saveMgr.getTotalStars(),
            maxLevel: data.currentLevel,
            endlessWave: data.endlessBestWave,
            endlessScore: data.endlessBestScore,
        });
    }

    private showHome(): void {
        this.mode = 'home';
        this.paused = false;
        if (this.popupManager) this.popupManager.closeAll();
        if (this.tutorialOverlay) this.tutorialOverlay.hide();
        if (this.rootHomeLayer) this.rootHomeLayer.active = true;
        if (this.rootGameLayer) this.rootGameLayer.active = false;
        if (this.homeView) this.homeView.refresh();
    }

    private startLevel(level: number): void {
        this.runMode = 'campaign';
        const gen = LevelGenerator.generate(level);
        this.engine = new BoardEngine(gen.state);
        this.currentDef = gen.def;
        this.timeLeftSec = gen.def.timeLimitSec;
        this.comboTimerSec = 0;
        this.lastWholeSecWarned = -1;
        this.revivesUsedThisRun = 0;
        this.paused = false;
        this.mode = 'playing';

        SaveManager.getInstance().unlockParcelsForLevel(level);

        if (this.gameBgNode) {
            UIFactory.setSpriteTexture(this.gameBgNode, AssetConfig.gameBgForChapter(gen.def.chapter));
        }

        if (this.popupManager) this.popupManager.closeAll();
        if (this.rootHomeLayer) this.rootHomeLayer.active = false;
        if (this.rootGameLayer) this.rootGameLayer.active = true;

        if (this.boardView) {
            this.boardView.setInputLocked(false);
            this.boardView.renderBoard(this.engine.getState(), true);
        }
        if (this.hudView) {
            this.hudView.setLevelInfo(gen.def.level, gen.def.title, gen.def.tag, false);
            this.hudView.updateTimer(this.timeLeftSec);
            this.hudView.updateScoreAndCombo(0, 0, 0, this.engine.getState().remainingParcels);
            this.hudView.refreshProps();
        }

        if (this.tutorialOverlay) {
            this.tutorialOverlay.hide();
            if (gen.def.isTutorial && this.boardView) {
                const hint = this.engine.findHintMove();
                if (hint) {
                    const fromW = this.boardView.getLocationWorldPos(hint.from);
                    const toW = this.boardView.getLocationWorldPos(hint.to);
                    this.tutorialOverlay.showMoveHint(fromW, toW);
                }
            }
        }
    }

    private startEndlessMode(): void {
        this.runMode = 'endless';
        this.endlessWave = 1;
        this.endlessClearedWaves = 0;
        this.endlessAccumScore = 0;
        this.endlessCoinsEarned = 0;
        this.timeLeftSec = GAME_CONSTANTS.ENDLESS_INITIAL_TIME_SEC;
        this.comboTimerSec = 0;
        this.lastWholeSecWarned = -1;
        this.revivesUsedThisRun = 0;
        this.loadEndlessWave(1);
    }

    private loadEndlessWave(wave: number): void {
        const gen = LevelGenerator.generateEndlessWave(wave);
        this.engine = new BoardEngine(gen.state);
        this.currentDef = gen.def;
        this.endlessWave = wave;
        this.paused = false;
        this.mode = 'playing';

        if (this.gameBgNode) {
            UIFactory.setSpriteTexture(this.gameBgNode, AssetConfig.gameBgForChapter(gen.def.chapter));
        }
        if (this.popupManager) this.popupManager.closeAll();
        if (this.tutorialOverlay) this.tutorialOverlay.hide();
        if (this.rootHomeLayer) this.rootHomeLayer.active = false;
        if (this.rootGameLayer) this.rootGameLayer.active = true;

        if (this.boardView) {
            this.boardView.setInputLocked(false);
            this.boardView.renderBoard(this.engine.getState(), true);
        }
        if (this.hudView) {
            this.hudView.setLevelInfo(wave, gen.def.title, gen.def.tag, true);
            this.hudView.updateTimer(this.timeLeftSec);
            this.hudView.updateScoreAndCombo(
                this.endlessAccumScore,
                0,
                this.comboTimerSec / GAME_CONSTANTS.COMBO_WINDOW_SEC,
                this.engine.getState().remainingParcels
            );
            this.hudView.refreshProps();
        }
    }

    protected update(dt: number): void {
        if (this.mode !== 'playing' || this.paused || !this.engine || !this.hudView) {
            return;
        }

        const st = this.engine.getState();
        if (this.comboTimerSec > 0) {
            this.comboTimerSec = Math.max(0, this.comboTimerSec - dt);
            if (this.comboTimerSec === 0 && st.combo > 0) {
                this.engine.resetCombo();
            }
        }
        const comboRatio = this.comboTimerSec / GAME_CONSTANTS.COMBO_WINDOW_SEC;
        const displayScore = this.runMode === 'endless' ? this.endlessAccumScore + st.score : st.score;
        this.hudView.updateScoreAndCombo(displayScore, st.combo, comboRatio, st.remainingParcels);

        this.timeLeftSec = Math.max(0, this.timeLeftSec - dt);
        this.hudView.updateTimer(this.timeLeftSec);

        const whole = Math.ceil(this.timeLeftSec);
        if (whole > 0 && whole <= 10 && whole !== this.lastWholeSecWarned) {
            this.lastWholeSecWarned = whole;
            AudioManager.getInstance().play(AssetConfig.AUDIO.TICK, 0.5);
            if (whole <= 5) {
                PlatformManager.getInstance().vibrate('light');
            }
        }

        if (this.timeLeftSec <= 0) {
            this.handleTimeout();
        }
    }

    private handleMoveRequest(from: ParcelLocation, to: ParcelLocation): void {
        if (!this.engine || this.paused) return;
        const res = this.engine.moveParcel(from, to);
        if (!res.ok) {
            if (res.reason === 'target_full') {
                PlatformManager.getInstance().showToast('该货架已放满 3 件快递！');
            }
            return;
        }
        if (this.tutorialOverlay) {
            this.tutorialOverlay.hide();
        }
        this.applyEngineEvents(res.events);
    }

    private handleUnlockBufferRequest(bufferIndex: number): void {
        if (!this.engine || this.paused) return;
        const platform = PlatformManager.getInstance();
        if (!platform.isAdEnabled()) {
            const cost = GAME_CONSTANTS.COST_UNLOCK_BUFFER;
            if (!SaveManager.getInstance().spendCoins(cost)) {
                platform.showToast('猫币不足（需 ' + cost + ' 猫币），过关可赚取猫币！');
                return;
            }
            const res = this.engine.unlockBuffer(bufferIndex);
            if (res.ok) {
                platform.showToast('消耗 ' + cost + ' 猫币，暂存位已开放！');
                this.applyEngineEvents(res.events);
            }
            return;
        }
        this.paused = true;
        platform.showRewardedAd('unlock_buffer', (rewarded: boolean) => {
            this.paused = false;
            if (!rewarded || !this.engine) {
                platform.showToast('完整观看视频即可解锁第 2 暂存位');
                return;
            }
            const res = this.engine.unlockBuffer(bufferIndex);
            if (res.ok) {
                this.applyEngineEvents(res.events);
            }
        });
    }

    private handlePropRequest(key: PropKey): void {
        if (!this.engine || this.paused) return;
        const platform = PlatformManager.getInstance();

        if (key === 'undo' && !this.engine.canUndo()) {
            platform.showToast('当前没有可撤回的步骤');
            return;
        }

        const save = SaveManager.getInstance();
        if (save.getPropCount(key) > 0) {
            this.executeProp(key, true);
            return;
        }

        if (!platform.isAdEnabled()) {
            const cost = GAME_CONSTANTS.COST_PROP_REFILL;
            if (!save.spendCoins(cost)) {
                platform.showToast('猫币不足（需 ' + cost + ' 猫币），过关可赚取猫币！');
                return;
            }
            save.addProp(key, 1);
            this.executeProp(key, true);
            platform.showToast('消耗 ' + cost + ' 猫币补给道具！');
            return;
        }

        const placementMap: { [k: string]: AdPlacement } = {
            undo: 'prop_undo',
            shuffle: 'prop_shuffle',
            autoPack: 'prop_autopack',
            addTime: 'prop_addtime',
        };
        this.paused = true;
        platform.showRewardedAd(placementMap[key], (rewarded: boolean) => {
            this.paused = false;
            if (!rewarded) {
                platform.showToast('未完成观看，未获得道具');
                return;
            }
            save.addProp(key, 1);
            this.executeProp(key, true);
        });
    }

    private executeProp(key: PropKey, consumeInventory: boolean): void {
        if (!this.engine) return;
        const save = SaveManager.getInstance();

        if (key === 'addTime') {
            if (consumeInventory && !save.consumeProp('addTime')) return;
            const maxTime = this.currentDef ? this.currentDef.timeLimitSec * 1.5 : 300;
            this.timeLeftSec = Math.min(maxTime, this.timeLeftSec + GAME_CONSTANTS.ADD_TIME_PROP_SEC);
            if (this.hudView) {
                this.hudView.updateTimer(this.timeLeftSec);
                this.hudView.refreshProps();
            }
            if (this.fxLayer) {
                this.fxLayer.spawnFloatingText(0, 260, '冷静理货 +30秒！', cc.color(22, 163, 74), 32);
            }
            AudioManager.getInstance().play(AssetConfig.AUDIO.UNLOCK, 0.85);
            return;
        }

        let res = null;
        if (key === 'undo') {
            res = this.engine.undo();
            if (res.ok) this.comboTimerSec = 0;
        } else if (key === 'shuffle') {
            res = this.engine.shuffle();
        } else if (key === 'autoPack') {
            res = this.engine.autoPack();
        }

        if (res && res.ok) {
            if (consumeInventory) save.consumeProp(key);
            if (this.hudView) this.hudView.refreshProps();
            this.applyEngineEvents(res.events);
        } else {
            PlatformManager.getInstance().showToast('当前状态暂不需要使用该道具');
        }
    }

    private applyEngineEvents(events: GameEvent[]): void {
        if (!this.engine || !this.boardView) return;

        for (let i = 0; i < events.length; i++) {
            if (events[i].type === 'match' || events[i].type === 'auto_pack') {
                this.comboTimerSec = GAME_CONSTANTS.COMBO_WINDOW_SEC;
            }
        }

        const hasVictory = events.some(function (e) {
            return e.type === 'victory';
        });
        const hasDeadlock = events.some(function (e) {
            return e.type === 'deadlock';
        });

        this.boardView.playEvents(events, this.engine.getState(), () => {
            if (hasVictory) {
                this.handleVictory();
            } else if (hasDeadlock) {
                this.handleDeadlock();
            }
        });
    }

    private handleVictory(): void {
        if (!this.engine || !this.currentDef || !this.popupManager) return;

        // Endless Mode: award bonus time, accumulate score, and seamlessly advance to next wave!
        if (this.runMode === 'endless') {
            this.paused = true;
            AudioManager.getInstance().play(AssetConfig.AUDIO.VICTORY, 0.9);
            PlatformManager.getInstance().vibrate('heavy');

            const waveScore = this.engine.getState().score + this.endlessWave * 200;
            this.endlessAccumScore += waveScore;
            this.endlessClearedWaves += 1;
            const waveCoins = GAME_CONSTANTS.ENDLESS_WAVE_COIN_REWARD;
            this.endlessCoinsEarned += waveCoins;
            SaveManager.getInstance().addCoins(waveCoins);
            const bonusSec = getEndlessWaveBonusSec(this.endlessWave);
            this.timeLeftSec = Math.min(GAME_CONSTANTS.ENDLESS_MAX_TIME_SEC, this.timeLeftSec + bonusSec);
            SaveManager.getInstance().recordEndlessResult(this.endlessClearedWaves, this.endlessAccumScore);
            this.syncCloudScore();

            if (this.fxLayer) {
                this.fxLayer.spawnFloatingText(
                    0,
                    120,
                    '第 ' + this.endlessWave + ' 波清仓！+' + bonusSec + '秒  +' + waveCoins + '猫币',
                    cc.color(22, 163, 74),
                    30
                );
            }
            const nextWave = this.endlessWave + 1;
            cc.tween(this.node)
                .delay(0.85)
                .call(() => {
                    if (this.mode === 'playing' && this.runMode === 'endless') {
                        this.loadEndlessWave(nextWave);
                    }
                })
                .start();
            return;
        }

        this.paused = true;
        AudioManager.getInstance().play(AssetConfig.AUDIO.VICTORY, 0.9);
        PlatformManager.getInstance().vibrate('heavy');

        const stars = BoardEngine.calculateStars(this.timeLeftSec, this.currentDef.timeLimitSec);
        const score = this.engine.getState().score;
        const coinsEarned =
            stars >= 3
                ? GAME_CONSTANTS.STAR_3_COIN_REWARD
                : stars === 2
                ? GAME_CONSTANTS.STAR_2_COIN_REWARD
                : GAME_CONSTANTS.STAR_1_COIN_REWARD;
        SaveManager.getInstance().addCoins(coinsEarned);
        const newlyUnlocked = SaveManager.getInstance().recordLevelWin(this.currentDef.level, stars, score);
        this.syncCloudScore();
        const clearedLevel = this.currentDef.level;

        this.popupManager.showVictoryPopup({
            level: clearedLevel,
            stars: stars,
            score: score,
            coinsEarned: coinsEarned,
            newlyUnlockedIds: newlyUnlocked,
            onNextLevel: () => {
                this.startLevel(clearedLevel + 1);
            },
            onShare: () => {
                PlatformManager.getInstance().shareGame(
                    '我在《喵星分拣屋》第 ' + clearedLevel + ' 关打出 ' + stars + ' 星 ' + score + ' 分，快来帮橘猫整理包裹！'
                );
            },
            onBackHome: () => this.showHome(),
        });
    }

    private handleTimeout(): void {
        if (this.paused || !this.currentDef || !this.popupManager) return;
        this.paused = true;
        AudioManager.getInstance().play(AssetConfig.AUDIO.FAIL, 0.85);

        if (this.revivesUsedThisRun < GAME_CONSTANTS.MAX_REVIVES_PER_RUN) {
            const doTimeoutRevive = () => {
                if (!this.engine) return;
                this.revivesUsedThisRun += 1;
                this.timeLeftSec = GAME_CONSTANTS.REVIVE_ADD_TIME_SEC;
                this.lastWholeSecWarned = -1;
                this.paused = false;
                const packRes = this.engine.autoPack();
                if (packRes.ok) {
                    this.applyEngineEvents(packRes.events);
                }
            };
            this.popupManager.showRevivePopup({
                reason: 'timeout',
                onRevive: () => {
                    const platform = PlatformManager.getInstance();
                    if (!platform.isAdEnabled()) {
                        if (!SaveManager.getInstance().spendCoins(GAME_CONSTANTS.COST_REVIVE)) {
                            platform.showToast('猫币不足（需 ' + GAME_CONSTANTS.COST_REVIVE + ' 猫币），通关可赚取猫币！');
                            return;
                        }
                        if (this.popupManager) this.popupManager.closeAll();
                        doTimeoutRevive();
                        return;
                    }
                    platform.showRewardedAd('revive_timeout', (rewarded: boolean) => {
                        if (rewarded) {
                            doTimeoutRevive();
                        } else {
                            this.showFailModal();
                        }
                    });
                },
                onGiveUp: () => this.showFailModal(),
            });
        } else {
            this.showFailModal();
        }
    }

    private handleDeadlock(): void {
        if (this.paused || !this.currentDef || !this.popupManager) return;
        this.paused = true;
        AudioManager.getInstance().play(AssetConfig.AUDIO.FAIL, 0.8);

        if (this.revivesUsedThisRun < GAME_CONSTANTS.MAX_REVIVES_PER_RUN) {
            const doDeadlockRevive = () => {
                if (!this.engine) return;
                this.revivesUsedThisRun += 1;
                this.paused = false;
                const revRes = this.engine.reviveClearBoard(GAME_CONSTANTS.REVIVE_CLEAR_GROUPS);
                if (revRes.ok) {
                    this.applyEngineEvents(revRes.events);
                }
            };
            this.popupManager.showRevivePopup({
                reason: 'deadlock',
                onRevive: () => {
                    const platform = PlatformManager.getInstance();
                    if (!platform.isAdEnabled()) {
                        if (!SaveManager.getInstance().spendCoins(GAME_CONSTANTS.COST_REVIVE)) {
                            platform.showToast('猫币不足（需 ' + GAME_CONSTANTS.COST_REVIVE + ' 猫币），通关可赚取猫币！');
                            return;
                        }
                        if (this.popupManager) this.popupManager.closeAll();
                        doDeadlockRevive();
                        return;
                    }
                    platform.showRewardedAd('revive_deadlock', (rewarded: boolean) => {
                        if (rewarded) {
                            doDeadlockRevive();
                        } else {
                            this.showFailModal();
                        }
                    });
                },
                onGiveUp: () => this.showFailModal(),
            });
        } else {
            this.showFailModal();
        }
    }

    private showFailModal(): void {
        if (!this.currentDef || !this.popupManager) return;
        if (this.runMode === 'endless') {
            const totalScore = this.endlessAccumScore + (this.engine ? this.engine.getState().score : 0);
            const rec = SaveManager.getInstance().recordEndlessResult(this.endlessClearedWaves, totalScore);
            const waves = this.endlessClearedWaves;
            this.popupManager.showEndlessResultPopup({
                clearedWaves: waves,
                totalScore: totalScore,
                coinsEarned: this.endlessCoinsEarned,
                isNewWaveRecord: rec.isNewWaveRecord,
                isNewScoreRecord: rec.isNewScoreRecord,
                onRetryEndless: () => this.startEndlessMode(),
                onShare: () => {
                    PlatformManager.getInstance().shareGame(
                        '我在《喵星分拣屋》无尽模式一口气清仓 ' + waves + ' 波拿到 ' + totalScore + ' 分，你能超过我吗？'
                    );
                },
                onBackHome: () => this.showHome(),
            });
            return;
        }
        this.popupManager.showFailPopup({
            level: this.currentDef.level,
            onRetry: () => {
                if (this.currentDef) this.startLevel(this.currentDef.level);
            },
            onBackHome: () => this.showHome(),
        });
    }

    private openPause(): void {
        if (!this.popupManager || !this.currentDef) return;
        this.paused = true;
        this.popupManager.showPausePopup({
            onResume: () => {
                this.paused = false;
            },
            onRestart: () => {
                if (this.runMode === 'endless') {
                    this.startEndlessMode();
                } else if (this.currentDef) {
                    this.startLevel(this.currentDef.level);
                }
            },
            onToggleSfx: () => {
                SaveManager.getInstance().toggleSfx();
            },
            onToggleVibrate: () => {
                SaveManager.getInstance().toggleVibrate();
            },
            onBackHome: () => this.showHome(),
        });
    }

    protected onDestroy(): void {
        if (this.fxLayer) {
            this.fxLayer.dispose();
        }
    }
}
