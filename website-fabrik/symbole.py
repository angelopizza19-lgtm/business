"""Linien-Icons (24x24) und die Zuordnung Leistung -> Icon."""

ICONS = {
    "schere": '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.6 7.6 20 17M8.6 16.4 20 7"/>',
    "schluessel": '<path d="M14.5 6.5a4.5 4.5 0 0 1 5.8-2.2L17.5 7l.5 2.5 2.5.5 2-2.2A4.5 4.5 0 0 1 16 13L8 21a2.1 2.1 0 0 1-3-3l8-8a4.5 4.5 0 0 1 1.5-3.5Z" transform="translate(-1 -.5)"/>',
    "oel": '<path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11Z"/><path d="M9.5 14.5A2.5 2.5 0 0 0 12 17"/>',
    "check": '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.8h6V4M8.8 13l2.2 2.2 4.3-4.7"/>',
    "rad": '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/><path d="M12 7v4M16.8 10.5l-3.8 1.2M15 16l-2.4-3.2M9 16l2.4-3.2M7.2 10.5l3.8 1.2"/>',
    "bremse": '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M15.5 4.8 14 8.2a4.5 4.5 0 0 1 2 2.2l3.7-.8"/><path d="M7 12h.01M9 16h.01M9 8h.01M14 16.5h.01"/>',
    "klima": '<path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8M9.5 4 12 6.5 14.5 4M9.5 20l2.5-2.5 2.5 2.5"/>',
    "rolle": '<rect x="3" y="3.5" width="15" height="6" rx="1.5"/><path d="M18 6.5h3v5.5h-9v3"/><rect x="10.5" y="15" width="3" height="6.5" rx="1"/>',
    "pinsel": '<path d="M8 12V5.5C8 3.8 9.5 2.5 12 2.5s4 1.3 4 3V12"/><path d="M6 12h12v3a2 2 0 0 1-2 2h-2v3a2 2 0 0 1-4 0v-3H8a2 2 0 0 1-2-2Z"/>',
    "haus": '<path d="M3 11.5 12 4l9 7.5M5.5 9.8V20h13V9.8M10 20v-5.5h4V20"/>',
    "laden": '<rect x="4" y="3" width="7" height="18" rx="1"/><rect x="13" y="3" width="7" height="18" rx="1"/><path d="M6 7h3M6 10.5h3M6 14h3M6 17.5h3M15 7h3M15 10.5h3M15 14h3M15 17.5h3"/>',
    "farben": '<rect x="4" y="3" width="6" height="18" rx="1.5"/><path d="m10 8 4.2-4.2a1.5 1.5 0 0 1 2.1 0L18.5 6a1.5 1.5 0 0 1 0 2.1L10 16.6"/><path d="M13.5 13H19a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 19 21H7"/><path d="M7 17.5h.01"/>',
    "hammer": '<path d="M13.5 8.5 4.6 17.4a1.9 1.9 0 0 0 2.7 2.7l8.9-8.9"/><path d="m10.5 5.5 3-3 7.5 7.5-3 3-2-2-2.5-2.5Z"/>',
    "telefon": '<path d="M5 3.5h3.5l1.8 4.6-2.2 1.6a12 12 0 0 0 6.2 6.2l1.6-2.2 4.6 1.8V19a2 2 0 0 1-2.2 2A17 17 0 0 1 3 5.7a2 2 0 0 1 2-2.2Z"/>',
    "chat": '<path d="M4 20.5 5.3 16A8.5 8.5 0 1 1 8.5 19Z"/><path d="M9 11h6M9 14h4"/>',
    "mail": '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
    "ort": '<path d="M12 21.5s7-6.7 7-12a7 7 0 0 0-14 0c0 5.3 7 12 7 12Z"/><circle cx="12" cy="9.5" r="2.5"/>',
    "uhr": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
}
STICHWORTE = (
    ("bremse", "bremse"), ("reifen", "rad"), ("radwechsel", "rad"), ("pneu", "rad"), ("öl", "oel"), ("klein", "oel"), ("klima", "klima"),
    ("mfk", "check"), ("prüf", "check"), ("diagnose", "check"), ("fassade", "haus"), ("umbau", "haus"), ("fensterl", "laden"), ("storen", "laden"),
    ("beratung", "farben"), ("tapet", "rolle"), ("streich", "rolle"), ("zimmer", "rolle"), ("lack", "pinsel"), ("tür", "pinsel"),
    ("schneiden", "schere"), ("schnitt", "schere"),
)
STERN = '<svg viewBox="0 0 24 24" aria-hidden="true"{k}><path d="m12 2.5 2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9Z"/></svg>'


def icon(name):
    return f'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">{ICONS.get(name, ICONS["check"])}</svg>'


def icon_fuer(leistung, standard):
    text = leistung.lower()
    return next((i for wort, i in STICHWORTE if wort in text), standard)
