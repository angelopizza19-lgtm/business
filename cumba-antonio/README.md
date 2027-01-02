# Cumba Antonio

Gioco 3D per browser, in italiano e dialetto irpino. Il presidente del motoclub Easy Rider Baronia deve arrivare al motoraduno della sera, con Angelo sempre dietro in Ducati.

Personaggi, nomi e vicende sono inventati. I paesi e il paesaggio si ispirano alla Baronia.

## Avvio

Serve un server locale, perché il gioco usa moduli ES:

    cd cumba-antonio
    python3 -m http.server 8000

Poi si apre `http://localhost:8000`. Non c'è nessuna compilazione.

## Comandi

| | Telefono e tablet | Tastiera |
|---|---|---|
| Camminare, sterzare | levetta a sinistra | WASD o frecce |
| Guardarsi intorno | dito a destra | trascinare il mouse |
| Agire, parlare | pulsante giallo | E o Spazio |
| Lotta | pugno, sberla, para, stella | J, K, L, I |
| Clacson, impennata | pulsanti | H, F |
| Pausa | in alto a destra | Esc |

## Cartelle

- `src/core.js` motore: movimento, moto, telecamera, compiti
- `src/missions.js` gli otto capitoli e i dialoghi
- `src/fight.js` lotta, `src/ui.js` schermo e minigiochi, `src/audio.js` suoni e musica
- `src/people.js`, `src/anim.js` personaggi e animazioni
- `src/terrain.js`, `src/nature.js`, `src/village.js` mondo
- `tools/` preparazione dei personaggi (serve solo per rifarli)

Con `?test` nell'indirizzo il gioco non parte da solo ed espone `window.__g` per le prove automatiche.

## Crediti

- three.js, licenza MIT (`lib/LICENSE-three.txt`)
- Corpi e abiti di base: MakeHuman, CC0
- Caratteri Rye e Barlow Condensed, SIL Open Font License
- Texture, moto, case, musica e suoni sono generati dal codice del gioco
