import { AssetConfig } from '../config/AssetConfig';
import { UIFactory } from './UIFactory';

export class TutorialOverlay {
    public readonly node: cc.Node;
    private handNode: cc.Node;
    private bannerNode: cc.Node;

    constructor() {
        this.node = new cc.Node('TutorialOverlay');
        this.node.setContentSize(720, 1280);
        this.node.active = false;

        this.bannerNode = UIFactory.createSlicedSprite('TutBanner', AssetConfig.UI_PANEL, 576, 80, 30);
        const lbl = UIFactory.createLabel(
            'TutText',
            '拖动或点选相同快递到同一格，凑齐 3 个扫码出库！',
            22,
            cc.color(120, 53, 15),
            true,
            530
        );
        this.bannerNode.addChild(lbl);
        this.bannerNode.setPosition(0, -340);
        this.node.addChild(this.bannerNode);

        this.handNode = UIFactory.createSprite('TutHand', AssetConfig.ICON_HAND_POINTER, 92, 92);
        this.handNode.setAnchorPoint(0.28, 0.85);
        this.node.addChild(this.handNode);
    }

    public showMoveHint(fromWorld: cc.Vec2, toWorld: cc.Vec2): void {
        const fromLocal = this.node.convertToNodeSpaceAR(fromWorld);
        const toLocal = this.node.convertToNodeSpaceAR(toWorld);

        this.node.active = true;
        cc.Tween.stopAllByTarget(this.handNode);
        this.handNode.setPosition(fromLocal.x + 8, fromLocal.y - 6);
        this.handNode.opacity = 255;
        this.handNode.scale = 1.0;

        cc.tween(this.handNode)
            .repeatForever(
                cc
                    .tween()
                    .to(0.18, { scale: 0.86 })
                    .to(0.75, { x: toLocal.x + 8, y: toLocal.y - 6 }, { easing: 'sineInOut' })
                    .to(0.18, { scale: 1.04 })
                    .delay(0.25)
                    .to(0.15, { opacity: 0 })
                    .call(() => {
                        this.handNode.setPosition(fromLocal.x + 8, fromLocal.y - 6);
                    })
                    .to(0.15, { opacity: 255 })
            )
            .start();
    }

    public hide(): void {
        cc.Tween.stopAllByTarget(this.handNode);
        this.node.active = false;
    }
}
