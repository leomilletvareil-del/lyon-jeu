"""Range des rectangles dans des pages (étagères). range_(tailles, W, H, marge) -> [(page, x, y)]"""
def range_(tailles, W=2048, H=2048, m=2):
    ordre = sorted(range(len(tailles)), key=lambda i: (-tailles[i][1], -tailles[i][0]))
    pages, pos = [], [None] * len(tailles)          # page = [étagères [y, h, x], yfin]
    for i in ordre:
        w, h = tailles[i][0] + 2 * m, tailles[i][1] + 2 * m
        fait = False
        for k, pg in enumerate(pages):
            for e in pg[0]:
                if h <= e[1] and e[2] + w <= W and h > e[1] * .55:
                    pos[i] = (k, e[2] + m, e[0] + m); e[2] += w; fait = True; break
            if not fait and pg[1] + h <= H:
                pg[0].append([pg[1], h, w]); pos[i] = (k, m, pg[1] + m); pg[1] += h; fait = True
            if fait: break
        if not fait:
            pages.append([[[0, h, w]], h]); pos[i] = (len(pages) - 1, m, m)
    return pos, [min(H, (p[1] + 3) // 4 * 4) for p in pages]
