# Sounds for the tāla metronome

The tabla and mridangam are from Freesound, CC0 1.0 (public domain, no credit required). The Mardala is used with the player's permission and is credited on the page. The thekas and sollukattu are Navaras's own.

- **Tabla** (`tabla/`, CC0): from the "tabla bols" pack by mmiron: na (130421), tun (130416), ghe_2 (130405), ke (130413), te (130429), te_middlefinger (130415), re (130427). Dhā is nā + ghe and dhin is tun + ghe, played together.
- **Mardala** (`mardala/`, **used with permission, not CC0**): single strokes played by Sibasankar Satapathy, cut from "Demonstration of Different Individual Sounds in Odissi Mardala" (https://www.youtube.com/watch?v=HfApANmK3a0). The permission was given to Navaras (December 2026), so these files are not for reuse elsewhere. Built by `scripts/make_mardala.py`, which lists where each stroke is and takes out the talking and room noise around it; dhin is the open bass and the long right tone, layered.
- **Mridangam** (`mridangam/`, CC0): single strokes cut from ajaysm's solo recordings "Mridangam Jati" (194579), "Mridangam-Tishra" (176272) and "Mridangam-Khanda" (176276).

To rebuild the tabla and mridangam, use `scripts/make_drums.py`.
- **Thekas** (`theka/`): Navaras's own recordings of the thekas of all eleven Hindustani talas, recited aloud (Teentaal at vilambit, madhya and drut), each one cycle with its sam 0.05 s in (Teentaal madhya's at 0.09 s, after a grace stroke); components/theka.ts lists where each beat's syllable starts, so each can be played on its beat at natural speed. The Teentaal ones are cut just before the next cycle's dha. Played under Tatkar, along with the tabla, by `components/theka.ts`.
- **Sollukattu** (`sollu/`): Navaras's own recordings of the five jatis recited one syllable a beat (tisra, chaturasra, khanda, misra, sankirna); components/theka.ts lists where each syllable starts. A Chapu tala is its jati recited; a Suladi tala recites each Laghu from its jati, each Druta as chaturasra's ta ka and each Anudruta as its ta; a Gati recites its jati's sollu inside every beat, quickened to fit. Played over the mridangam under Sollukattu.
