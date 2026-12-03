#!/usr/bin/env python3
# 一次性裁切脚本：从 docs/reference/R9-plaque-walk-phone.jpg 里把「走路不看手机」木牌
# 透视拉直、裁切、缩放到 256×1024，输出 public/textures/plaque-walk-phone.jpg。
#
# 用法（仓库根目录）：python scripts/make-plaque-texture.py
#
# 四角坐标由「木色掩膜 + 逐行/逐列边界最小二乘拟合」测得（见脚本内 CORNERS 注释），
# 再向质心内收 4px，避开墙面与板边高光。
import os
import sys
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'docs', 'reference', 'R9-plaque-walk-phone.jpg')
DST = os.path.join(ROOT, 'public', 'textures', 'plaque-walk-phone.jpg')

W, H = 256, 1024

# 原图 1773×2364 中木牌四角（TL, TR, BR, BL）
CORNERS = [(646.0, 111.4), (1249.9, 126.7), (1234.0, 2238.8), (592.7, 2251.9)]
INSET_PX = 4.0


def inset(quad, px):
    cx = sum(p[0] for p in quad) / 4.0
    cy = sum(p[1] for p in quad) / 4.0
    out = []
    for x, y in quad:
        dx, dy = cx - x, cy - y
        d = (dx * dx + dy * dy) ** 0.5 or 1.0
        out.append((x + dx / d * px, y + dy / d * px))
    return out


def find_coeffs(dst_quad, src_quad):
    """求 Image.transform(PERSPECTIVE) 的 8 个系数：输出坐标 -> 输入坐标。"""
    m = []
    for (ox, oy), (sx, sy) in zip(dst_quad, src_quad):
        m.append([ox, oy, 1, 0, 0, 0, -sx * ox, -sx * oy])
        m.append([0, 0, 0, ox, oy, 1, -sy * ox, -sy * oy])
    A = np.array(m, dtype=np.float64)
    B = np.array(src_quad, dtype=np.float64).reshape(8)
    return np.linalg.solve(A, B)


def main():
    if not os.path.exists(SRC):
        sys.exit('找不到参考图：%s' % SRC)
    im = Image.open(SRC).convert('RGB')
    quad = inset(CORNERS, INSET_PX)
    dst_quad = [(0, 0), (W, 0), (W, H), (0, H)]
    coeffs = find_coeffs(dst_quad, quad)
    warped = im.transform((W, H), Image.PERSPECTIVE, tuple(coeffs), Image.BICUBIC)

    # 轻微提对比、保饱和，再锐一点：木纹与青绿刻字在低分辨率下仍然清楚
    warped = ImageEnhance.Contrast(warped).enhance(1.06)
    warped = ImageEnhance.Color(warped).enhance(1.05)
    warped = warped.filter(ImageFilter.UnsharpMask(radius=1.2, percent=55, threshold=2))

    os.makedirs(os.path.dirname(DST), exist_ok=True)
    for q in (84, 80, 76, 72, 68):
        warped.save(DST, quality=q, optimize=True, subsampling=1)
        size = os.path.getsize(DST)
        if 30 * 1024 <= size <= 60 * 1024:
            print('输出 %s  %d×%d  %d bytes  quality=%d' % (DST, W, H, size, q))
            return
    size = os.path.getsize(DST)
    print('输出 %s  %d×%d  %d bytes（不在 30–60KB 区间，已取最接近档）' % (DST, W, H, size))


if __name__ == '__main__':
    main()
