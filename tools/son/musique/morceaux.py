# Musiques originales : une demande par morceau pour ACE-Step 1.5 (licence MIT, modèle entraîné sur des musiques sous licence ou libres). Aucun artiste réel cité, paroles écrites pour le jeu.
#   Interprètes et titres : src/histoire/disques.js. Tout ce qui est « histoire » tourne autour de mi, sol dièse, si (le sifflet de Lucien) : mi majeur, mi mineur, do dièse mineur.
def M(cle, legende, bpm, ton, duree=112, mes='4', paroles='[Instrumental]', langue='unknown', **k): return dict(cle=cle, legende=legende, bpm=bpm, ton=ton, duree=duree, mes=mes, paroles=paroles, langue=langue, **k)
HIP = 'lo-fi hip-hop, muffled boom bap drums, dusty vinyl texture, warm round bass, late night mood, intimate, '
HOU = 'french filtered house, groovy bassline, disco samples, sidechain pumping, warm summer evening, '
SWI = 'acoustic gypsy swing jazz, parisian cafe 1930s atmosphere, rhythm guitars, double bass, '
ELE = 'minimal techno, industrial warehouse, hypnotic, deep kick, analog synths, concrete and neon mood, '
NAP = 'ambient drone, very slow, soft pads, distant church bells, fog over a river at night, peaceful, no drums, '
R = {
 'Radio Traboule': [
  M('traboule_01', HIP + 'soft rhodes piano, church bell in the distance, melancholic', 82, 'D minor'),
  M('traboule_02', HIP + 'upright piano loop, keys jangling percussion, suspense', 84, 'A minor'),
  M('traboule_03', HIP + 'female soul humming, nylon guitar, tender', 80, 'G minor'),
  M('traboule_04', 'french rap, boom bap, male rapper, relaxed deadpan flow, warm bass, jazzy piano loop, stairwell reverb, humorous storytelling', 86, 'E minor', 118, paroles="""[Verse]
Cinq étages, pas d'ascenseur
Le deuxième sent le beurre, le troisième sent la sueur
J'croise monsieur Paul, il descend sa poubelle
Il m'dit t'as pas grandi, j'lui dis c'est les semelles

J'ai les courses au bout des bras, douze œufs dans un sac
La minuterie s'éteint, j'entends comme un crac
J'fais l'omelette au quatrième, à genoux sur le palier
Y a des gens qui font du sport, moi j'ai mon escalier

[Chorus]
J'monte à pied, j'monte à pied
La ville est sous mes semelles, faut pas la réveiller
J'monte à pied, j'monte à pied
Si tu m'cherches, je suis pas loin, j'suis sur le palier

[Verse]
Là-haut c'est tout petit mais j'vois les deux rivières
J'mets la tête par le toit, j'dis bonsoir aux lumières
Tu veux monter me voir, ben prends ton souffle d'abord
J't'attends avec un verre d'eau, et on verra les bords

[Chorus]
J'monte à pied, j'monte à pied
La ville est sous mes semelles, faut pas la réveiller""", langue='fr'),
  M('traboule_05', HIP + 'accordion sample, slow, footsteps on stairs rhythm', 78, 'C minor'),
  M('traboule_06', HIP + 'electric piano, digital beeps as melody, playful', 88, 'F minor'),
  M('traboule_07', HIP + 'brass sample, funny, dragging groove, sunday afternoon', 83, 'B minor'),
  M('traboule_08', 'french r&b hip-hop, female singer, soft and sassy, lo-fi beat, warm rhodes, humorous love song through a wall', 82, 'A minor', 118, paroles="""[Verse]
Tu tapes au mur quand je chante
Je tape au mur quand tu ronfles
Ça fait trois ans qu'on se hante
À quinze centimètres, sans se dire nos noms

[Verse]
Je sais quand tu fais des pâtes
Je sais quand tu dors pas bien
Tu sais tout de mes trois plantes
Vu que je leur parle le matin

[Chorus]
Voisine, voisine, tu tapes au mur
Un coup pour oui, deux coups c'est dur
Voisine, voisine, si t'en es sûre
On pourrait faire tomber le mur

[Verse]
L'autre soir j'ai mis un verre
Contre le papier fané
J'ai entendu un verre
Que tu venais de poser

[Chorus]
Voisine, voisine, tu tapes au mur
Un coup pour oui, deux coups c'est dur""", langue='fr'),
  M('traboule_09', HIP + 'harp and vinyl, echo of a courtyard, rain', 76, 'E minor'),
  M('traboule_10', HIP + 'funny bassoon loop, sneaky, small dog mood', 90, 'D minor'),
  M('traboule_11', HIP + 'heavy sub bass, cello loop, dark and elegant', 80, 'C# minor'),
  M('traboule_12', HIP + 'brushed drums, muted trumpet, very late', 74, 'F minor')],
 'Saône FM': [
  M('saone_01', HOU + 'nostalgic, strings, female vocal chops', 121, 'F# minor'),
  M('saone_02', HOU + 'french female singer, catchy hook, funky guitar, boat party on a river', 122, 'A minor', 118, paroles="""[Verse]
La nuit descend sur le quai
Les lampions font des colliers
J'ai laissé mes clés, mon nom
Sur le pont, sur le pont

[Chorus]
Amarre-moi, amarre-moi
Fais un nœud, un seul, n'importe quoi
Amarre-moi, amarre-moi
Le courant m'emporte et je veux pas

[Verse]
Tes mains sentent le cordage
J'ai le cœur en équipage
Si tu largues avant le jour
Fais le tour, fais le tour

[Chorus]
Amarre-moi, amarre-moi
Fais un nœud, un seul, n'importe quoi""", langue='fr'),
  M('saone_03', HOU + 'driving, city night, talkbox synth', 123, 'E minor'),
  M('saone_04', HOU + 'lazy, slow filter, sunset, electric piano', 118, 'D minor'),
  M('saone_05', HOU + 'deep bass, percussive, river night', 122, 'G minor'),
  M('saone_06', HOU + 'nervous, clavinet, funky, stop and go', 124, 'B minor'),
  M('saone_07', 'french pop house, male and female singers, ironic cheerful summer song in autumn, steel drums, filtered disco', 120, 'C major', 118, paroles="""[Verse]
Il fait quatre degrés, je mets mes lunettes
J'ai sorti le parasol, le chien fait la tête
Y a des feuilles dans mon verre, des feuilles dans mes cheveux
Mais je sens la noix de coco, alors je suis heureux

[Chorus]
Crème solaire en novembre
J'en mets partout dans la chambre
Crème solaire en novembre
L'été, c'est pas dehors, l'été, c'est quand on tremble ensemble

[Verse]
Le voisin m'a demandé si j'allais bien
J'ai dit viens, y a de la place sur le terrain
On était six en maillot dans la cour
À attendre le soleil, il a fait un détour

[Chorus]
Crème solaire en novembre
J'en mets partout dans la chambre""", langue='fr'),
  M('saone_08', HOU + 'crowd ambience, congas, terrace party', 121, 'A minor'),
  M('saone_09', HOU + 'joyful, piano house chords, claps', 124, 'C minor'),
  M('saone_10', 'french touch house, group of friends singing, simple shouted hook, festive, filtered disco loop, claps', 124, 'G major', 112, paroles="""[Chorus]
On rentre pas, on rentre pas
Y a encore de la musique et j'ai perdu mon bras
On rentre pas, on rentre pas
Le dernier métro est passé, c'est lui qui nous a laissés là

[Verse]
Il est deux heures, il est trois heures, il est matin
Y a un type qui dort debout, c'est mon cousin
On a dit une dernière, on l'a dit sept fois
La dernière, elle est vexée, elle nous parle pas

[Chorus]
On rentre pas, on rentre pas
Y a encore de la musique et j'ai perdu mon bras""", langue='fr'),
  M('saone_11', HOU + 'melancholic sunday evening, long filter sweep, traffic jam', 119, 'F minor'),
  M('saone_12', HOU + 'airy, wind, dreamy synth pads, open window at night', 120, 'E minor')],
 'Bouchon Swing': [
  M('bouchon_01', SWI + 'clarinet lead, bluesy, melancholic then lively', 172, 'G minor'),
  M('bouchon_02', 'french swing chanson 1940s, female singer with cheeky warm voice, accordion, double bass, brushed drums, bistro atmosphere', 168, 'C major', 116, paroles="""[Verse]
Messieurs, posez vos chapeaux, la cuisine est au feu
Y a du monde sur les banquettes, on se serre un peu
Le patron fait la grimace, il regarde le cadran
Mais tant qu'il reste une bouteille, il nous reste du temps

[Chorus]
On ferme à deux heures, on ferme à deux heures
Ça fait vingt ans qu'on le dit au facteur
On ferme à deux heures, mais lesquelles, docteur
Celles du matin, celles du bonheur

[Verse]
La serveuse a mal aux pieds, elle danse avec un seau
Le notaire a mis sa cravate autour du robineau
On éteint une lampe, on en rallume deux
Il paraît qu'à la lumière on se trouve un peu vieux

[Chorus]
On ferme à deux heures, on ferme à deux heures
Ça fait vingt ans qu'on le dit au facteur""", langue='fr'),
  M('bouchon_03', SWI + 'small trio, brushed drums, piano, cheerful', 176, 'F major'),
  M('bouchon_04', 'french musette waltz, accordion lead, dance hall 1930s, joyful, double bass, guitar', 190, 'D minor', 112, '3'),
  M('bouchon_05', 'french swing chanson, female singer, dramatic and funny, accordion, clarinet, slow swing, jealous cook love song', 132, 'A minor', 118, paroles="""[Verse]
Je t'ai fait un gratin, tu l'as regardé
Comme on regarde un parent éloigné
Je t'ai fait des quenelles, légères comme un soupir
T'as pris de la salade, j'ai cru mourir

[Chorus]
Tu manges pas, tu m'aimes pas
Dis-le tout de suite, je range le plat
Tu manges pas, tu m'aimes pas
Y en a qui pleurent, moi je débarrasse

[Verse]
T'as laissé la peau, t'as laissé la croûte
T'as laissé un mot, j'ai compris la route
La prochaine que t'embrasses, j'espère pour ton bien
Qu'elle sait faire des sandwichs, et qu'elle sent le pain

[Chorus]
Tu manges pas, tu m'aimes pas
Dis-le tout de suite, je range le plat""", langue='fr'),
  M('bouchon_06', SWI + 'fast stomp, violin and guitar solos, virtuoso, joyful', 220, 'G minor'),
  M('bouchon_07', SWI + 'double bass lead, sly, humorous', 150, 'D minor'),
  M('bouchon_08', 'old dance orchestra, foxtrot, muted trumpet, saxophones, romantic 1940s ballroom', 128, 'E minor'),
  M('bouchon_09', SWI + 'slow, tender, two guitars, late evening', 104, 'A minor'),
  M('bouchon_10', SWI + 'clarinet and accordion dialog, bouncing', 184, 'C major'),
  M('bouchon_11', 'french chanson, female singer, tender and funny, solo piano and accordion, slow waltz', 96, 'F major', 112, '3', paroles="""[Verse]
J'ai suivi la recette, à la goutte, au gramme près
J'ai prié le four, j'ai mis le tablier
Tu as pris ta fourchette, tu as fermé les yeux
Et tu m'as dit c'est bon, ma mère le faisait mieux

[Chorus]
Ma mère le faisait mieux
Avec trois fois rien et un four capricieux
Ma mère le faisait mieux
Alors va chez ta mère, et mangez tous les deux

[Verse]
Elle mettait du beurre là où j'ai mis du cœur
Elle mettait du temps, moi j'ai mis une heure
Un jour je serai vieille, et quelqu'un d'amoureux
Dira devant ton gratin, ma mère le faisait mieux""", langue='fr'),
  M('bouchon_12', SWI + 'closing time, slow tempo, piano, nostalgic', 92, 'E minor')],
 'Quatre Heures': [
  M('quatre_01', ELE + 'dripping water percussion, dub chords', 126, 'F minor'), M('quatre_02', ELE + 'modular arpeggio loop, repetitive', 128, 'A minor'), M('quatre_03', ELE + 'metallic hits, buzzing lamp', 130, 'D minor'),
  M('quatre_04', ELE + 'rolling bass, water flow noise', 128, 'G minor'), M('quatre_05', ELE + 'deep, spacious, 4 am', 125, 'E minor'), M('quatre_06', ELE + 'jackhammer rhythm, broken beat electro', 132, 'C minor'),
  M('quatre_07', ELE + 'rolling metal shutter sounds, acid bassline', 131, 'B minor'), M('quatre_08', ELE + 'electric hum, drone, tension', 127, 'F# minor'), M('quatre_09', ELE + 'big reverb, trance arpeggio, rising', 129, 'A minor'),
  M('quatre_10', ELE + 'glitch, flickering, ghostly pads', 126, 'D minor'), M('quatre_11', ELE + 'footsteps rhythm, dark ambient techno', 124, 'C# minor'), M('quatre_12', ELE + 'slam percussion, warehouse echo, hard', 134, 'E minor')],
 'Onde Fourvière': [
  M('onde_01', NAP + 'nine notes motif, glass sounds', 60, 'E major'), M('onde_02', NAP + 'rising slowly, choir breath, luminous', 60, 'A major'), M('onde_03', NAP + 'descending slowly, choir breath, darker', 58, 'F# minor'),
  M('onde_04', NAP + 'felt piano, tape hiss', 62, 'D major'), M('onde_05', NAP + 'a single bell, long silences', 50, 'C# minor'), M('onde_06', NAP + 'almost nothing, wind, low hum', 50, 'E minor'),
  M('onde_07', NAP + 'music box, candle light, tender', 64, 'G major'), M('onde_08', NAP + 'two alternating chords left and right, water', 60, 'B minor'), M('onde_09', NAP + 'harmonium, eight notes', 58, 'C major'), M('onde_10', NAP + 'soft cello, bench at night', 56, 'E major')],
}
# ---------- histoire
F = 'cinematic film score, french crime comedy drama, '
H = [
 M('theme', F + 'main theme, whistled melody, nylon guitar, accordion, double bass, brushed drums, elegant, bittersweet, memorable', 92, 'E major', 120),
 M('theme_nuit', F + 'main theme slow version, solo felt piano, night, tender, lonely', 66, 'E major', 100),
 M('prologue', F + 'rainy night drive, muted trumpet, vibraphone, walking double bass, mysterious, melancholic', 84, 'C# minor', 130),
 M('enterrement', F + 'funeral comedy, clumsy tuba and clarinet, tender, rain, slow march', 76, 'E minor', 90),
 M('famille', F + 'warm bistro kitchen, accordion, guitar, tender and lively waltz', 144, 'A major', 90, '3'),
 M('soeurs', F + 'solo piano, hesitant, two hands answering each other, intimate, delicate', 70, 'E major', 100),
 M('infiltration', F + 'sneaking, pizzicato strings, bass clarinet, soft ticking percussion, suspense and humor', 100, 'E minor', 110),
 M('enquete', F + 'investigation, vibraphone, dark jazz, slow bass ostinato, smoke', 88, 'C# minor', 110),
 M('interrogatoire', F + 'police interrogation, dry minimal, clock ticking, double bass, bassoon, deadpan', 80, 'E minor', 90),
 M('casse_matinee', F + 'puppet theatre heist, playful orchestra, xylophone, clarinet, snare, comic tension', 126, 'E major', 120),
 M('casse_artistes', F + 'silent heist, pulsing strings, muted percussion, rumble of a subway, high tension', 112, 'E minor', 120),
 M('tension', F + 'danger approaching, low drone, distant pulse, sparse taiko, strings harmonics', 90, 'E minor', 100),
 M('poursuite_1', 'car chase film score, low intensity, tense bass ostinato, hi-hats, muted guitar, 70s crime funk', 132, 'E minor', 96),
 M('poursuite_2', 'car chase film score, medium intensity, driving drums, wah guitar, brass stabs, 70s crime funk', 132, 'E minor', 96),
 M('poursuite_3', 'car chase film score, maximum intensity, furious drums, distorted bass, screaming brass, strings runs, 70s crime funk', 132, 'E minor', 96),
 M('combat', F + 'gunfight, aggressive drums, low strings, distorted accordion, relentless', 128, 'E minor', 96),
 M('toits', F + 'rooftop chase, fast acoustic guitars, hand percussion, breathless, wind', 150, 'E minor', 90),
 M('deuil', F + 'after a death, solo cello, very slow, restrained, silence', 54, 'E minor', 100),
 M('partage', F + 'quiet victory, empty theatre, accordion and piano, tired smile', 80, 'E major', 90),
 M('fleuve', F + 'river sailors, low male humming choir, accordion drone, rough and proud', 72, 'C# minor', 100),
 M('soyeux', F + 'aristocratic salon, harpsichord and string quartet, polite and threatening', 96, 'E minor', 100),
 M('bienveillance', 'corporate wellness music, too sweet, marimba, soft synth, fake calm, slightly unsettling', 100, 'C major', 80),
 M('valfleury', F + 'seductive villain, slow tango, bandoneon, strings, gourmand and dangerous', 112, 'C# minor', 100),
 M('final', F + 'main theme full orchestra, whistled melody returns, accordion, strings, hopeful, city of lights', 92, 'E major', 140),
]
TOUT = {m['cle']: m for m in H + [m for l in R.values() for m in l]}
ORDRE = [m['cle'] for m in H] + [l[i]['cle'] for i in range(12) for l in R.values() if i < len(l)]
