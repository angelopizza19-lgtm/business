"""Ruhige SVG-Illustrationen als Platzhalter, solange es keine echten Fotos gibt.

Jede Funktion bekommt die Hauptfarbe und gibt ein fertiges SVG (1200x1000) zurück.
"""
from html import escape


def rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def mix(a, b, t):
    """t=0 -> a, t=1 -> b"""
    return "#" + "".join(f"{round(x + (y - x) * t):02x}" for x, y in zip(rgb(a), rgb(b)))


def _farben(h):
    return dict(
        h=h, h2=mix(h, "#ffffff", .22), h3=mix(h, "#ffffff", .5), h4=mix(h, "#ffffff", .74),
        wand=mix(h, "#f6f4f1", .88), wand2=mix(h, "#e9e5df", .78),
        boden=mix(h, "#cdc5ba", .82), boden2=mix(h, "#b3a99c", .8),
        dunkel=mix(h, "#1d2126", .72), tief=mix(h, "#101316", .85),
        weiss="#fdfcfa", hell="#f1eee9", metall="#b9bec3", metall2="#8b9299", metall3="#dfe2e4",
        holz="#c79f73", holz2="#a97f55", holz3="#dcbb94", gruen="#6f8a6b", gruen2="#52705a",
        messing="#c2a36b",
    )


def _svg(inhalt, f, defs="", w=1200, h=1000):
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">'
        f'<defs>'
        f'<linearGradient id="wand" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{f["weiss"]}"/>'
        f'<stop offset="1" stop-color="{f["wand2"]}"/></linearGradient>'
        f'<linearGradient id="boden" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{f["boden"]}"/>'
        f'<stop offset="1" stop-color="{f["boden2"]}"/></linearGradient>'
        f'<linearGradient id="metall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{f["metall2"]}"/>'
        f'<stop offset=".35" stop-color="{f["metall3"]}"/><stop offset="1" stop-color="{f["metall2"]}"/></linearGradient>'
        f'<linearGradient id="haupt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{f["h2"]}"/>'
        f'<stop offset="1" stop-color="{f["h"]}"/></linearGradient>'
        f'<linearGradient id="glas" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7fafb"/>'
        f'<stop offset="1" stop-color="#cfdade"/></linearGradient>'
        f'<linearGradient id="holz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{f["holz3"]}"/>'
        f'<stop offset="1" stop-color="{f["holz"]}"/></linearGradient>'
        f'<filter id="weich" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14"/></filter>'
        f'<filter id="schatten" x="-20%" y="-20%" width="150%" height="150%"><feDropShadow dx="10" dy="16" '
        f'stdDeviation="12" flood-color="#1d1a17" flood-opacity=".22"/></filter>'
        f'<radialGradient id="schein"><stop offset=".15" stop-color="#fffaf0" stop-opacity=".85"/><stop offset="1" stop-color="#fffaf0" stop-opacity="0"/></radialGradient>'
        f'{defs}</defs>{inhalt}</svg>'
    )


def _schatten(cx, cy, rx, ry=14, o=.22):
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="#1d1a17" opacity="{o}" filter="url(#weich)"/>'


def _lichtfleck(punkte, o=.5):
    return f'<polygon points="{punkte}" fill="#fff" opacity="{o}"/>'


def _pflanze(x, y, f, s=1.0):
    blaetter = ""
    for w, l in ((-62, 190), (-38, 250), (-14, 290), (12, 280), (36, 245), (60, 185)):
        c = f["gruen"] if w % 4 else f["gruen2"]
        blaetter += (f'<path d="M0 0C{-l*.16:.0f} {-l*.4:.0f} {-l*.12:.0f} {-l*.8:.0f} 0 {-l}'
                     f'C{l*.12:.0f} {-l*.8:.0f} {l*.16:.0f} {-l*.4:.0f} 0 0Z" fill="{c}" transform="rotate({w})"/>')
    return (f'<g transform="translate({x} {y}) scale({s})">{_schatten(0, 122, 90)}'
            f'<g transform="translate(0 10)">{blaetter}</g>'
            f'<path d="M-66 0H66L52 118Q50 124 44 124H-44Q-50 124 -52 118Z" fill="{f["weiss"]}"/>'
            f'<path d="M20 0H66L52 118Q50 124 44 124H10Z" fill="{f["wand2"]}"/></g>')


# ---------------------------------------------------------------- Coiffeur

def coiffeur(f):
    def flasche(x, h, b, c, deckel):
        return (f'<rect x="{x}" y="{652-h}" width="{b}" height="{h}" rx="7" fill="{c}"/>'
                f'<rect x="{x+b*.62:.0f}" y="{652-h}" width="{b*.38:.0f}" height="{h}" rx="7" fill="#000" opacity=".07"/>'
                f'<rect x="{x+b*.3:.0f}" y="{652-h-22}" width="{b*.4:.0f}" height="24" rx="4" fill="{deckel}"/>'
                f'<rect x="{x+6}" y="{652-h*.62:.0f}" width="{b-12}" height="{h*.3:.0f}" fill="#fff" opacity=".6"/>')

    def lampe(x, y):
        return (f'<circle cx="{x}" cy="{y}" r="210" fill="url(#schein)"/>'
                f'<path d="M{x} 0V{y-46}" stroke="{f["dunkel"]}" stroke-width="4"/>'
                f'<rect x="{x-13}" y="{y-62}" width="26" height="24" rx="4" fill="{f["messing"]}"/>'
                f'<circle cx="{x}" cy="{y}" r="46" fill="#fffdf6"/>')
    spiegel = '<path d="M440 640V330a160 160 0 0 1 320 0V640Z"/>'
    stuhl = (
        f'<g transform="translate(600 0)">{_schatten(0, 942, 190, 18, .3)}'
        f'<path d="M-120 940Q-120 918 0 916Q120 918 120 940Z" fill="url(#metall)"/>'
        f'<rect x="-17" y="800" width="34" height="122" fill="url(#metall)"/>'
        f'<path d="M-122 640Q-122 560 -50 552H50Q122 560 122 640V738H-122Z" fill="url(#haupt)"/>'
        f'<path d="M-84 636Q-82 592 -40 590H40Q82 592 84 636V712H-84Z" fill="{f["h2"]}" opacity=".55"/>'
        f'<rect x="-150" y="728" width="300" height="82" rx="34" fill="{f["h"]}"/>'
        f'<rect x="-150" y="728" width="300" height="34" rx="17" fill="{f["h2"]}" opacity=".6"/>'
        f'<rect x="-186" y="668" width="48" height="26" rx="13" fill="{f["dunkel"]}"/>'
        f'<rect x="138" y="668" width="48" height="26" rx="13" fill="{f["dunkel"]}"/>'
        f'<path d="M-164 692V752M164 692V752" stroke="{f["metall2"]}" stroke-width="12" stroke-linecap="round"/></g>')
    return _svg(
        f'<rect width="1200" height="1000" fill="url(#wand)"/>'
        f'<rect width="1200" height="1000" fill="{f["h4"]}" opacity=".28"/>'
        f'{_lichtfleck("0,120 300,0 620,0 0,520", .3)}'
        f'<rect y="830" width="1200" height="170" fill="url(#boden)"/><rect y="812" width="1200" height="20" fill="{f["weiss"]}"/>'
        f'<g transform="translate(12 16)" opacity=".16" filter="url(#weich)">{spiegel}</g>'
        f'<g fill="url(#glas)" stroke="{f["messing"]}" stroke-width="12">{spiegel}</g>'
        f'<path d="M470 560L690 230L730 262L470 640Z" fill="#fff" opacity=".5"/>'
        f'<rect x="250" y="652" width="700" height="26" rx="4" fill="url(#holz)"/>'
        f'<rect x="250" y="678" width="700" height="9" fill="#000" opacity=".1"/>'
        + flasche(282, 128, 48, f["h2"], f["dunkel"]) + flasche(340, 92, 54, f["weiss"], f["messing"])
        + flasche(806, 104, 50, f["h3"], f["weiss"]) + flasche(866, 142, 44, f["dunkel"], f["messing"])
        + lampe(250, 300) + lampe(950, 250) + stuhl + _pflanze(1075, 800, f, 1.05), f)


def coiffeur_detail(f):
    zaehne = "".join(f'<rect x="{x}" y="0" width="7" height="92" rx="3.5"/>' for x in range(20, 520, 14))
    borsten = "".join(f'<circle cx="{x}" cy="{y}" r="6"/>' for y in range(-54, 60, 27) for x in range(-130, 140, 27)
                      if (x / 160) ** 2 + (y / 74) ** 2 < .82)
    schere = (
        f'<g fill="none" stroke="{f["dunkel"]}" stroke-width="22"><ellipse cx="-62" cy="262" rx="52" ry="68" transform="rotate(16 -62 262)"/>'
        f'<ellipse cx="62" cy="262" rx="52" ry="68" transform="rotate(-16 62 262)"/></g>'
        f'<path d="M-34 200L-4 20L34 -330Q10 -300 -22 20L-54 196Z" fill="url(#metall)"/>'
        f'<path d="M34 200L4 20L-34 -330Q-10 -300 22 20L54 196Z" fill="{f["metall3"]}"/>'
        f'<circle cy="26" r="15" fill="{f["messing"]}"/>')
    return _svg(
        f'<rect width="1200" height="1000" fill="{f["h4"]}"/><rect width="1200" height="1000" fill="url(#wand)" opacity=".55"/>'
        f'<path d="M0 0H470L250 1000H0Z" fill="{f["h"]}" opacity=".92"/>'
        f'<g filter="url(#schatten)"><g transform="translate(640 470) rotate(24)">{schere}</g></g>'
        f'<g filter="url(#schatten)"><g transform="translate(150 720) rotate(-68)" fill="{f["weiss"]}">'
        f'<rect y="-52" width="540" height="62" rx="16"/>{zaehne}</g></g>'
        f'<g filter="url(#schatten)"><g transform="translate(985 380) rotate(-72)">'
        f'<rect x="150" y="-24" width="300" height="48" rx="24" fill="url(#holz)"/>'
        f'<ellipse rx="180" ry="92" fill="url(#holz)"/><ellipse rx="154" ry="70" fill="{f["dunkel"]}"/>'
        f'<g fill="{f["h3"]}">{borsten}</g></g></g>', f)


# ---------------------------------------------------------------- Garage

def _rad(x, y, r, f):
    sp = "".join(f'<path d="M-8 -{r*.12:.0f}L-10 -{r*.62:.0f}H10L8 -{r*.12:.0f}Z" fill="{f["metall3"]}" transform="rotate({w})"/>'
                 for w in range(0, 360, 72))
    return (f'<g transform="translate({x} {y})"><circle r="{r}" fill="#24282c"/><circle r="{r*.7:.0f}" fill="#4d545a"/>'
            f'{sp}<circle r="{r*.62:.0f}" fill="none" stroke="{f["metall3"]}" stroke-width="{r*.09:.0f}"/>'
            f'<circle r="{r*.17:.0f}" fill="{f["metall3"]}"/></g>')


def garage(f):
    fenster = "".join(f'<rect x="{x}" y="190" width="150" height="230" fill="url(#glas)"/>' for x in (180, 350, 520, 690, 860))
    auto = (
        f'<path d="M222 560Q214 500 262 482L372 462Q442 372 520 362H712Q776 366 834 452L934 470Q984 482 986 540V568Q984 586 962 586H246Q226 584 222 560Z" fill="url(#haupt)"/>'
        f'<path d="M412 462Q464 392 524 386H598V462Z" fill="#2b343b"/><path d="M618 386H706Q752 390 796 462H618Z" fill="#2b343b"/>'
        f'<path d="M440 462Q480 404 530 396L560 396L500 462Z" fill="#fff" opacity=".2"/>'
        f'<path d="M608 392V572M262 512H960" stroke="#000" stroke-opacity=".16" stroke-width="4" fill="none"/>'
        f'<rect x="636" y="490" width="44" height="9" rx="4" fill="{f["metall3"]}"/>'
        f'<path d="M228 512Q250 498 282 502L270 528H226Z" fill="#fff6d8"/><path d="M984 506H956L962 534H985Z" fill="#c4473a"/>'
        f'<rect x="240" y="572" width="740" height="16" rx="8" fill="{f["tief"]}"/>'
        f'<circle cx="374" cy="580" r="78" fill="{f["tief"]}"/><circle cx="836" cy="580" r="78" fill="{f["tief"]}"/>'
        + _rad(374, 588, 66, f) + _rad(836, 588, 66, f))
    pfosten = "".join(
        f'<rect x="{x}" y="150" width="62" height="720" fill="{f["dunkel"]}"/><rect x="{x+40}" y="150" width="22" height="720" fill="#000" opacity=".2"/>'
        f'<rect x="{x-28}" y="858" width="118" height="20" rx="4" fill="{f["tief"]}"/>' for x in (92, 1046))
    schub = "".join(f'<rect x="776" y="{y}" width="168" height="34" rx="4" fill="{f["h"]}"/>'
                    f'<rect x="826" y="{y+12}" width="68" height="8" rx="4" fill="#fff" opacity=".75"/>' for y in (752, 792, 832))
    return _svg(
        f'<rect width="1200" height="1000" fill="{f["wand2"]}"/><rect width="1200" height="1000" fill="url(#wand)" opacity=".65"/>'
        f'<rect x="164" y="174" width="862" height="262" fill="{f["metall2"]}"/>{fenster}'
        f'<path d="M180 420L420 190H500L330 420ZM690 420L880 190H1010L860 420Z" fill="#fff" opacity=".35"/>'
        f'<rect y="820" width="1200" height="180" fill="url(#boden)"/>'
        + "".join(f'<rect x="{x}" y="60" width="330" height="20" rx="10" fill="#fff"/><rect x="{x}" y="48" width="330" height="14" fill="{f["metall2"]}"/>'
                  for x in (190, 680))
        + _schatten(600, 905, 420, 26, .28) + pfosten
        + f'<rect x="120" y="604" width="960" height="22" rx="6" fill="{f["messing"]}"/>'
        f'<path d="M154 604H260V622H154ZM940 604H1046V622H940Z" fill="#000" opacity=".15"/>{auto}'
        f'{_schatten(860, 912, 130, 14)}<rect x="760" y="724" width="200" height="160" rx="8" fill="{f["dunkel"]}"/>{schub}'
        f'<rect x="752" y="712" width="216" height="18" rx="6" fill="{f["metall3"]}"/>'
        f'<circle cx="796" cy="898" r="16" fill="{f["tief"]}"/><circle cx="924" cy="898" r="16" fill="{f["tief"]}"/>'
        f'{_schatten(330, 912, 110, 12)}<rect x="236" y="800" width="86" height="104" rx="8" fill="{f["h3"]}"/>'
        f'<rect x="236" y="836" width="86" height="34" fill="#fff" opacity=".7"/>'
        f'<rect x="338" y="826" width="74" height="78" rx="8" fill="{f["weiss"]}"/><rect x="338" y="850" width="74" height="24" fill="{f["h"]}"/>', f)


def garage_detail(f):
    loch = "".join(f'<circle cy="-168" r="11" fill="#565d63" transform="rotate({w})"/><circle cy="-126" r="8" fill="#565d63" transform="rotate({w+15})"/>'
                   for w in range(0, 360, 30))
    sp = "".join(f'<path d="M-30 -62L-44 -262H44L30 -62Z" fill="url(#metall)" transform="rotate({w})"/>'
                 f'<path d="M0 -70L0 -262H44L30 -62Z" fill="#000" opacity=".14" transform="rotate({w})"/>' for w in range(0, 360, 72))
    profil = "".join(f'<rect x="-13" y="-416" width="26" height="34" rx="4" fill="#15181a" transform="rotate({w})"/>' for w in range(0, 360, 9))
    muttern = "".join(f'<circle cy="-42" r="9" fill="#444b51" transform="rotate({w+36})"/>' for w in range(0, 360, 72))
    return _svg(
        f'<rect width="1200" height="1000" fill="{f["dunkel"]}"/><path d="M0 0H1200V390Q640 300 0 520Z" fill="url(#haupt)"/>'
        f'<path d="M0 480Q640 262 1200 352" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="5"/>'
        f'<circle cx="600" cy="560" r="462" fill="{f["tief"]}"/><g transform="translate(600 570)">{profil}'
        f'<circle r="402" fill="#22262a"/><circle r="340" fill="none" stroke="#343a3f" stroke-width="5"/><circle r="300" fill="#15181a"/>'
        f'<circle r="206" fill="{f["metall2"]}"/><circle r="206" fill="none" stroke="{f["metall3"]}" stroke-width="4"/>{loch}'
        f'<path d="M120 -196A230 230 0 0 1 228 -36L160 -24A162 162 0 0 0 86 -138Z" fill="{f["h"]}"/>'
        f'{sp}<circle r="286" fill="none" stroke="{f["metall3"]}" stroke-width="30"/><circle r="272" fill="none" stroke="#000" stroke-opacity=".18" stroke-width="6"/>'
        f'<circle r="74" fill="{f["metall3"]}"/>{muttern}<circle r="24" fill="{f["metall2"]}"/></g>', f)


# ---------------------------------------------------------------- Maler

def maler(f):
    kante = "M0 0H690V96L676 130V260L694 300V430L672 470V610L690 650V800H0Z"
    sprossen = "".join(f'<path d="M{596-(y-300)*.17:.0f} {y}H{700+(y-300)*.17:.0f}" stroke="{f["holz"]}" stroke-width="17"/>' for y in range(372, 880, 84))
    return _svg(
        f'<rect width="1200" height="1000" fill="{f["weiss"]}"/><rect width="1200" height="1000" fill="url(#wand)" opacity=".8"/>'
        f'<path d="{kante}" fill="url(#haupt)"/>'
        f'<path d="M690 0V96L676 130V260L694 300V430L672 470V610L690 650V800H590V0Z" fill="#fff" opacity=".08"/>'
        f'<polygon points="80,800 80,420 330,250 330,800" fill="#fff" opacity=".09"/>'
        f'<rect x="850" y="150" width="270" height="400" fill="{f["wand2"]}"/><rect x="862" y="162" width="246" height="376" fill="url(#glas)"/>'
        f'<path d="M985 162V538M862 330H1108" stroke="#fff" stroke-width="16"/><rect x="836" y="548" width="298" height="22" rx="4" fill="#fff"/>'
        f'<path d="M862 450Q930 410 985 436T1108 412V538H862Z" fill="{f["gruen"]}" opacity=".45"/>'
        f'<path d="M985 162V538M862 330H1108" stroke="#fff" stroke-width="16"/><rect x="862" y="162" width="246" height="376" fill="none" stroke="#fff" stroke-width="16"/>'
        f'<rect y="800" width="1200" height="200" fill="url(#boden)"/><rect y="782" width="1200" height="20" fill="{f["weiss"]}"/>'
        f'<path d="M120 880Q420 846 720 868T1130 872L1200 962V1000H0V964Z" fill="{f["weiss"]}" opacity=".92"/>'
        f'<path d="M220 1000Q300 930 280 876M760 1000Q720 930 760 870" stroke="{f["wand2"]}" stroke-width="7" fill="none"/>'
        f'{_schatten(660, 925, 190, 16, .28)}'
        f'<path d="M700 296L812 900M596 296L640 880" stroke="{f["holz2"]}" stroke-width="17" stroke-linecap="round" opacity=".75"/>'
        f'{sprossen}<path d="M596 292L488 922M700 292L808 922" stroke="{f["holz"]}" stroke-width="25" stroke-linecap="round"/>'
        f'<rect x="574" y="272" width="148" height="30" rx="7" fill="{f["holz3"]}"/>'
        f'<g transform="translate(300 0)">{_schatten(0, 936, 120, 14, .3)}<path d="M-88 780H88L74 926Q72 934 60 934H-60Q-72 934 -74 926Z" fill="url(#metall)"/>'
        f'<ellipse cy="780" rx="88" ry="21" fill="{f["metall3"]}"/><ellipse cy="782" rx="76" ry="15" fill="{f["h"]}"/>'
        f'<path d="M-30 795Q-28 850 -18 850T-6 797Z" fill="{f["h2"]}"/><path d="M-86 784Q0 880 86 784" fill="none" stroke="{f["metall2"]}" stroke-width="6"/></g>'
        f'<g transform="translate(985 880) rotate(-7)">{_schatten(0, 50, 150, 12, .25)}<rect x="-130" y="-34" width="200" height="66" rx="30" fill="{f["h"]}"/>'
        f'<rect x="-130" y="-34" width="200" height="26" rx="13" fill="{f["h2"]}"/><path d="M70 0H112V48H176" fill="none" stroke="{f["metall2"]}" stroke-width="11"/>'
        f'<rect x="160" y="32" width="136" height="32" rx="16" fill="{f["holz2"]}"/></g>', f)


def maler_detail(f):
    toene = [f["tief"], f["h"], f["h2"], f["h3"], f["h4"], "#e8dcc6", "#d9b98c", "#c78b63", "#9a5b46"]
    faecher = ""
    for i, c in enumerate(toene):
        faecher += (f'<g transform="rotate({-64+i*15})"><rect x="-74" y="-720" width="148" height="720" rx="14" fill="#fdfcfa"/>'
                    f'<rect x="-62" y="-706" width="124" height="196" rx="6" fill="{c}"/>'
                    f'<rect x="-62" y="-498" width="124" height="150" rx="6" fill="{mix(c, "#ffffff", .28)}"/>'
                    f'<rect x="-62" y="-336" width="124" height="130" rx="6" fill="{mix(c, "#ffffff", .55)}"/>'
                    f'<path d="M74 -700V-60" stroke="#000" stroke-opacity=".08" stroke-width="4"/></g>')
    return _svg(
        f'<rect width="1200" height="1000" fill="{f["wand2"]}"/><rect width="1200" height="1000" fill="url(#wand)" opacity=".6"/>'
        f'<g filter="url(#schatten)"><g transform="translate(560 930)">{faecher}<circle cy="-62" r="24" fill="url(#metall)"/></g></g>'
        f'<g filter="url(#schatten)"><g transform="translate(1010 800) rotate(-32)"><path d="M-74 -210H74V-90H-74Z" fill="url(#metall)"/>'
        f'<path d="M-70 -90H70L60 60Q20 104 0 96T-60 60Z" fill="{f["holz3"]}"/><path d="M-66 -10H66L60 60Q20 104 0 96T-60 60Z" fill="{f["h"]}"/>'
        f'<path d="M-70 -208Q-40 -270 -28 -330L-34 -520Q0 -560 34 -520L28 -330Q40 -270 70 -208Z" fill="url(#holz)"/></g></g>', f)


def fassade(f, nachher):
    putz, laden, dach = (f["h4"], f["h"], "#8d5a48") if nachher else ("#cfc9bd", "#8d9087", "#7c6a61")
    fenster = ""
    for y in (380, 620):
        for x in (330, 545, 760):
            if y == 620 and x == 545:
                continue
            fenster += (f'<rect x="{x-9}" y="{y-9}" width="128" height="168" fill="#fff" opacity="{1 if nachher else .55}"/>'
                        f'<rect x="{x}" y="{y}" width="110" height="150" fill="url(#glas)"/><path d="M{x+55} {y}V{y+150}M{x} {y+58}H{x+110}" stroke="#fff" stroke-width="8"/>'
                        f'<rect x="{x-52}" y="{y-6}" width="42" height="162" fill="{laden}"/><rect x="{x+120}" y="{y-6}" width="42" height="162" fill="{laden}"/>'
                        + "".join(f'<path d="M{x-46} {y+k}h30M{x+126} {y+k}h30" stroke="#000" stroke-opacity=".16" stroke-width="4"/>' for k in range(12, 150, 16)))
    alt = "" if nachher else (
        '<g fill="#8f897b" opacity=".38"><path d="M250 800V690Q300 730 340 720T470 770V800Z"/><path d="M960 800V640Q900 690 880 740T760 800Z"/>'
        '<path d="M250 340H420Q380 380 330 372T250 430Z"/><path d="M700 340H960V470Q930 400 860 392T700 340Z"/></g>'
        '<path d="M520 340L534 400L516 450L530 520M900 800L890 720L906 660" fill="none" stroke="#6f6a5f" stroke-width="4" opacity=".6"/>'
        '<path d="M640 560Q680 548 712 572T690 612Q650 616 640 560Z" fill="#aaa292" opacity=".8"/>')
    himmel = ("#e9f1f4", "#fbfaf6") if nachher else ("#dfe2e2", "#f0efeb")
    return _svg(
        f'<rect width="1200" height="1000" fill="{himmel[0]}"/><rect y="420" width="1200" height="400" fill="{himmel[1]}" opacity=".7"/>'
        f'<path d="M0 640Q210 500 430 590T860 540T1200 610V840H0Z" fill="{f["gruen"]}" opacity=".35"/>'
        f'<rect x="250" y="330" width="710" height="480" fill="{putz}"/><rect x="250" y="330" width="710" height="26" fill="#000" opacity=".12"/>{alt}{fenster}'
        f'<path d="M190 344L380 160H830L1020 344Z" fill="{dach}"/><path d="M190 344L380 160H470L300 344Z" fill="#fff" opacity=".08"/>'
        f'<rect x="700" y="112" width="62" height="96" fill="{putz}"/><rect x="692" y="104" width="78" height="16" fill="{dach}"/>'
        f'<rect x="536" y="604" width="128" height="206" fill="#fff" opacity="{1 if nachher else .55}"/><rect x="546" y="614" width="108" height="196" fill="{laden}"/>'
        f'<rect x="564" y="632" width="72" height="64" fill="url(#glas)"/><circle cx="638" cy="726" r="7" fill="{f["messing"]}"/>'
        f'<rect y="806" width="1200" height="194" fill="{f["boden"]}"/><path d="M500 806H700L790 1000H410Z" fill="{f["weiss"]}" opacity=".7"/>'
        + "".join(f'<ellipse cx="{x}" cy="806" rx="70" ry="{44 if nachher else 30}" fill="{f["gruen2"] if nachher else "#8b917f"}"/>' for x in (300, 400, 830, 930)), f)


# ---------------------------------------------------------------- Handwerk

def handwerk(f):
    loecher = "".join(f'<circle cx="{x}" cy="{y}" r="4"/>' for x in range(150, 800, 40) for y in range(170, 560, 40))
    return _svg(
        f'<rect width="1200" height="1000" fill="url(#wand)"/><rect x="120" y="140" width="700" height="430" rx="6" fill="{f["h"]}"/><g fill="#000" opacity=".22">{loecher}</g>'
        f'<g filter="url(#schatten)"><g transform="translate(240 200)"><rect x="-13" y="34" width="26" height="270" rx="10" fill="url(#holz)"/><path d="M-66 0H40L70 20L40 48H-66Z" fill="url(#metall)"/></g>'
        f'<g transform="translate(340 190)"><path d="M0 0H20V300H0Z" fill="url(#metall)"/><path d="M0 0H170V20H0Z" fill="url(#holz)"/></g>'
        f'<g transform="translate(560 235)"><path d="M0 0L220 34V60L0 98Z" fill="url(#metall)"/><path d="M-84 -10H6V108H-84Q-108 48 -84 -10ZM-62 20V78H-22V20Z" fill="url(#holz)" fill-rule="evenodd"/></g>'
        f'<g transform="translate(450 430)"><rect width="330" height="52" rx="6" fill="{f["messing"]}"/><rect x="132" y="12" width="66" height="28" rx="14" fill="#e8f0b8"/><circle cx="165" cy="26" r="9" fill="#fff"/></g></g>'
        f'<rect x="890" y="140" width="240" height="380" fill="url(#glas)"/><path d="M1010 140V520M890 320H1130" stroke="#fff" stroke-width="14"/><rect x="890" y="140" width="240" height="380" fill="none" stroke="#fff" stroke-width="18"/>'
        f'<rect y="850" width="1200" height="150" fill="url(#boden)"/>{_schatten(600, 910, 520, 20, .25)}'
        f'<rect x="80" y="690" width="1040" height="46" rx="5" fill="url(#holz)"/><rect x="80" y="730" width="1040" height="12" fill="{f["holz2"]}"/>'
        f'<path d="M130 742H196V900H130ZM1004 742H1070V900H1004Z" fill="{f["holz2"]}"/><rect x="196" y="800" width="808" height="28" fill="{f["holz"]}"/>'
        f'<g fill="url(#holz)"><rect x="560" y="640" width="430" height="24"/><rect x="590" y="664" width="430" height="26"/><rect x="620" y="616" width="350" height="24"/></g>'
        f'<path d="M560 664H1020M590 640H990" stroke="{f["holz2"]}" stroke-width="3"/>'
        f'<rect x="190" y="590" width="200" height="100" rx="8" fill="{f["dunkel"]}"/><path d="M250 590V562H330V590" fill="none" stroke="{f["dunkel"]}" stroke-width="15"/><rect x="270" y="620" width="40" height="24" rx="4" fill="{f["messing"]}"/>'
        f'<rect x="430" y="622" width="66" height="68" rx="6" fill="{f["weiss"]}"/><path d="M446 622L438 560M464 622V548M482 622L492 566" stroke="{f["holz2"]}" stroke-width="9" stroke-linecap="round"/>', f)


def handwerk_detail(f):
    raster = "".join(f'<path d="M{x} 0V640"/>' for x in range(0, 881, 40)) + "".join(f'<path d="M0 {y}H880"/>' for y in range(0, 641, 40))

    def glied(x, y, w, l=300):
        striche = "".join(f'<path d="M{k} 0v{18 if k % 50 else 28}"/>' for k in range(20, l - 10, 10))
        return (f'<g transform="translate({x} {y}) rotate({w})"><rect y="-22" width="{l}" height="44" rx="8" fill="#f3d889"/>'
                f'<g stroke="#4a4330" stroke-width="2.5" transform="translate(0 -20)">{striche}</g><circle cx="{l-14}" r="8" fill="{f["metall2"]}"/></g>')
    return _svg(
        f'<rect width="1200" height="1000" fill="url(#holz)"/><path d="M0 230H1200M0 500H1200M0 770H1200" stroke="{f["holz2"]}" stroke-width="5" opacity=".5"/>'
        f'<g filter="url(#schatten)"><g transform="translate(170 150) rotate(-5)"><rect width="880" height="640" fill="{f["weiss"]}"/><g stroke="{f["h4"]}" stroke-width="1.5" opacity=".6">{raster}</g>'
        f'<g fill="none" stroke="{f["h"]}" stroke-width="9"><path d="M120 110H760V530H120Z M440 110V330M120 330H300M380 330H560M640 330H760"/></g>'
        f'<g fill="none" stroke="{f["h"]}" stroke-width="3"><path d="M300 330A80 80 0 0 1 380 250M640 330A80 80 0 0 0 560 250M120 575H760M120 560V590M760 560V590"/></g></g></g>'
        f'<g filter="url(#schatten)">{glied(690, 900, -52)}{glied(866, 672, 34)}{glied(1096, 826, -76, 290)}</g>'
        f'<g filter="url(#schatten)"><g transform="translate(300 850) rotate(-24)"><rect width="330" height="28" fill="{f["h"]}"/><path d="M330 0L380 14L330 28Z" fill="{f["holz3"]}"/><path d="M366 10L380 14L366 18Z" fill="#222"/><rect x="-24" width="26" height="28" rx="5" fill="{f["metall3"]}"/></g></g>', f)


# ---------------------------------------------------------------- Lokal (für «Über uns»)

def lokal(f, name):
    """Ladenfront mit dem Namen des Betriebs auf dem Schild."""
    groesse = 46 if len(name) <= 22 else 36
    breite = min(610, round(len(name) * groesse * .52))
    streifen = "".join(f'<path d="M{260+i*68} 470h68l{(i-5)*4+6} 84h-{72}Z" fill="{f["h"] if i % 2 else f["weiss"]}"/>' for i in range(10))
    return _svg(
        f'<rect width="1200" height="1000" fill="#e6eef1"/><rect y="300" width="1200" height="520" fill="#faf8f3" opacity=".75"/>'
        f'<path d="M0 560Q160 380 380 470T760 400T1200 520V840H0Z" fill="{f["gruen"]}" opacity=".35"/><path d="M0 650Q240 540 470 610T1200 590V840H0Z" fill="{f["gruen2"]}" opacity=".3"/>'
        f'<rect x="220" y="200" width="760" height="640" fill="{f["wand"]}"/><path d="M170 214L330 76H870L1030 214Z" fill="#8d5a48"/><path d="M170 214L330 76H420L280 214Z" fill="#fff" opacity=".08"/>'
        f'<rect x="220" y="214" width="760" height="20" fill="#000" opacity=".12"/>'
        + "".join(f'<rect x="{x}" y="256" width="84" height="92" fill="url(#glas)" stroke="#fff" stroke-width="9"/><path d="M{x+42} 256v92" stroke="#fff" stroke-width="7"/>'
                  f'<rect x="{x-38}" y="252" width="30" height="100" fill="{f["h2"]}"/><rect x="{x+92}" y="252" width="30" height="100" fill="{f["h2"]}"/>' for x in (330, 558, 786))
        + f'<rect x="260" y="380" width="680" height="84" rx="5" fill="{f["dunkel"]}"/>'
        f'<text x="600" y="{438 if groesse == 46 else 434}" text-anchor="middle" font-family="-apple-system,Helvetica,Arial,sans-serif" font-size="{groesse}" font-weight="600" fill="#fff" '
        f'textLength="{breite}" lengthAdjust="spacingAndGlyphs">{escape(name)}</text>'
        f'<rect x="270" y="500" width="400" height="280" fill="{f["dunkel"]}"/><rect x="284" y="514" width="372" height="252" fill="#f8e9c8"/><path d="M284 766L470 514H590L404 766Z" fill="#fff" opacity=".3"/>'
        f'<rect x="284" y="700" width="372" height="66" fill="{f["h3"]}" opacity=".75"/><path d="M400 514V590M540 514V570" stroke="{f["dunkel"]}" stroke-width="4"/><path d="M370 610a30 30 0 0 1 60 0ZM510 590a30 30 0 0 1 60 0Z" fill="{f["h"]}"/>'
        f'<rect x="720" y="500" width="200" height="340" fill="{f["dunkel"]}"/><rect x="742" y="522" width="156" height="230" fill="#f8e9c8"/><rect x="752" y="640" width="8" height="84" rx="4" fill="{f["messing"]}"/>'
        f'{streifen}<rect x="260" y="462" width="680" height="14" fill="{f["dunkel"]}"/>'
        f'<rect y="838" width="1200" height="162" fill="url(#boden)"/><rect y="838" width="1200" height="12" fill="{f["weiss"]}" opacity=".6"/>'
        + _pflanze(310, 760, f, .62) + _pflanze(1040, 770, f, .8), f)


def erzeuge(branche, farbe, name):
    """Gibt {bildname: (svg, alt-Text)} für eine Branche zurück."""
    f = _farben(farbe)
    bilder = {
        "coiffeur": {"titel": (coiffeur(f), "Illustration: Coiffeurstuhl vor einem grossen Spiegel"),
                     "detail": (coiffeur_detail(f), "Illustration: Schere, Kamm und Bürste")},
        "garage": {"titel": (garage(f), "Illustration: Auto auf der Hebebühne in einer hellen Werkstatt"),
                   "detail": (garage_detail(f), "Illustration: Rad mit Bremsscheibe")},
        "maler": {"titel": (maler(f), "Illustration: Raum mit halb gestrichener Wand, Leiter und Farbkessel"),
                  "detail": (maler_detail(f), "Illustration: Farbfächer und Pinsel"),
                  "vorher-1": (fassade(f, False), "Illustration: Hausfassade vor dem Anstrich"),
                  "nachher-1": (fassade(f, True), "Illustration: dieselbe Hausfassade frisch gestrichen")},
        "handwerk": {"titel": (handwerk(f), "Illustration: Werkbank mit Werkzeugwand"),
                     "detail": (handwerk_detail(f), "Illustration: Bauplan, Meterstab und Bleistift")},
    }[branche]
    bilder["team"] = (lokal(f, name), f"Illustration: Ladenfront mit dem Schriftzug {name}")
    return bilder
