import { AssetConfig } from '../config/AssetConfig';
import { getChapterForLevel } from '../config/LevelConfig';
import { PARCEL_LIST } from '../config/ParcelConfig';
import { PlatformManager } from '../platform/PlatformManager';
import { SaveManager } from '../platform/SaveManager';
import { UIFactory } from './UIFactory';

export interface HomeViewCallbacks {
    onStartCurrentLevel: () => void;
    onOpenLevelSelect: () => void;
    onStartEndless: () => void;
    onOpenLeaderboard: () => void;
    onOpenCodex: () => void;
    onToggleSfx: () => void;
    onToggleVibrate: () => void;
}

interface DockNavHandle {
    root: cc.Node;
    icon: cc.Node;
    labelNode: cc.Node;
    label: cc.Label;
    updateText: (text: string) => void;
}

export class HomeView {
    public readonly node: cc.Node;
    private chapterNode: cc.Node | null = null;
    private chapterLabel: cc.Label | null = null;
    private statusDivider: cc.Node | null = null;
    private starIconNode: cc.Node | null = null;
    private starValNode: cc.Node | null = null;
    private starValLabel: cc.Label | null = null;
    private coinIconNode: cc.Node | null = null;
    private coinValNode: cc.Node | null = null;
    private coinValLabel: cc.Label | null = null;
    private startBtnLabel: cc.Label | null = null;
    private endlessBtnNode: cc.Node | null = null;
    private codexNav: DockNavHandle | null = null;
    private sfxBtnLabel: cc.Label | null = null;
    private sfxIconNode: cc.Node | null = null;
    private vibBtnLabel: cc.Label | null = null;
    private vibIconNode: cc.Node | null = null;

    constructor(cb: HomeViewCallbacks) {
        const ws = UIFactory.getVisibleSize();
        const halfH = ws.height * 0.5;

        this.node = new cc.Node('HomeView');
        this.node.setContentSize(ws.width, ws.height);

        const safeBottom = PlatformManager.getInstance().getAdapter().getSafeAreaBottomPx(ws.height);

        // 1. Clean full-bleed sunlit station background (unobstructed awning & sunny window)
        const bg = UIFactory.createFullScreenBg('HomeBg', AssetConfig.BG_HOME);
        this.node.addChild(bg);

        // Gentle vertical centering offset on taller screens
        const centerOffsetY = Math.min(34, Math.max(0, (ws.height - 1280) * 0.10));

        // 2. Hand-painted Wooden Title Signboard
        const sign = UIFactory.createSprite('SignBoard', AssetConfig.HOME_TITLE_BANNER, 548, 192);
        sign.y = 374 + centerOffsetY;
        this.node.addChild(sign);

        const title = UIFactory.createLabel('Title', '喵星分拣屋', 52, cc.color(110, 48, 16), true);
        const titleOutline = title.addComponent(cc.LabelOutline);
        titleOutline.color = cc.color(255, 248, 232);
        titleOutline.width = 4;
        title.y = 20;
        sign.addChild(title);

        const sub = UIFactory.createLabel('Sub', '快递归纳 · 扫码三消 · 极速出库', 20, cc.color(134, 72, 34), true);
        sub.y = -34;
        sign.addChild(sub);

        // 3. Grounded Hero Centerpiece: Orange Cat behind wooden counter (firmly planted, no floating!)
        const heroY = 114 + centerOffsetY;
        const hero = UIFactory.createSprite('HeroCounter', AssetConfig.HOME_HERO_COUNTER, 512, 311);
        hero.y = heroY;
        this.node.addChild(hero);

        // Gentle ambient sparkles twinkling beside the cat
        const sp1 = UIFactory.createSprite('AmbSp1', AssetConfig.UI_SPARKLE, 30, 30);
        sp1.setPosition(-224, heroY + 84);
        this.node.addChild(sp1);
        cc.tween(sp1)
            .repeatForever(
                cc
                    .tween()
                    .to(0.95, { scale: 1.15, opacity: 255 })
                    .to(0.95, { scale: 0.7, opacity: 120 })
            )
            .start();

        const sp2 = UIFactory.createSprite('AmbSp2', AssetConfig.UI_SPARKLE, 24, 24);
        sp2.setPosition(218, heroY + 104);
        this.node.addChild(sp2);
        cc.tween(sp2)
            .delay(0.45)
            .repeatForever(
                cc
                    .tween()
                    .to(1.0, { scale: 1.12, opacity: 245 })
                    .to(1.0, { scale: 0.65, opacity: 110 })
            )
            .start();

        // 4. Unified Harmonious Status Ribbon (exact 444px aligned with buttons below, dynamically centered!)
        const statusBar = UIFactory.createRoundRect(
            'StatusBar',
            444,
            48,
            cc.color(255, 250, 238, 238),
            24,
            cc.color(210, 166, 118),
            2.5
        );
        statusBar.y = -62 + centerOffsetY;
        this.node.addChild(statusBar);

        const chLblNode = UIFactory.createLabel(
            'ChLbl',
            '第一章 · 喵星小分拣屋',
            19,
            cc.color(120, 62, 26),
            true,
            0,
            cc.Label.HorizontalAlign.LEFT
        );
        chLblNode.setAnchorPoint(0, 0.5);
        statusBar.addChild(chLblNode);
        this.chapterNode = chLblNode;
        this.chapterLabel = chLblNode.getComponent(cc.Label);

        const sDiv = UIFactory.createRoundRect('SDiv', 2, 22, cc.color(214, 180, 140), 1);
        statusBar.addChild(sDiv);
        this.statusDivider = sDiv;

        const starIc = UIFactory.createSprite('StarIc', AssetConfig.UI_STAR_ON, 26, 26);
        statusBar.addChild(starIc);
        this.starIconNode = starIc;

        const starValNode = UIFactory.createLabel('StarVal', '0', 19, cc.color(134, 62, 18), true, 0, cc.Label.HorizontalAlign.LEFT);
        starValNode.setAnchorPoint(0, 0.5);
        statusBar.addChild(starValNode);
        this.starValNode = starValNode;
        this.starValLabel = starValNode.getComponent(cc.Label);

        const coinIc = UIFactory.createSprite('CoinIc', AssetConfig.ICON_CAT_COIN, 28, 28);
        statusBar.addChild(coinIc);
        this.coinIconNode = coinIc;

        const coinValNode = UIFactory.createLabel('CoinVal', '200', 19, cc.color(176, 86, 12), true, 0, cc.Label.HorizontalAlign.LEFT);
        coinValNode.setAnchorPoint(0, 0.5);
        statusBar.addChild(coinValNode);
        this.coinValNode = coinValNode;
        this.coinValLabel = coinValNode.getComponent(cc.Label);

        // 5. Perfectly Aligned 444px Action Button Block (Swiss-grid left/right edge alignment!)
        const blockW = 444;

        const playBtn = UIFactory.createButton('StartBtn', '开始第 1 关', blockW, 96, 'primary', cb.onStartCurrentLevel, 36);
        playBtn.y = -156 + centerOffsetY;
        this.node.addChild(playBtn);
        this.startBtnLabel = playBtn.getChildByName('Label').getComponent(cc.Label);

        cc.tween(playBtn)
            .repeatForever(
                cc
                    .tween()
                    .to(0.85, { scale: 1.025 }, { easing: 'sineInOut' })
                    .to(0.85, { scale: 1.0 }, { easing: 'sineInOut' })
            )
            .start();

        const endlessBtn = UIFactory.createButton(
            'EndlessBtn',
            '无尽挑战',
            blockW,
            76,
            'green',
            cb.onStartEndless,
            26,
            AssetConfig.ICON_ENDLESS,
            34
        );
        endlessBtn.y = -258 + centerOffsetY;
        this.node.addChild(endlessBtn);
        this.endlessBtnNode = endlessBtn;

        // Two equal 212px cream pill switches with 20px gap -> exact 444px aligned width!
        const toggleY = -346 + centerOffsetY;
        const sfxBtn = UIFactory.createButton(
            'SfxBtn',
            '音效：开',
            212,
            62,
            'cream',
            () => {
                cb.onToggleSfx();
                this.refresh();
            },
            22,
            AssetConfig.ICON_SFX_ON,
            30
        );
        sfxBtn.setPosition(-116, toggleY);
        this.node.addChild(sfxBtn);
        this.sfxBtnLabel = sfxBtn.getChildByName('Label').getComponent(cc.Label);
        this.sfxIconNode = sfxBtn.getChildByName('Icon');

        const vibBtn = UIFactory.createButton(
            'VibBtn',
            '震动：开',
            212,
            62,
            'cream',
            () => {
                cb.onToggleVibrate();
                this.refresh();
            },
            22,
            AssetConfig.ICON_VIBRATE_ON,
            30
        );
        vibBtn.setPosition(116, toggleY);
        this.node.addChild(vibBtn);
        this.vibBtnLabel = vibBtn.getChildByName('Label').getComponent(cc.Label);
        this.vibIconNode = vibBtn.getChildByName('Icon');

        // 6. Bottom Floating Wooden Dock with mathematically centered 3-column nav items
        // Cream recess runs horizontally from -294 to +294 (588px => 3 x 196px cells centered at -196, 0, +196)
        const dockY = -halfH + safeBottom + 86;
        const dock = UIFactory.createSprite('BottomDock', AssetConfig.HOME_BOTTOM_DOCK, 640, 136);
        dock.y = dockY;
        this.node.addChild(dock);

        for (let d = -1; d <= 1; d += 2) {
            const div = UIFactory.createRoundRect('DockDiv_' + d, 2.5, 42, cc.color(214, 184, 148, 185), 1);
            div.setPosition(d * 98, 11);
            dock.addChild(div);
        }

        const navLevels = this.createDockNavItem('NavLevels', AssetConfig.ICON_NAV_LEVELS, '选关', cb.onOpenLevelSelect);
        navLevels.root.setPosition(-196, 11);
        dock.addChild(navLevels.root);

        const navRank = this.createDockNavItem('NavRank', AssetConfig.ICON_NAV_RANK, '排行榜', cb.onOpenLeaderboard);
        navRank.root.setPosition(0, 11);
        dock.addChild(navRank.root);

        const navCodex = this.createDockNavItem('NavCodex', AssetConfig.ICON_NAV_CODEX, '图鉴 4/16', cb.onOpenCodex);
        navCodex.root.setPosition(196, 11);
        dock.addChild(navCodex.root);
        this.codexNav = navCodex;

        this.refresh();
    }

    private static measureTextWidth(text: string, fontSize: number): number {
        let units = 0;
        for (let i = 0; i < text.length; i++) {
            const code = text.charCodeAt(i);
            units += code > 255 ? 1.0 : 0.56;
        }
        return units * fontSize;
    }

    /**
     * Dynamically centers (icon + label) mathematically inside each 196px dock cell
     * based on exact text width, so short ('选关') and long ('图鉴 16/16') labels
     * are both dead-center in their respective thirds.
     */
    private createDockNavItem(
        name: string,
        iconPath: string,
        labelText: string,
        onClick: () => void
    ): DockNavHandle {
        const root = new cc.Node(name);
        root.setContentSize(188, 68);

        const iconSize = 46;
        const fontSize = 20;
        const gap = 8;

        const icon = UIFactory.createSprite('Icon', iconPath, iconSize, iconSize);
        root.addChild(icon);

        const labelNode = UIFactory.createLabel(
            'Lbl',
            labelText,
            fontSize,
            cc.color(104, 58, 24),
            true,
            116,
            cc.Label.HorizontalAlign.LEFT
        );
        labelNode.setAnchorPoint(0, 0.5);
        root.addChild(labelNode);
        const label = labelNode.getComponent(cc.Label);

        const layoutCenter = function (txt: string) {
            label.string = txt;
            const textW = Math.min(116, HomeView.measureTextWidth(txt, fontSize));
            const totalW = iconSize + gap + textW;
            icon.setPosition(-totalW * 0.5 + iconSize * 0.5, 0);
            labelNode.setPosition(-totalW * 0.5 + iconSize + gap, 0);
        };
        layoutCenter(labelText);

        UIFactory.bindTouchBounce(root, onClick);
        return {
            root: root,
            icon: icon,
            labelNode: labelNode,
            label: label,
            updateText: layoutCenter,
        };
    }

    private recenterIconButton(btn: cc.Node, text: string, fontSize: number, iconSize: number): void {
        const icon = btn.getChildByName('Icon');
        const lblNode = btn.getChildByName('Label');
        if (!icon || !lblNode) return;
        const lbl = lblNode.getComponent(cc.Label);
        if (lbl) lbl.string = text;
        const maxW = btn.width - iconSize - 44;
        const textW = Math.min(maxW, HomeView.measureTextWidth(text, fontSize));
        const gap = 10;
        const totalW = iconSize + gap + textW;
        icon.setPosition(-totalW * 0.5 + iconSize * 0.5, 2);
        lblNode.setPosition(-totalW * 0.5 + iconSize + gap + textW * 0.5, 2);
    }

    private layoutStatusBar(chText: string, starText: string, coinText: string): void {
        if (
            !this.chapterNode ||
            !this.statusDivider ||
            !this.starIconNode ||
            !this.starValNode ||
            !this.coinIconNode ||
            !this.coinValNode
        ) {
            return;
        }
        const wCh = HomeView.measureTextWidth(chText, 19);
        const wStar = HomeView.measureTextWidth(starText, 19);
        const wCoin = HomeView.measureTextWidth(coinText, 19);

        const divPad = 14;
        const divW = 2;
        const starIcW = 26;
        const coinIcW = 28;
        const icGap = 6;
        const groupGap = 18;

        const totalW = wCh + divPad + divW + divPad + starIcW + icGap + wStar + groupGap + coinIcW + icGap + wCoin;
        let x = -totalW * 0.5;

        this.chapterNode.setPosition(x, 1);
        x += wCh + divPad;

        this.statusDivider.setPosition(x + divW * 0.5, 0);
        x += divW + divPad;

        this.starIconNode.setPosition(x + starIcW * 0.5, 0);
        x += starIcW + icGap;

        this.starValNode.setPosition(x, 1);
        x += wStar + groupGap;

        this.coinIconNode.setPosition(x + coinIcW * 0.5, 0);
        x += coinIcW + icGap;

        this.coinValNode.setPosition(x, 1);
    }

    public refresh(): void {
        const save = SaveManager.getInstance();
        const data = save.getData();
        const ch = getChapterForLevel(data.currentLevel);
        const starStr = '' + save.getTotalStars();
        const coinStr = '' + save.getCoins();
        if (this.chapterLabel) {
            this.chapterLabel.string = ch.name;
        }
        if (this.starValLabel) {
            this.starValLabel.string = starStr;
        }
        if (this.coinValLabel) {
            this.coinValLabel.string = coinStr;
        }
        this.layoutStatusBar(ch.name, starStr, coinStr);
        if (this.startBtnLabel) {
            this.startBtnLabel.string = '开始第 ' + data.currentLevel + ' 关';
        }
        if (this.endlessBtnNode) {
            const endlessText =
                data.endlessBestWave > 0 ? '无尽挑战 · 最高 ' + data.endlessBestWave + ' 波' : '无尽挑战';
            this.recenterIconButton(this.endlessBtnNode, endlessText, 26, 34);
        }
        if (this.codexNav) {
            this.codexNav.updateText('图鉴 ' + data.unlockedParcels.length + '/' + PARCEL_LIST.length);
        }
        if (this.sfxBtnLabel) {
            this.sfxBtnLabel.string = '音效：' + (data.settings.sfxEnabled ? '开' : '关');
        }
        if (this.sfxIconNode) {
            UIFactory.setSpriteTexture(
                this.sfxIconNode,
                data.settings.sfxEnabled ? AssetConfig.ICON_SFX_ON : AssetConfig.ICON_SFX_OFF
            );
        }
        if (this.vibBtnLabel) {
            this.vibBtnLabel.string = '震动：' + (data.settings.vibrateEnabled ? '开' : '关');
        }
        if (this.vibIconNode) {
            UIFactory.setSpriteTexture(
                this.vibIconNode,
                data.settings.vibrateEnabled ? AssetConfig.ICON_VIBRATE_ON : AssetConfig.ICON_VIBRATE_OFF
            );
        }
    }
}
