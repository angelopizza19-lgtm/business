"""Schreibt je Video upload.md (Titel, Beschreibung mit Kapiteln und Quellen, Einstellungen) aus tl.json."""
import json, os
B = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'videos')
V = {
 'v2-night': dict(nr=1, tag='Dienstag, 29.12.2026, 17:00', titel='Every Weird Thing Your Body Does Tonight',
  alt=['What Your Body Does While You Sleep (Hour by Hour)', 'Your Body Tonight, Hour by Hour'],
  text='''Tonight you will fall off a cliff, grow taller, yell at nobody, and maybe do math in a dream. This is one night inside your body, hour by hour, from 11:00 PM to 7:00 AM.''',
  kap=dict(a1='2:47 AM',b1='11:00 PM: the fall',c1='11:10 PM: falling blocks and a bang',d1='Half your brain stays awake',e1='12:30 AM: your nose clocks out',f1='1:30 AM: brain waves of water',m1='What if you skip sleep?',g1='2:47 AM: the yelling',h1='3:30 AM: you grow',i1='5:00 AM: dreams',j1='Math inside a dream',k1='6:00 AM: your body reads the alarm',l1='7:00 AM: the dumbest minutes'),
  klein='''Small print: the sleep talking study (most common word: "no") was done mostly with people who have a sleep disorder. The smell study had 6 people, the alarm study 15. The "brain wash" idea is still debated. This is entertainment, not medical advice.''',
  q=[('Falling feeling (hypnic jerk)','https://pmc.ncbi.nlm.nih.gov/articles/PMC11351849/'),('Falling blocks at sleep onset','https://www.scientificamerican.com/article/tetris-dreams/'),('Exploding head syndrome','https://www.ncbi.nlm.nih.gov/books/NBK560817/'),('Half the brain on watch','https://www.brown.edu/news/2016-04-21/sleep'),('Smell does not wake you','https://pubmed.ncbi.nlm.nih.gov/15164891/'),('Waves in the brain','https://www.sciencenews.org/article/sleep-may-trigger-rhythmic-power-washing-brain'),('Sleep talking','https://academic.oup.com/sleep/article-abstract/40/11/zsx159/4345704'),('11 days awake','https://www.npr.org/2024/01/28/1227217274/sleep-deprivation-record'),('Taller in the morning','https://pmc.ncbi.nlm.nih.gov/articles/pmid/27779600'),('The spider myth','https://www.scientificamerican.com/article/fact-or-fiction-people-swallow-8-spiders-a-year-while-they-sleep1/'),('Talking to dreamers','https://pubmed.ncbi.nlm.nih.gov/33607035/'),('Body reads the alarm','https://link.springer.com/article/10.1038/16166'),('Groggy after waking','https://www.nature.com/news/2006/060109/full/news060109-4.html')],
  komm='What time is it for you right now? Just the time.', bild=('nacht_a','nacht_b'), tags='sleep, sleep facts, dreams, your body at night, sleep science, brain, why do we dream, explained, animation'),
 'v3-ocean': dict(nr=2, tag='Mittwoch, 30.12.2026, 17:00', titel='Every Ocean Depth, If You Just Kept Sinking',
  alt=['What If You Sank to the Deepest Point on Earth?', 'You Sink 10,935 Meters. Every Depth, Explained'],
  text='''You fall into the deepest hole on Earth at walking speed. You can't die. You can only sink, and complain. Something is waiting for you at the bottom, and you have probably owned one.''',
  kap=dict(a1='The deepest hole on Earth',b1='10 m: the ocean starts pulling',c1='30 m: drunk on air',d1='136 m: one breath',e1='1,000 m: the last light',n1='2,000 m: the top of Everest',f1='3,000 m: the beaked whale',o1='4,500 m: as cold as it gets',g1='6,000 m: the crushing myth',h1='8,336 m: the deepest fish',i1='9,000 m: the bang',j1='10,935 m: the bottom',k1='What was waiting'),
  klein='''Small print: sinking speed is set to about 1 meter per second, that is why it takes 3 hours. "Three out of four animals glow" is for the open water off California. The explorer in 2019 reported what looked like a plastic bag. The "warmer again" part is less than one degree.''',
  q=[('98 men and floating','https://www.semanticscholar.org/paper/Human-body-buoyancy:-a-study-of-98-men.-Donoghue-Minnigerode/a99a0dec2bed3ca2afa6de4a1e07a7a6b4f07106'),('Free fall in freediving','https://www.deeperblue.com/guide-to-freefalling-in-freediving/'),('Red light under water','https://oceanexplorer.noaa.gov/facts/red-color.html'),('Freediving records','https://www.deeperblue.com/freediving-world-records/'),('Deepest scuba dive','https://www.guinnessworldrecords.com/news/announcement/deepest-scuba-dive'),('534 m work dive','https://en.wikipedia.org/wiki/Hydreliox'),('Light in the ocean','https://oceanexplorer.noaa.gov/facts/light-distributed.html'),('Glowing animals','https://doi.org/10.1038/SREP45750'),('Longest whale dive','https://www.guinnessworldrecords.com/world-records/341455-longest-dive-by-a-mammal'),('Water temperature in the trench','https://www.nature.com/articles/s41598-018-30176-4'),('Why fish stop','https://ui.adsabs.harvard.edu/abs/2014PNAS..111.4461Y/abstract'),('The 1960 dive','https://www.livescience.com/29534-the-first-and-last-voyage-to-the-bottom-of-the-sea.html'),('The aluminum creature','https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6449124/'),('0.001 percent seen','https://www.eurekalert.org/news-releases/1082535'),('Trash at the bottom','https://www.cnn.com/travel/article/victor-vescovo-deepest-dive-pacific/index.html')],
  komm='At which depth would you turn around? Just the number.', bild=('ozean_a','ozean_b'), tags='ocean, deep sea, mariana trench, challenger deep, ocean depth, deep sea creatures, what if, explained, animation'),
 'v1-gravity': dict(nr=3, tag='Donnerstag, 31.12.2026, 17:00', titel='Every Level of Gravity Until Earth Gives Up',
  alt=['What If Gravity Doubled Every Hour?', 'Gravity Doubles Every Hour. How Long Do You Last?'],
  text='''Every hour, the Earth pulls twice as hard. Nothing else changes. How long do you last? What happens to mountains, giraffes and airplanes? And why should you keep an eye on the Moon?''',
  kap=dict(a1='The coffee',b1='8:00 AM: 1 g',c1='9:00 AM: 2 g',d1='10:00 AM: 4 g',e1='11:00 AM: 8 g',f1='12:00 PM: 16 g',g1='1:00 PM: 32 g',h1='Who survives?',i1='The Moon',j1='The end of everything',k1='Back to 1 g'),
  klein='''Small print: this is a "what if". Only the pull of the Earth grows, its size stays the same. The Moon's fall is our own calculation. 46 g on the rocket sled was the peak, not the average. The water bears had one minute at 16,000 g.''',
  q=[('24 hours at 2 g','http://web.mit.edu/digitalapollo/Documents/Chapter4/preparingman.pdf'),('Giraffe blood pressure','https://www.nature.com/articles/329059a0.pdf'),('Airliner load limits','https://www.law.cornell.edu/cfr/text/14/25.337'),('How much gravity can we walk in?','https://arxiv.org/abs/1808.07417'),('Nitrogen and oxygen under pressure','https://www.ncbi.nlm.nih.gov/books/NBK470304/'),('Passing out under g','https://link.springer.com/article/10.1186/2046-7648-2-19'),('How tall can mountains get?','https://www.earthdate.org/episodes/how-tall-can-earths-mountains-get/'),('John Stapp','https://nmspacemuseum.org/inductee/john-p-stapp/'),('Bacteria at 400,000 g','https://pmc.ncbi.nlm.nih.gov/articles/PMC3093466'),('White dwarfs','https://imagine.gsfc.nasa.gov/science/objects/dwarfs2.html'),('Schwarzschild radius','https://en.wikipedia.org/wiki/Schwarzschild_radius')],
  komm='At what hour would you give up? Just the number.', bild=('schwere_a','schwere_b'), tags='gravity, what if, physics, g force, moon, black hole, what if gravity doubled, explained, animation'),
}
for v, d in V.items():
    L = {l['id']: l['s'] for l in json.load(open(f'{B}/{v}/tl.json'))['lines']}; kap, letzte = [], -99
    for i, n in d['kap'].items():
        s = 0 if not kap else int(L[i]); assert s - letzte >= 10 or not kap, (v, i); letzte = s; kap.append(f'{s//60}:{s%60:02d} {n}')
    besch = d['text'] + '\n\nChapters\n' + '\n'.join(kap) + '\n\nSources\n' + '\n'.join(f'{a}: {b}' for a, b in d['q']) + '\n\n' + d['klein'] + '\n\nDrawn, written and animated by Stick Tales.'
    assert len(besch) < 5000 and '<' not in besch and '>' not in besch and len(d['titel']) <= 70
    open(f'{B}/{v}/upload.md', 'w').write(f"""# Video {d['nr']}: hochladen

**Planen:** {d['tag']} (Schweizer Zeit)

**Titel**
```
{d['titel']}
```

**Beschreibung**
```
{besch}
```

**Angehefteter Kommentar**
```
{d['komm']}
```

**Tags**
```
{d['tags']}
```

**Einstellungen**
- Nicht speziell für Kinder
- Veränderte Inhalte: Nein (gezeichnete Figuren)
- Untertitel: Englisch, `untertitel.srt` hochladen
- Vorschaubild A: `{d['bild'][0]}.jpg`. Falls YouTube «Testen und vergleichen» anbietet, zusätzlich B: `{d['bild'][1]}.jpg`
- Titel zum Testen, erst nach 7 Tagen: {' / '.join(d['alt'])}
""")
    print(v, len(besch), 'Zeichen,', len(kap), 'Kapitel')
