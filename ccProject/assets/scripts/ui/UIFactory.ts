import { AssetConfig } from '../config/AssetConfig';
import { AudioManager } from '../manager/AudioManager';
import { ResourceManager } from '../manager/ResourceManager';

export class UIFactory {
    public static createRoundRect(
        name: string,
        width: number,
        height: number,
        fillColor: cc.Color,
        radius: number = 14,
        borderColor?: cc.Color,
        borderWidth: number = 0
    ): cc.Node {
        const node = new cc.Node(name);
        node.setContentSize(width, height);
        const g = node.addComponent(cc.Graphics);
        UIFactory.drawRoundRect(g, width, height, fillColor, radius, borderColor, borderWidth);
        return node;
    }

    public static drawRoundRect(
        g: cc.Graphics,
        width: number,
        height: number,
        fillColor: cc.Color,
        radius: number = 14,
        borderColor?: cc.Color,
        borderWidth: number = 0
    ): void {
        g.clear();
        const r = Math.min(radius, width * 0.5, height * 0.5);
        g.roundRect(-width * 0.5, -height * 0.5, width, height, r);
        g.fillColor = fillColor;
        g.fill();
        if (borderColor && borderWidth > 0) {
            g.lineWidth = borderWidth;
            g.strokeColor = borderColor;
            g.stroke();
        }
    }

    public static getVisibleSize(): cc.Size {
        const ws = cc.winSize;
        if (ws && ws.width > 0 && ws.height > 0) {
            return ws;
        }
        return cc.size(720, 1280);
    }

    /**
     * Aspect-cover full-bleed background that fills any screen aspect ratio
     * (16:9, 19.5:9, 20:9, iPad) with zero top/bottom letterbox gaps.
     */
    public static createFullScreenBg(name: string, texturePath: string): cc.Node {
        const ws = UIFactory.getVisibleSize();
        const coverScale = Math.max(ws.width / 720, ws.height / 1280);
        const w = Math.ceil(720 * coverScale) + 4;
        const h = Math.ceil(1280 * coverScale) + 4;
        return UIFactory.createSprite(name, texturePath, w, h);
    }

    public static createSprite(name: string, texturePath: string, width: number, height: number): cc.Node {
        const node = new cc.Node(name);
        node.setContentSize(width, height);
        const sp = node.addComponent(cc.Sprite);
        sp.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        const frame = ResourceManager.getInstance().getSpriteFrame(texturePath);
        if (frame) {
            sp.spriteFrame = frame;
        }
        return node;
    }

    /**
     * Clones SpriteFrame before assigning 9-slice insets so different UI elements
     * never overwrite each other's inset settings.
     */
    public static createSlicedSprite(
        name: string,
        texturePath: string,
        width: number,
        height: number,
        insetH: number,
        insetV?: number
    ): cc.Node {
        const node = new cc.Node(name);
        node.setContentSize(width, height);
        const sp = node.addComponent(cc.Sprite);
        sp.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        const orig = ResourceManager.getInstance().getSpriteFrame(texturePath);
        if (orig) {
            const frame = orig.clone();
            const iv = insetV !== undefined ? insetV : insetH;
            frame.insetLeft = insetH;
            frame.insetRight = insetH;
            frame.insetTop = iv;
            frame.insetBottom = iv;
            sp.spriteFrame = frame;
            sp.type = cc.Sprite.Type.SLICED;
        }
        return node;
    }

    /**
     * Renders a capsule/pill texture (480x168) at ANY target width & height with zero
     * vertical pinching: scales the sprite uniformly to match targetHeight (native 168px),
     * and slices ONLY horizontally inside the flat straight middle segment.
     */
    public static createPillBackground(
        texturePath: string,
        targetWidth: number,
        targetHeight: number
    ): cc.Node {
        const bg = new cc.Node('PillBg');
        const sp = bg.addComponent(cc.Sprite);
        sp.sizeMode = cc.Sprite.SizeMode.CUSTOM;
        const orig = ResourceManager.getInstance().getSpriteFrame(texturePath);
        if (orig) {
            const rect = orig.getRect();
            const srcH = rect.height > 0 ? rect.height : 168;
            const srcW = rect.width > 0 ? rect.width : 480;
            const scale = targetHeight / srcH;
            const virtualW = targetWidth / Math.max(0.01, scale);

            const frame = orig.clone();
            if (virtualW >= srcW * 0.44) {
                // Keep both semicircular endcaps & top-left highlight dot intact, stretch flat center
                frame.insetLeft = Math.min(104, Math.floor(virtualW * 0.45));
                frame.insetRight = Math.min(84, Math.floor(virtualW * 0.45));
                frame.insetTop = 0;
                frame.insetBottom = 0;
                sp.spriteFrame = frame;
                sp.type = cc.Sprite.Type.SLICED;
                bg.setContentSize(virtualW, srcH);
                bg.scale = scale;
            } else {
                // Ultra-compact square button fallback: simple uniform fit
                sp.spriteFrame = frame;
                sp.type = cc.Sprite.Type.SIMPLE;
                bg.setContentSize(targetWidth, targetHeight);
            }
        } else {
            bg.setContentSize(targetWidth, targetHeight);
        }
        return bg;
    }

    public static setSpriteTexture(node: cc.Node, texturePath: string): void {
        const sp = node.getComponent(cc.Sprite);
        const frame = ResourceManager.getInstance().getSpriteFrame(texturePath);
        if (sp && frame) {
            sp.spriteFrame = frame;
        }
    }

    public static createLabel(
        name: string,
        text: string,
        fontSize: number,
        color: cc.Color,
        bold: boolean = false,
        maxWidth: number = 0,
        align: cc.Label.HorizontalAlign = cc.Label.HorizontalAlign.CENTER
    ): cc.Node {
        const node = new cc.Node(name);
        const lbl = node.addComponent(cc.Label);
        lbl.string = text;
        lbl.fontSize = fontSize;
        lbl.lineHeight = Math.round(fontSize * 1.32);
        lbl.horizontalAlign = align;
        lbl.verticalAlign = cc.Label.VerticalAlign.CENTER;
        lbl.enableBold = bold;
        if (maxWidth > 0) {
            const lineCount = text.split('\n').length;
            if (lineCount > 1) {
                lbl.overflow = cc.Label.Overflow.RESIZE_HEIGHT;
                lbl.enableWrapText = true;
                node.width = maxWidth;
            } else {
                lbl.overflow = cc.Label.Overflow.SHRINK;
                node.setContentSize(maxWidth, Math.round(fontSize * 1.45));
            }
        }
        node.color = color;
        return node;
    }

    public static bindTouchBounce(node: cc.Node, onClick: () => void): void {
        node.on(cc.Node.EventType.TOUCH_START, function () {
            cc.Tween.stopAllByTarget(node);
            cc.tween(node).to(0.06, { scale: 0.93 }).start();
        });
        node.on(cc.Node.EventType.TOUCH_END, function () {
            cc.Tween.stopAllByTarget(node);
            cc.tween(node).to(0.08, { scale: 1.0 }, { easing: 'backOut' }).start();
            AudioManager.getInstance().play(AssetConfig.AUDIO.CLICK, 0.7);
            onClick();
        });
        node.on(cc.Node.EventType.TOUCH_CANCEL, function () {
            cc.Tween.stopAllByTarget(node);
            cc.tween(node).to(0.08, { scale: 1.0 }).start();
        });
    }

    public static createIconButton(
        name: string,
        texturePath: string,
        width: number,
        height: number,
        onClick: () => void
    ): cc.Node {
        const node = UIFactory.createSprite(name, texturePath, width, height);
        UIFactory.bindTouchBounce(node, onClick);
        return node;
    }

    private static estimateTextWidth(text: string, fontSize: number): number {
        let units = 0;
        for (let i = 0; i < text.length; i++) {
            const code = text.charCodeAt(i);
            units += code > 255 ? 1.0 : 0.58;
        }
        return units * fontSize;
    }

    public static createButton(
        name: string,
        text: string,
        width: number,
        height: number,
        style: 'primary' | 'secondary' | 'green' | 'cream' | 'danger',
        onClick: () => void,
        fontSize: number = 28,
        iconPath?: string,
        iconSize: number = 34
    ): cc.Node {
        const node = new cc.Node(name);
        node.setContentSize(width, height);
        let textColor = cc.color(255, 255, 255);

        if (style === 'primary' || style === 'secondary' || style === 'green' || style === 'cream') {
            const path =
                style === 'primary'
                    ? AssetConfig.UI_BTN_PRIMARY
                    : style === 'secondary'
                    ? AssetConfig.UI_BTN_SECONDARY
                    : style === 'green'
                    ? AssetConfig.UI_BTN_GREEN
                    : AssetConfig.UI_BTN_CREAM;
            const bg = UIFactory.createPillBackground(path, width, height);
            node.addChild(bg);
            if (style === 'cream') {
                textColor = cc.color(92, 61, 38);
            }
        } else {
            const bg = UIFactory.createRoundRect(
                'DangerBg',
                width,
                height,
                cc.color(239, 68, 68),
                Math.floor(height * 0.45),
                cc.color(153, 27, 27),
                3
            );
            node.addChild(bg);
        }

        if (iconPath && text) {
            const maxLblW = Math.max(40, width - iconSize - 38);
            const textW = Math.min(maxLblW, UIFactory.estimateTextWidth(text, fontSize));
            const gap = 8;
            const totalW = iconSize + gap + textW;

            const iconNode = UIFactory.createSprite('Icon', iconPath, iconSize, iconSize);
            iconNode.setPosition(-totalW * 0.5 + iconSize * 0.5, 2);
            node.addChild(iconNode);

            const lbl = UIFactory.createLabel('Label', text, fontSize, textColor, true, maxLblW);
            lbl.setPosition(-totalW * 0.5 + iconSize + gap + textW * 0.5, 2);
            node.addChild(lbl);
        } else if (iconPath && !text) {
            const iconNode = UIFactory.createSprite('Icon', iconPath, iconSize, iconSize);
            iconNode.setPosition(0, 2);
            node.addChild(iconNode);
        } else {
            const lbl = UIFactory.createLabel('Label', text, fontSize, textColor, true, width - 32);
            lbl.y = 2;
            node.addChild(lbl);
        }

        UIFactory.bindTouchBounce(node, onClick);
        return node;
    }

    public static createBackdrop(name: string, alpha: number = 155, onTapOutside?: () => void): cc.Node {
        const ws = UIFactory.getVisibleSize();
        const mask = UIFactory.createRoundRect(name, ws.width + 240, ws.height + 400, cc.color(35, 24, 16, alpha), 0);
        mask.addComponent(cc.BlockInputEvents);
        if (onTapOutside) {
            mask.on(cc.Node.EventType.TOUCH_END, function () {
                onTapOutside();
            });
        }
        return mask;
    }
}
