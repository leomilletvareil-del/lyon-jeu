// Ciel calculé hors ligne : atmosphère (Rayleigh, Mie, ozone, diffusion multiple approchée) + nuages volumétriques + cirrus.
// gcc -O3 -march=native -ffast-math -fopenmp -o ciel ciel.c -lm ;  ./ciel params.txt sortie.f32
// Sortie : L x H x 3 flottants (radiance, le soleil hors atmosphère valant 1 en éclairement), ligne 0 = zénith, dernière = horizon ; puis une ligne de texte sur stdout (json).
// Repère local : x = est, y = haut, z = sud (comme le jeu).
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
typedef struct { float x, y, z; } V;
#define PI 3.14159265358979f
static inline V v(float a, float b, float c) { V r = { a, b, c }; return r; }
static inline V ad(V a, V b) { return v(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V mu(V a, float k) { return v(a.x * k, a.y * k, a.z * k); }
static inline V mm(V a, V b) { return v(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline float dt(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V no(V a) { return mu(a, 1 / sqrtf(dt(a, a))); }
static inline V ex(V a) { return v(expf(-a.x), expf(-a.y), expf(-a.z)); }
static inline float cl(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float ss(float a, float b, float x) { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
static inline float mx(float a, float b, float t) { return a + (b - a) * t; }
static inline V mv(V a, V b, float t) { return v(mx(a.x, b.x, t), mx(a.y, b.y, t), mx(a.z, b.z, t)); }
static float P(const char *n, float d); static char *txt;
static float P(const char *n, float d) { char k[64]; sprintf(k, "\n%s ", n); char *p = strstr(txt, k); return p ? atof(p + strlen(k)) : d; }
// ---------- atmosphère ----------
#define RG 6360e3f
#define RT 6460e3f
static V BR = { 5.802e-6f, 13.558e-6f, 33.1e-6f }, BO = { .650e-6f, 1.881e-6f, .085e-6f }; static float BMs, BMa, GM = .78f;
static void coef(float h, V *ray, float *mie, V *ext) { float r = expf(-h / 8000), m = expf(-h / 1200), o = fmaxf(0, 1 - fabsf(h - 25e3f) / 15e3f); *ray = mu(BR, r); *mie = BMs * m; *ext = ad(ad(*ray, mu(BO, o)), v((BMs + BMa) * m, (BMs + BMa) * m, (BMs + BMa) * m)); }
#define TW 256
#define TH 64
static V TL[TH][TW], ML[32][32];
static float sortie(float r, float m) { float d = r * r * (m * m - 1) + RT * RT; return -r * m + sqrtf(fmaxf(d, 0)); }
static float sol(float r, float m) { float d = r * r * (m * m - 1) + RG * RG; return (m < 0 && d >= 0) ? -r * m - sqrtf(d) : -1; }
static V transc(float r, float m) { float L = sortie(r, m); V o = v(0, 0, 0); int n = 60; for (int i = 0; i < n; i++) { float t = (i + .5f) * L / n, h = sqrtf(r * r + t * t + 2 * r * t * m) - RG; V a, e; float b; coef(h, &a, &b, &e); o = ad(o, mu(e, L / n)); } return ex(o); }
static V transm(float h, float m) { float u = cl((m + .2f) / 1.2f, 0, 1) * (TW - 1), w = sqrtf(cl(h / (RT - RG), 0, 1)) * (TH - 1); int i = (int)fminf(u, TW - 2), j = (int)fminf(w, TH - 2); u -= i; w -= j; V a = mv(mv(TL[j][i], TL[j][i + 1], u), mv(TL[j + 1][i], TL[j + 1][i + 1], u), w); // ombre de la terre
  float mh = -sqrtf(fmaxf(0, 1 - (RG / (RG + h)) * (RG / (RG + h)))); return mu(a, ss(mh - .008f, mh + .004f, m)); }
static float pR(float c) { return 3 / (16 * PI) * (1 + c * c); }
static float pM(float c, float g) { return (1 - g * g) / (4 * PI * powf(1 + g * g - 2 * g * c, 1.5f)); }
static V multi(float h, float ms) { float u = cl(ms * .5f + .5f, 0, 1) * 31, w = cl(h / (RT - RG), 0, 1) * 31; int i = (int)fminf(u, 30), j = (int)fminf(w, 30); u -= i; w -= j; return mv(mv(ML[j][i], ML[j][i + 1], u), mv(ML[j + 1][i], ML[j + 1][i + 1], u), w); }
static V ciel(V d, V s, float tmax, V *Tr, int ordre) { // radiance diffusée le long du rayon depuis le sol (h = 200 m)
  float r0 = RG + 200, m = d.y, g = sol(r0, m), L = g > 0 ? g : sortie(r0, m); if (tmax > 0 && tmax < L) L = tmax; int n = 48; V T = v(1, 1, 1), S = v(0, 0, 0); float c = dt(d, s), t0 = 0;
  for (int i = 0; i < n; i++) { float t1 = L * powf((i + 1.f) / n, 1.8f), dl = t1 - t0, t = t0 + dl * .5f; t0 = t1; V p = v(d.x * t, r0 + d.y * t, d.z * t); float r = sqrtf(dt(p, p)), h = r - RG, ms = dt(p, s) / r; V a, e; float b; coef(h, &a, &b, &e);
    V ts = transm(h, ms), src = mm(ts, ad(mu(a, pR(c)), v(b * pM(c, GM), b * pM(c, GM), b * pM(c, GM)))); if (ordre) src = ad(src, mm(multi(h, ms), ad(a, v(b, b, b))));
    V dT = ex(mu(e, dl)); V in = v((src.x - src.x * dT.x) / e.x, (src.y - src.y * dT.y) / e.y, (src.z - src.z * dT.z) / e.z); S = ad(S, mm(T, in)); T = mm(T, dT); }
  if (Tr) *Tr = T; return S; }
static void tables(void) {
  for (int j = 0; j < TH; j++) for (int i = 0; i < TW; i++) { float h = powf(j / (TH - 1.f), 2) * (RT - RG); TL[j][i] = transc(RG + h + 1, i / (TW - 1.f) * 1.2f - .2f); }
  for (int j = 0; j < 32; j++) for (int i = 0; i < 32; i++) { float h = j / 31.f * (RT - RG) * .999f + 5, ms = i / 31.f * 2 - 1; V s = v(sqrtf(1 - ms * ms), ms, 0), L2 = v(0, 0, 0), F = v(0, 0, 0); int nd = 64;
    for (int k = 0; k < nd; k++) { float y = 1 - 2 * (k + .5f) / nd, ph = k * 2.399963f, q = sqrtf(1 - y * y); V d = v(cosf(ph) * q, y, sinf(ph) * q); float r0 = RG + h, g = sol(r0, d.y), L = g > 0 ? g : sortie(r0, d.y); int n = 20; V T = v(1, 1, 1);
      for (int a = 0; a < n; a++) { float t = (a + .5f) * L / n, dl = L / n; V p = v(d.x * t, r0 + d.y * t, d.z * t); float r = sqrtf(dt(p, p)), hh = r - RG, m2 = dt(p, s) / r; V ra, e; float b; coef(hh, &ra, &b, &e); V sc = ad(ra, v(b, b, b)), dT = ex(mu(e, dl)), ts = transm(hh, m2);
        V i1 = v((1 - dT.x) / e.x, (1 - dT.y) / e.y, (1 - dT.z) / e.z); L2 = ad(L2, mu(mm(mm(T, mm(sc, ts)), i1), 1 / (4 * PI) / nd)); F = ad(F, mu(mm(mm(T, sc), i1), 1.f / nd)); T = mm(T, dT); }
      if (g > 0) { V p = v(d.x * g, r0 + d.y * g, d.z * g); float m2 = dt(p, s) / RG; if (m2 > 0) L2 = ad(L2, mu(mm(T, transm(0, m2)), .25f * m2 / PI / nd)); } }
    ML[j][i] = v(L2.x / (1 - F.x), L2.y / (1 - F.y), L2.z / (1 - F.z)); }
}
// ---------- bruits 3D répétables ----------
#define NB 128
static float *B1, *B2; static unsigned hs(int x, int y, int z, int s) { unsigned h = x * 374761393u + y * 668265263u + z * 2147483647u + s * 1274126177u; h = (h ^ (h >> 13)) * 1274126177u; return h ^ (h >> 16); }
static float h01(int x, int y, int z, int s) { return (hs(x, y, z, s) & 0xffffff) / 16777216.f; }
static float grad(int x, int y, int z, int s, float a, float b, float c) { unsigned h = hs(x, y, z, s) & 15; float u = h < 8 ? a : b, w = h < 4 ? b : h == 12 || h == 14 ? a : c; return ((h & 1) ? -u : u) + ((h & 2) ? -w : w); }
static float perlin(float x, float y, float z, int p, int s) { int i = floorf(x), j = floorf(y), k = floorf(z); x -= i; y -= j; z -= k; float u = x * x * x * (x * (x * 6 - 15) + 10), w = y * y * y * (y * (y * 6 - 15) + 10), t = z * z * z * (z * (z * 6 - 15) + 10), r[2];
#define M(a) (((a) % p + p) % p)
  for (int c = 0; c < 2; c++) { float a = mx(grad(M(i), M(j), M(k + c), s, x, y, z - c), grad(M(i + 1), M(j), M(k + c), s, x - 1, y, z - c), u), b = mx(grad(M(i), M(j + 1), M(k + c), s, x, y - 1, z - c), grad(M(i + 1), M(j + 1), M(k + c), s, x - 1, y - 1, z - c), u); r[c] = mx(a, b, w); } return mx(r[0], r[1], t); }
static float worley(float x, float y, float z, int p, int s) { int i = floorf(x), j = floorf(y), k = floorf(z); float d = 9; for (int c = -1; c < 2; c++) for (int b = -1; b < 2; b++) for (int a = -1; a < 2; a++) { int X = M(i + a), Y = M(j + b), Z = M(k + c); float dx = i + a + h01(X, Y, Z, s) - x, dy = j + b + h01(X, Y, Z, s + 1) - y, dz = k + c + h01(X, Y, Z, s + 2) - z; d = fminf(d, dx * dx + dy * dy + dz * dz); } return 1 - fminf(sqrtf(d), 1); }
static float rm(float x, float a, float b, float c, float d) { return c + (x - a) / (b - a) * (d - c); }
static void bruits(void) { B1 = malloc(NB * NB * NB * 4); B2 = malloc(NB * NB * NB * 4);
#pragma omp parallel for schedule(dynamic)
  for (int k = 0; k < NB; k++) for (int j = 0; j < NB; j++) for (int i = 0; i < NB; i++) { float x = i / (float)NB, y = j / (float)NB, z = k / (float)NB, p = 0, a = 1, n = 0; int f = 4; for (int o = 0; o < 5; o++) { p += a * perlin(x * f, y * f, z * f, f, 11 + o); n += a; a *= .55f; f *= 2; } p = cl(p / n * 1.1f + .5f, 0, 1);
    float w = worley(x * 6, y * 6, z * 6, 6, 31) * .625f + worley(x * 12, y * 12, z * 12, 12, 41) * .25f + worley(x * 24, y * 24, z * 24, 24, 51) * .125f; B1[(k * NB + j) * NB + i] = cl(rm(p, 0, 1, w * .75f, 1), 0, 1);
    B2[(k * NB + j) * NB + i] = worley(x * 8, y * 8, z * 8, 8, 61) * .55f + worley(x * 16, y * 16, z * 16, 16, 71) * .28f + worley(x * 32, y * 32, z * 32, 32, 81) * .17f; } }
static float ech(const float *B, float x, float y, float z) { x = (x - floorf(x)) * NB; y = (y - floorf(y)) * NB; z = (z - floorf(z)) * NB; int i = (int)x, j = (int)y, k = (int)z; x -= i; y -= j; z -= k; i &= NB - 1; j &= NB - 1; k &= NB - 1; int I = (i + 1) & (NB - 1), J = (j + 1) & (NB - 1), K = (k + 1) & (NB - 1);
#define Q(a, b, c) B[((c) * NB + (b)) * NB + (a)]
  return mx(mx(mx(Q(i, j, k), Q(I, j, k), x), mx(Q(i, J, k), Q(I, J, k), x), y), mx(mx(Q(i, j, K), Q(I, j, K), x), mx(Q(i, J, K), Q(I, J, K), x), y), z); }
// ---------- nuages ----------
static float base_, haut_, couv, dens, ox, oz, type_, eros, grand; 
static float densite(V p, int fin) { // p en mètres, y = altitude
  float h = (p.y - base_) / (haut_ - base_); if (h <= 0 || h >= 1) return 0; float x = p.x + ox, z = p.z + oz;
  float c = ech(B1, x / (grand * 5.3f), .13f, z / (grand * 5.3f)) * .62f + ech(B1, x / (grand * 1.7f) + .37f, .61f, z / (grand * 1.7f)) * .38f; // couverture à grande échelle
  float cv = cl(rm(c, 1 - couv, 1 - couv + .30f, 0, 1), 0, 1); if (cv <= 0) return 0;
  float sommet = mx(.25f + .75f * cv, 1, type_), g = ss(0, .07f, h) * (1 - ss(sommet * .55f, sommet, h));
  float n = ech(B1, x / grand, p.y / grand, z / grand), d = cl(rm(n * g, 1 - cv * mx(.72f, .95f, type_), 1, 0, 1), 0, 1); if (d <= 0) return 0;
  if (fin) { float e = ech(B2, x / (grand * .23f) + n * .2f, p.y / (grand * .23f), z / (grand * .23f)); e = mx(e, 1 - e, cl(h * 4, 0, 1)); d = cl(rm(d, e * eros, 1, 0, 1), 0, 1); if (fin > 1 && d > 0) { float e2 = ech(B2, x / (grand * .071f), p.y / (grand * .071f), z / (grand * .071f)); d = cl(rm(d, e2 * eros * .45f * (1 - d), 1, 0, 1), 0, 1); } }
  return d * dens * mx(.5f, 1.4f, h); }
static V S, Esol, Aciel, Abas; static float bruit01(int i, int j) { return h01(i, j, 7, 99); }
static V nuages(V d, float jit, float *Tout, float *dist) { // raymarching, diffusion multiple par octaves
  V L = v(0, 0, 0); float T = 1, R = RG + 200, dm = 0, dw = 0; if (d.y < .006f) d.y = .006f;
  float bq = R * d.y, t0 = -bq + sqrtf(bq * bq + (RG + base_) * (RG + base_) - R * R), t1 = -bq + sqrtf(bq * bq + (RG + haut_) * (RG + haut_) - R * R); if (t0 > 90e3f) { *Tout = 1; *dist = t0; return L; } if (t1 - t0 > 26e3f) t1 = t0 + 26e3f;
  int n = 150; float dl = (t1 - t0) / n; float c = dt(d, S);
  for (int i = 0; i < n && T > .004f; i++) { float t = t0 + (i + jit) * dl; V p = mu(d, t); float alt = sqrtf(p.x * p.x + p.z * p.z + (p.y + R) * (p.y + R)) - RG; V q = v(p.x, alt, p.z); float e = densite(q, 2); if (e <= 0) continue;
    float od = 0, s0 = 0; for (int k = 0; k < 7; k++) { float s1 = 26 * powf(1.95f, k + 1) - 26, sm = (s0 + s1) * .5f; od += densite(ad(q, mu(S, sm)), k < 4 ? 1 : 0) * (s1 - s0); s0 = s1; }
    float h = (alt - base_) / (haut_ - base_); V li = v(0, 0, 0); float a = 1, b = 1, g = 1; for (int o = 0; o < 4; o++) { float ph = mx(pM(c, .82f * g), pM(c, -.28f * g), .32f); li = ad(li, mu(Esol, b * ph * expf(-od * a))); a *= .28f; b *= .56f; g *= .5f; }
    float oh = 0; for (int k = 0; k < 3; k++) { V u = q; u.y += 60 + k * 170; oh += densite(u, 0) * (k ? 170 : 90); }
    li = ad(li, ad(mu(Aciel, (.10f + .90f * expf(-oh * .40f)) * .25f / PI * PI * mx(.7f, 1, h)), mu(Abas, mx(.30f, .06f, h))));
    float dT = expf(-e * dl), w = T * (1 - dT); L = ad(L, mu(li, w * .97f)); dm += w * t; dw += w; T *= dT; }
  *Tout = T; *dist = dw > 0 ? dm / dw : t0; return L; }
static float fbm(float x, float z, int s, int n, float g) { float r = 0, a = 1, t = 0; for (int i = 0; i < n; i++) { r += a * perlin(x, .37f + i, z, 4096, s + i); t += a; a *= g; x = x * 2.03f + 13.7f; z = z * 2.03f + 5.1f; } return r / t; }
static float cirrus(float x, float z) { // filaments étirés par le vent, contours doux
  static float k = 0, a; if (!k) { a = P("cirrus_a", .6f); k = P("cirrus_t", 9000); } float u = (x * cosf(a) + z * sinf(a)) / k, w = (-x * sinf(a) + z * cosf(a)) / k;
  w += .38f * perlin(u * .55f, .2f, w * .55f, 4096, 5) + .10f * perlin(u * 1.7f, .6f, w * 1.7f, 4096, 6); u += .3f * perlin(u * .5f, .8f, w * .5f, 4096, 7);
  float f = fbm(u * .55f, w * 2.6f, 300, 6, .58f), g = fbm(u * 1.3f, w * 9.f, 320, 4, .6f), m = fbm(u * .42f, w * .60f, 340, 3, .5f); return ss(-.04f, .50f, f + .30f * g) * ss(.0f, .34f, m + .06f * g); }
int main(int na, char **ar) {
  FILE *f = fopen(ar[1], "rb"); txt = calloc(1, 65536); txt[0] = '\n'; if (!f || !fread(txt + 1, 1, 65000, f)) return 1; fclose(f);
  int W = P("largeur", 1024), H = P("hauteur", 256); float el = P("soleil_h", 40) * PI / 180, az = P("soleil_az", 230) * PI / 180, tr = P("trouble", 1); BMs = 3.996e-6f * tr; BMa = 4.4e-7f * tr; GM = P("g", .78f);
  S = v(sinf(az) * cosf(el), sinf(el), -cosf(az) * cosf(el)); tables(); bruits();
  base_ = P("base", 1300); haut_ = P("haut", 2900); couv = P("couverture", .4f); dens = P("densite", .035f); ox = P("ox", 0); oz = P("oz", 0); type_ = P("couche", 0); eros = P("erosion", .35f); grand = P("grand", 4200); float cir = P("cirrus", 0), nuit = P("nuit", 0), voile = P("voile", 0);
  V Tsol = transm(200, S.y); Esol = transm((base_ + haut_) * .5f, S.y); if (nuit > 0) { Esol = mu(v(.55f, .72f, 1.f), nuit * .9f); Tsol = Esol; }
  // éclairement du ciel (hémisphère), pour l'ambiance des nuages et le jeu
  V E = v(0, 0, 0), moy = v(0, 0, 0); int nd = 512; for (int k = 0; k < nd; k++) { float y = (k + .5f) / nd, q = sqrtf(1 - y * y), ph = k * 2.399963f; V c = nuit > 0 ? v(.0011f, .0018f, .0036f) : ciel(v(cosf(ph) * q, y, sinf(ph) * q), S, 0, 0, 1); E = ad(E, mu(c, y * 2 * PI / nd)); moy = ad(moy, mu(c, 1.f / nd)); }
  Aciel = mu(moy, 4 * P("amb_nuage", 1)); Abas = mu(ad(mu(Tsol, fmaxf(S.y, .02f)), E), .16f * 1.2f / PI); if (nuit > 0) Abas = mu(v(1.f, .62f, .30f), P("ville", .004f));
  int CW = 360, CH = 180; V *cl_ = malloc(sizeof(V) * (CW + 1) * CH);
#pragma omp parallel for schedule(dynamic)
  for (int j = 0; j < CH; j++) for (int i = 0; i <= CW; i++) { float t = (CH - 1 - j) / (CH - 1.f), e = 90 * (.25f * t + .75f * t * t) * PI / 180, a = i * 2 * PI / CW; if (e < .0035f) e = .0035f; V d = v(sinf(a) * cosf(e), sinf(e), -cosf(a) * cosf(e)); V c = nuit > 0 ? v(0, 0, 0) : ciel(d, S, 0, 0, 1);
    if (nuit > 0) { float y = d.y; c = mv(v(.0030f, .0040f, .0062f), v(.0009f, .0016f, .0034f), powf(y, .45f)); c = ad(c, mu(v(1.f, .55f, .24f), P("ville", .004f) * 1.6f * expf(-y * 7))); float m = dt(d, S); c = ad(c, mu(v(.6f, .8f, 1.f), nuit * .05f * powf(fmaxf(m, 0), 24))); } cl_[j * (CW + 1) + i] = c; }
  float air = P("air", 1); cirrus(0, 0);
  float *o = malloc((size_t)W * H * 12);
#pragma omp parallel for schedule(dynamic, 4)
  for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) { float t = 1 - (j + .5f) / H, ed = 90 * (.5f * t + .5f * t * t), e = ed * PI / 180, a = (i + .5f) / W * 2 * PI; V d = v(sinf(a) * cosf(e), sinf(e), -cosf(a) * cosf(e));
    float tc = (-.25f + sqrtf(.0625f + 3 * ed / 90)) / 1.5f, y = cl((1 - tc) * (CH - 1), 0, CH - 1.001f), x = a / (2 * PI) * CW; int I = (int)x, J = (int)y; x -= I; y -= J; V *q = cl_ + J * (CW + 1) + I; V c = mv(mv(q[0], q[1], x), mv(q[CW + 1], q[CW + 2], x), y), pur = c;
    if (cir > 0 && d.y > .02f) { float R = RG + 200, hq = RG + 8800, bq = R * d.y, tt = -bq + sqrtf(bq * bq + hq * hq - R * R); float n = cirrus(d.x * tt + ox, d.z * tt + oz) * cir / (.25f + d.y) * .55f; n = 1 - expf(-n); float m = dt(d, S); V Ec = transm(8800, S.y); if (nuit > 0) Ec = Esol; V l = ad(mu(Ec, mx(pM(m, .72f), .25f / PI, .55f) * 1.25f), mu(moy, .55f)); float at = expf(-tt / 90e3f); c = mv(c, mv(pur, l, at), n * .92f); }
    if (couv > 0) { V L = v(0, 0, 0); float T = 0, D = 0; int nj = 2; for (int k = 0; k < nj; k++) { float t1, d1; V l = nuages(d, (k + bruit01(i, j * 2 + k)) / nj, &t1, &d1); L = ad(L, mu(l, 1.f / nj)); T += t1 / nj; D += d1 / nj; }
      V Ta = ex(mu(v(BR.x * .9f + BMs * .8f, BR.y * .9f + BMs * .8f, BR.z * .9f + BMs * .8f), D * air)); // perspective aérienne devant les nuages
      V n = ad(mm(L, Ta), mm(mu(pur, 1 - T), v(1 - Ta.x, 1 - Ta.y, 1 - Ta.z))); c = ad(mu(c, T), n); }
    if (voile > 0) c = mv(c, mu(moy, 1.f), voile * expf(-d.y * 3));
    float *p = o + 3 * ((size_t)j * W + i); p[0] = c.x; p[1] = c.y; p[2] = c.z; }
  // éclairement réel du ciel nuageux et couleur de l'horizon dans trois directions
  V Er = v(0, 0, 0), hz[3] = { { 0 } }; float hw[3] = { 0 }; for (int j = 0; j < H; j++) { float t = 1 - (j + .5f) / H, ed = 90 * (.5f * t + .5f * t * t), de = 90 * (.5f + t) / H * PI / 180, e = ed * PI / 180; for (int i = 0; i < W; i++) { float *p = o + 3 * ((size_t)j * W + i); V c = v(p[0], p[1], p[2]); Er = ad(Er, mu(c, sinf(e) * cosf(e) * de * 2 * PI / W)); if (ed > .3f && ed < 5) { float a = (i + .5f) / W * 2 * PI, m = cosf(a - az); int k = m > .93f ? 2 : m > -.4f && m < .5f ? 1 : m < -.6f ? 0 : -1; if (k >= 0) { hz[k] = ad(hz[k], c); hw[k]++; } } } }
  for (int k = 0; k < 3; k++) hz[k] = mu(hz[k], 1 / hw[k]);
  fwrite(o, 12, (size_t)W * H, f = fopen(ar[2], "wb")); fclose(f);
  printf("{\"soleil\":[%g,%g,%g],\"Esoleil\":[%g,%g,%g],\"Eciel\":[%g,%g,%g],\"horizon\":[[%g,%g,%g],[%g,%g,%g],[%g,%g,%g]]}\n", S.x, S.y, S.z, Tsol.x, Tsol.y, Tsol.z, Er.x, Er.y, Er.z, hz[0].x, hz[0].y, hz[0].z, hz[1].x, hz[1].y, hz[1].z, hz[2].x, hz[2].y, hz[2].z); return 0; }
