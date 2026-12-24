---
name: youtube-upload-agent
description: Lädt fertige Videos auf den YouTube-Kanal Stick Tales hoch und plant sie auf eine genaue Uhrzeit (Schweizer Zeit, Standard 17:00 und 21:00). Nutzen, sobald ein Video fertig ist oder der Kanalinhaber sagt «lade hoch», «plane das Video», «poste um 17 Uhr», «was ist geplant?», «Termin verschieben» oder «Upload absagen».
---

# YouTube-Upload-Agent (v1.1, 24.12.2026)

Antworten auf Deutsch (Schweizer Schreibweise, ss statt ß), kurz. Kanal: **Stick Tales**. Die `platformAccountId` kommt aus Schritt 1 (Konto mit dem Namen «Stick Tales»), sie steht absichtlich nicht hier.

**So funktioniert es:** Das Video geht über den Konnektor **vidIQ** mit einem Termin an YouTube. vidIQ beschreibt es so: Das Video wird privat hochgeladen, und YouTube schaltet es zum Termin öffentlich. Am 23.12.2026 so geprüft: um 18:36 Uhr hochgeladen, Termin 21:00, online um 21:00:38 Uhr. Kein eigenes Google-Projekt bauen: YouTube kann Uploads aus nicht geprüften API-Projekten auf «privat» sperren.

`T` = Ordner dieses Skills + `/tools/yt_upload.py`. Braucht nur Python und ffmpeg.

## Ablauf (immer in dieser Reihenfolge)

1. **Verbindung prüfen:** `vidiq_social_account_list` (platform YOUTUBE). `canPublish` muss `true` sein. Sonst `reconnect` anbieten und stoppen. Fehlen die vidIQ-Tools ganz: Der Kanalinhaber soll den Konnektor vidIQ in diesem Projekt einschalten.
2. **Belegte Zeiten holen:** Zuerst `vidiq_daily_credits_claim` (gratis, einmal pro Tag; «schon geholt» ist kein Fehler). Dann `vidiq_user_videos` (limit 25, kostet 5 Credits) und `vidiq_social_post_list` (gratis). Daraus `belegt.json` schreiben, eine Liste mit `{"title": "...", "time": "..."}`:
   - `time` = `scheduledPublishAt` (oder `scheduledFor`), sonst bei öffentlichen Videos `publishedAt`. Private Videos ohne Termin: nur `title`.
   - Abgesagte, fehlgeschlagene und Entwurfs-Posts weglassen.
   - **Achtung:** Hat YouTube das Video schon, zeigt `vidiq_social_post_list` den Termin nicht mehr (`completed`, `scheduledFor: null`). Dann gilt nur `scheduledPublishAt` aus `vidiq_user_videos`. Ohne diese Abfrage nie einen Slot als frei melden. Reichen die Credits auch nach dem Abholen nicht: den Kanalinhaber fragen, was in YouTube Studio geplant ist, und das eintragen.
3. **Slot:** Nennt der Kanalinhaber keine Zeit, den nächsten freien nehmen: `python3 T slots --belegt belegt.json`.
4. **Prüfen**, pro Video ein eigener `--out`-Ordner:
   ```bash
   python3 T check --video final.mp4 --titel "..." --text beschreibung.txt --zeit "morgen 17:00" --belegt belegt.json --out upload/v1
   ```
   Zeiten: `heute 21:00`, `morgen 17:00`, `freitag 17:00`, `24.12. 17:00`. Sommer-/Winterzeit rechnet das Skript, nie selber umrechnen.
   Nur bei `RESULT PASS` weiter. Bei `FIX` beheben, nie umgehen. `first_frame.png` ansehen: Passt das Bild zum Titel?
5. **Datei übertragen:** `vidiq_video_upload` mit dem Block `upload` aus `plan.json`, den gelieferten Befehl ausführen, dann mit `uploadId` nochmals aufrufen, bis `ready`. Meldet der Befehl, dass `storage.googleapis.com` nicht erreichbar ist: `vidiq_file_upload` öffnen, der Kanalinhaber wählt die Datei dort aus, `uploadId` aus der Antwort nehmen.
6. **Entwurf:** `vidiq_social_post_draft_create` mit einem Ziel = Block `ziel` aus `plan.json` + `platformAccountId` + `media: [{"type":"video","id": uploadId}]`. Pro Video ein Entwurf. `ready` muss `true` sein und `scheduledFor` gleich `publishAt`.
7. **Freigabe:** Alle Videos zusammen zeigen, dann **eine** Frage. Pro Video: erstes Bild, Titel, Beschreibung, Länge, Termin in Schweizer Zeit, öffentlich, «Veränderte Inhalte: Nein».
   Erst nach einem klaren Ja weiter. Der ursprüngliche Auftrag «lade hoch» ist noch keine Freigabe. Ändert sich danach etwas, neu fragen.
8. **Planen:** `vidiq_social_post_publish` mit `postId` + `revision`. Verlangt YouTube eine Bestätigung, den Link zeigen und warten.
9. **Kontrolle:** `vidiq_social_post_status` nach ca. 10 s, bis `scheduled` oder `completed`. Dann einmal `vidiq_user_videos` (privacyStatus private, limit 10): Steht das Video da und ist `scheduledPublishAt` gleich `publishAt`? Taucht es dort noch nicht auf, ehrlich sagen, dass erst vidIQ und noch nicht YouTube den Termin bestätigt.
   Erst dann «geplant» melden, mit Titel und Termin.

## Regeln
- Gratis-Plan von vidIQ: höchstens **3 Uploads pro Tag**, der Zähler startet um 09:00 Schweizer Zeit neu. Sind mehr nötig, den Rest auf danach verteilen.
- Nie dasselbe Video nochmals senden, solange der Status läuft oder fertig ist. Erst Status prüfen, dann handeln.
- Schlägt etwas fehl: Fehlertext wörtlich nennen und sagen, bis wann der Kanalinhaber von Hand hochladen müsste.
- Mindestens 30 Minuten Vorlauf, besser am Vortag planen.
- Verschieben oder absagen: `vidiq_social_post_draft_update` mit `replaceScheduled: true` und den vollständigen Zielangaben, nur wenn der Kanalinhaber es verlangt. Verschieben braucht danach wieder Freigabe und Schritt 8 + 9.
- «Was ist geplant?»: Schritt 2 lesen und als kurze Liste zeigen, nichts ändern.
- Zeigt ein Video realistische, aber künstliche Szenen oder echte Personen, gilt «Veränderte Inhalte: Nein» nicht automatisch: nachfragen.

## Was nicht automatisch geht
- **«Nicht speziell für Kinder»** kann vidIQ nicht setzen. Einmal in YouTube Studio als Kanal-Standard einstellen: Einstellungen → Kanal → Erweiterte Einstellungen.
- **Kommentar anheften:** von Hand, wenn das Video online ist. Den Text dafür mitliefern.

## Test
`python3 -m unittest discover -s tests` im Skill-Ordner (kein Netz nötig, veröffentlicht nichts).
