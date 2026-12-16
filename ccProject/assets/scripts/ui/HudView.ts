import { AssetConfig } from '../config/AssetConfig';
import { GAME_CONSTANTS, LevelTag } from '../config/LevelConfig';
import { PlatformManager } from '../platform/PlatformManager';
import { PropKey, SaveManager } from '../platform/SaveManager';
import { UIFactory } from './UIFactory';

export interface HudCallbacks {
    onPause: () => void;
    onUseProp: (key: PropKey) => void;
}

export class HudView {
    public readonly node: cc.Node;
    private levelLabel: cc.Label;
    private levelLabelNode: cc.Node;
    private levelTagIcon: cc.Node;
    private timerLabel: cc.Label;
    private timerPill: cc.Node;
    private comboBarFill: cc.Graphics;
    private comboFireIcon: cc.Node;
    private comboLabel: cc.Label;
    private propBadgeLabels: { [key: string]: cc.Label } = {};
    private propBadgeAdIcons: { [key: string]: cc.Node } = {};
    private propBadgeBgs: { [key: string]: cc.Graphics } = {};
    private lowTimePulsing = false;

    constructor(cb: HudCallbacks) {
        const ws = UIFactory.getVisibleSize();
        const halfH = ws.height * 0.5;
        this.node = new cc.Node('HudView');
        this.node.setContentSize(ws.width, ws.height);

        const safeTop = PlatformManager.getInstance().getAdapter().getSafeAreaTopPx(ws.height);
        const safeBottom = PlatformManager.getInstance().getAdapter().getSafeAreaBottomPx(ws.height);
        const topY = halfH - safeTop - 46;

        // Clean 3-piece Top Bar (Pause | Spacious Level Pill | Timer Pill) — total span 664px [-332..+332]
        const pauseBtn = UIFactory.createButton('PauseBtn', '', 88, 64, 'cream', cb.onPause, 22, AssetConfig.ICON_PAUSE, 32);
        pauseBtn.setPosition(-288, topY);
        this.node.addChild(pauseBtn);

        // Spacious Level Pill (356 x 64) using smooth cream pill texture
        const levelPill = new cc.Node('LevelPill');
        levelPill.setContentSize(356, 64);
        levelPill.setPosition(-54, topY);
        levelPill.addChild(UIFactory.createPillBackground(AssetConfig.UI_BTN_CREAM, 356, 64));
        this.node.addChild(levelPill);

        this.levelTagIcon = UIFactory.createSprite('LevelTagIcon', AssetConfig.BADGE_BOSS, 32, 32);
        this.levelTagIcon.active = false;
        levelPill.addChild(this.levelTagIcon);

        this.levelLabelNode = UIFactory.createLabel('LvLbl', '第 1 关', 22, cc.color(92, 56, 28), true, 276);
        levelPill.addChild(this.levelLabelNode);
        this.levelLabel = this.levelLabelNode.getComponent(cc.Label);

        // Spacious Timer Pill (192 x 64) using matching smooth cream pill texture
        this.timerPill = new cc.Node('TimerPill');
        this.timerPill.setContentSize(192, 64);
        this.timerPill.setPosition(236, topY);
        this.timerPill.addChild(UIFactory.createPillBackground(AssetConfig.UI_BTN_CREAM, 192, 64));
        this.node.addChild(this.timerPill);

        const timerIcon = UIFactory.createSprite('TimerIcon', AssetConfig.ICON_TIMER, 32, 32);
        timerIcon.setPosition(-44, 2);
        this.timerPill.addChild(timerIcon);

        const tLblNode = UIFactory.createLabel('TimerLbl', '01:30', 26, cc.color(120, 53, 15), true, 96);
        tLblNode.setPosition(22, 2);
        this.timerPill.addChild(tLblNode);
        this.timerLabel = tLblNode.getComponent(cc.Label);

        // Combo & Score strip directly beneath top bar (aligned with top bar width 664px)
        const comboY = topY - 56;
        const barBg = UIFactory.createRoundRect(
            'ComboBg',
            664,
            38,
            cc.color(238, 224, 202, 240),
            19,
            cc.color(198, 160, 118),
            2.2
        );
        barBg.setPosition(0, comboY);
        this.node.addChild(barBg);

        const fillNode = new cc.Node('ComboFill');
        fillNode.setContentSize(654, 28);
        this.comboBarFill = fillNode.addComponent(cc.Graphics);
        barBg.addChild(fillNode);

        this.comboFireIcon = UIFactory.createSprite('ComboFire', AssetConfig.ICON_COMBO_FIRE, 30, 30);
        this.comboFireIcon.setPosition(-304, 2);
        this.comboFireIcon.active = false;
        barBg.addChild(this.comboFireIcon);

        const comboLblNode = UIFactory.createLabel('ComboLbl', '得分：0   剩余快递：0 件', 20, cc.color(92, 61, 38), true, 580);
        barBg.addChild(comboLblNode);
        this.comboLabel = comboLblNode.getComponent(cc.Label);

        // Bottom Power-up Dock using 9-sliced panel & real hand-painted prop icons
        const propY = -halfH + safeBottom + 74;
        const propDock = UIFactory.createSlicedSprite('PropDock', AssetConfig.UI_PANEL, 684, 118, 32);
        propDock.setPosition(0, propY);
        this.node.addChild(propDock);

        const props: { key: PropKey; title: string; style: 'secondary' | 'primary' | 'green' | 'cream' }[] = [
            { key: 'undo', title: '撤回', style: 'cream' },
            { key: 'shuffle', title: '理货', style: 'secondary' },
            { key: 'autoPack', title: '打包', style: 'primary' },
            { key: 'addTime', title: '+30s', style: 'green' },
        ];

        for (let i = 0; i < props.length; i++) {
            const p = props[i];
            const px = -243 + i * 162;
            const btn = UIFactory.createButton(
                'Prop_' + p.key,
                p.title,
                148,
                80,
                p.style,
                () => cb.onUseProp(p.key),
                22,
                AssetConfig.propIcon(p.key),
                36
            );
            btn.setPosition(px, -3);
            propDock.addChild(btn);

            const badge = new cc.Node('Badge_' + p.key);
            badge.setPosition(56, 34);
            const bgG = badge.addComponent(cc.Graphics);
            UIFactory.drawRoundRect(bgG, 44, 30, cc.color(239, 68, 68), 15, cc.color(255, 255, 255), 2);
            const bLbl = UIFactory.createLabel('Cnt', '2', 17, cc.color(255, 255, 255), true, 48);
            badge.addChild(bLbl);

            const adIcon = UIFactory.createSprite('AdIcon', AssetConfig.ICON_AD_VIDEO, 24, 24);
            adIcon.active = false;
            badge.addChild(adIcon);

            btn.addChild(badge);
            this.propBadgeBgs[p.key] = bgG;
            this.propBadgeLabels[p.key] = bLbl.getComponent(cc.Label);
            this.propBadgeAdIcons[p.key] = adIcon;
        }

        this.refreshProps();
    }

    private static estimateTextW(text: string, fontSize: number): number {
        let units = 0;
        for (let i = 0; i < text.length; i++) {
            units += text.charCodeAt(i) > 255 ? 1.0 : 0.56;
        }
        return units * fontSize;
    }

    public setLevelInfo(level: number, title: string, tag?: LevelTag, isEndless: boolean = false): void {
        const text = isEndless ? '无尽 · 第 ' + level + ' 波' : '第 ' + level + ' 关 · ' + title;
        this.levelLabel.string = text;

        const badgePath = isEndless
            ? AssetConfig.levelTagBadgeIcon(tag) || AssetConfig.ICON_ENDLESS
            : AssetConfig.levelTagBadgeIcon(tag);
        if (badgePath) {
            UIFactory.setSpriteTexture(this.levelTagIcon, badgePath);
            this.levelTagIcon.active = true;
            const iconSize = 32;
            const gap = 8;
            const textW = Math.min(266, HudView.estimateTextW(text, 22));
            const totalW = iconSize + gap + textW;
            this.levelTagIcon.setPosition(-totalW * 0.5 + iconSize * 0.5, 2);
            this.levelLabelNode.setPosition(-totalW * 0.5 + iconSize + gap + textW * 0.5, 2);
        } else {
            this.levelTagIcon.active = false;
            this.levelLabelNode.setPosition(0, 2);
        }
    }

    public updateTimer(timeLeftSec: number): void {
        const clamped = Math.max(0, Math.ceil(timeLeftSec));
        const mins = Math.floor(clamped / 60);
        const secs = clamped % 60;
        const mm = mins < 10 ? '0' + mins : '' + mins;
        const ss = secs < 10 ? '0' + secs : '' + secs;
        this.timerLabel.string = mm + ':' + ss;

        const isLow = clamped > 0 && clamped <= GAME_CONSTANTS.LOW_TIME_WARN_SEC;
        this.timerLabel.node.color = isLow ? cc.color(220, 38, 38) : cc.color(120, 53, 15);
        if (isLow && !this.lowTimePulsing) {
            this.lowTimePulsing = true;
            cc.Tween.stopAllByTarget(this.timerPill);
            cc.tween(this.timerPill)
                .repeatForever(
                    cc
                        .tween()
                        .to(0.28, { scale: 1.07 })
                        .to(0.28, { scale: 1.0 })
                )
                .start();
        } else if (!isLow && this.lowTimePulsing) {
            this.lowTimePulsing = false;
            cc.Tween.stopAllByTarget(this.timerPill);
            this.timerPill.scale = 1.0;
        }
    }

    public updateScoreAndCombo(score: number, combo: number, comboRatio: number, remainingParcels: number): void {
        this.comboBarFill.clear();
        const clamped = Math.max(0, Math.min(1, comboRatio));
        if (combo > 0 && clamped > 0.01) {
            const w = Math.max(24, 654 * clamped);
            this.comboBarFill.roundRect(-327, -14, w, 28, 14);
            this.comboBarFill.fillColor = combo >= 3 ? cc.color(251, 146, 60) : cc.color(74, 222, 128);
            this.comboBarFill.fill();
            this.comboFireIcon.active = true;
            this.comboLabel.string = '连击 x' + combo + '   得分：' + score + '   剩余：' + remainingParcels;
        } else {
            this.comboFireIcon.active = false;
            this.comboLabel.string = '得分：' + score + '   剩余快递：' + remainingParcels + ' 件';
        }
    }

    public refreshProps(): void {
        const save = SaveManager.getInstance();
        const adEnabled = PlatformManager.getInstance().isAdEnabled();
        const keys: PropKey[] = ['undo', 'shuffle', 'autoPack', 'addTime'];
        for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            const cnt = save.getPropCount(k);
            const lbl = this.propBadgeLabels[k];
            const adIcon = this.propBadgeAdIcons[k];
            const bg = this.propBadgeBgs[k];
            if (!lbl || !bg || !adIcon) continue;
            if (cnt > 0) {
                lbl.node.active = true;
                adIcon.active = false;
                lbl.string = '' + cnt;
                UIFactory.drawRoundRect(bg, 42, 30, cc.color(239, 68, 68), 15, cc.color(255, 255, 255), 2);
            } else if (adEnabled) {
                lbl.node.active = false;
                adIcon.active = true;
                UIFactory.drawRoundRect(bg, 46, 32, cc.color(245, 158, 11), 16, cc.color(255, 255, 255), 2);
            } else {
                lbl.node.active = true;
                adIcon.active = false;
                lbl.string = GAME_CONSTANTS.COST_PROP_REFILL + '币';
                UIFactory.drawRoundRect(bg, 56, 30, cc.color(245, 158, 11), 15, cc.color(255, 255, 255), 2);
            }
        }
    }
}
