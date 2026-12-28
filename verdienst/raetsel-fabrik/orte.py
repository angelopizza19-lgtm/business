"""Schauplätze, Gegenstände und Figuren mit italienischen und deutschen Bezeichnungen."""

# Zone: (it «wo», it Schild, de «wo», de Schild, Boden, Sperr-Objekte, Sitz-Objekte)
ORTE = {
    'scuola': {
        'aula': ('in aula', 'Aula', 'im Klassenzimmer', 'Klassenzimmer', 'holz', ['banco', 'lavagna', 'mappamondo'], ['sedia']),
        'corridoio': ('in corridoio', 'Corridoio', 'im Flur', 'Flur', 'fliesen', ['armadietto', 'pianta'], ['panchina']),
        'mensa': ('in mensa', 'Mensa', 'in der Mensa', 'Mensa', 'punkte', ['tavolo', 'distributore'], ['sedia']),
        'palestra': ('in palestra', 'Palestra', 'in der Turnhalle', 'Turnhalle', 'holz', ['palloni', 'tamburo'], ['materassino']),
        'cortile': ('in cortile', 'Cortile', 'auf dem Pausenhof', 'Pausenhof', 'gras', ['albero', 'fontana', 'cespuglio'], ['panchina', 'altalena']),
        'biblio': ('in biblioteca', 'Biblioteca', 'in der Bibliothek', 'Bibliothek', 'glatt', ['scaffale', 'lampada'], ['cuscino']),
    },
    'pizzeria': {
        'cucina': ('in cucina', 'Cucina', 'in der Küche', 'Küche', 'fliesen', ['forno', 'frigorifero', 'tavolo'], ['sgabello']),
        'sala': ('in sala', 'Sala', 'im Speisesaal', 'Speisesaal', 'holz', ['tavolo', 'acquario', 'pianta'], ['sedia']),
        'terrazza': ('in terrazza', 'Terrazza', 'auf der Terrasse', 'Terrasse', 'stein', ['ombrellone', 'lampione', 'pianta'], ['sedia']),
        'dispensa': ('in dispensa', 'Dispensa', 'in der Vorratskammer', 'Vorrat', 'punkte', ['scaffale', 'botte', 'scatolone'], ['sgabello']),
        'ingresso': ("all'ingresso", 'Ingresso', 'im Eingang', 'Eingang', 'glatt', ['appendiabiti', 'cassa', 'specchio'], ['tappeto']),
        'orto': ("nell'orto", 'Orto', 'im Gemüsegarten', 'Garten', 'gras', ['zucca', 'pozzo', 'cespuglio'], ['panchina']),
    },
    'parco': {
        'prato': ('sul prato', 'Prato', 'auf der Wiese', 'Wiese', 'gras', ['albero', 'cespuglio'], ['coperta']),
        'giochi': ("nell'area giochi", 'Area giochi', 'auf dem Spielplatz', 'Spielplatz', 'sand', ['scivolo', 'palloni'], ['altalena']),
        'laghetto': ('al laghetto', 'Laghetto', 'am Teich', 'Teich', 'wasser', ['barca', 'roccia'], ['tronco']),
        'viale': ('sul viale', 'Viale', 'auf dem Weg', 'Weg', 'stein', ['lampione', 'fontana', 'bidone'], ['panchina']),
        'chiosco': ('al chiosco', 'Chiosco', 'am Kiosk', 'Kiosk', 'fliesen', ['bancone', 'frigorifero', 'bidone'], ['sgabello']),
        'bosco': ('nel boschetto', 'Boschetto', 'im Wäldchen', 'Wäldchen', 'punkte', ['abete', 'roccia'], ['tronco']),
    },
    'spiaggia': {
        'riva': ('a riva', 'Riva', 'am Ufer', 'Ufer', 'wasser', ['barca', 'roccia'], ['asciugamano']),
        'ombrelloni': ('sotto gli ombrelloni', 'Ombrelloni', 'bei den Sonnenschirmen', 'Schirme', 'sand', ['ombrellone', 'zaino'], ['sdraio']),
        'bar': ('al bar', 'Bar', 'an der Bar', 'Bar', 'fliesen', ['bancone', 'frigorifero', 'pianta'], ['sgabello']),
        'pineta': ('in pineta', 'Pineta', 'im Pinienwald', 'Pinienwald', 'gras', ['albero', 'cespuglio', 'bicicletta'], ['amaca']),
        'spiaggetta': ('sulla spiaggetta', 'Spiaggetta', 'in der kleinen Bucht', 'Bucht', 'punkte', ['castello di sabbia', 'palma'], ['asciugamano']),
        'molo': ('sul molo', 'Molo', 'auf dem Steg', 'Steg', 'holz', ['ancora', 'botte', 'lampione'], ['panchina']),
    },
    'museo': {
        'dino': ('nella sala dei dinosauri', 'Dinosauri', 'im Dinosauriersaal', 'Dinosaurier', 'stein', ['scheletro', 'vetrina'], ['panchina']),
        'egizi': ('nella sala degli Egizi', 'Egizi', 'im Ägyptensaal', 'Ägypten', 'sand', ['sarcofago', 'vaso'], ['tappeto']),
        'cavalieri': ('nella sala dei cavalieri', 'Cavalieri', 'im Rittersaal', 'Ritter', 'fliesen', ['armatura', 'baule'], ['tappeto']),
        'quadri': ('nella sala dei quadri', 'Quadri', 'im Gemäldesaal', 'Gemälde', 'holz', ['cavalletto', 'statua'], ['poltrona']),
        'atrio': ("nell'atrio", 'Atrio', 'in der Eingangshalle', 'Eingang', 'glatt', ['pianta', 'appendiabiti', 'cassa'], ['panchina']),
        'negozio': ('nel negozio', 'Negozio', 'im Museumsladen', 'Laden', 'punkte', ['scaffale', 'vetrina', 'mappamondo'], ['sgabello']),
    },
    'castello': {
        'trono': ('nella sala del trono', 'Sala del trono', 'im Thronsaal', 'Thronsaal', 'fliesen', ['armatura', 'statua'], ['poltrona', 'tappeto']),
        'cucina': ('in cucina', 'Cucina', 'in der Schlossküche', 'Küche', 'stein', ['camino', 'tavolo', 'botte'], ['sgabello']),
        'torre': ('nella torre', 'Torre', 'im Turm', 'Turm', 'punkte', ['telescopio', 'baule'], ['cuscino']),
        'cortile': ('in cortile', 'Cortile', 'im Burghof', 'Burghof', 'gras', ['pozzo', 'albero'], ['fieno']),
        'armeria': ("nell'armeria", 'Armeria', 'in der Waffenkammer', 'Waffenkammer', 'holz', ['armatura', 'cannone'], ['panchina']),
        'cantina': ('in cantina', 'Cantina', 'im Keller', 'Keller', 'glatt', ['botte', 'scatolone', 'baule'], ['sgabello']),
    },
    'nave': {
        'ponte': ('sul ponte', 'Ponte', 'auf dem Deck', 'Deck', 'holz', ['cannone', 'botte'], ['tappeto']),
        'cabina': ('nella cabina del capitano', 'Cabina', 'in der Kapitänskajüte', 'Kajüte', 'punkte', ['mappamondo', 'tavolo', 'baule'], ['poltrona']),
        'stiva': ('nella stiva', 'Stiva', 'im Laderaum', 'Laderaum', 'stein', ['botte', 'scatolone', 'baule'], ['amaca']),
        'cambusa': ('in cambusa', 'Cambusa', 'in der Kombüse', 'Kombüse', 'fliesen', ['forno', 'mele', 'tavolo'], ['sgabello']),
        'prua': ('a prua', 'Prua', 'am Bug', 'Bug', 'wasser', ['ancora', 'telescopio'], ['panchina']),
        'poppa': ('a poppa', 'Poppa', 'am Heck', 'Heck', 'glatt', ['timone', 'lampione'], ['sgabello']),
    },
    'stazione': {
        'binario': ('sul binario', 'Binario', 'auf dem Bahnsteig', 'Bahnsteig', 'stein', ['valigia', 'lampione', 'bidone'], ['panchina']),
        'attesa': ("in sala d'attesa", "Sala d'attesa", 'im Wartesaal', 'Wartesaal', 'holz', ['distributore', 'pianta', 'orologio'], ['sedia']),
        'biglietti': ('in biglietteria', 'Biglietteria', 'am Schalter', 'Schalter', 'fliesen', ['computer', 'cassa', 'bancone'], ['sgabello']),
        'bar': ('al bar', 'Bar', 'im Café', 'Café', 'punkte', ['tavolo', 'frigorifero', 'bancone'], ['sedia']),
        'edicola': ('in edicola', 'Edicola', 'am Zeitungsstand', 'Zeitungen', 'glatt', ['scaffale', 'cassa'], ['sgabello']),
        'deposito': ('al deposito bagagli', 'Deposito', 'im Gepäckraum', 'Gepäck', 'metall', ['armadietto', 'valigia', 'zaino'], ['panchina']),
    },
    'supermercato': {
        'frutta': ('al reparto frutta', 'Frutta', 'in der Obstabteilung', 'Obst', 'gras', ['mele', 'zucca'], ['sgabello']),
        'surgelati': ('ai surgelati', 'Surgelati', 'bei der Tiefkühlware', 'Tiefkühlware', 'fliesen', ['frigorifero', 'carrello'], ['tappeto']),
        'pane': ('in panetteria', 'Panetteria', 'in der Bäckerei', 'Bäckerei', 'holz', ['forno', 'bancone'], ['sgabello']),
        'casse': ('alle casse', 'Casse', 'an der Kasse', 'Kasse', 'glatt', ['cassa', 'carrello', 'distributore'], ['sedia']),
        'magazzino': ('in magazzino', 'Magazzino', 'im Lager', 'Lager', 'stein', ['scatolone', 'scaffale'], ['sgabello']),
        'giocattoli': ('al reparto giocattoli', 'Giocattoli', 'in der Spielwarenabteilung', 'Spielwaren', 'punkte', ['orso', 'palloni', 'robot'], ['cuscino', 'tappeto']),
    },
    'fattoria': {
        'stalla': ('nella stalla', 'Stalla', 'im Stall', 'Stall', 'holz', ['mucca', 'botte'], ['fieno']),
        'fienile': ('nel fienile', 'Fienile', 'in der Scheune', 'Scheune', 'punkte', ['trattore', 'scatolone'], ['fieno']),
        'orto': ("nell'orto", 'Orto', 'im Gemüsegarten', 'Garten', 'gras', ['zucca', 'spaventapasseri'], ['tronco']),
        'pollaio': ('nel pollaio', 'Pollaio', 'im Hühnerhof', 'Hühnerhof', 'sand', ['gallina', 'cespuglio'], ['fieno']),
        'aia': ("sull'aia", 'Aia', 'auf dem Hofplatz', 'Hofplatz', 'stein', ['pozzo', 'albero', 'bicicletta'], ['panchina']),
        'cucina': ('in cucina', 'Cucina', 'in der Küche', 'Küche', 'fliesen', ['tavolo', 'camino', 'mele'], ['sedia']),
    },
    'casa': {
        'salotto': ('in salotto', 'Salotto', 'im Wohnzimmer', 'Wohnzimmer', 'holz', ['televisore', 'scaffale', 'orologio'], ['poltrona', 'tappeto']),
        'cucina': ('in cucina', 'Cucina', 'in der Küche', 'Küche', 'fliesen', ['frigorifero', 'tavolo', 'forno'], ['sedia']),
        'giardino': ('in giardino', 'Giardino', 'im Garten', 'Garten', 'gras', ['albero', 'cespuglio'], ['sdraio', 'altalena']),
        'camera': ('in cameretta', 'Cameretta', 'im Kinderzimmer', 'Kinderzimmer', 'punkte', ['orso', 'armadio', 'robot'], ['letto']),
        'soffitta': ('in soffitta', 'Soffitta', 'auf dem Dachboden', 'Dachboden', 'glatt', ['baule', 'scatolone', 'specchio'], ['cuscino']),
        'garage': ('in garage', 'Garage', 'in der Garage', 'Garage', 'stein', ['bicicletta', 'scaffale'], ['sgabello']),
    },
    'campeggio': {
        'rifugio': ('nel rifugio', 'Rifugio', 'in der Berghütte', 'Berghütte', 'holz', ['camino', 'tavolo'], ['sedia', 'letto']),
        'bosco': ('nel bosco', 'Bosco', 'im Wald', 'Wald', 'punkte', ['abete', 'roccia'], ['tronco']),
        'tende': ("nell'area tende", 'Tende', 'auf dem Zeltplatz', 'Zeltplatz', 'gras', ['tenda', 'zaino'], ['sacco']),
        'fuoco': ('intorno al fuoco', 'Fuoco', 'an der Feuerstelle', 'Feuerstelle', 'sand', ['falo', 'zaino'], ['tronco']),
        'ruscello': ('al ruscello', 'Ruscello', 'am Bach', 'Bach', 'wasser', ['roccia', 'barca'], ['tronco']),
        'docce': ('alle docce', 'Docce', 'bei den Duschen', 'Duschen', 'fliesen', ['specchio', 'armadietto'], ['sgabello']),
    },
    'teatro': {
        'palco': ('sul palco', 'Palco', 'auf der Bühne', 'Bühne', 'holz', ['pianoforte', 'albero'], ['poltrona']),
        'platea': ('in platea', 'Platea', 'im Zuschauerraum', 'Zuschauer', 'punkte', ['lampada', 'pianta'], ['poltrona']),
        'camerini': ('nei camerini', 'Camerini', 'in der Garderobe', 'Garderobe', 'glatt', ['specchio', 'appendiabiti'], ['sedia']),
        'foyer': ('nel foyer', 'Foyer', 'im Foyer', 'Foyer', 'fliesen', ['statua', 'cassa', 'pianta'], ['panchina']),
        'quinte': ('dietro le quinte', 'Quinte', 'hinter den Kulissen', 'Kulissen', 'stein', ['baule', 'tamburo', 'scatolone'], ['sgabello']),
        'sartoria': ('in sartoria', 'Sartoria', 'in der Schneiderei', 'Schneiderei', 'metall', ['manichino', 'armadio'], ['sgabello']),
    },
    'spazio': {
        'lab': ('in laboratorio', 'Laboratorio', 'im Labor', 'Labor', 'fliesen', ['microscopio', 'robot'], ['sgabello']),
        'comandi': ('in sala comandi', 'Sala comandi', 'in der Kommandozentrale', 'Zentrale', 'metall', ['computer', 'telescopio'], ['poltrona']),
        'serra': ('nella serra', 'Serra', 'im Gewächshaus', 'Gewächshaus', 'gras', ['pianta', 'zucca'], ['panchina']),
        'cuccette': ('nel dormitorio', 'Dormitorio', 'im Schlafraum', 'Schlafraum', 'punkte', ['armadietto', 'lampada'], ['letto']),
        'mensa': ('in mensa', 'Mensa', 'in der Kantine', 'Kantine', 'glatt', ['tavolo', 'distributore'], ['sedia']),
        'hangar': ("nell'hangar", 'Hangar', 'im Hangar', 'Hangar', 'stein', ['razzo', 'scatolone'], ['cuscino']),
    },
    'carnevale': {
        'piazza': ('in piazza', 'Piazza', 'auf dem Marktplatz', 'Marktplatz', 'stein', ['fontana', 'lampione', 'palloncini'], ['panchina']),
        'palco': ('sul palco', 'Palco', 'auf der Bühne', 'Bühne', 'holz', ['tamburo', 'pianoforte'], ['sgabello']),
        'maschere': ('nella bottega delle maschere', 'Maschere', 'im Maskenladen', 'Maskenladen', 'punkte', ['manichino', 'vetrina', 'specchio'], ['sgabello']),
        'caffe': ('al caffè', 'Caffè', 'im Café', 'Café', 'fliesen', ['tavolo', 'bancone'], ['sedia']),
        'portico': ('sotto il portico', 'Portico', 'unter den Arkaden', 'Arkaden', 'glatt', ['statua', 'bidone', 'bicicletta'], ['panchina']),
        'carri': ('al deposito dei carri', 'Carri', 'in der Wagenhalle', 'Wagenhalle', 'metall', ['trattore', 'scatolone', 'palloncini'], ['fieno']),
    },
    'lunapark': {
        'ingresso': ("all'ingresso", 'Ingresso', 'am Eingang', 'Eingang', 'stein', ['cassa', 'palloncini', 'lampione'], ['panchina']),
        'stregata': ('nella casa stregata', 'Casa stregata', 'in der Geisterbahn', 'Geisterbahn', 'metall', ['zucca', 'baule', 'specchio'], ['poltrona']),
        'dolci': ('al chiosco dei dolci', 'Dolci', 'am Zuckerstand', 'Zuckerstand', 'fliesen', ['bancone', 'frigorifero', 'mele'], ['sgabello']),
        'premi': ('al banco dei premi', 'Premi', 'an der Losbude', 'Losbude', 'punkte', ['orso', 'acquario', 'palloni'], ['tappeto']),
        'pista': ('in pista', 'Pista', 'auf der Autoscooterbahn', 'Autoscooter', 'glatt', ['bidone', 'tamburo'], ['autoscontro']),
        'prato': ('sul prato', 'Prato', 'auf der Wiese', 'Wiese', 'gras', ['albero', 'cespuglio', 'fontana'], ['coperta']),
    },
}

# Gegenstand: (it unbestimmt, de Nominativ, de Dativ)
OBJ = {
    'tavolo': ('un tavolo', 'ein Tisch', 'einem Tisch'), 'banco': ('un banco', 'ein Schulpult', 'einem Schulpult'),
    'lavagna': ('una lavagna', 'eine Tafel', 'einer Tafel'), 'mappamondo': ('un mappamondo', 'ein Globus', 'einem Globus'),
    'armadietto': ('un armadietto', 'ein Spind', 'einem Spind'), 'pianta': ('una pianta', 'eine Topfpflanze', 'einer Topfpflanze'),
    'distributore': ('un distributore', 'ein Automat', 'einem Automaten'), 'palloni': ('una cesta di palloni', 'ein Ballkorb', 'einem Ballkorb'),
    'albero': ('un albero', 'ein Baum', 'einem Baum'), 'abete': ('un abete', 'eine Tanne', 'einer Tanne'),
    'fontana': ('una fontana', 'ein Brunnen', 'einem Brunnen'), 'scaffale': ('uno scaffale', 'ein Regal', 'einem Regal'),
    'lampada': ('una lampada', 'eine Lampe', 'einer Lampe'), 'forno': ('un forno', 'ein Backofen', 'einem Backofen'),
    'frigorifero': ('un frigorifero', 'ein Kühlschrank', 'einem Kühlschrank'), 'lampione': ('un lampione', 'eine Laterne', 'einer Laterne'),
    'botte': ('una botte', 'ein Holzfass', 'einem Holzfass'), 'scatolone': ('uno scatolone', 'ein Karton', 'einem Karton'),
    'appendiabiti': ('un appendiabiti', 'ein Kleiderständer', 'einem Kleiderständer'), 'acquario': ('un acquario', 'ein Aquarium', 'einem Aquarium'),
    'bancone': ('un bancone', 'eine Theke', 'einer Theke'), 'cassa': ('un registratore di cassa', 'eine Kasse', 'einer Kasse'),
    'cespuglio': ('un cespuglio', 'ein Busch', 'einem Busch'), 'scivolo': ('uno scivolo', 'eine Rutsche', 'einer Rutsche'),
    'roccia': ('una roccia', 'ein Felsen', 'einem Felsen'), 'bidone': ('un bidone', 'ein Abfalleimer', 'einem Abfalleimer'),
    'barca': ('una barca', 'ein Boot', 'einem Boot'), 'ombrellone': ('un ombrellone', 'ein Sonnenschirm', 'einem Sonnenschirm'),
    'palma': ('una palma', 'eine Palme', 'einer Palme'), 'castello di sabbia': ('un castello di sabbia', 'eine Sandburg', 'einer Sandburg'),
    'scheletro': ('uno scheletro di dinosauro', 'ein Dino-Skelett', 'einem Dino-Skelett'), 'vetrina': ('una vetrina', 'eine Vitrine', 'einer Vitrine'),
    'sarcofago': ('un sarcofago', 'ein Sarkophag', 'einem Sarkophag'), 'vaso': ('un vaso antico', 'eine Vase', 'einer Vase'),
    'armatura': ("un'armatura", 'eine Ritterrüstung', 'einer Ritterrüstung'), 'cavalletto': ('un quadro', 'ein Gemälde', 'einem Gemälde'),
    'statua': ('una statua', 'eine Statue', 'einer Statue'), 'camino': ('un camino', 'ein Kamin', 'einem Kamin'),
    'telescopio': ('un telescopio', 'ein Fernrohr', 'einem Fernrohr'), 'baule': ('un baule', 'eine Truhe', 'einer Truhe'),
    'pozzo': ('un pozzo', 'ein Ziehbrunnen', 'einem Ziehbrunnen'), 'cannone': ('un cannone', 'eine Kanone', 'einer Kanone'),
    'ancora': ("un'ancora", 'ein Anker', 'einem Anker'), 'timone': ('un timone', 'ein Steuerrad', 'einem Steuerrad'),
    'valigia': ('una valigia', 'ein Koffer', 'einem Koffer'), 'computer': ('un computer', 'ein Computer', 'einem Computer'),
    'carrello': ('un carrello', 'ein Einkaufswagen', 'einem Einkaufswagen'), 'mele': ('una cassetta di mele', 'eine Apfelkiste', 'einer Apfelkiste'),
    'orso': ('un orso di peluche', 'ein Teddybär', 'einem Teddybären'), 'mucca': ('una mucca', 'eine Kuh', 'einer Kuh'),
    'trattore': ('un trattore', 'ein Traktor', 'einem Traktor'), 'zucca': ('una zucca', 'ein Kürbis', 'einem Kürbis'),
    'spaventapasseri': ('uno spaventapasseri', 'eine Vogelscheuche', 'einer Vogelscheuche'), 'gallina': ('una gallina', 'ein Huhn', 'einem Huhn'),
    'televisore': ('un televisore', 'ein Fernseher', 'einem Fernseher'), 'armadio': ('un armadio', 'ein Schrank', 'einem Schrank'),
    'bicicletta': ('una bicicletta', 'ein Fahrrad', 'einem Fahrrad'), 'tenda': ('una tenda', 'ein Zelt', 'einem Zelt'),
    'zaino': ('uno zaino', 'ein Rucksack', 'einem Rucksack'), 'falo': ('un falò', 'ein Lagerfeuer', 'einem Lagerfeuer'),
    'pianoforte': ('un pianoforte', 'ein Klavier', 'einem Klavier'), 'specchio': ('uno specchio', 'ein Spiegel', 'einem Spiegel'),
    'manichino': ('un manichino', 'eine Schneiderpuppe', 'einer Schneiderpuppe'), 'microscopio': ('un microscopio', 'ein Mikroskop', 'einem Mikroskop'),
    'robot': ('un robot', 'ein Roboter', 'einem Roboter'), 'razzo': ('un razzo', 'eine Rakete', 'einer Rakete'),
    'tamburo': ('un tamburo', 'eine Trommel', 'einer Trommel'), 'palloncini': ('un mazzo di palloncini', 'ein Bündel Luftballons', 'einem Bündel Luftballons'),
    'orologio': ('un orologio a pendolo', 'eine Standuhr', 'einer Standuhr'),
}

# Sitz-/Stehplatz: (it Name, it männlich, it weiblich, de Name, de Satzteil)
SITZPLATZ = {
    'sedia': ('sedia', 'seduto su una sedia', 'seduta su una sedia', 'Stuhl', 'auf einem Stuhl'),
    'panchina': ('panchina', 'seduto su una panchina', 'seduta su una panchina', 'Bank', 'auf einer Bank'),
    'tappeto': ('tappeto', 'su un tappeto', 'su un tappeto', 'Teppich', 'auf einem Teppich'),
    'sgabello': ('sgabello', 'seduto su uno sgabello', 'seduta su uno sgabello', 'Hocker', 'auf einem Hocker'),
    'cuscino': ('cuscino', 'seduto su un cuscino', 'seduta su un cuscino', 'Kissen', 'auf einem Kissen'),
    'materassino': ('materassino', 'su un materassino', 'su un materassino', 'Turnmatte', 'auf einer Turnmatte'),
    'coperta': ('coperta da picnic', 'seduto su una coperta da picnic', 'seduta su una coperta da picnic', 'Picknickdecke', 'auf einer Picknickdecke'),
    'altalena': ('altalena', "su un'altalena", "su un'altalena", 'Schaukel', 'auf einer Schaukel'),
    'tronco': ('tronco', 'seduto su un tronco', 'seduta su un tronco', 'Baumstamm', 'auf einem Baumstamm'),
    'asciugamano': ('asciugamano', 'sdraiato su un asciugamano', 'sdraiata su un asciugamano', 'Badetuch', 'auf einem Badetuch'),
    'sdraio': ('sedia a sdraio', 'su una sedia a sdraio', 'su una sedia a sdraio', 'Liegestuhl', 'auf einem Liegestuhl'),
    'poltrona': ('poltrona', 'seduto su una poltrona', 'seduta su una poltrona', 'Sessel', 'auf einem Sessel'),
    'letto': ('letto', 'seduto su un letto', 'seduta su un letto', 'Bett', 'auf einem Bett'),
    'amaca': ('amaca', "su un'amaca", "su un'amaca", 'Hängematte', 'in einer Hängematte'),
    'fieno': ('balla di fieno', 'seduto su una balla di fieno', 'seduta su una balla di fieno', 'Strohballen', 'auf einem Strohballen'),
    'sacco': ('sacco a pelo', 'in un sacco a pelo', 'in un sacco a pelo', 'Schlafsack', 'in einem Schlafsack'),
    'autoscontro': ('autoscontro', 'su un autoscontro', 'su un autoscontro', 'Autoscooter', 'in einem Autoscooter'),
}

# Figur: (it Name, de Name, Geschlecht, it Steckbrief, de Steckbrief)
CAST = {
    'A': ('Ada', 'Ada', 'f', 'inventrice, aggiusta tutto (dopo averlo rotto)', 'Erfinderin, repariert alles (nachdem sie es zerlegt hat)'),
    'B': ('Bruno', 'Bruno', 'm', 'cuoco, assaggia sempre due volte', 'Koch, probiert immer zweimal'),
    'C': ('Carla', 'Carla', 'f', 'fotografa, non le sfugge nulla', 'Fotografin, sieht einfach alles'),
    'D': ('Dario', 'Dario', 'm', 'skater, arriva sempre di corsa', 'Skater, hat es immer eilig'),
    'E': ('Elsa', 'Elsa', 'f', 'nonna sprint, sa tutti i segreti', 'flotte Oma, kennt alle Geheimnisse'),
    'F': ('Fabio', 'Fabio', 'm', 'musicista, canticchia ovunque', 'Musiker, summt überall'),
    'G': ('Gaia', 'Greta', 'f', 'esploratrice, trova strade e guai', 'Entdeckerin, findet Wege und Ärger'),
    'I': ('Irma', 'Irma', 'f', 'cantante lirica, voce da spaccavetri', 'Opernsängerin, ihre Stimme sprengt Gläser'),
    'L': ('Luca', 'Luca', 'm', 'calciatore, palleggia anche nel sonno', 'Torjäger, dribbelt sogar im Schlaf'),
    'M': ('Marta', 'Marta', 'f', 'veterinaria, parla con i gatti', 'Tierärztin, spricht mit Katzen'),
    'N': ('Nino', 'Nino', 'm', 'golosone, ha sempre fame', 'Schleckmaul, hat immer Hunger'),
    'O': ('Olga', 'Olga', 'f', 'ballerina, cammina in punta di piedi', 'Tänzerin, geht auf Zehenspitzen'),
    'P': ('Pietro', 'Peter', 'm', 'nonno, racconta storie lunghissime', 'Opa, erzählt endlose Geschichten'),
    'R': ('Rosa', 'Rosa', 'f', 'giardiniera, dà un nome a ogni fiore', 'Gärtnerin, gibt jeder Blume einen Namen'),
    'S': ('Sandro', 'Sandro', 'm', 'mago, fa sparire le cose (e poi le cerca)', 'Zauberer, lässt Dinge verschwinden (und sucht sie dann)'),
    'T': ('Tina', 'Tina', 'f', 'la più piccola, la più furba', 'die Kleinste und die Schlauste'),
    'U': ('Ugo', 'Urs', 'm', 'distratto, perde perfino le tasche', 'zerstreut, verliert sogar seine Taschen'),
    'V': ('Viola', 'Viola', 'f', 'pittrice, ha colore anche sul naso', 'Malerin, hat Farbe auf der Nase'),
    'Z': ('Zeno', 'Zeno', 'm', 'scienziato, ama le esplosioni (piccole)', 'Forscher, liebt Explosionen (kleine)'),
}


def pruefe():
    import kunst
    for ort, zonen in ORTE.items():
        for z, d in zonen.items():
            for o in d[5]:
                assert o in kunst.SPERR and o in OBJ, (ort, z, o)
            for o in d[6]:
                assert o in kunst.SITZ and o in SITZPLATZ, (ort, z, o)
    assert set(CAST) == set(kunst.KOEPFE)
    fehlt = set(kunst.SPERR) - {o for zs in ORTE.values() for d in zs.values() for o in d[5]}
    return fehlt


if __name__ == '__main__':
    print('unbenutzt:', pruefe())
