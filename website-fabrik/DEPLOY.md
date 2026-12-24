# Veröffentlichen mit Cloudflare Pages

Geprüft am 24.12.2026 in der Cloudflare-Dokumentation. Knöpfe können sich leicht ändern. Auf dem iPad am besten in Safari «Desktop-Website anfordern».

## Was der Gratis-Plan kann

| Punkt | Gratis-Plan |
|---|---|
| Builds | 500 pro Monat, 1 gleichzeitig |
| Eigene Domains | 100 pro Projekt |
| Projekte | 100 pro Konto |
| **Projekte pro GitHub-Repo** | **höchstens 5** |
| Dateien | 20'000 pro Website, je höchstens 25 MB |

**Wichtig wegen der 5er-Grenze:** `bd-demos` plus 4 Kunden passen in dieses Repo. Ab dem 5. Kunden gilt Teil C.

GitHub Pages geht nicht: GitHub schliesst es als Gratis-Hosting für geschäftliche Websites aus.

## Vorher einmalig

1. **Repo privat machen**, bevor echte Kundendaten hineinkommen. Es ist jetzt öffentlich, jeder kann alles lesen. GitHub → Repo `business` → **Settings** → **General** → ganz unten **Change visibility** → **Private**. Cloudflare kommt mit privaten Repos zurecht. Achtung: Private Repos haben bei GitHub Actions ein Monatskontingent, das der Trading-Bot mitbenutzt.
2. Konto auf dash.cloudflare.com anlegen, Zwei-Faktor-Anmeldung einschalten.

## A) Projekt «bd-demos» für alle Demos

1. **Workers & Pages** → **Create application**.
2. Ganz unten auf der Seite den Link zu Pages wählen (**Get started** oder **Continue to Pages**) → **Import an existing Git repository**.
3. GitHub verbinden, nur das Repo `business` freigeben, auswählen, weiter.
4. Einstellungen:

   | Feld | Wert |
   |---|---|
   | Project name | `bd-demos` |
   | Production branch | `main` |
   | Framework preset | None |
   | Build command | leer lassen |
   | Build output directory | `website-fabrik/ausgabe/demos` |
   | Root directory | leer lassen |

5. **Save and Deploy**.
6. **Damit der Trading-Bot nichts auslöst:** im Projekt **Settings** → **Build** → **Build watch paths**. Bei *Include* das `*` löschen und `website-fabrik/ausgabe/demos/*` eintragen. *Exclude* bleibt leer.
7. **Settings** → **Build** → **Branch control**: Preview-Branches auf **None**. Sonst baut jeder Claude-Branch mit.
8. Test: `https://bd-demos.pages.dev/salon-rosa/` öffnen. Die nackte Adresse `bd-demos.pages.dev` zeigt absichtlich keine Liste der Betriebe.

Heisst die Adresse anders, weil der Name vergeben war: in `bauen.py` die Zeile `DEMO_ADRESSE` anpassen und `alle` laufen lassen.

Der Bot ändert nur `trading-bot/`, das passt nicht zum Pfad, also kein Build. Ausnahme laut Cloudflare: Ein Push mit 20 oder mehr Commits (oder ohne Dateiänderung) baut immer. Das kostet nur einen Build und schadet nicht.

## B) Pro Kunde ein Projekt (Kunden 1 bis 4)

Gleich wie A, aber:

| Feld | Wert |
|---|---|
| Project name | `bd-<slug>`, z. B. `bd-salon-rosa` |
| Build output directory | `website-fabrik/ausgabe/kunden/<slug>` |
| Build watch paths, Include | `website-fabrik/ausgabe/kunden/<slug>/*` |

Danach die Domain verbinden (unten).

## C) Ab dem 5. Kunden: hochladen statt GitHub

1. Den fertigen Ordner `ausgabe/kunden/<slug>` als ZIP-Datei geben lassen (Claude kann sie erstellen).
2. **Workers & Pages** → **Create application** → **Get started** → **Drag and drop your files**.
3. Projektname `bd-<slug>`, ZIP wählen, **Save and Deploy**.
4. Bei jeder Änderung im Projekt eine neue ZIP hochladen.

Der Trading-Bot spielt hier keine Rolle. Ein hochgeladenes Projekt lässt sich später nicht auf GitHub umstellen und umgekehrt, dafür braucht es ein neues Projekt. Den Upload vom iPad konnte ich nicht testen, probier ihn einmal vor dem 5. Kunden aus. Alternativen: ein zweites Repo oder bei Cloudflare eine höhere Grenze beantragen.

## Domain des Kunden verbinden

**Wem gehört sie?** Immer dem Kunden. Er registriert sie auf seinen Namen, oder du in seinem Namen mit seiner Adresse als Inhaber. Der Kunde zahlt die Domain direkt.

**Zuerst fragen: Läuft schon E-Mail über diese Domain?**

### Weg 1: neue Domain ohne E-Mail (Adresse ohne www, z. B. `salon-rosa.ch`)

1. Cloudflare → **Add a domain** → Domain eingeben → Plan **Free**.
2. Cloudflare zeigt zwei Nameserver.
3. Beim Registrar (Hostpoint, Infomaniak, Swizzonic usw.) einloggen → Domain → **Nameserver** oder **DNS** → «eigene Nameserver» → die zwei eintragen. Ist DNSSEC aktiv, vorher beim Registrar ausschalten.
4. Warten, bis Cloudflare «Active» zeigt. Meist Minuten bis Stunden, selten 1 bis 2 Tage. Für das 7-Tage-Versprechen: die Domain am ersten Tag bestellen.
5. Pages-Projekt → **Custom domains** → **Set up a custom domain** → `salon-rosa.ch`, danach nochmals mit `www.salon-rosa.ch`.

### Weg 2: Domain mit bestehender E-Mail (Adresse mit www)

Nameserver nicht anfassen, sonst kann die E-Mail des Kunden ausfallen.

1. In `kunde.toml` bei `domain_wunsch` die Adresse mit www eintragen (`www.salon-rosa.ch`), neu bauen, mergen.
2. Pages-Projekt → **Custom domains** → `www.salon-rosa.ch` hinzufügen. Dieser Schritt kommt **vor** dem nächsten, sonst gibt es Fehler 522.
3. Beim Registrar im DNS einen Eintrag anlegen: Typ `CNAME`, Name `www`, Ziel `bd-salon-rosa.pages.dev`. Einen alten `www`-Eintrag ersetzen. MX- und TXT-Einträge nie ändern.
4. Beim Registrar eine Weiterleitung von `salon-rosa.ch` auf `https://www.salon-rosa.ch` einrichten.

## Vor dem Go-live

- [ ] `python3 website-fabrik/bauen.py pruefen website-fabrik/ausgabe/kunden/<slug>` zeigt PASS.
- [ ] Impressum und Datenschutz geprüft (Vorlage, keine Rechtsberatung). Der Kunde hat alles schriftlich freigegeben.
- [ ] In Cloudflare **ausgeschaltet**: Web Analytics, Bot Fight Mode, Email Address Obfuscation. Sie bauen Skripte ein oder setzen Cookies, dann stimmt die Datenschutzerklärung nicht mehr.
- [ ] Auf dem eigenen Handy geöffnet, Anrufen, WhatsApp und E-Mail angetippt.
- [ ] Link zur Website im Google-Eintrag des Betriebs eingetragen.

## Quellen

- https://developers.cloudflare.com/pages/platform/limits/
- https://developers.cloudflare.com/pages/configuration/monorepos/
- https://developers.cloudflare.com/pages/configuration/build-watch-paths/
- https://developers.cloudflare.com/pages/configuration/custom-domains/
- https://developers.cloudflare.com/pages/get-started/direct-upload/
- https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits
