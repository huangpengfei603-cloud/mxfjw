import { AssetConfig } from '../config/AssetConfig';
import { UIFactory } from '../ui/UIFactory';

export class FxLayer {
    public readonly node: cc.Node;
    private sparklePool: cc.NodePool;
    private toastNode: cc.Node | null = null;

    constructor() {
        const ws = UIFactory.getVisibleSize();
        this.node = new cc.Node('FxLayer');
        this.node.setContentSize(ws.width, ws.height);
        this.sparklePool = new cc.NodePool();
    }

    private getSparkle(): cc.Node {
        if (this.sparklePool.size() > 0) {
            return this.sparklePool.get() as cc.Node;
        }
        return UIFactory.createSprite('Sparkle', AssetConfig.UI_SPARKLE, 34, 34);
    }

    private recycleSparkle(n: cc.Node): void {
        cc.Tween.stopAllByTarget(n);
        this.sparklePool.put(n);
    }

    public playMatchFx(worldPos: cc.Vec2, combo: number, scoreGained: number): void {
        const local = this.node.convertToNodeSpaceAR(worldPos);

        // 1. Red barcode scanner beam sweep
        const laser = UIFactory.createSprite('ScanLaser', AssetConfig.UI_LASER, 210, 28);
        laser.setPosition(local.x, local.y + 48);
        laser.opacity = 245;
        this.node.addChild(laser);
        cc.tween(laser)
            .to(0.16, { y: local.y - 46, scaleX: 1.15 })
            .to(0.10, { opacity: 0 })
            .call(function () {
                laser.destroy();
            })
            .start();

        // 2. Sealed express box pop & fly-out delivery animation
        const box = UIFactory.createSprite('SealedBoxFx', AssetConfig.FX_SEALED_BOX, 108, 108);
        box.setPosition(local.x, local.y - 4);
        box.scale = 0.28;
        box.opacity = 255;
        this.node.addChild(box);
        cc.tween(box)
            .to(0.14, { scale: 1.08, y: local.y + 18 }, { easing: 'backOut' })
            .to(0.28, { y: local.y + 115, scale: 0.72, angle: 12, opacity: 0 }, { easing: 'cubicIn' })
            .call(function () {
                box.destroy();
            })
            .start();

        // 3. Burst of 8 golden sparkles
        const self = this;
        for (let i = 0; i < 8; i++) {
            const sp = this.getSparkle();
            sp.setPosition(local.x, local.y);
            sp.scale = 0.4;
            sp.opacity = 255;
            sp.angle = Math.random() * 360;
            this.node.addChild(sp);

            const angle = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.35;
            const dist = 62 + Math.random() * 44;
            const tx = local.x + Math.cos(angle) * dist;
            const ty = local.y + Math.sin(angle) * dist + 18;
            cc.tween(sp)
                .to(0.28, { x: tx, y: ty, scale: 1.05, angle: sp.angle + 120 }, { easing: 'cubicOut' })
                .to(0.18, { opacity: 0, scale: 0.2 })
                .call(function () {
                    self.recycleSparkle(sp);
                })
                .start();
        }

        // 4. Floating score / combo text
        const text = combo >= 2 ? '爆单连击 x' + combo + '! +' + scoreGained : '扫码出库! +' + scoreGained;
        const color = combo >= 3 ? cc.color(234, 88, 12) : cc.color(22, 163, 74);
        this.spawnFloatingText(local.x, local.y + 34, text, color, combo >= 2 ? 32 : 26);
    }

    public playUnlockFx(worldPos: cc.Vec2, text: string): void {
        const local = this.node.convertToNodeSpaceAR(worldPos);

        // 1. Two ripped caution tape fragments bursting outward
        for (let dir = -1; dir <= 1; dir += 2) {
            const tape = UIFactory.createSprite('TapeRip_' + dir, AssetConfig.FX_TAPE_RIP, 118, 42);
            tape.setPosition(local.x + dir * 16, local.y);
            tape.scale = 0.75;
            tape.angle = dir * 12;
            this.node.addChild(tape);
            cc.tween(tape)
                .to(0.32, { x: local.x + dir * 96, y: local.y + 28, angle: dir * 48, scale: 1.05, opacity: 0 }, { easing: 'quadOut' })
                .call(function () {
                    tape.destroy();
                })
                .start();
        }

        // 2. Sparkles
        const self = this;
        for (let i = 0; i < 6; i++) {
            const sp = this.getSparkle();
            sp.setPosition(local.x, local.y);
            sp.scale = 0.35;
            sp.opacity = 255;
            this.node.addChild(sp);
            const ang = (Math.PI * 2 * i) / 6;
            cc.tween(sp)
                .to(0.3, { x: local.x + Math.cos(ang) * 70, y: local.y + Math.sin(ang) * 55, scale: 0.9 }, { easing: 'quadOut' })
                .to(0.15, { opacity: 0 })
                .call(function () {
                    self.recycleSparkle(sp);
                })
                .start();
        }
        this.spawnFloatingText(local.x, local.y + 22, text, cc.color(217, 119, 6), 28);
    }

    public spawnFloatingText(x: number, y: number, text: string, color: cc.Color, fontSize: number = 28): void {
        const lblNode = UIFactory.createLabel('FloatText', text, fontSize, color, true);
        const outline = lblNode.addComponent(cc.LabelOutline);
        outline.color = cc.color(255, 255, 255);
        outline.width = 3;
        lblNode.setPosition(x, y);
        lblNode.scale = 0.65;
        this.node.addChild(lblNode);

        cc.tween(lblNode)
            .to(0.14, { scale: 1.1 }, { easing: 'backOut' })
            .to(0.45, { y: y + 66, scale: 1.0 }, { easing: 'quadOut' })
            .to(0.22, { y: y + 86, opacity: 0 })
            .call(function () {
                lblNode.destroy();
            })
            .start();
    }

    public showToast(message: string): void {
        if (this.toastNode && this.toastNode.isValid) {
            cc.Tween.stopAllByTarget(this.toastNode);
            this.toastNode.destroy();
        }
        const pillW = Math.min(620, Math.max(280, message.length * 24 + 56));
        const pill = UIFactory.createRoundRect('Toast', pillW, 60, cc.color(56, 38, 26, 230), 30);
        const lbl = UIFactory.createLabel('ToastLbl', message, 24, cc.color(255, 251, 245), true, pillW - 36);
        pill.addChild(lbl);
        pill.setPosition(0, 340);
        pill.opacity = 0;
        pill.scale = 0.85;
        this.node.addChild(pill);
        this.toastNode = pill;

        cc.tween(pill)
            .to(0.14, { opacity: 255, scale: 1.0 }, { easing: 'backOut' })
            .delay(1.35)
            .to(0.22, { opacity: 0, y: 368 })
            .call(function () {
                if (pill.isValid) pill.destroy();
            })
            .start();
    }

    public dispose(): void {
        this.sparklePool.clear();
    }
}
