import { AssetConfig } from '../config/AssetConfig';
import { buildLocalLeaderboard, getSegmentTierLevel, LeaderboardMetric } from '../config/LeaderboardConfig';
import { CHAPTER_LIST, GAME_CONSTANTS, getChapterForLevel, getLevelDefinition, getLevelTagBadge, HANDCRAFTED_LEVELS, LevelDefinition } from '../config/LevelConfig';
import { getAvailableParcelIds, getParcelMeta, PARCEL_LIST } from '../config/ParcelConfig';
import { AdPlacement } from '../platform/IPlatformAdapter';
import { PlatformManager } from '../platform/PlatformManager';
import { SaveManager } from '../platform/SaveManager';
import { UIFactory } from './UIFactory';

export class PopupManager {
    public readonly node: cc.Node;

    constructor() {
        const ws = UIFactory.getVisibleSize();
        this.node = new cc.Node('PopupLayer');
        this.node.setContentSize(ws.width, ws.height);
    }

    public closeAll(): void {
        this.node.removeAllChildren();
    }

    private mountModal(cardWidth: number, cardHeight: number, onBackdropTap?: () => void): { root: cc.Node; card: cc.Node } {
        const ws = UIFactory.getVisibleSize();
        const root = new cc.Node('ModalRoot');
        root.setContentSize(ws.width, ws.height);
        const bg = UIFactory.createBackdrop('Backdrop', 165, onBackdropTap);
        root.addChild(bg);

        const card = UIFactory.createSlicedSprite('Card', AssetConfig.UI_PANEL, cardWidth, cardHeight, 36);
        card.addComponent(cc.BlockInputEvents);
        card.scale = 0.82;
        card.opacity = 180;
        root.addChild(card);

        this.node.addChild(root);
        cc.tween(card).to(0.18, { scale: 1.0, opacity: 255 }, { easing: 'backOut' }).start();
        return { root: root, card: card };
    }

    private addRibbonTitle(card: cc.Node, text: string, y: number, width: number = 460): void {
        const ribbon = UIFactory.createSprite('TitleRibbon', AssetConfig.UI_TITLE_RIBBON, width, Math.round(width * 100 / 460));
        ribbon.setPosition(0, y);
        card.addChild(ribbon);

        const lbl = UIFactory.createLabel('RibbonLbl', text, 30, cc.color(255, 255, 255), true, width - 90);
        const out = lbl.addComponent(cc.LabelOutline);
        out.color = cc.color(124, 45, 18);
        out.width = 3;
        lbl.y = 6;
        ribbon.addChild(lbl);
    }

    private addCloseBtn(card: cc.Node, x: number, y: number, onClose: () => void): void {
        const closeBtn = UIFactory.createIconButton('CloseBtn', AssetConfig.UI_BTN_CLOSE, 64, 64, onClose);
        closeBtn.setPosition(x, y);
        card.addChild(closeBtn);
    }

    public showPausePopup(callbacks: {
        onResume: () => void;
        onRestart: () => void;
        onToggleSfx: () => void;
        onToggleVibrate: () => void;
        onBackHome: () => void;
    }): void {
        this.closeAll();
        const modal = this.mountModal(548, 560, () => {
            this.closeAll();
            callbacks.onResume();
        });
        const card = modal.card;
        this.addRibbonTitle(card, '分拣屋暂停中', 268, 420);

        const resumeBtn = UIFactory.createButton('Resume', '继续理货', 368, 80, 'primary', () => {
            this.closeAll();
            callbacks.onResume();
        }, 30);
        resumeBtn.y = 132;
        card.addChild(resumeBtn);

        const restartBtn = UIFactory.createButton('Restart', '重新挑战本关', 368, 74, 'secondary', () => {
            this.closeAll();
            callbacks.onRestart();
        }, 26);
        restartBtn.y = 38;
        card.addChild(restartBtn);

        const save = SaveManager.getInstance().getData();
        const sfxBtn = UIFactory.createButton(
            'Sfx',
            '音效：' + (save.settings.sfxEnabled ? '开' : '关'),
            182,
            66,
            'cream',
            () => {
                callbacks.onToggleSfx();
                const now = SaveManager.getInstance().getData().settings.sfxEnabled;
                sfxBtn.getChildByName('Label').getComponent(cc.Label).string = '音效：' + (now ? '开' : '关');
                const ic = sfxBtn.getChildByName('Icon');
                if (ic) UIFactory.setSpriteTexture(ic, now ? AssetConfig.ICON_SFX_ON : AssetConfig.ICON_SFX_OFF);
            },
            21,
            save.settings.sfxEnabled ? AssetConfig.ICON_SFX_ON : AssetConfig.ICON_SFX_OFF,
            30
        );
        sfxBtn.setPosition(-98, -58);
        card.addChild(sfxBtn);

        const vibBtn = UIFactory.createButton(
            'Vib',
            '震动：' + (save.settings.vibrateEnabled ? '开' : '关'),
            182,
            66,
            'cream',
            () => {
                callbacks.onToggleVibrate();
                const now = SaveManager.getInstance().getData().settings.vibrateEnabled;
                vibBtn.getChildByName('Label').getComponent(cc.Label).string = '震动：' + (now ? '开' : '关');
                const ic = vibBtn.getChildByName('Icon');
                if (ic) UIFactory.setSpriteTexture(ic, now ? AssetConfig.ICON_VIBRATE_ON : AssetConfig.ICON_VIBRATE_OFF);
            },
            21,
            save.settings.vibrateEnabled ? AssetConfig.ICON_VIBRATE_ON : AssetConfig.ICON_VIBRATE_OFF,
            30
        );
        vibBtn.setPosition(98, -58);
        card.addChild(vibBtn);

        const homeBtn = UIFactory.createButton('Home', '返回首页', 368, 70, 'cream', () => {
            this.closeAll();
            callbacks.onBackHome();
        }, 24);
        homeBtn.y = -168;
        card.addChild(homeBtn);
    }

    public showVictoryPopup(params: {
        level: number;
        stars: number;
        score: number;
        coinsEarned: number;
        newlyUnlockedIds: string[];
        onNextLevel: () => void;
        onShare: () => void;
        onBackHome: () => void;
    }): void {
        this.closeAll();
        const hasNewParcel = params.newlyUnlockedIds.length > 0;
        const cardH = hasNewParcel ? 780 : 620;
        const modal = this.mountModal(588, cardH);
        const card = modal.card;

        this.addRibbonTitle(card, '第 ' + params.level + ' 关 · 全部出库！', cardH * 0.5 - 12, 470);

        // Happy orange cat courier mascot
        const mascot = UIFactory.createSprite('WinMascot', AssetConfig.MASCOT_HAPPY, 146, 146);
        mascot.setPosition(-186, hasNewParcel ? 236 : 162);
        card.addChild(mascot);
        cc.tween(mascot)
            .repeatForever(
                cc
                    .tween()
                    .to(0.65, { y: mascot.y + 8, angle: 3 }, { easing: 'sineInOut' })
                    .to(0.65, { y: mascot.y - 4, angle: -2 }, { easing: 'sineInOut' })
            )
            .start();

        // 3 animated stars beside mascot
        const starY = hasNewParcel ? 248 : 174;
        for (let i = 0; i < 3; i++) {
            const earned = i < params.stars;
            const sp = UIFactory.createSprite('Star_' + i, earned ? AssetConfig.UI_STAR_ON : AssetConfig.UI_STAR_OFF, 82, 82);
            sp.setPosition(-28 + i * 94, starY + (i === 1 ? 14 : 0));
            card.addChild(sp);
            if (earned) {
                sp.scale = 0.2;
                cc.tween(sp)
                    .delay(0.12 + i * 0.14)
                    .to(0.24, { scale: 1.14 }, { easing: 'backOut' })
                    .to(0.10, { scale: 1.0 })
                    .start();
            }
        }

        const scoreLbl = UIFactory.createLabel(
            'ScoreLbl',
            '得分：' + params.score + '   +' + params.coinsEarned + ' 猫币',
            25,
            cc.color(120, 53, 15),
            true,
            340
        );
        scoreLbl.setPosition(66, hasNewParcel ? 172 : 98);
        card.addChild(scoreLbl);

        if (hasNewParcel) {
            const meta = getParcelMeta(params.newlyUnlockedIds[0]);
            const box = UIFactory.createRoundRect(
                'NewParcelCard',
                492,
                148,
                cc.color(255, 247, 237),
                20,
                cc.color(251, 146, 60),
                3
            );
            box.y = 32;
            card.addChild(box);

            const icon = UIFactory.createSprite('Icon', AssetConfig.parcelTexture(meta.id), 96, 96);
            icon.setPosition(-172, 0);
            box.addChild(icon);

            const tag = UIFactory.createLabel('NewTag', '解锁新图鉴：' + meta.name, 24, cc.color(194, 65, 12), true, 308);
            tag.setPosition(48, 28);
            box.addChild(tag);

            const desc = UIFactory.createLabel('Desc', meta.flavorText, 19, cc.color(120, 82, 54), false, 308);
            desc.setPosition(48, -22);
            box.addChild(desc);
        }

        const nextBtn = UIFactory.createButton('NextBtn', '挑战第 ' + (params.level + 1) + ' 关', 420, 84, 'primary', () => {
            this.closeAll();
            params.onNextLevel();
        }, 30);
        nextBtn.y = hasNewParcel ? -148 : -64;
        card.addChild(nextBtn);

        const subRowY = hasNewParcel ? -248 : -162;
        const shareBtn = UIFactory.createButton('ShareBtn', '炫耀战绩', 202, 68, 'secondary', () => {
            params.onShare();
        }, 22, AssetConfig.ICON_SHARE, 28);
        shareBtn.setPosition(-108, subRowY);
        card.addChild(shareBtn);

        const homeBtn = UIFactory.createButton('HomeBtn', '返回首页', 202, 68, 'cream', () => {
            this.closeAll();
            params.onBackHome();
        }, 23);
        homeBtn.setPosition(108, subRowY);
        card.addChild(homeBtn);
    }

    public showRevivePopup(params: {
        reason: 'timeout' | 'deadlock';
        onRevive: () => void;
        onGiveUp: () => void;
    }): void {
        this.closeAll();
        const modal = this.mountModal(566, 560);
        const card = modal.card;

        const isTimeout = params.reason === 'timeout';
        const adEnabled = PlatformManager.getInstance().isAdEnabled();
        const coins = SaveManager.getInstance().getCoins();
        this.addRibbonTitle(card, isTimeout ? '马上就整理完了！' : '货架爆满无空位！', 268, 450);

        const mascot = UIFactory.createSprite('SweatMascot', AssetConfig.MASCOT_SWEAT, 148, 148);
        mascot.setPosition(-178, 108);
        card.addChild(mascot);

        let descText = '';
        if (adEnabled) {
            descText = isTimeout
                ? '观看视频免费复活：\n立即加时 +45 秒\n并自动打包 1 组快递！'
                : '观看视频呼叫帮手：\n立即清场 2 组快递\n腾出货架空位继续！';
        } else {
            descText = isTimeout
                ? '消耗 ' + GAME_CONSTANTS.COST_REVIVE + ' 猫币继续：\n立即加时 +45 秒并打包 1 组\n（当前持有：' + coins + ' 猫币）'
                : '消耗 ' + GAME_CONSTANTS.COST_REVIVE + ' 猫币呼叫帮手：\n立即清场 2 组腾出空位\n（当前持有：' + coins + ' 猫币）';
        }

        const desc = UIFactory.createLabel(
            'ReviveDesc',
            descText,
            22,
            cc.color(100, 68, 46),
            true,
            306,
            cc.Label.HorizontalAlign.LEFT
        );
        desc.setPosition(76, 108);
        card.addChild(desc);

        const reviveBtn = adEnabled
            ? UIFactory.createButton(
                  'AdRevive',
                  '免费复活继续',
                  400,
                  88,
                  'green',
                  () => {
                      this.closeAll();
                      params.onRevive();
                  },
                  30,
                  AssetConfig.ICON_AD_VIDEO,
                  38
              )
            : UIFactory.createButton(
                  'CoinRevive',
                  GAME_CONSTANTS.COST_REVIVE + ' 猫币复活继续',
                  400,
                  88,
                  'green',
                  () => {
                      params.onRevive();
                  },
                  28,
                  AssetConfig.ICON_CAT_COIN,
                  36
              );
        reviveBtn.y = -46;
        card.addChild(reviveBtn);

        const skipBtn = UIFactory.createButton('GiveUp', '放弃本局', 270, 66, 'cream', () => {
            this.closeAll();
            params.onGiveUp();
        }, 24);
        skipBtn.y = -156;
        card.addChild(skipBtn);
    }

    public showFailPopup(params: {
        level: number;
        onRetry: () => void;
        onBackHome: () => void;
    }): void {
        this.closeAll();
        const modal = this.mountModal(550, 520);
        const card = modal.card;

        this.addRibbonTitle(card, '第 ' + params.level + ' 关 · 爆仓啦', 248, 440);

        const mascot = UIFactory.createSprite('FailMascot', AssetConfig.MASCOT_SWEAT, 144, 144);
        mascot.setPosition(-168, 92);
        card.addChild(mascot);

        const tip = UIFactory.createLabel(
            'FailTip',
            '整理小技巧：\n善用「临时理货台」与「重新理货」，更容易打出高连击过关哦！',
            21,
            cc.color(110, 76, 52),
            true,
            290,
            cc.Label.HorizontalAlign.LEFT
        );
        tip.setPosition(74, 92);
        card.addChild(tip);

        const retryBtn = UIFactory.createButton('Retry', '再整理一次', 370, 84, 'primary', () => {
            this.closeAll();
            params.onRetry();
        }, 30);
        retryBtn.y = -58;
        card.addChild(retryBtn);

        const homeBtn = UIFactory.createButton('Home', '返回首页', 310, 66, 'cream', () => {
            this.closeAll();
            params.onBackHome();
        }, 24);
        homeBtn.y = -156;
        card.addChild(homeBtn);
    }

    public showEndlessResultPopup(params: {
        clearedWaves: number;
        totalScore: number;
        coinsEarned: number;
        isNewWaveRecord: boolean;
        isNewScoreRecord: boolean;
        onRetryEndless: () => void;
        onShare: () => void;
        onBackHome: () => void;
    }): void {
        this.closeAll();
        const modal = this.mountModal(560, 560);
        const card = modal.card;

        const isNewBest = params.isNewWaveRecord || params.isNewScoreRecord;
        this.addRibbonTitle(card, isNewBest ? '无尽挑战 · 新纪录！' : '无尽挑战结算', 268, 450);

        const mascot = UIFactory.createSprite(
            'EndlessMascot',
            isNewBest ? AssetConfig.MASCOT_HAPPY : AssetConfig.MASCOT_SWEAT,
            152,
            152
        );
        mascot.setPosition(-166, 108);
        card.addChild(mascot);

        const save = SaveManager.getInstance().getData();
        const stats = UIFactory.createLabel(
            'EndlessStats',
            '本局清仓：' +
                params.clearedWaves +
                ' 波\n本局总分：' +
                params.totalScore +
                '（+' +
                params.coinsEarned +
                '猫币）\n历史最高：' +
                save.endlessBestWave +
                ' 波 / ' +
                save.endlessBestScore +
                ' 分',
            22,
            cc.color(110, 66, 36),
            true,
            310,
            cc.Label.HorizontalAlign.LEFT
        );
        stats.setPosition(82, 108);
        card.addChild(stats);

        const retryBtn = UIFactory.createButton(
            'RetryEndless',
            '再冲一次无尽',
            416,
            84,
            'green',
            () => {
                this.closeAll();
                params.onRetryEndless();
            },
            28,
            AssetConfig.ICON_COMBO_FIRE,
            34
        );
        retryBtn.y = -48;
        card.addChild(retryBtn);

        const shareBtn = UIFactory.createButton('ShareEndless', '炫耀战绩', 200, 68, 'secondary', () => {
            params.onShare();
        }, 22, AssetConfig.ICON_SHARE, 28);
        shareBtn.setPosition(-108, -154);
        card.addChild(shareBtn);

        const homeBtn = UIFactory.createButton('Home', '返回首页', 200, 68, 'cream', () => {
            this.closeAll();
            params.onBackHome();
        }, 23);
        homeBtn.setPosition(108, -154);
        card.addChild(homeBtn);
    }

    public showLevelSelectPopup(
        onSelectLevel: (level: number) => void,
        onStartEndless?: () => void,
        initialChapter?: number
    ): void {
        this.closeAll();
        const save = SaveManager.getInstance().getData();
        let activeChapter =
            initialChapter !== undefined
                ? initialChapter
                : Math.min(CHAPTER_LIST.length, getChapterForLevel(save.currentLevel).chapter);

        // Mount outer modal ONCE so switching chapters NEVER replays modal zoom/bounce
        const modal = this.mountModal(656, 960, () => this.closeAll());
        const card = modal.card;

        this.addRibbonTitle(card, '选关挑战（50 关 + 无尽）', 466, 470);
        this.addCloseBtn(card, 286, 444, () => this.closeAll());

        const tabsContainer = new cc.Node('TabsContainer');
        card.addChild(tabsContainer);

        const bodyContainer = new cc.Node('BodyContainer');
        card.addChild(bodyContainer);

        // Persistent Bottom Dock: Total Campaign Stars + Quick Jump to Current Level
        const footerDock = UIFactory.createRoundRect(
            'FooterDock',
            596,
            66,
            cc.color(250, 240, 224),
            20,
            cc.color(214, 178, 138),
            2.5
        );
        footerDock.y = -414;
        card.addChild(footerDock);

        const totalStarIcon = UIFactory.createSprite('TotStar', AssetConfig.UI_STAR_ON, 34, 34);
        totalStarIcon.setPosition(-264, 0);
        footerDock.addChild(totalStarIcon);

        const totalStars = SaveManager.getInstance().getTotalStars();
        const maxCampaignStars = HANDCRAFTED_LEVELS.length * 3;
        const totLbl = UIFactory.createLabel(
            'TotLbl',
            '总星级：' + totalStars + ' / ' + maxCampaignStars + '   进度：第 ' + save.currentLevel + ' 关',
            20,
            cc.color(110, 64, 32),
            true,
            340,
            cc.Label.HorizontalAlign.LEFT
        );
        totLbl.setAnchorPoint(0, 0.5);
        totLbl.setPosition(-240, 0);
        footerDock.addChild(totLbl);

        const quickBtn = UIFactory.createButton(
            'QuickCurrentBtn',
            '去第 ' + save.currentLevel + ' 关',
            166,
            50,
            'primary',
            () => {
                this.closeAll();
                onSelectLevel(save.currentLevel);
            },
            20
        );
        quickBtn.setPosition(200, 0);
        footerDock.addChild(quickBtn);

        const selfMgr = this;

        const renderTabs = function () {
            tabsContainer.removeAllChildren();
            const tabCount = CHAPTER_LIST.length + 1;
            const tabW = 92;
            const tabGap = 8;
            const totalTabW = tabCount * tabW + (tabCount - 1) * tabGap;
            const tabStartX = -totalTabW * 0.5 + tabW * 0.5;

            for (let t = 1; t <= tabCount; t++) {
                const isSelected = t === activeChapter;
                const isEndlessTab = t > CHAPTER_LIST.length;
                const labelStr = isEndlessTab ? '无尽' : '第' + t + '章';
                const style = isSelected ? (isEndlessTab ? 'green' : 'primary') : 'cream';
                const tabBtn = UIFactory.createButton(
                    'Tab_' + t,
                    labelStr,
                    tabW,
                    50,
                    style,
                    ((chNum: number) => () => {
                        if (chNum === activeChapter) return;
                        activeChapter = chNum;
                        renderTabs();
                        renderBody(true);
                    })(t),
                    19
                );
                tabBtn.setPosition(tabStartX + (t - 1) * (tabW + tabGap), 382);
                tabsContainer.addChild(tabBtn);

                // Subtle status indicator dot/star on chapter tabs
                if (!isEndlessTab) {
                    const ch = CHAPTER_LIST[t - 1];
                    const isCurrentCh = save.currentLevel >= ch.startLevel && save.currentLevel <= ch.endLevel;
                    let chAllCleared = true;
                    for (let lv = ch.startLevel; lv <= ch.endLevel; lv++) {
                        if (!(save.levelStars[lv] > 0)) {
                            chAllCleared = false;
                            break;
                        }
                    }
                    if (chAllCleared) {
                        const miniStar = UIFactory.createSprite('TabStar', AssetConfig.UI_STAR_ON, 22, 22);
                        miniStar.setPosition(36, 20);
                        tabBtn.addChild(miniStar);
                    } else if (isCurrentCh) {
                        const dot = UIFactory.createRoundRect(
                            'CurDot',
                            14,
                            14,
                            cc.color(239, 68, 68),
                            7,
                            cc.color(255, 255, 255),
                            2
                        );
                        dot.setPosition(36, 20);
                        tabBtn.addChild(dot);
                    }
                }
            }
        };

        const pickRepresentativeParcel = function (def: LevelDefinition): string {
            if (def.featuredParcels && def.featuredParcels.length > 0) {
                return def.featuredParcels[0];
            }
            const pool = getAvailableParcelIds(def.level, def.parcelKinds);
            if (pool.length === 0) return 'p01';
            return pool[(def.level - 1) % pool.length];
        };

        const renderBody = function (animateFade: boolean) {
            bodyContainer.removeAllChildren();
            cc.Tween.stopAllByTarget(bodyContainer);
            if (animateFade) {
                bodyContainer.opacity = 120;
                cc.tween(bodyContainer).to(0.14, { opacity: 255 }).start();
            } else {
                bodyContainer.opacity = 255;
            }

            // Dedicated Endless Mode Lobby inside Tab 6
            if (activeChapter > CHAPTER_LIST.length) {
                const banner = UIFactory.createSprite('ChapterBanner', AssetConfig.chapterBanner(6), 596, 96);
                banner.y = 296;
                bodyContainer.addChild(banner);

                const chNameLbl = UIFactory.createLabel(
                    'ChName',
                    '传奇站长 · 无尽波次挑战',
                    23,
                    cc.color(92, 46, 18),
                    true,
                    345,
                    cc.Label.HorizontalAlign.LEFT
                );
                chNameLbl.setAnchorPoint(0, 0.5);
                chNameLbl.setPosition(-276, 20);
                banner.addChild(chNameLbl);

                const chSubLbl = UIFactory.createLabel(
                    'ChSub',
                    '清仓奖时无缝连战，刷新你的爆单纪录！',
                    16,
                    cc.color(120, 74, 42),
                    true,
                    345,
                    cc.Label.HorizontalAlign.LEFT
                );
                chSubLbl.setAnchorPoint(0, 0.5);
                chSubLbl.setPosition(-276, -18);
                banner.addChild(chSubLbl);

                const lobbyCard = UIFactory.createRoundRect(
                    'EndlessLobby',
                    592,
                    588,
                    cc.color(255, 250, 240),
                    24,
                    cc.color(210, 174, 134),
                    3
                );
                lobbyCard.y = -68;
                bodyContainer.addChild(lobbyCard);

                const mascot = UIFactory.createSprite('ELMascot', AssetConfig.MASCOT_HAPPY, 184, 184);
                mascot.setPosition(0, 176);
                lobbyCard.addChild(mascot);
                cc.tween(mascot)
                    .repeatForever(
                        cc
                            .tween()
                            .to(0.85, { y: 184, angle: 2 }, { easing: 'sineInOut' })
                            .to(0.85, { y: 170, angle: -2 }, { easing: 'sineInOut' })
                    )
                    .start();

                const recPill = UIFactory.createRoundRect(
                    'ELRecPill',
                    520,
                    56,
                    cc.color(255, 243, 214),
                    28,
                    cc.color(245, 158, 11),
                    2.5
                );
                recPill.y = 42;
                lobbyCard.addChild(recPill);

                const recLbl = UIFactory.createLabel(
                    'ELRec',
                    '历史最高：' + save.endlessBestWave + ' 波   |   最高分：' + save.endlessBestScore,
                    23,
                    cc.color(180, 62, 12),
                    true,
                    480
                );
                recPill.addChild(recLbl);

                const ruleLbl = UIFactory.createLabel(
                    'ELRules',
                    '• 初始倒计时 120 秒，全 16 种快递随机登场\n• 每清空 1 波立即奖励 +45~75 秒并无缝进入下一波\n• 波次越深货架越大，穿插闪电速清波与爆单 BOSS 波',
                    21,
                    cc.color(110, 76, 52),
                    false,
                    516,
                    cc.Label.HorizontalAlign.LEFT
                );
                const ruleComp = ruleLbl.getComponent(cc.Label);
                if (ruleComp) {
                    ruleComp.lineHeight = 32;
                }
                ruleLbl.y = -64;
                lobbyCard.addChild(ruleLbl);

                const goBtn = UIFactory.createButton(
                    'GoEndless',
                    '立即进入无尽挑战',
                    410,
                    88,
                    'green',
                    () => {
                        selfMgr.closeAll();
                        if (onStartEndless) {
                            onStartEndless();
                        } else {
                            onSelectLevel(HANDCRAFTED_LEVELS.length + 1);
                        }
                    },
                    30,
                    AssetConfig.ICON_COMBO_FIRE,
                    36
                );
                goBtn.y = -188;
                lobbyCard.addChild(goBtn);
                return;
            }

            // Chapter Banner (596 x 96)
            const chDef = CHAPTER_LIST[activeChapter - 1];
            const startLv = chDef.startLevel;
            const endLv = chDef.endLevel;

            let chapterStars = 0;
            let chapterCleared = 0;
            for (let lv = startLv; lv <= endLv; lv++) {
                const st = save.levelStars[lv] || 0;
                chapterStars += st;
                if (st > 0) chapterCleared += 1;
            }
            const chapterMaxStars = (endLv - startLv + 1) * 3;

            const banner = UIFactory.createSprite('ChapterBanner', AssetConfig.chapterBanner(activeChapter), 596, 96);
            banner.y = 296;
            bodyContainer.addChild(banner);

            const chNameLbl = UIFactory.createLabel(
                'ChName',
                chDef.name,
                23,
                cc.color(92, 46, 18),
                true,
                345,
                cc.Label.HorizontalAlign.LEFT
            );
            chNameLbl.setAnchorPoint(0, 0.5);
            chNameLbl.setPosition(-276, 20);
            banner.addChild(chNameLbl);

            const chSubLbl = UIFactory.createLabel(
                'ChSub',
                chDef.subtitle,
                16,
                cc.color(120, 74, 42),
                true,
                345,
                cc.Label.HorizontalAlign.LEFT
            );
            chSubLbl.setAnchorPoint(0, 0.5);
            chSubLbl.setPosition(-276, -18);
            banner.addChild(chSubLbl);

            // Rich Chapter Progress Bar + Star Milestone Badges (10 / 20 / 30)
            const progStrip = UIFactory.createRoundRect(
                'ProgStrip',
                596,
                50,
                cc.color(255, 248, 234),
                16,
                cc.color(222, 188, 146),
                2
            );
            progStrip.y = 216;
            bodyContainer.addChild(progStrip);

            const clearLbl = UIFactory.createLabel(
                'ClearLbl',
                '已通关 ' + chapterCleared + '/10',
                18,
                cc.color(124, 68, 34),
                true,
                122,
                cc.Label.HorizontalAlign.LEFT
            );
            clearLbl.setAnchorPoint(0, 0.5);
            clearLbl.setPosition(-280, 0);
            progStrip.addChild(clearLbl);

            const barTrackW = 290;
            const trackX = -142;
            const trackBg = UIFactory.createRoundRect('TrackBg', barTrackW, 18, cc.color(232, 218, 198), 9);
            trackBg.setPosition(trackX + barTrackW * 0.5, 0);
            progStrip.addChild(trackBg);

            const ratio = Math.min(1, chapterStars / Math.max(1, chapterMaxStars));
            if (ratio > 0.01) {
                const fillW = Math.max(16, (barTrackW - 4) * ratio);
                const fillBar = UIFactory.createRoundRect('FillBar', fillW, 14, cc.color(249, 115, 22), 7);
                fillBar.setPosition(trackX + 2 + fillW * 0.5, 0);
                progStrip.addChild(fillBar);
            }

            // 3 Star milestone nodes (10, 20, 30)
            const milestones = [10, 20, 30];
            for (let m = 0; m < milestones.length; m++) {
                const targetStar = milestones[m];
                const reached = chapterStars >= targetStar;
                const mx = trackX + (barTrackW * targetStar) / chapterMaxStars;
                const mStar = UIFactory.createSprite(
                    'MS_' + targetStar,
                    reached ? AssetConfig.UI_STAR_ON : AssetConfig.UI_STAR_OFF,
                    26,
                    26
                );
                mStar.setPosition(mx, 0);
                progStrip.addChild(mStar);
            }

            const starCountLbl = UIFactory.createLabel(
                'StarSum',
                chapterStars + '/' + chapterMaxStars + ' 星',
                19,
                cc.color(194, 88, 16),
                true,
                104,
                cc.Label.HorizontalAlign.RIGHT
            );
            starCountLbl.setAnchorPoint(1, 0.5);
            starCountLbl.setPosition(280, 0);
            progStrip.addChild(starCountLbl);

            // 2-column rich illustrated level cards inside ScrollView
            const count = endLv - startLv + 1;
            const cols = 2;
            const cellW = 286;
            const cellH = 132;
            const gapX = 16;
            const gapY = 14;
            const rows = Math.ceil(count / cols);
            const contentH = Math.max(544, rows * (cellH + gapY) + 26);

            const scrollNode = selfMgr.createVerticalScrollView(604, 544, contentH);
            scrollNode.y = -88;
            bodyContainer.addChild(scrollNode);
            const content = scrollNode.getComponent(cc.ScrollView).content;

            for (let i = 0; i < count; i++) {
                const lv = startLv + i;
                const r = Math.floor(i / cols);
                const c = i % cols;
                const x = -151 + c * (cellW + gapX);
                const y = -78 - r * (cellH + gapY);

                const unlocked = lv <= save.currentLevel;
                const isCurrent = lv === save.currentLevel;
                const stars = save.levelStars[lv] || 0;
                const bestScore = save.levelBestScores[lv] || 0;
                const def = getLevelDefinition(lv);
                const badgeIconPath = AssetConfig.levelTagBadgeIcon(def.tag);
                const rawTagText = getLevelTagBadge(def.tag);
                const cleanTagText = rawTagText.replace(/^[^\u4e00-\u9fa5A-Za-z0-9]+/, '').trim();

                let bgCol = cc.color(240, 234, 224);
                let borderCol = cc.color(198, 186, 172);
                let shadowCol = cc.color(208, 196, 182);
                if (unlocked) {
                    if (isCurrent) {
                        bgCol = cc.color(255, 241, 218);
                        borderCol = cc.color(249, 115, 22);
                        shadowCol = cc.color(234, 138, 60);
                    } else if (def.tag === 'boss') {
                        bgCol = cc.color(255, 242, 240);
                        borderCol = cc.color(220, 38, 38);
                        shadowCol = cc.color(226, 128, 128);
                    } else if (def.tag === 'bonus') {
                        bgCol = cc.color(240, 253, 244);
                        borderCol = cc.color(34, 197, 94);
                        shadowCol = cc.color(134, 214, 160);
                    } else if (def.tag === 'theme') {
                        bgCol = cc.color(240, 249, 255);
                        borderCol = cc.color(56, 189, 248);
                        shadowCol = cc.color(142, 206, 236);
                    } else {
                        bgCol = cc.color(255, 251, 242);
                        borderCol = cc.color(202, 162, 118);
                        shadowCol = cc.color(214, 182, 144);
                    }
                } else if (def.tag === 'boss') {
                    bgCol = cc.color(245, 234, 232);
                    borderCol = cc.color(210, 150, 146);
                }

                // Layered card with subtle 3D bottom lip
                const cardWrap = new cc.Node('LvWrap_' + lv);
                cardWrap.setContentSize(cellW, cellH);
                cardWrap.setPosition(x, y);
                content.addChild(cardWrap);

                const shadow = UIFactory.createRoundRect('Shadow', cellW, cellH - 4, shadowCol, 18);
                shadow.y = -4;
                cardWrap.addChild(shadow);

                const item = UIFactory.createRoundRect('Lv_' + lv, cellW, cellH - 4, bgCol, 18, borderCol, 2.5);
                item.y = 2;
                cardWrap.addChild(item);

                // Left parcel illustration thumbnail plate
                const thumbBg = UIFactory.createRoundRect(
                    'ThumbBg',
                    76,
                    82,
                    unlocked ? cc.color(255, 255, 255, 210) : cc.color(226, 218, 208, 220),
                    14,
                    unlocked ? cc.color(226, 196, 160) : cc.color(196, 186, 174),
                    1.5
                );
                thumbBg.setPosition(-96, 0);
                item.addChild(thumbBg);

                const repParcelId = pickRepresentativeParcel(def);
                const thumbTex =
                    !unlocked && def.mysteryCount >= 10
                        ? AssetConfig.MYSTERY_TEXTURE
                        : AssetConfig.parcelTexture(repParcelId);
                const thumbSp = UIFactory.createSprite('ThumbSp', thumbTex, 66, 66);
                if (!unlocked) {
                    thumbSp.opacity = 165;
                }
                thumbBg.addChild(thumbSp);

                if (!unlocked) {
                    const lockBadge = UIFactory.createSprite('LockBadge', AssetConfig.ICON_LOCK_SMALL, 30, 30);
                    lockBadge.setPosition(24, -24);
                    thumbBg.addChild(lockBadge);
                }

                // Top-right row: Level Number + Special Tag Pill
                const numLbl = UIFactory.createLabel(
                    'Num',
                    '第 ' + lv + ' 关',
                    21,
                    unlocked ? cc.color(92, 54, 28) : cc.color(124, 114, 106),
                    true,
                    92,
                    cc.Label.HorizontalAlign.LEFT
                );
                numLbl.setAnchorPoint(0, 0.5);
                numLbl.setPosition(-48, 36);
                item.addChild(numLbl);

                if (badgeIconPath && cleanTagText) {
                    const badgeBg = UIFactory.createRoundRect(
                        'TagBg',
                        84,
                        26,
                        def.tag === 'boss'
                            ? cc.color(220, 38, 38)
                            : def.tag === 'rush'
                            ? cc.color(249, 115, 22)
                            : def.tag === 'bonus'
                            ? cc.color(22, 163, 74)
                            : cc.color(14, 165, 233),
                        12
                    );
                    badgeBg.setPosition(88, 36);
                    const bIcon = UIFactory.createSprite('BIc', badgeIconPath, 20, 20);
                    bIcon.setPosition(-25, 0);
                    badgeBg.addChild(bIcon);
                    const badgeLbl = UIFactory.createLabel('TagLbl', cleanTagText, 14, cc.color(255, 255, 255), true, 48);
                    badgeLbl.setPosition(10, 0);
                    badgeBg.addChild(badgeLbl);
                    item.addChild(badgeBg);
                } else if (isCurrent) {
                    const curPill = UIFactory.createRoundRect('CurPill', 84, 26, cc.color(249, 115, 22), 12);
                    curPill.setPosition(88, 36);
                    curPill.addChild(UIFactory.createLabel('CurLbl', '当前挑战', 14, cc.color(255, 255, 255), true, 78));
                    item.addChild(curPill);
                }

                // Middle row: Level Title
                const subLbl = UIFactory.createLabel(
                    'Sub',
                    def.title,
                    18,
                    unlocked ? cc.color(124, 78, 46) : cc.color(134, 122, 112),
                    true,
                    180,
                    cc.Label.HorizontalAlign.LEFT
                );
                subLbl.setAnchorPoint(0, 0.5);
                subLbl.setPosition(-48, 4);
                item.addChild(subLbl);

                // Bottom row: Stars + Best Score (unlocked) OR Rich Spec Info (locked)
                if (unlocked) {
                    for (let s = 0; s < 3; s++) {
                        const sp = UIFactory.createSprite(
                            'St_' + s,
                            s < stars ? AssetConfig.UI_STAR_ON : AssetConfig.UI_STAR_OFF,
                            26,
                            26
                        );
                        sp.setPosition(-36 + s * 30, -32);
                        item.addChild(sp);
                    }
                    if (bestScore > 0) {
                        const scLbl = UIFactory.createLabel(
                            'BestSc',
                            bestScore + '分',
                            15,
                            cc.color(168, 106, 56),
                            true,
                            82,
                            cc.Label.HorizontalAlign.RIGHT
                        );
                        scLbl.setAnchorPoint(1, 0.5);
                        scLbl.setPosition(128, -32);
                        item.addChild(scLbl);
                    } else {
                        const goLbl = UIFactory.createLabel(
                            'GoLbl',
                            def.timeLimitSec + '秒',
                            15,
                            cc.color(168, 106, 56),
                            true,
                            72,
                            cc.Label.HorizontalAlign.RIGHT
                        );
                        goLbl.setAnchorPoint(1, 0.5);
                        goLbl.setPosition(128, -32);
                        item.addChild(goLbl);
                    }
                    (function (targetLevel: number) {
                        UIFactory.bindTouchBounce(cardWrap, function () {
                            selfMgr.closeAll();
                            onSelectLevel(targetLevel);
                        });
                    })(lv);
                } else {
                    const tIc = UIFactory.createSprite('TIc', AssetConfig.ICON_TIMER, 20, 20);
                    tIc.setPosition(-38, -32);
                    item.addChild(tIc);

                    let specText = def.timeLimitSec + 's · ' + def.rows + '×' + def.cols;
                    if (def.lockThresholds.length > 0) {
                        specText += ' · 锁' + def.lockThresholds.length;
                    }
                    if (def.mysteryCount > 0) {
                        specText += ' · 盲' + def.mysteryCount;
                    }
                    const infoLbl = UIFactory.createLabel(
                        'Info',
                        specText,
                        14,
                        cc.color(142, 130, 120),
                        true,
                        156,
                        cc.Label.HorizontalAlign.LEFT
                    );
                    infoLbl.setAnchorPoint(0, 0.5);
                    infoLbl.setPosition(-24, -32);
                    item.addChild(infoLbl);
                }
            }
        };

        renderTabs();
        renderBody(false);
    }

    public showLeaderboardPopup(onShareRank: (text: string) => void): void {
        this.closeAll();
        const saveMgr = SaveManager.getInstance();
        const save = saveMgr.getData();
        const platform = PlatformManager.getInstance();

        let activeTab: 'local' | 'friends' = 'local';
        let activeMetric: LeaderboardMetric = 'stars';

        const closeHandler = () => {
            if (platform.supportsFriendLeaderboard()) {
                platform.postOpenDataMessage({ type: 'CLEAR' });
            }
            this.closeAll();
        };

        const modal = this.mountModal(656, 960, closeHandler);
        const card = modal.card;

        this.addRibbonTitle(card, '分拣屋排行榜', 466, 440);
        this.addCloseBtn(card, 286, 444, closeHandler);

        const headerControls = new cc.Node('RankControls');
        card.addChild(headerControls);

        const bodyContainer = new cc.Node('RankBody');
        card.addChild(bodyContainer);

        const selfMgr = this;

        const renderControls = function () {
            headerControls.removeAllChildren();

            // Row 1: Main Board Tabs (Local Honors vs WeChat Friends)
            const localTab = UIFactory.createButton(
                'TabLocal',
                '喵星段位榜',
                280,
                54,
                activeTab === 'local' ? 'primary' : 'cream',
                () => {
                    if (activeTab === 'local') return;
                    activeTab = 'local';
                    if (platform.supportsFriendLeaderboard()) {
                        platform.postOpenDataMessage({ type: 'CLEAR' });
                    }
                    renderControls();
                    renderBody(true);
                },
                22,
                AssetConfig.ICON_LEADERBOARD,
                30
            );
            localTab.setPosition(-148, 382);
            headerControls.addChild(localTab);

            const friendsTab = UIFactory.createButton(
                'TabFriends',
                '微信好友榜',
                280,
                54,
                activeTab === 'friends' ? 'green' : 'cream',
                () => {
                    if (activeTab === 'friends') return;
                    activeTab = 'friends';
                    renderControls();
                    renderBody(true);
                },
                22,
                AssetConfig.ICON_FRIENDS,
                30
            );
            friendsTab.setPosition(148, 382);
            headerControls.addChild(friendsTab);

            // Row 2: Metric Switch (Stars vs Endless Waves)
            const starsPill = UIFactory.createButton(
                'MetricStars',
                '闯关总星榜',
                268,
                48,
                activeMetric === 'stars' ? 'secondary' : 'cream',
                () => {
                    if (activeMetric === 'stars') return;
                    activeMetric = 'stars';
                    renderControls();
                    renderBody(true);
                },
                20,
                AssetConfig.ICON_TOTAL_STARS,
                28
            );
            starsPill.setPosition(-142, 316);
            headerControls.addChild(starsPill);

            const endlessPill = UIFactory.createButton(
                'MetricEndless',
                '无尽冲波榜',
                268,
                48,
                activeMetric === 'endless' ? 'secondary' : 'cream',
                () => {
                    if (activeMetric === 'endless') return;
                    activeMetric = 'endless';
                    renderControls();
                    renderBody(true);
                },
                20,
                AssetConfig.ICON_ENDLESS,
                28
            );
            endlessPill.setPosition(142, 316);
            headerControls.addChild(endlessPill);
        };

        const renderBody = function (animateFade: boolean) {
            bodyContainer.removeAllChildren();
            cc.Tween.stopAllByTarget(bodyContainer);
            if (animateFade) {
                bodyContainer.opacity = 120;
                cc.tween(bodyContainer).to(0.14, { opacity: 255 }).start();
            } else {
                bodyContainer.opacity = 255;
            }

            if (activeTab === 'friends') {
                if (platform.supportsFriendLeaderboard() && typeof (cc as any).WXSubContextView !== 'undefined') {
                    const frameBg = UIFactory.createRoundRect(
                        'FriendBg',
                        596,
                        536,
                        cc.color(255, 250, 240),
                        22,
                        cc.color(214, 178, 138),
                        2.5
                    );
                    frameBg.y = 2;
                    bodyContainer.addChild(frameBg);

                    const subNode = new cc.Node('WXSubContext');
                    subNode.setContentSize(580, 520);
                    subNode.addComponent((cc as any).WXSubContextView);
                    frameBg.addChild(subNode);

                    // Sync latest player score & request friend list render
                    platform.uploadCloudScore({
                        totalStars: saveMgr.getTotalStars(),
                        maxLevel: save.currentLevel,
                        endlessWave: save.endlessBestWave,
                        endlessScore: save.endlessBestScore,
                    });
                    platform.postOpenDataMessage({
                        type: 'RENDER_RANK',
                        metric: activeMetric,
                    });

                    // Paging & Invite buttons
                    const prevBtn = UIFactory.createButton('PrevPage', '上一页', 152, 56, 'cream', () => {
                        platform.postOpenDataMessage({ type: 'PAGE_DELTA', delta: -1 });
                    }, 20);
                    prevBtn.setPosition(-212, -320);
                    bodyContainer.addChild(prevBtn);

                    const nextBtn = UIFactory.createButton('NextPage', '下一页', 152, 56, 'cream', () => {
                        platform.postOpenDataMessage({ type: 'PAGE_DELTA', delta: 1 });
                    }, 20);
                    nextBtn.setPosition(-44, -320);
                    bodyContainer.addChild(nextBtn);

                    const inviteBtn = UIFactory.createButton('InviteFriends', '邀请好友比拼', 236, 56, 'green', () => {
                        const msg =
                            activeMetric === 'stars'
                                ? '我在《喵星分拣屋》已收集 ' + saveMgr.getTotalStars() + ' 颗星，快来看看你在好友榜第几名！'
                                : '我在《喵星分拣屋》无尽模式清仓 ' + save.endlessBestWave + ' 波，快来好友榜一较高下！';
                        onShareRank(msg);
                    }, 20);
                    inviteBtn.setPosition(174, -320);
                    bodyContainer.addChild(inviteBtn);

                    const tip = UIFactory.createLabel(
                        'FriendTip',
                        '好友数据由微信安全托管，实时同步你与玩过的好友排名',
                        16,
                        cc.color(142, 108, 78),
                        false,
                        560
                    );
                    tip.y = -398;
                    bodyContainer.addChild(tip);
                    return;
                }

                // Graceful preview card when viewed in Web / Cocos Editor
                const infoCard = UIFactory.createRoundRect(
                    'FriendPreviewCard',
                    588,
                    580,
                    cc.color(255, 250, 240),
                    24,
                    cc.color(214, 178, 138),
                    2.5
                );
                infoCard.y = -46;
                bodyContainer.addChild(infoCard);

                const mascot = UIFactory.createSprite('FPMascot', AssetConfig.MASCOT_HAPPY, 180, 180);
                mascot.y = 148;
                infoCard.addChild(mascot);

                const fTitle = UIFactory.createLabel('FPTitle', '微信好友实时排行榜', 28, cc.color(124, 58, 22), true);
                fTitle.y = 18;
                infoCard.addChild(fTitle);

                const fDesc = UIFactory.createLabel(
                    'FPDesc',
                    '在微信小游戏（体验版 / 正式版）中打开时，\n此处将自动展示所有玩过《喵星分拣屋》的\n微信好友头像、总星数与无尽波次实时排名！',
                    20,
                    cc.color(120, 82, 54),
                    false,
                    500
                );
                fDesc.y = -68;
                infoCard.addChild(fDesc);

                const backLocalBtn = UIFactory.createButton('BackLocal', '先看喵星段位榜', 340, 74, 'primary', () => {
                    activeTab = 'local';
                    renderControls();
                    renderBody(true);
                }, 25);
                backLocalBtn.y = -188;
                infoCard.addChild(backLocalBtn);
                return;
            }

            // Local Honors / Segment Leaderboard (14 NPC managers + player live rank)
            const summary = buildLocalLeaderboard(activeMetric, {
                totalStars: saveMgr.getTotalStars(),
                currentLevel: save.currentLevel,
                endlessBestWave: save.endlessBestWave,
                endlessBestScore: save.endlessBestScore,
            });

            const rowH = 82;
            const gapY = 10;
            const contentH = Math.max(556, summary.rows.length * (rowH + gapY) + 20);
            const scrollNode = selfMgr.createVerticalScrollView(602, 556, contentH);
            scrollNode.y = -8;
            bodyContainer.addChild(scrollNode);
            const content = scrollNode.getComponent(cc.ScrollView).content;

            for (let i = 0; i < summary.rows.length; i++) {
                const row = summary.rows[i];
                const e = row.entry;
                const y = -50 - i * (rowH + gapY);

                let bgCol = cc.color(255, 251, 242);
                let borderCol = cc.color(218, 188, 152);
                if (e.isPlayer) {
                    bgCol = cc.color(255, 237, 213);
                    borderCol = cc.color(249, 115, 22);
                } else if (row.rank === 1) {
                    bgCol = cc.color(255, 248, 220);
                    borderCol = cc.color(245, 158, 11);
                } else if (row.rank === 2) {
                    bgCol = cc.color(246, 248, 252);
                    borderCol = cc.color(148, 163, 184);
                } else if (row.rank === 3) {
                    bgCol = cc.color(253, 240, 232);
                    borderCol = cc.color(217, 119, 6);
                }

                const cardRow = UIFactory.createRoundRect('RankRow_' + row.rank, 584, rowH, bgCol, 18, borderCol, e.isPlayer ? 3.5 : 2.2);
                cardRow.setPosition(0, y);
                content.addChild(cardRow);

                // Rank number / Top 3 paw medals
                if (row.rank <= 3) {
                    const medalTex =
                        row.rank === 1
                            ? AssetConfig.MEDAL_GOLD
                            : row.rank === 2
                            ? AssetConfig.MEDAL_SILVER
                            : AssetConfig.MEDAL_BRONZE;
                    const medal = UIFactory.createSprite('Medal_' + row.rank, medalTex, 48, 48);
                    medal.setPosition(-252, 0);
                    cardRow.addChild(medal);
                } else {
                    const badgeCol = e.isPlayer ? cc.color(249, 115, 22) : cc.color(230, 212, 188);
                    const rBadge = UIFactory.createRoundRect('RBadge', 44, 40, badgeCol, 12);
                    rBadge.setPosition(-252, 0);
                    const rLbl = UIFactory.createLabel(
                        'RLbl',
                        '' + row.rank,
                        22,
                        e.isPlayer ? cc.color(255, 255, 255) : cc.color(120, 76, 42),
                        true
                    );
                    rBadge.addChild(rLbl);
                    cardRow.addChild(rBadge);
                }

                // Avatar badge + Tier shield corner icon
                const avBg = UIFactory.createRoundRect('AvBg', 58, 58, cc.color(255, 255, 255, 220), 29, borderCol, 2);
                avBg.setPosition(-186, 0);
                cardRow.addChild(avBg);
                const avTex = e.isPlayer ? AssetConfig.MASCOT_HAPPY : AssetConfig.parcelTexture(e.avatarParcelId);
                const avSp = UIFactory.createSprite('AvSp', avTex, 48, 48);
                avBg.addChild(avSp);

                const tierLvl = getSegmentTierLevel(e.stars, e.endlessWave);
                const tierSp = UIFactory.createSprite('TierSp', AssetConfig.tierBadge(tierLvl), 28, 28);
                tierSp.setPosition(22, -20);
                avBg.addChild(tierSp);

                // Name + Segment Title
                const nameLbl = UIFactory.createLabel(
                    'Name',
                    e.name,
                    22,
                    e.isPlayer ? cc.color(194, 65, 12) : cc.color(92, 54, 28),
                    true,
                    210,
                    cc.Label.HorizontalAlign.LEFT
                );
                nameLbl.setAnchorPoint(0, 0.5);
                nameLbl.setPosition(-144, 15);
                cardRow.addChild(nameLbl);

                const subText =
                    activeMetric === 'stars'
                        ? e.title + ' · 第 ' + e.maxLevel + ' 关'
                        : e.title + ' · ' + e.endlessScore + ' 分';
                const titleLbl = UIFactory.createLabel(
                    'SubTitle',
                    subText,
                    16,
                    cc.color(142, 102, 70),
                    false,
                    240,
                    cc.Label.HorizontalAlign.LEFT
                );
                titleLbl.setAnchorPoint(0, 0.5);
                titleLbl.setPosition(-144, -15);
                cardRow.addChild(titleLbl);

                // Right-side score metric
                const metricStr = activeMetric === 'stars' ? e.stars + ' 星' : e.endlessWave + ' 波';
                const mIconPath = activeMetric === 'stars' ? AssetConfig.UI_STAR_ON : AssetConfig.ICON_COMBO_FIRE;
                const mIcon = UIFactory.createSprite('MIc', mIconPath, 28, 28);
                mIcon.setPosition(158, 0);
                cardRow.addChild(mIcon);

                const valLbl = UIFactory.createLabel(
                    'Val',
                    metricStr,
                    24,
                    cc.color(217, 83, 18),
                    true,
                    108,
                    cc.Label.HorizontalAlign.RIGHT
                );
                valLbl.setAnchorPoint(1, 0.5);
                valLbl.setPosition(270, 0);
                cardRow.addChild(valLbl);
            }

            // Pinned Bottom Personal Rank & Motivation Bar
            const myDock = UIFactory.createRoundRect(
                'MyRankDock',
                596,
                92,
                cc.color(255, 244, 224),
                20,
                cc.color(249, 115, 22),
                3
            );
            myDock.y = -396;
            bodyContainer.addChild(myDock);

            const myCat = UIFactory.createSprite('MyCat', AssetConfig.MASCOT_HAPPY, 68, 68);
            myCat.setPosition(-250, 0);
            myDock.addChild(myCat);

            const myRankStr = '我的排名：第 ' + summary.rank + ' 名（' + summary.playerTitle + '）';
            const myRankLbl = UIFactory.createLabel(
                'MyRankLbl',
                myRankStr,
                21,
                cc.color(154, 52, 18),
                true,
                325,
                cc.Label.HorizontalAlign.LEFT
            );
            myRankLbl.setAnchorPoint(0, 0.5);
            myRankLbl.setPosition(-204, 17);
            myDock.addChild(myRankLbl);

            const gapLbl = UIFactory.createLabel(
                'GapLbl',
                summary.gapText,
                16,
                cc.color(124, 82, 52),
                true,
                325,
                cc.Label.HorizontalAlign.LEFT
            );
            gapLbl.setAnchorPoint(0, 0.5);
            gapLbl.setPosition(-204, -17);
            myDock.addChild(gapLbl);

            const shareBtn = UIFactory.createButton('ShareRankBtn', '炫耀排名', 162, 54, 'secondary', () => {
                const msg =
                    activeMetric === 'stars'
                        ? '我在《喵星分拣屋》拿到了「' + summary.playerTitle + '」称号（' + saveMgr.getTotalStars() + '星），快来挑战我！'
                        : '我在《喵星分拣屋》无尽冲波榜排第 ' + summary.rank + ' 名（' + save.endlessBestWave + '波），你能超过我吗？';
                onShareRank(msg);
            }, 18, AssetConfig.ICON_SHARE, 24);
            shareBtn.setPosition(204, 0);
            myDock.addChild(shareBtn);
        };

        renderControls();
        renderBody(false);
    }

    public showCodexPopup(onClose?: () => void): void {
        const closeHandler = () => {
            this.closeAll();
            if (onClose) onClose();
        };
        this.closeAll();
        const modal = this.mountModal(648, 900, closeHandler);
        const card = modal.card;

        const save = SaveManager.getInstance().getData();
        this.addRibbonTitle(card, '快递图鉴 (' + save.unlockedParcels.length + '/' + PARCEL_LIST.length + ')', 436, 460);
        this.addCloseBtn(card, 280, 412, closeHandler);

        const cols = 2;
        const itemW = 278;
        const itemH = 166;
        const gap = 16;
        const rows = Math.ceil(PARCEL_LIST.length / cols);
        const contentH = rows * (itemH + gap) + 30;

        const scrollNode = this.createVerticalScrollView(594, 730, contentH);
        scrollNode.y = -36;
        card.addChild(scrollNode);
        const content = scrollNode.getComponent(cc.ScrollView).content;

        for (let i = 0; i < PARCEL_LIST.length; i++) {
            const meta = PARCEL_LIST[i];
            const unlocked = save.unlockedParcels.indexOf(meta.id) !== -1;
            const r = Math.floor(i / cols);
            const c = i % cols;
            const x = -147 + c * (itemW + gap);
            const y = -94 - r * (itemH + gap);

            const box = UIFactory.createRoundRect(
                'Codex_' + meta.id,
                itemW,
                itemH,
                unlocked ? cc.color(255, 250, 240) : cc.color(230, 225, 218),
                18,
                unlocked ? cc.color(210, 174, 134) : cc.color(185, 178, 170),
                2.5
            );
            box.setPosition(x, y);
            content.addChild(box);

            const sp = UIFactory.createSprite('Icon', AssetConfig.parcelTexture(meta.id), 84, 84);
            sp.setPosition(-84, 18);
            if (!unlocked) {
                sp.color = cc.color(65, 60, 58);
                sp.opacity = 160;
            }
            box.addChild(sp);

            const nameLbl = UIFactory.createLabel(
                'Name',
                unlocked ? meta.name : '未知包裹',
                22,
                unlocked ? cc.color(92, 61, 38) : cc.color(120, 115, 110),
                true,
                148
            );
            nameLbl.setPosition(44, 38);
            box.addChild(nameLbl);

            const tagLbl = UIFactory.createLabel(
                'Tag',
                unlocked ? '[' + meta.tag + ']' : '第 ' + meta.unlockLevel + ' 关解锁',
                16,
                unlocked ? cc.color(217, 119, 6) : cc.color(140, 135, 130),
                true,
                148
            );
            tagLbl.setPosition(44, 8);
            box.addChild(tagLbl);

            const flavor = UIFactory.createLabel(
                'Flavor',
                unlocked ? meta.flavorText : '通关解锁后查看喵星趣味档案~',
                16,
                cc.color(120, 92, 70),
                false,
                itemW - 24
            );
            flavor.setPosition(0, -48);
            box.addChild(flavor);
        }
    }

    public showMockAdPopup(placement: AdPlacement, onComplete: (rewarded: boolean) => void): void {
        const modal = this.mountModal(536, 400);
        const card = modal.card;

        this.addRibbonTitle(card, '激励视频模拟（开发模式）', 188, 450);

        const desc = UIFactory.createLabel(
            'AdDesc',
            '广告位：' + placement + '\n开发期可一键模拟完播发奖或取消退出',
            22,
            cc.color(110, 78, 56),
            false,
            450
        );
        desc.y = 46;
        card.addChild(desc);

        const okBtn = UIFactory.createButton(
            'AdOk',
            '模拟看完领奖',
            356,
            78,
            'green',
            () => {
                modal.root.destroy();
                onComplete(true);
            },
            26,
            AssetConfig.ICON_AD_VIDEO,
            34
        );
        okBtn.y = -48;
        card.addChild(okBtn);

        const cancelBtn = UIFactory.createButton('AdCancel', '模拟中途关闭', 260, 60, 'cream', () => {
            modal.root.destroy();
            onComplete(false);
        }, 20);
        cancelBtn.y = -138;
        card.addChild(cancelBtn);
    }

    private createVerticalScrollView(width: number, height: number, contentHeight: number): cc.Node {
        const scrollNode = new cc.Node('ScrollView');
        scrollNode.setContentSize(width, height);
        const sv = scrollNode.addComponent(cc.ScrollView);
        sv.horizontal = false;
        sv.vertical = true;
        sv.inertia = true;
        sv.brake = 0.75;
        sv.elastic = true;

        const viewNode = new cc.Node('View');
        viewNode.setContentSize(width, height);
        const mask = viewNode.addComponent(cc.Mask);
        mask.type = cc.Mask.Type.RECT;
        scrollNode.addChild(viewNode);

        const content = new cc.Node('Content');
        content.setAnchorPoint(0.5, 1);
        content.setContentSize(width, contentHeight);
        content.setPosition(0, height * 0.5);
        viewNode.addChild(content);

        sv.content = content;
        return scrollNode;
    }
}
