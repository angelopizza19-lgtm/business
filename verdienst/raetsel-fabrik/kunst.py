"""Eigene Vektor-Zeichnungen: Gegenstände, Köpfe, Kommissar Dachs. Alles selbst gezeichnet, keine Fremdbilder."""
import re

K = '#2b2a35'
HOLZ, HOLZ2, ROT, BLAU, GRUEN, GELB, WEISS, GRAU, ROSA, LILA, ORANGE, HIMMEL, DUNKEL, STEIN, TUERKIS = (
    '#d9a566', '#b9824a', '#e8604c', '#4f8fd6', '#6dbb63', '#f7cf4d', '#ffffff', '#cfd4da', '#f5a9bd',
    '#a98be0', '#f59b42', '#bfe3f5', '#6b7280', '#b7b2a8', '#5cc4b8')


def r(x, y, w, h, f=WEISS, rx=4):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{f}"/>'


def c(x, y, ra, f=WEISS):
    return f'<circle cx="{x}" cy="{y}" r="{ra}" fill="{f}"/>'


def e(x, y, a, b, f=WEISS, rot=0):
    t = f' transform="rotate({rot} {x} {y})"' if rot else ''
    return f'<ellipse cx="{x}" cy="{y}" rx="{a}" ry="{b}" fill="{f}"{t}/>'


def p(d, f=WEISS):
    return f'<path d="{d}" fill="{f}"/>'


def l(d, w=None, col=None):
    return f'<path d="{d}" fill="none"' + (f' stroke-width="{w}"' if w else '') + (f' stroke="{col}"' if col else '') + '/>'


def punkt(x, y, ra=3, f=K):
    return f'<circle cx="{x}" cy="{y}" r="{ra}" fill="{f}" stroke="none"/>'


SPERR = {
    'tavolo': r(12, 40, 76, 14, HOLZ) + r(20, 54, 9, 32, HOLZ2, 2) + r(71, 54, 9, 32, HOLZ2, 2) + p('M40 40c0-10 20-10 20 0z', ROT),
    'banco': p('M14 46h72l-6-14H20z', HOLZ) + r(14, 46, 72, 10, HOLZ2, 2) + l('M24 56v30M76 56v30') + r(38, 34, 18, 9, WEISS, 1),
    'lavagna': r(12, 18, 76, 50, '#5f9e7c') + l('M24 34h28M24 46h40M24 56h18', 3, WEISS) + l('M28 68l-8 20M72 68l8 20'),
    'mappamondo': c(50, 42, 27, HIMMEL) + p('M36 28c10-6 16 2 12 10s-14 6-18 2 0-8 6-12z', GRUEN) + p('M56 44c8-4 16 0 14 6s-10 12-14 8-4-12 0-14z', GRUEN) + l('M50 69v12M34 84h32'),
    'armadietto': r(22, 12, 27, 76, BLAU, 3) + r(49, 12, 27, 76, TUERKIS, 3) + l('M29 24h13M29 31h13M56 24h13M56 31h13', 3) + punkt(43, 52) + punkt(70, 52),
    'pianta': p('M50 56C40 30 20 34 18 38c4 14 18 20 32 18z', GRUEN) + p('M50 56c10-26 30-22 32-18-4 14-18 20-32 18z', GRUEN) + p('M50 58C38 34 46 14 50 12c4 2 12 22 0 46z', '#8fd07f') + p('M32 60h36l-5 28H37z', ORANGE),
    'distributore': r(24, 10, 52, 78, ROT) + r(31, 18, 26, 44, HIMMEL, 2) + l('M31 32h26M31 46h26', 3) + r(62, 24, 8, 12, WEISS, 1) + r(32, 70, 26, 9, DUNKEL, 2),
    'palloni': p('M18 50h64l-7 36H25z', GRUEN) + c(34, 40, 14, ORANGE) + c(64, 40, 14, WEISS) + c(50, 28, 13, ROT) + p('M18 52h64l-7 34H25z', GRUEN) + l('M26 62h48M28 74h44', 3),
    'albero': r(43, 58, 14, 30, HOLZ2, 3) + p('M50 8c16 0 22 12 20 18 12 2 16 20 4 28-8 8-20 6-24 4-6 4-18 4-24-4-12-8-8-26 4-28-2-8 4-18 20-18z', GRUEN) + punkt(38, 34, 4, ROT) + punkt(60, 28, 4, ROT) + punkt(58, 46, 4, ROT),
    'abete': r(44, 74, 12, 16, HOLZ2, 2) + p('M50 8L72 38H60L78 58H64l16 18H20l16-18H22l18-20H28z', '#4f9e69'),
    'fontana': p('M14 66h72l-8 22H22z', STEIN) + e(50, 66, 36, 8, HIMMEL) + r(45, 40, 10, 26, STEIN, 2) + p('M32 40h36l-6 8H38z', STEIN) + l('M50 38V20M50 22c-6-10-18-6-18 8M50 22c6-10 18-6 18 8', 4, BLAU),
    'scaffale': r(16, 10, 68, 78, HOLZ) + r(22, 16, 56, 18, WEISS, 1) + r(22, 40, 56, 18, WEISS, 1) + r(22, 64, 56, 18, WEISS, 1) + r(25, 18, 7, 16, ROT, 1) + r(32, 20, 6, 14, BLAU, 1) + r(38, 17, 8, 17, GELB, 1) + r(60, 19, 7, 15, GRUEN, 1) + r(42, 43, 7, 15, LILA, 1) + r(49, 41, 7, 17, ROT, 1) + r(56, 44, 8, 14, TUERKIS, 1) + r(26, 67, 8, 15, BLAU, 1) + r(34, 69, 7, 13, ORANGE, 1) + r(62, 66, 9, 16, GELB, 1),
    'lampada': p('M34 12h32l12 30H22z', GELB) + l('M50 42v38') + p('M34 88c0-10 32-10 32 0z', DUNKEL),
    'forno': r(18, 14, 64, 74, GRAU) + r(26, 40, 48, 34, DUNKEL, 3) + p('M36 68c-2-12 8-10 8-20 8 6 6 8 10 12 2-3 2-5 2-6 8 8 4 14 2 16z', ORANGE) + c(32, 27, 4, WEISS) + c(46, 27, 4, WEISS) + c(60, 27, 4, WEISS) + l('M30 80h40', 3),
    'frigorifero': r(24, 8, 52, 80, HIMMEL, 7) + l('M24 36h52M32 20v10M32 44v18') + r(52, 46, 14, 12, GELB, 1),
    'lampione': r(46, 36, 8, 48, DUNKEL, 2) + r(36, 82, 28, 7, DUNKEL, 3) + p('M36 14h28l-6 24H42z', GELB) + p('M32 14c6-10 30-10 36 0z', DUNKEL),
    'botte': p('M28 14h44c10 24 10 50 0 74H28c-10-24-10-50 0-74z', HOLZ) + l('M42 14c-4 24-4 50 0 74M58 14c4 24 4 50 0 74', 3) + p('M24 28h52l2 9H22z', DUNKEL) + p('M22 64h56l-2 9H24z', DUNKEL),
    'scatolone': p('M16 38l34-12 34 12v38L50 90 16 76z', HOLZ) + p('M16 38l34 13 34-13-34-12z', '#ecc592') + l('M50 51v39') + p('M30 32l34 13v12l-8 3V48L22 36z', '#f3dbb8'),
    'appendiabiti': l('M50 14v68M34 88l16-8 16 8M50 24L32 16M50 24l18-8M50 36l-16-8M50 36l16-8') + p('M32 30c-10 4-12 24-10 38h20c2-14 0-32-10-38z', BLAU) + p('M66 28c-6 4-6 12-6 18h16c0-8-2-16-10-18z', ROT),
    'acquario': r(12, 28, 76, 54, HIMMEL, 6) + p('M12 72h76v6a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6z', GELB) + p('M34 50c8-10 20-8 26 0-6 8-18 10-26 0l-10 8V42z', ORANGE) + punkt(52, 48) + l('M72 72c-6-8 6-12 0-22', 4, GRUEN) + c(66, 40, 3, WEISS),
    'bancone': r(10, 34, 80, 12, HOLZ2, 3) + r(15, 46, 70, 42, HOLZ, 3) + l('M38 46v42M62 46v42', 3) + p('M58 34c0-12 16-12 16 0z', GRAU) + r(24, 22, 12, 12, WEISS, 2),
    'cassa': r(16, 52, 68, 34, GRAU) + p('M24 52l6-22h46v22z', TUERKIS) + r(48, 14, 28, 14, WEISS, 2) + l('M62 28v4M34 40h22M33 46h22M24 70h52', 3) + c(68, 42, 4, ROT),
    'cespuglio': p('M12 80c-6-16 6-26 16-24 0-16 16-22 26-14 12-8 26 2 24 16 12 0 14 16 8 22z', GRUEN) + punkt(34, 64, 5, ROSA) + punkt(56, 54, 5, ROSA) + punkt(70, 70, 5, ROSA),
    'scivolo': p('M40 18c10 40 24 54 48 56v12C56 86 38 66 30 22z', ROT) + l('M16 88l12-70h14M20 66h12M22 50h10M25 34h9M42 88V54'),
    'roccia': p('M10 80l12-34 20-18 24 6 16 20 8 26z', STEIN) + l('M42 28l4 22-14 12M66 34l-6 20 14 10', 3),
    'bidone': p('M26 32h48l-6 56H32z', GRUEN) + r(20, 22, 60, 11, GRUEN, 4) + r(42, 14, 16, 8, GRUEN, 3) + l('M40 42l2 36M60 42l-2 36M50 42v36', 3),
    'barca': p('M10 60h80c-4 18-14 26-24 26H34c-10 0-20-8-24-26z', HOLZ) + l('M50 60V12') + p('M54 14c16 10 26 26 28 40H54z', WEISS) + p('M46 22C36 30 26 42 24 54h22z', ROT),
    'ombrellone': l('M50 40v44M32 88h36') + p('M10 46C14 20 34 10 50 10s36 10 40 36c-8-6-16-6-20 0-6-6-14-6-20 0-6-6-14-6-20 0-4-6-12-6-20 0z', ROT) + p('M36 46C36 28 44 14 50 10c6 4 14 18 14 36-5-4-9-4-14 0-5-4-9-4-14 0z', WEISS),
    'palma': p('M46 40c4 18 2 34-4 48h16c4-18 2-34-4-48z', HOLZ2) + p('M50 38C36 22 20 26 12 38c14-2 26 0 38 0zM50 38c14-16 30-12 38 0-14-2-26 0-38 0zM50 38C42 22 48 12 62 8c-2 12-4 22-12 30zM50 38C44 28 30 12 20 16c6 12 18 18 30 22z', GRUEN) + c(46, 42, 5, HOLZ) + c(56, 43, 5, HOLZ),
    'castello di sabbia': p('M14 86V48h8v-8h8v8h8V34h8v-8h8v8h8v14h8v-8h8v8h8v38z', GELB) + p('M42 86V72c0-12 16-12 16 0v14z', HOLZ2) + l('M50 26V10') + p('M50 10l16 6-16 6z', ROT),
    'scheletro': p('M12 26c10-10 30-8 30 4 0 8-6 10-14 10H14c-4 0-4-3-2-5l8-3-8-1z', WEISS) + punkt(28, 24, 3.5) + l('M40 34c14 4 14 20 30 22 10 1 16 8 20 18M52 44c-8 4-10 12-8 18M62 52c-8 4-10 12-8 18M72 57c-4 4-5 8-4 12M48 58l-6 28h8M74 58l6 28h8', 6) + l('M40 34c14 4 14 20 30 22 10 1 16 8 20 18', 2, WEISS),
    'vetrina': r(18, 12, 64, 48, HIMMEL, 3) + r(14, 60, 72, 28, HOLZ) + p('M50 24l12 12-12 18-12-18z', ROT) + l('M26 20l-0 16M32 20v8', 3, WEISS),
    'sarcofago': p('M34 10h32l12 20-8 58H30l-8-58z', GELB) + e(50, 32, 11, 13, HOLZ) + punkt(46, 31) + punkt(54, 31) + l('M36 54h28M34 64h32M36 74h28', 4, BLAU) + l('M46 38c2 2 6 2 8 0', 3),
    'vaso': p('M36 14h28l-4 12c18 8 24 40 4 62H36c-20-22-14-54 4-62z', ORANGE) + l('M27 50h46M28 62h44', 3) + l('M30 56l5-5 5 5 5-5 5 5 5-5 5 5 5-5 5 5', 3),
    'armatura': p('M36 34h28l12 10-4 14-6-2v32H34V56l-6 2-4-14z', GRAU) + p('M36 30c0-24 28-24 28 0v6H36z', GRAU) + r(38, 22, 24, 6, DUNKEL, 1) + l('M50 38v46M40 60h20', 3) + p('M50 6c8-4 14 0 14 8-6-4-10-4-14-2z', ROT),
    'cavalletto': l('M50 8v12M30 88l12-22M70 88L58 66M50 66v18') + r(18, 18, 64, 48, WEISS, 2) + p('M22 62l18-24 12 14 8-8 18 18z', GRUEN) + c(66, 30, 6, GELB),
    'statua': r(24, 74, 52, 14, STEIN, 2) + p('M34 74c0-22 6-26 8-32h16c2 6 8 10 8 32z', WEISS) + c(50, 28, 14, WEISS) + p('M36 26c0-20 28-20 28 0-6-6-22-6-28 0z', GRAU) + l('M46 30h1M54 30h1M47 36h6', 3),
    'camino': r(12, 12, 76, 12, STEIN, 2) + r(18, 24, 64, 64, STEIN, 2) + p('M30 88V52c0-18 40-18 40 0v36z', DUNKEL) + p('M40 84c-6-14 8-16 8-30 10 8 8 12 10 16 2-2 2-4 2-6 8 10 4 18 0 20z', ORANGE) + l('M34 86h32'),
    'telescopio': p('M14 34L66 12l8 18-52 22z', LILA) + p('M66 10l12-4 9 20-12 5z', DUNKEL) + l('M46 42l-16 46M50 40l18 48M48 42v40') + c(48, 42, 6, GELB),
    'baule': p('M14 46c0-26 72-26 72 0z', HOLZ2) + r(14, 46, 72, 40, HOLZ) + r(42, 40, 16, 20, GELB, 2) + punkt(50, 50) + l('M26 46v40M74 46v40M26 46c0-10 1-14 3-17M74 46c0-10-1-14-3-17', 3),
    'pozzo': p('M20 56h60v32H20z', STEIN) + e(50, 56, 30, 7, DUNKEL) + l('M24 54V26M76 54V26M50 30v14') + p('M12 28L50 8l38 20z', ROT) + r(43, 40, 14, 12, HOLZ, 2) + l('M20 72h60M36 58v14M64 60v12M50 72v16', 3),
    'cannone': p('M12 40l58-16c10-2 16 18 6 24L22 62c-14 2-20-18-10-22z', DUNKEL) + c(40, 68, 19, HOLZ) + c(40, 68, 5, HOLZ2) + l('M40 49v38M21 68h38', 3) + c(76, 80, 8, DUNKEL),
    'ancora': c(50, 18, 9, WEISS) + r(46, 27, 8, 56, DUNKEL, 3) + r(32, 34, 36, 8, DUNKEL, 3) + p('M12 56l14-4-4 8c4 12 14 18 28 18s24-6 28-18l-4-8 14 4c-2 22-18 34-38 34S14 78 12 56z', DUNKEL),
    'timone': l('M50 6v84M8 48h84M20 18l60 60M80 18L20 78', 8) + c(50, 48, 28, HOLZ) + c(50, 48, 18, WEISS) + c(50, 48, 7, GELB) + l('M50 30v11M50 55v11M32 48h11M57 48h11', 5),
    'valigia': l('M38 28V16h24v12') + r(12, 28, 76, 54, BLAU, 8) + l('M28 28v54M72 28v54') + r(42, 46, 18, 14, GELB, 2) + l('M20 82v6M80 82v6'),
    'computer': r(14, 14, 72, 48, DUNKEL, 5) + r(20, 20, 60, 36, HIMMEL, 2) + l('M28 32h22M28 40h36M28 48h14', 3) + p('M42 62h16l4 12H38z', GRAU) + r(24, 74, 52, 12, GRAU, 3),
    'carrello': l('M8 20h12l12 44h44') + p('M22 28h66l-8 28H30z', HIMMEL) + l('M40 28l4 28M56 28v28M72 28l-4 28M26 42h58', 3) + c(38, 78, 7, DUNKEL) + c(70, 78, 7, DUNKEL),
    'mele': c(30, 40, 12, ROT) + c(52, 34, 12, GRUEN) + c(72, 42, 12, ROT) + p('M12 48h76l-6 38H18z', HOLZ) + l('M15 60h70M17 73h66', 3) + l('M30 28v-7M52 22v-7M72 30v-7', 3),
    'orso': c(28, 22, 10, HOLZ) + c(72, 22, 10, HOLZ) + e(50, 70, 26, 20, HOLZ) + c(50, 36, 25, HOLZ) + e(50, 44, 11, 8, WEISS) + punkt(41, 32, 3.5) + punkt(59, 32, 3.5) + punkt(50, 41, 4) + e(50, 72, 13, 11, '#f3dbb8') + e(24, 62, 8, 11, HOLZ, 30) + e(76, 62, 8, 11, HOLZ, -30),
    'mucca': p('M20 40h48c12 0 16 10 16 20v28H72V72H36v16H24V62c-6-4-8-14-4-22z', WEISS) + p('M44 40h18c2 10-14 16-18 0z', DUNKEL) + p('M8 24c4-6 28-6 32 0l-4 24c-4 8-20 8-24 0z', WEISS) + e(24, 46, 12, 8, ROSA) + punkt(18, 31) + punkt(30, 31) + punkt(20, 46, 2) + punkt(28, 46, 2) + l('M10 22l-4-8M38 22l4-8') + l('M84 56c6 6 4 14 4 20', 4),
    'trattore': p('M34 18h30v28H34z', HIMMEL) + p('M12 44h60l2-10h10v36H12z', ROT) + l('M20 44V26') + c(30, 70, 19, DUNKEL) + c(30, 70, 8, GELB) + c(76, 76, 12, DUNKEL) + c(76, 76, 4, GELB),
    'zucca': e(26, 58, 16, 24, ORANGE) + e(74, 58, 16, 24, ORANGE) + e(38, 58, 16, 27, ORANGE) + e(62, 58, 16, 27, ORANGE) + e(50, 58, 14, 28, ORANGE) + p('M46 32c0-10-4-12-8-16h12c4 6 6 8 6 16z', GRUEN) + p('M56 24c10-10 22-4 24 2-8 6-18 6-24-2z', GRUEN),
    'spaventapasseri': l('M50 50v40M14 48h72', 6) + p('M34 42h32l4 34H30z', BLAU) + p('M34 42L14 40v14l22 4zM66 42l20-2v14l-22 4z', BLAU) + c(50, 28, 14, '#f3dbb8') + p('M28 20h44L58 6H42z', HOLZ2) + punkt(45, 28) + punkt(55, 28) + l('M44 34h12M10 42l-4-6M10 50l-6 4M90 42l4-6M90 50l6 4', 3) + r(42, 52, 14, 10, ROT, 1),
    'gallina': p('M20 34c8 14 20 14 34 12 14-2 18-14 28-16 4 26-6 48-32 48S16 62 20 34z', WEISS) + c(26, 32, 13, WEISS) + p('M18 20c0-10 6-8 8-4 2-6 8-6 8 4z', ROT) + p('M14 32L4 36l10 4z', ORANGE) + punkt(24, 30) + p('M42 54c8 10 20 8 26-2-4-2-18-4-26 2z', GRAU) + l('M42 78v10h-6M56 78v10h-6'),
    'televisore': r(10, 24, 80, 52, DUNKEL, 6) + r(17, 31, 54, 38, HIMMEL, 3) + c(80, 40, 4, ROT) + c(80, 52, 4, GELB) + l('M36 24L26 8M58 24L70 8M28 76l-4 12M72 76l4 12') + p('M30 62l10-14 8 9 5-5 10 10z', GRUEN),
    'armadio': r(16, 10, 68, 74, HOLZ) + l('M50 10v74M24 84v5M76 84v5') + r(22, 17, 21, 60, HOLZ2, 2) + r(57, 17, 21, 60, HOLZ2, 2) + c(46, 48, 2.5, GELB) + c(54, 48, 2.5, GELB),
    'bicicletta': c(24, 64, 19, WEISS) + c(76, 64, 19, WEISS) + l('M24 64l16-30h26l10 30M40 34l12 30h-28M52 64l14-30M60 24h12M34 28h14') + punkt(24, 64) + punkt(76, 64) + punkt(52, 64, 5, ROT),
    'tenda': p('M50 14L8 84h84z', ORANGE) + p('M50 14L34 84h32z', DUNKEL) + l('M50 14l-6-8M50 14l6-8') + l('M50 40v44', 3, WEISS),
    'zaino': l('M38 20c0-14 24-14 24 0') + r(24, 18, 52, 68, GRUEN, 14) + r(32, 50, 36, 28, TUERKIS, 5) + l('M32 60h36M24 36h52', 3) + r(46, 30, 8, 12, GELB, 2) + p('M24 44c-10 2-10 26 0 30zM76 44c10 2 10 26 0 30z', GRUEN),
    'falo': p('M30 66C18 42 44 40 42 10c20 10 20 26 22 32 4-4 4-8 4-12 14 16 10 30 2 36z', ORANGE) + p('M42 66c-6-14 8-16 8-28 12 12 12 22 6 28z', GELB) + p('M16 74l64 14 3-10-64-14z', HOLZ2) + p('M84 74L20 88l-3-10 64-14z', HOLZ),
    'pianoforte': p('M12 20h76v36H12z', DUNKEL) + r(8, 54, 84, 14, WEISS, 1) + l('M18 54v14M28 54v14M38 54v14M48 54v14M58 54v14M68 54v14M78 54v14', 2.5) + l('M23 54v7M33 54v7M53 54v7M63 54v7M73 54v7', 5) + l('M18 68v20M82 68v20') + r(36, 28, 28, 18, WEISS, 1),
    'specchio': p('M50 6c22 0 28 18 28 36S72 78 50 78 22 60 22 42 28 6 50 6z', GELB) + e(50, 42, 20, 28, HIMMEL) + l('M42 28l-6 12M52 24L40 50', 4, WEISS) + l('M50 78v6M34 88h32'),
    'manichino': c(50, 16, 9, HOLZ) + p('M34 28h32l4 14-7 12 9 22H28l9-22-7-12z', ROSA) + l('M50 76v10M34 90h32M37 54h26', 4),
    'microscopio': p('M40 14l14-6 14 34-14 6z', LILA) + p('M58 30c26 10 22 46-6 48', 'none') + r(20, 78, 60, 10, DUNKEL, 3) + r(24, 58, 36, 7, DUNKEL, 2) + l('M52 48l4 8M64 78c6-2 14-12 12-24') + c(46, 10, 5, DUNKEL),
    'robot': l('M50 12V4') + punkt(50, 5, 4, ROT) + r(28, 12, 44, 30, GRAU, 7) + c(41, 26, 6, GELB) + c(59, 26, 6, GELB) + l('M42 36h16', 3) + r(24, 46, 52, 30, TUERKIS, 5) + r(38, 52, 24, 14, WEISS, 2) + l('M24 54L12 66M76 54l12 12M38 76v12M62 76v12') + punkt(45, 59, 3, ROT) + punkt(55, 59, 3, GRUEN),
    'razzo': p('M50 4c18 16 20 40 16 66H34C30 44 32 20 50 4z', WEISS) + p('M50 4c8 7 12 16 14 24H36c2-8 6-17 14-24z', ROT) + c(50, 42, 9, HIMMEL) + p('M34 50L18 72v10l18-10zM66 50l16 22v10L64 72z', ROT) + p('M40 72h20l-4 8 2 10-8-6-8 6 2-10z', ORANGE),
    'tamburo': r(16, 40, 68, 40, ROT, 6) + e(50, 40, 34, 12, WEISS) + l('M20 50l12 28L44 52l12 28 12-28 12 24', 3) + l('M34 12l18 26M74 8L60 36', 5, HOLZ2),
    'palloncini': l('M34 46l14 42M52 38l-4 50M70 48L48 88', 3) + e(32, 32, 14, 18, ROT) + e(70, 34, 14, 18, BLAU) + e(51, 24, 14, 18, GELB),
    'orologio': r(30, 8, 40, 80, HOLZ, 5) + c(50, 28, 14, WEISS) + l('M50 28v-8M50 28l6 4', 3) + r(40, 50, 20, 30, HOLZ2, 2) + l('M50 50v16', 3) + c(50, 68, 5, GELB),
}
SITZ = {
    'sedia': r(26, 10, 48, 40, HOLZ, 6) + r(22, 48, 56, 14, HOLZ2, 4) + l('M28 62v26M72 62v26M42 10v38M58 10v38'),
    'panchina': r(8, 24, 84, 11, HOLZ, 3) + r(8, 39, 84, 11, HOLZ, 3) + r(6, 56, 88, 12, HOLZ2, 3) + l('M20 68v18M80 68v18M20 24v32M80 24v32'),
    'tappeto': p('M10 24h80v54H10z', LILA) + p('M20 33h60v36H20z', GELB) + p('M50 38l18 13-18 13-18-13z', ROT) + l('M10 24l-5-2M10 36l-5-1M10 50H5M10 64l-5 1M10 78l-5 2M90 24l5-2M90 36l5-1M90 50h5M90 64l5 1M90 78l5 2', 3),
    'sgabello': e(50, 34, 28, 11, ROT) + p('M22 34v8c4 14 52 14 56 0v-8c-4 14-52 14-56 0z', ROT) + l('M32 50l-8 38M68 50l8 38M50 54v32M30 70h40'),
    'cuscino': p('M16 24c10 6 58 6 68 0 6 10 6 46 0 56-10-6-58-6-68 0-6-10-6-46 0-56z', TUERKIS) + c(50, 52, 5, GELB) + l('M34 44l32 16M66 44L34 60', 3),
    'materassino': p('M8 62l22-34h62L74 62z', BLAU) + p('M8 62h66v12H8zM74 62l18-34v12L74 74z', '#3b74b5') + l('M30 28l-0 0M46 28L26 62M62 28L42 62M78 28L58 62', 3),
    'coperta': p('M12 22h76v58H12z', ROT) + l('M28 22v58M50 22v58M72 22v58M12 36h76M12 52h76M12 66h76', 4, WEISS) + l('M12 22h76v58H12z'),
    'altalena': l('M14 88L28 10h44l14 78M38 10v52M62 10v52') + r(30, 60, 40, 9, HOLZ, 3),
    'tronco': r(12, 38, 62, 32, HOLZ2, 8) + e(76, 54, 12, 16, '#f3dbb8') + e(76, 54, 6, 8, HOLZ) + l('M22 48h26M30 60h28', 3),
    'asciugamano': p('M22 10h56v78H22z', HIMMEL) + p('M22 24h56v12H22zM22 48h56v12H22zM22 72h56v8H22z', ORANGE),
    'sdraio': p('M14 24l14-6 26 42h36v10H48z', GELB) + l('M34 40l-16 46M52 66l-8 20M82 70v16M28 18l26 42') + l('M22 32l12-6M32 46l10-6', 3),
    'poltrona': p('M24 50V26c0-16 52-16 52 0v24z', ROT) + r(24, 48, 52, 24, ROSA, 4) + p('M10 48c0-12 16-12 16 0v24h48V48c0-12 16-12 16 0v36H10z', ROT) + l('M20 84v5M80 84v5'),
    'letto': r(10, 18, 80, 18, HOLZ, 5) + r(14, 30, 72, 52, WEISS, 5) + r(24, 34, 24, 13, WEISS, 5) + r(52, 34, 24, 13, WEISS, 5) + p('M14 54h72v26a5 5 0 0 1-5 5H19a5 5 0 0 1-5-5z', BLAU) + l('M14 62h72', 3),
    'amaca': l('M10 10v78M90 10v78', 7, HOLZ2) + p('M12 34c18 36 58 36 76 0-6 48-70 48-76 0z', GRUEN) + l('M30 56c2 6 4 10 6 12M50 62v10M70 56c-2 6-4 10-6 12', 3),
    'fieno': r(12, 34, 76, 48, GELB, 6) + l('M32 34v48M68 34v48', 5, HOLZ2) + l('M20 46h6M22 58h6M40 44h12M44 56h14M40 70h10M74 48h8M74 64h8M20 72h6M20 34l-6-8M50 34l4-9M80 34l6-8', 3),
    'sacco': p('M26 16c0-10 48-10 48 0v60c0 16-48 16-48 0z', GRUEN) + p('M32 18c0-6 36-6 36 0v14c0 8-36 8-36 0z', WEISS) + l('M50 38v48', 3) + l('M26 52h48', 3),
    'autoscontro': p('M10 56c2-18 18-20 26-20h26c14 0 26 8 28 22v14H10z', BLAU) + p('M40 36c0-14 20-14 22 0z', HIMMEL) + p('M6 66h88v10a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6z', DUNKEL) + l('M74 36V8M66 8h16') + c(22, 54, 5, GELB) + p('M50 46h22v12H50z', ROT),
}


def grau_hex(h, hell=0.45):
    h = h.lstrip('#')
    a, b, d = (int(h[i:i + 2], 16) for i in (0, 2, 4))
    y = (0.299 * a + 0.587 * b + 0.114 * d) / 255
    if y < 0.25:                    # Umrisse bleiben dunkel
        v = 0.10
    else:
        v = min(1, hell + (1 - hell) * y * 1.05)
    v = round(v * 255)
    return f'#{v:02x}{v:02x}{v:02x}'


def in_grau(svg, hell=0.45):
    return re.sub(r'#[0-9a-fA-F]{6}\b', lambda m: grau_hex(m.group(), hell), svg)


def symbol(name, x, y, g, grau=False, strich=4.2):
    """Gegenstand als <g>, Grösse g."""
    inhalt = SPERR.get(name) or SITZ[name]
    s = (f'<g transform="translate({x:.2f} {y:.2f}) scale({g / 100:.4f})" stroke="{K}" stroke-width="{strich}" '
         f'stroke-linejoin="round" stroke-linecap="round">{inhalt}</g>')
    return in_grau(s) if grau else s


# ---------------------------------------------------------------- Köpfe
HAUT = ['#fbd9b8', '#f2c195', '#d99a6c', '#a86b45', '#7b4a2e']


def _kopf(haut, haar_hinten='', haar_vorn='', extra='', mund='l', augen='.', ohren=True, bart=''):
    h = HAUT[haut]
    s = haar_hinten
    s += p('M26 100c0-16 12-22 24-22s24 6 24 22z', '#dfe5ec')
    if ohren:
        s += c(23, 52, 6, h) + c(77, 52, 6, h)
    s += p('M24 48c0-20 10-30 26-30s26 10 26 30c0 22-10 34-26 34S24 70 24 48z', h)
    if augen == '.':
        s += punkt(40, 52, 3.6) + punkt(60, 52, 3.6)
    elif augen == '^':
        s += l('M35 53c2-5 8-5 10 0M55 53c2-5 8-5 10 0', 3)
    elif augen == 'o':
        s += c(40, 51, 6.5, WEISS) + c(60, 51, 6.5, WEISS) + punkt(41, 52, 3) + punkt(59, 52, 3)
    s += {'l': l('M42 67c4 5 12 5 16 0', 3), 'o': p('M41 65h18c0 11-18 11-18 0z', WEISS),
          'u': l('M44 69h12', 3), 's': l('M44 68c5 3 10 1 14-3', 3)}[mund]
    s += l('M50 55l-2 6h4', 2.5)
    return s + bart + haar_vorn + extra


def _brille(f=WEISS):
    return (f'<circle cx="40" cy="52" r="9" fill="{f}" fill-opacity=".35"/><circle cx="60" cy="52" r="9" fill="{f}" fill-opacity=".35"/>'
            + l('M49 52h2M31 51l-7-2M69 51l7-2', 3))


SCHWARZ, BRAUN, BLOND, ROTH, GRAUH = '#4a4452', '#8a5a36', '#f3cf6a', '#d9703a', '#d7d9de'
KOEPFE = {
    # Ada: Erfinderin, Zöpfe, Brille
    'A': _kopf(0, e(14, 66, 7, 15, BRAUN, 12) + e(86, 66, 7, 15, BRAUN, -12), p('M22 48c0-28 14-36 28-36s28 8 28 36c-6-14-14-20-28-20s-22 6-28 20z', BRAUN) + l('M50 12v16', 3) + c(17, 53, 4, ROT) + c(83, 53, 4, ROT), _brille()),
    # Bruno: Koch
    'B': _kopf(1, '', p('M24 40h52v-10H24z', WEISS) + p('M22 30C10 14 30 4 38 10c6-10 20-8 24 0 12-6 28 6 16 20z', WEISS), '', 'l', '.', True, p('M34 65c4-7 12-6 16-2 4-4 12-5 16 2-6 3-12 2-16-1-4 3-10 4-16 1z', SCHWARZ)),
    # Carla: Fotografin, Bob
    'C': _kopf(2, p('M16 74V40c0-40 68-40 68 0v34H70V44H30v30z', SCHWARZ), p('M24 44c0-24 14-30 26-30s26 6 26 30c-4-10-8-14-12-14H36c-4 0-8 4-12 14z', SCHWARZ), r(34, 86, 32, 14, DUNKEL, 3) + c(50, 93, 5, HIMMEL), 'o'),
    # Dario: Skater, Kappe
    'D': _kopf(3, '', p('M22 42c0-34 56-34 56 0z', BLAU) + p('M54 34h36c6 0 6 9 0 9H50z', BLAU) + punkt(50, 14, 4, ROT), '', 's'),
    # Elsa: Grossmutter, Dutt
    'E': _kopf(0, c(50, 10, 12, GRAUH), p('M22 50c-2-30 14-36 28-36s30 6 28 36c-4-14-12-20-28-20s-24 6-28 20z', GRAUH), _brille() + punkt(23, 62, 3.5, GELB) + punkt(77, 62, 3.5, GELB), 'l', '^'),
    # Fabio: Musiker, Locken, Kopfhörer
    'F': _kopf(2, ''.join(c(x, y, 11, BRAUN) for x, y in ((24, 34), (30, 22), (42, 14), (56, 13), (69, 21), (76, 34))), ''.join(c(x, y, 8, BRAUN) for x, y in ((34, 27), (46, 24), (58, 25), (68, 30))), l('M18 50C14 4 86 4 82 50', 6) + r(12, 44, 12, 20, ROT, 5) + r(76, 44, 12, 20, ROT, 5), 'o', '^'),
    # Gaia: Entdeckerin, Hut
    'G': _kopf(1, p('M20 86c-6-30 0-44 8-50h44c8 6 14 20 8 50-6-4-8-10-8-20H28c0 10-2 16-8 20z', ROTH), p('M30 32C32 4 68 4 70 32z', GELB) + e(50, 34, 42, 8, GELB) + l('M31 28h38', 5, ROT), '', 'l'),
    # Irma: Sängerin
    'I': _kopf(0, p('M12 60C6 10 30 6 50 6s44 4 38 54c2 16-6 24-14 22V44H26v38c-8 2-16-6-14-22z', ROTH), p('M24 46C26 20 40 18 62 22c8 2 13 12 14 24-10-4-18-10-22-16-6 8-18 14-30 16z', ROTH), punkt(23, 64, 4, TUERKIS) + punkt(77, 64, 4, TUERKIS) + l('M36 45l-3-4M64 45l3-4', 2.5), 'o', '^'),
    # Luca: Fussballer, kurze Haare, Stirnband
    'L': _kopf(4, '', p('M23 44C20 14 36 10 50 10s30 4 27 34c-2-6-4-10-8-12H31c-4 2-6 6-8 12z', SCHWARZ) + p('M24 32h52v8H24z', ROT), '', 'o'),
    # Marta: Tierärztin, Pferdeschwanz
    'M': _kopf(1, p('M66 14c24-8 30 18 18 40-4-10-10-16-18-22z', BLOND), p('M23 48c-2-28 13-35 27-35s29 7 27 35c-6-14-8-20-20-22-10 8-26 8-34 22z', BLOND), l('M38 82c0 14 24 14 24 0', 4) + c(62, 92, 4, GRAU), 'l'),
    # Nino: immer hungrig, rund
    'N': _kopf(0, '', p('M24 42c0-20 14-28 28-26 4-6 10-6 10-2 10 4 14 14 14 28-8-10-14-12-20-12-10 6-24 4-32 12z', BRAUN), punkt(33, 63, 4.5, ROSA) + punkt(67, 63, 4.5, ROSA), 'o', 'o'),
    # Olga: Tänzerin, hoher Dutt mit Schleife
    'O': _kopf(3, c(50, 9, 11, SCHWARZ), p('M23 46c0-26 13-33 27-33s27 7 27 33c-5-12-13-17-27-17s-22 5-27 17z', SCHWARZ) + p('M50 18l-14-6v12zM50 18l14-6v12z', ROSA), '', 'l', '^'),
    # Pietro: Grossvater, Bart
    'P': _kopf(1, '', p('M22 46c-4-10 0-18 6-18-2 8-2 12-2 18zM78 46c4-10 0-18-6-18 2 8 2 12 2 18z', GRAUH), '', 'l', '.', True, p('M24 56c4 6 10 4 14 2 6-4 18-4 24 0 4 2 10 4 14-2 2 26-10 36-26 36S22 82 24 56z', GRAUH) + p('M42 67c4 6 12 6 16 0z', WEISS) + l('M34 42l8-2M66 42l-8-2', 4, GRAUH)),
    # Rosa: Gärtnerin, Blume
    'R': _kopf(4, ''.join(c(x, y, 13, SCHWARZ) for x, y in ((18, 40), (22, 24), (36, 13), (52, 9), (67, 14), (79, 26), (83, 42), (16, 56), (84, 57))), p('M24 44c4-16 14-20 26-20s22 4 26 20c-8-8-16-10-26-10s-18 2-26 10z', SCHWARZ), ''.join(c(70 + dx, 20 + dy, 6, ROSA) for dx, dy in ((-7, 0), (7, 0), (0, -7), (0, 7))) + c(70, 20, 5, GELB), 'l'),
    # Sandro: Zauberer, Zylinder
    'S': _kopf(0, '', p('M32 32V2h36v30z', LILA) + r(20, 28, 60, 8, LILA, 4) + r(32, 20, 36, 8, GELB, 0), '', 's', '.', True, p('M50 64c-4-3-12-3-18 2 6 3 14 2 18-2 4 4 12 5 18 2-6-5-14-5-18-2z', BRAUN) + p('M46 76h8l-4 9z', BRAUN)),
    # Tina: die Kleinste, zwei Büschel
    'T': _kopf(2, p('M22 26C4 10 6 36 14 40zM78 26c18-16 16 10 8 14z', BRAUN), p('M23 46c0-26 13-32 27-32s27 6 27 32c-6-10-10-12-12-16-4 4-24 4-30 0-2 6-6 8-12 16z', BRAUN) + c(20, 30, 4.5, GELB) + c(80, 30, 4.5, GELB), punkt(37, 61, 1.6) + punkt(33, 58, 1.6) + punkt(63, 61, 1.6) + punkt(67, 58, 1.6), 'o', 'o'),
    # Ugo: zerstreut, wirres Haar
    'U': _kopf(1, '', p('M22 46C12 36 20 32 14 24c10 2 10-4 10-12 8 6 12 2 16-6 4 8 10 4 16 0 0 8 8 6 14 4-2 8 4 10 12 10-6 6 2 14-4 26-6-10-10-14-16-14-14 2-30 0-40 14z', ROTH), '', 'u', 'o'),
    # Viola: Malerin, Barett
    'V': _kopf(0, p('M20 78c-4-20-2-36 6-44h48c8 8 10 24 6 44-6 0-10-6-10-14V46H30v18c0 8-4 14-10 14z', SCHWARZ), p('M24 44c2-10 8-14 14-14h30c6 2 8 8 8 14-14-6-36-8-52 0z', SCHWARZ) + p('M18 30C10 8 50 2 70 10c18 6 16 20 10 22-16-6-44-8-62-2z', LILA) + l('M46 8l2-6'), '', 's'),
    # Zeno: Forscher, Stachelhaar, Schutzbrille
    'Z': _kopf(0, '', p('M22 46L14 30l12 2-4-18 14 10 4-20 12 16L66 4l2 18 16-8-6 18 10 0-10 14c-4-8-8-12-14-14H36c-6 2-10 6-14 14z', BLOND), r(26, 30, 48, 14, TUERKIS, 7) + l('M50 30v14', 3) + l('M26 36h-4M74 36h4', 4), 'l'),
}


def kopf(name, x, y, g, grau=False, strich=3.6):
    s = (f'<g transform="translate({x:.2f} {y:.2f}) scale({g / 100:.4f})" stroke="{K}" stroke-width="{strich}" '
         f'stroke-linejoin="round" stroke-linecap="round">{KOEPFE[name]}</g>')
    return in_grau(s, 0.35) if grau else s


# ---------------------------------------------------------------- Kommissar Dachs / Commissario Tasso
def dachs_kopf():
    """Kopf in 200x180."""
    s = c(48, 44, 19, '#8a8f99') + c(152, 44, 19, '#8a8f99') + c(48, 46, 9, ROSA) + c(152, 46, 9, ROSA)
    s += p('M100 24c44 0 70 26 70 62 0 34-34 74-70 74S30 120 30 86c0-36 26-62 70-62z', WEISS)
    # schwarze Streifen über die Augen
    s += p('M62 32c-20 10-32 30-32 54 0 14 6 28 14 40 12-6 32-20 38-42 4-20-6-40-20-52z', '#4a4d57')
    s += p('M138 32c20 10 32 30 32 54 0 14-6 28-14 40-12-6-32-20-38-42-4-20 6-40 20-52z', '#4a4d57')
    s += c(64, 88, 14, WEISS) + c(136, 88, 14, WEISS) + punkt(67, 90, 7) + punkt(133, 90, 7) + punkt(70, 86, 2.4, WEISS) + punkt(136, 86, 2.4, WEISS)
    s += e(100, 124, 20, 13, '#3a3c46') + e(94, 119, 5, 3, '#8a8f99')
    s += l('M100 137v8M78 142c8 12 36 12 44 0')
    s += l('M58 124l-30 6M60 132l-26 14M142 124l30 6M140 132l26 14', 2.5)
    return s


def dachs(x, y, g, grau=False, lupe=True, hut=True):
    """Ganze Halbfigur mit Hut, Mantel, Lupe in 260x300."""
    s = p('M50 300c0-70 22-112 80-112s80 42 80 112z', HOLZ)                 # Mantel
    s += p('M130 196l-30 26 14 78h32l14-78z', WEISS) + p('M130 214l-12 12 8 10-8 50 12 14 12-14-8-50 8-10z', ROT)
    s += p('M94 192l-30 20 40 60 18-54zM166 192l30 20-40 60-18-54z', HOLZ2)
    s += punkt(92, 284, 4) + punkt(168, 284, 4)
    s += f'<g transform="translate(30 30)">{dachs_kopf()}</g>'
    if hut:
        s += p('M64 78c0-60 132-60 132 0 18 0 34 10 38 20-40-14-168-14-208 0 4-10 20-20 38-20z', HOLZ)
        s += p('M64 78c0-60 132-60 132 0-36-8-96-8-132 0z', HOLZ) + p('M64 78c36-9 96-9 132 0v-14c-36-8-96-8-132 0z', ROT)
    if lupe:
        s += p('M196 262l14-10 18 34-14 10z', HOLZ2) + c(196, 226, 34, HIMMEL) + c(196, 226, 26, WEISS) + l('M180 222c2-10 10-14 16-14', 4, HIMMEL)
        s += e(212, 272, 16, 13, '#8a8f99') + l('M202 270l-4-6M210 264l-2-6M218 264l2-6', 3)
    t = (f'<g transform="translate({x:.2f} {y:.2f}) scale({g / 300:.4f})" stroke="{K}" stroke-width="6" '
         f'stroke-linejoin="round" stroke-linecap="round">{s}</g>')
    return in_grau(t) if grau else t


def dachs_marke(x, y, g, voll=True, grau=False):
    """Kleiner Dachskopf als Schwierigkeits-Zeichen."""
    s = f'<g transform="translate({x:.2f} {y:.2f}) scale({g / 200:.4f})" stroke="{K}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round">{dachs_kopf()}</g>'
    if grau:
        s = in_grau(s, 0.2)
    if voll:
        return s
    # Blasse Marke ohne Transparenz (Druck-PDF): jede Farbe zu 82 % mit Weiss gemischt
    blass = lambda m: '#' + ''.join(f'{round(255 - (255 - int(m.group()[i:i + 2], 16)) * .18):02x}' for i in (1, 3, 5))
    return re.sub(r'#[0-9a-fA-F]{6}\b', blass, s)
