# must.play
Sito statico in inglese: catalogo con Metascore da 70 a 100, tempi HowLongToBeat, filtri, preferiti locali ed esportazione CSV.

## Dati
Snapshot della classifica Metacritic acquisito il 6 dicembre 2026: prime 73 pagine fino al passaggio da 80 a 79. Sono state raccolte 3.616 voci e rimossi 14 duplicati per slug. Sono stati conservati anche VIDEOVERSE e Apex Legends, già presenti nel precedente snapshot dello stesso giorno ma non restituiti nelle nuove pagine: totale 3.604 titoli distinti. Le posizioni sono consecutive nell’elenco deduplicato, ordinato per voto e ordine di acquisizione. Le piattaforme sono quelle riportate nel catalogo Metacritic, non una matrice completa di compatibilità.

3.232 titoli hanno un tempo della storia principale; 3.102 hanno una durata con extra e 3.005 al 100%. I rilevamenti diretti HowLongToBeat sono integrati dagli snapshot GamesNightViz e HLTB Dataset (https://github.com/johagan94/hltb-dataset-plugin/tree/main/dataset). Ogni durata mantiene fonte e data proprie in timeSources. L'ultimo recupero ha aggiunto 761 valori della storia principale. 754 con extra e 751 al 100%. Le edizioni raggruppate e i nomi alternativi dichiarati da HLTB sono indicati nelle schede. I valori assenti rimangono null. non sono stimati.

Ogni record specifica hltbFetchedAt quando rilevato direttamente. Al 7 dicembre 2026: 3.602 riferimenti a copertine WebP locali e 2 immagini Metacritic verificate nel browser. Sono stati sostituiti 57 segnaposto HLTB e un'immagine Steam grigia, scegliendo le copertine Metacritic delle edizioni esatte. Il downloader rifiuta nomi segnaposto e immagini piatte anche dalla cache; l'audit verifica file, provenienza e contenuto. In caso di errore di rete il titolo e una nota esplicita sostituiscono l'immagine. I dati non si aggiornano automaticamente. Nessuna API key necessaria.

## Funzionamento
File pubblicati in dist/. Servire tramite HTTP. Preferiti in localStorage, senza sincronizzazione. Esportazione di tutti i risultati filtrati in CSV UTF-8. Nessun backend o dipendenza di build.

## Verifiche
Sintassi JavaScript verificata con node --check; catalogo verificato per 3.604 slug distinti e voti 80–100, posizioni consecutive e durate positive o null. Provati nel browser ricerca, preferiti, dettagli, filtri fino a 10 ore e passaggio a completamento al 100%. Layout desktop privo di overflow. CSS responsive per telefono e tablet; visualizzazione mobile non verificata con emulazione del dispositivo.


## Indice Mustplay
Indice creato per must.play, 0–100: `Metascore / sqrt(1 + ore / 10)`, arrotondato a un decimale. Premia voti alti e tempi brevi. Il parametro 10 (ore) determina un peso graduale della durata. Non è un voto ufficiale Metacritic o HLTB.
Si ricalcola con la modalità di durata selezionata. Voti invalidi o durate non positive/assenti restituiscono null; nell'ordinamento Mustplay i null vengono dopo tutti i valori disponibili e le parità si risolvono con la posizione Metacritic. Il CSV espone tutti e tre gli indici. La formula è condivisa da schede, dettaglio, ordinamento ed esportazione in dist/mustplay.js.


## Ricostruzione del catalogo
`scripts/build-catalog.py RAW_JSON DETAILS_CSV PLAYTIME_CSV [HLTB_CACHE]` usa uno snapshot acquisito delle pagine Metacritic (games, qualifiedRows, duplicateRows), i due CSV GamesNightViz e l'eventuale cache delle schede HLTB. I dati grezzi scaricati restano fuori dal repository. Il builder mantiene per slug i tempi già verificati, gli asset hero e i giochi del precedente snapshot ancora nell’intervallo 80–100. I nuovi abbinamenti usano titolo normalizzato e anno quando disponibile, senza stimare tempi assenti.


## Recupero immagini e tempi (6 dicembre 2026)
Il report `catalog-repair-report.json` riepiloga prima/dopo e copertura. I dati originali già disponibili sono stati preservati. HowLongToBeat ha infine risposto 429 alle ricerche canoniche residue; la procedura si è fermata senza tentativi di aggiramento. Le statistiche ancora non verificabili o senza contributi restano vuote.

Strumenti di manutenzione: `repair-catalog.py` incrocia titolo/anno con il CSV HLTB; `resolve-hltb-aliases.py` applica le associazioni di versioni documentate; `fetch-hltb-metadata.py` recupera schede note; `merge-hltb-results.py` integra risultati verificati senza mescolare record HLTB diversi; `download-covers.py` scarica e valida copertine WebP con Pillow. Gli archivi grezzi e le cache sono forniti come argomenti e restano fuori dal repository. Nessun token o credenziale è salvato.

Verifica: 3.604 slug e voti preservati, durate preesistenti invariate, fonti presenti per ogni durata, tutte le immagini locali decodificabili, 199 immagini esterne caricate nel browser, ricerca e dettaglio dei tempi recuperati, ordinamento Mustplay ed esportazione CSV.


## Visual direction
The site uses an editorial game-archive layout: condensed headlines, black typography, vermilion accents, square controls and two columns of horizontal game entries. Smaller screens use a single column. Cover images, scores, playtimes and the Mustplay index are arranged as catalog information. The decorative cover collage, floating badge, rounded cards, glow and card motion were removed.

The English interface, DLC/expansion exclusion rules, favorites storage, data files, and Mustplay calculation are preserved. Checked in the browser at desktop width and in 390px/768px responsive frames, including search, DLC exclusion, Mustplay sorting and game details. No horizontal overflow observed.

## Espansione 70–79 (11 dicembre 2026)
Lo snapshot Metacritic 80+ è rimasto invariato. La fascia 70–79 aggiunge i record verificabili dello Steam Games Dataset di Fronkon Games (PC, metadati con licenza MIT) e voti strutturati Wikidata (CC0). Non pretende una copertura integrale di Metacritic. La posizione è interna al catalogo. Il Metascore può riferirsi a una piattaforma specifica, indicata quando nota. Nessuna recensione o descrizione viene copiata dalle nuove fonti. Le durate del precedente snapshot HLTB sono aggiunte solo su corrispondenza univoca di titolo esatto normalizzato e anno; altrimenti restano assenti. Titoli preesistenti, slug e preferiti non cambiano.

## Retro catalogue
The separate Retro section preserves the existing Metacritic rankings and lists
Game Boy, Game Boy Color, NES, SNES, Mega Drive (Genesis) and Master System.
The catalogue and playtimes come from
[PlayMyData](https://huggingface.co/datasets/claudioDsi94/PlayMyData) at revision
`030c3f5f56b9458c9638b4b5f3c6f62e783a3d0e` (Apache-2.0; see the linked data card).
The published projection includes titles, IDs, platforms and HLTB playtimes only.
Coverage is partial and hours are game-level community estimates, not platform
benchmarks. Nonpositive or unavailable times are left blank.

`python scripts/build-retro.py /path/to/all_games_*.csv` rebuilds the catalogue
offline from the source snapshot. Licensed critic data can be joined using
`--public-licensed-moby PATH` (columns: `igdb_id,platform,critic_score,moby_url`).
Only platform-specific critic scores authorized for public display belong there.
No Moby Score substitution, combined chart with Metascores, or unknown-as-zero.

Retro covers are referenced from the official IGDB image CDN, with visitor-facing attribution.
The private MustPlayBackend action “Export retro metadata from IGDB” produces
`retro-igdb-metadata.json`. Run `python scripts/attach-retro-covers.py PATH` after rebuilding
the catalogue. Images are matched by IGDB game ID plus confirmed platform association and
missing or failed images retain neutral placeholders; the source does not guarantee
a specific regional box edition.

### Must Play Retro
IGDB player ratings and vote counts are retrieved by the same private action
as the covers and joined by game ID and retro platform. These are not critic
scores. For the selected HLTB mode, the separately labeled index is
`IGDB rating × (1 − 0.15 × hours / (10 + hours))`, rounded to one decimal.
At least five votes and a positive duration are required; missing scores sort
last and ties prefer more votes. The length penalty can never exceed 15%.

## Espansione 60–69 (21 dicembre 2026)
Aggiunge Metascore 60–69 riportati nello snapshot Steam Games Dataset di Fronkon Games
(MIT) e schede console con un voto Metacritic citato nelle rispettive voci
Wikipedia. Non è un elenco integrale di Metacritic. Il voto Steam si riferisce
al PC anche se il titolo è disponibile su altri sistemi. I tempi arrivano dallo
snapshot HLTB solo per corrispondenze univoche per titolo e anno; nessun tempo
stimato. Le schede, i preferiti e la sezione Retro preesistenti restano invariati.
Ricostruzione dalla versione 70+: `python scripts/extend-to-60.py STEAM_JSON HLTB_CSV`.

## Installable PWA and private lists
The public catalog does not need an account. Library supports sign-up and sign-in
using Google sign-in via Firebase Authentication and private Firestore list sync. Firestore records are under `/users/{uid}/mustplayGames/{gameId}`; server
rules restrict each document to its account owner and validate its shape.
A guest list is stored only on the current browser and is not copied automatically:
use **Copy games from this device** after signing in. The service worker caches
public catalogue assets, not authentication or private records.

Use **Library → Import owned games** for a UTF-8 CSV with a header. Supported
columns include Title/Name/Titolo, Platform/Piattaforma and Store/Negozio.
Comma, semicolon and tab delimiters are recognized. Review the preview before
importing. Ambiguous or unknown titles are saved without claiming a catalog
match, and imports never unset the existing Want to play flag.


## Controlled IGDB metadata refresh

The PWA and its weekly Steam Metascore build have no runtime dependency on MustPlayBackend. The IGDB enrichment tool is now `tools/refresh_igdb.py`: run it against the exact checked-out public catalog commit after `import_metacritic_snapshot.py` and `metacritic_periodic.py apply`. It generates only candidate rating, genre and cover overlays, plus matched-count metadata. Its tests protect the catalog identities and existing unmatched records. No client-side token or private library data is used. It retains the previous Steam overlay and refuses a degraded IGDB response. A fresh match must agree with the platform and year; previous conflicting IGDB IDs are not reassigned.

The manual `Refresh IGDB overlays (manual)` Actions workflow operates on main at its exact revision. For independently running it, configure the `igdb-refresh` environment with `IGDB_CLIENT_ID` and `IGDB_CLIENT_SECRET` secrets and restrict that environment to the trusted main branch. Do not copy secret values into the repository or invoke it on arbitrary pull requests. A transition producer in the private MustPlayBackend repository can run the same pinned public script using the already configured private credentials. Review the generated candidate, verify catalog counts, IDs, regressions and attribution, then update the checked-in overlay files. No raw API dump or automatic unreviewed deployment is needed. The weekly Steam refresh is independent.
