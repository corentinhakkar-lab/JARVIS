"use strict";
/* Le moteur de Forge, l'autre appli de musculation, repris tel quel dans Sport : la bibliothèque d'exercices, les formules et leurs sources,
   la création d'un programme, les dessins. Tout vit dans FORGE, pour ne rien heurter dans l'appli. */
const FORGE = (() => {
  /* ============ La bibliothèque : muscles, matériel, exercices ============ */
  const MUSCLES = {
    pec: "Pectoraux",
    dos: "Dos",
    epa: "Épaules",
    bic: "Biceps",
    tri: "Triceps",
    qua: "Quadriceps",
    isc: "Ischios",
    fes: "Fessiers",
    mol: "Mollets",
    abd: "Abdos",
    lom: "Lombaires",
    av: "Avant-bras"
  };

  const LIEUX = { salle: "Salle", maison: "Maison", ext: "Extérieur" };
  /* Le matériel que l'on peut cocher, lieu par lieu. */
  const MATOS = {
    barre: "Barre et disques",
    rack: "Rack ou cage",
    banc: "Banc",
    halteres: "Haltères",
    kb: "Kettlebell",
    poulie: "Poulies",
    machines: "Machines guidées",
    presse: "Presse à cuisses",
    smith: "Cadre guidé (Smith)",
    trapbar: "Trap bar",
    traction: "Barre de traction",
    paralleles: "Barres parallèles",
    trx: "Sangles ou anneaux",
    elastique: "Élastiques",
    lest: "Gilet ou ceinture lestée",
    sac: "Sac à dos chargé",
    chaise: "Chaise ou support stable",
    step: "Step ou box",
    medball: "Medecine-ball",
    swiss: "Swiss ball",
    roue: "Roue abdominale",
    corde: "Corde à sauter",
    tapisc: "Tapis de course",
    velo: "Vélo",
    rameur: "Rameur",
    elliptique: "Elliptique",
    cote: "Côte ou escaliers",
    piscine: "Piscine"
  };
  const MATOS_LIEU = {
    salle: [
      "barre",
      "rack",
      "banc",
      "halteres",
      "kb",
      "poulie",
      "machines",
      "presse",
      "smith",
      "trapbar",
      "traction",
      "paralleles",
      "trx",
      "elastique",
      "lest",
      "step",
      "medball",
      "swiss",
      "roue",
      "corde",
      "tapisc",
      "velo",
      "rameur",
      "elliptique",
      "piscine"
    ],
    maison: [
      "chaise",
      "sac",
      "elastique",
      "halteres",
      "kb",
      "barre",
      "rack",
      "banc",
      "traction",
      "paralleles",
      "trx",
      "lest",
      "step",
      "medball",
      "swiss",
      "roue",
      "corde",
      "tapisc",
      "velo",
      "rameur",
      "elliptique",
      "cote"
    ],
    ext: [
      "chaise",
      "traction",
      "paralleles",
      "cote",
      "sac",
      "elastique",
      "trx",
      "corde",
      "kb",
      "halteres",
      "medball",
      "lest",
      "velo",
      "piscine"
    ]
  };
  const NOM_EXT = { chaise: "Banc public", velo: "Vélo" };
  const DEFAUT_MATOS = {
    salle: MATOS_LIEU.salle.filter(m => !["trapbar", "lest", "piscine"].includes(m)),
    maison: ["chaise", "sac"],
    ext: ["chaise", "traction", "cote"]
  };
  /* Ce qui va de soi : un mur partout ; en salle, le banc sert de support. */
  const IMPLICITE = { salle: ["mur", "chaise"], maison: ["mur"], ext: ["mur"] };

  const LIMITES = {
    ge: "Genou",
    ep: "Épaule",
    do: "Bas du dos",
    ch: "Cheville",
    po: "Poignet",
    co: "Coude",
    ha: "Hanche",
    cou: "Cou"
  };

  /* Une ligne par exercice :
   id | nom | famille | muscles principaux | muscles secondaires | matériel (espace = ou, + = et, 0 = rien) | niveau 1-3 | articulations sollicitées, S = saut | mode | consigne
   mode : r = répétitions chargées, p = répétitions au poids du corps, t = temps ; u = un côté à la fois */
  const BRUT = `
sqbarre|Squat barre|squat|qua,fes|lom|barre+rack|2|ge,do,ch|r|Pieds à largeur d'épaules, descends entre les cuisses, dos gainé, genoux dans l'axe des pieds.
sqavant|Squat avant|squat|qua|fes,abd|barre+rack|2|ge,ch,po|r|Barre sur les épaules, coudes hauts, buste droit pendant toute la descente.
sqgob|Squat gobelet|squat|qua,fes|abd|halteres kb|1|ge,ch|r|Charge tenue contre la poitrine, coudes vers l'intérieur des genoux en bas.
sqsmith|Squat au cadre guidé|squat|qua,fes||smith|1|ge|r|Pieds légèrement en avant, bas du dos plaqué dans l'axe.
hack|Hack squat|squat|qua|fes|machines|2|ge|r|Dos collé au dossier, descends tant que le bassin ne décolle pas.
presse|Presse à cuisses|squat|qua,fes||presse|1||r|Pieds hauts et écartés pour ménager les genoux. Arrête avant que le bassin ne s'enroule.
sqpdc|Squat au poids du corps|squat|qua,fes||0|1|ge|p|Trois secondes pour descendre, une pause en bas, puis remonte.
sqsac|Squat avec sac à dos|squat|qua,fes||sac|1|ge|r|Sac porté devant contre la poitrine, buste droit.
sqelas|Squat à l'élastique|squat|qua,fes||elastique|1|ge|r|Élastique sous les pieds et sur les épaules, pousse fort jusqu'en haut.
sqbox|Assis-debout sur chaise|squat|qua,fes||chaise|1||p|Assieds-toi en contrôlant, relève-toi sans élan. Amplitude sans douleur.
pistol|Squat sur une jambe assisté|squat|qua,fes||trx chaise|3|ge,ch|pu|Tiens-toi aux sangles ou au support, descends lentement sur une seule jambe.
murale|Chaise contre un mur|squat|qua||0|1|ge|t|Dos au mur, cuisses proches de l'horizontale, respire sans bloquer.
sdt|Soulevé de terre|charniere|isc,fes|dos,lom,av|barre|2|do|r|Barre contre les tibias, dos plat, pousse le sol avant de tirer.
sdtr|Soulevé de terre roumain|charniere|isc,fes|lom,av|barre|2|do|r|Recule les hanches, barre le long des cuisses, arrête quand les ischios tirent.
sdtrh|Soulevé roumain aux haltères|charniere|isc,fes|lom|halteres kb|1|do|r|Genoux souples, recule les hanches, dos plat, charges près des jambes.
sdttrap|Soulevé à la trap bar|charniere|fes,qua|isc,dos,av|trapbar|1|do|r|Au centre de la barre, poignées neutres, pousse les pieds dans le sol.
sdtu|Soulevé roumain sur une jambe|charniere|isc,fes|lom|halteres kb|2||ru|Bassin de face, jambe arrière dans l'axe du buste, contrôle l'équilibre.
sdtup|Balance sur une jambe|charniere|isc,fes||0|1||pu|Penche le buste et tends la jambe arrière jusqu'à l'horizontale, sans tourner le bassin.
hipb|Hip thrust à la barre|charniere|fes|isc|barre+banc|1||r|Haut du dos sur le banc, menton rentré, serre les fessiers une seconde en haut.
hipm|Hip thrust à la machine|charniere|fes|isc|machines|1||r|Pousse dans les talons, pause d'une seconde en haut.
hiph|Hip thrust lesté sur support|charniere|fes|isc|halteres+banc halteres+chaise sac+chaise|1||r|Charge posée sur le bassin, tibias verticaux en haut.
pont|Pont fessier au sol|charniere|fes|isc|0|1||p|Talons près des fessiers, monte le bassin sans cambrer, deux secondes en haut.
pontu|Pont fessier sur une jambe|charniere|fes|isc|0|2||pu|Une jambe tendue, bassin horizontal pendant toute la montée.
sdtsac|Soulevé roumain avec sac à dos|charniere|isc,fes|lom|sac|1|do|r|Sac tenu à deux mains, recule les hanches, dos plat.
goodm|Good morning à l'élastique|charniere|isc,fes|lom|elastique|1|do|r|Élastique sous les pieds et derrière la nuque, recule les hanches.
pullt|Tirage entre les jambes à la poulie|charniere|fes,isc||poulie|1||r|Dos à la poulie, pousse les hanches vers l'avant sans tirer avec les bras.
fbulg|Fente bulgare|fente|qua,fes|isc|halteres+banc halteres+chaise kb+chaise|2|ge,ha|ru|Pied arrière sur le support, descends à la verticale.
fbulgp|Fente bulgare sans charge|fente|qua,fes|isc|chaise|1|ge,ha|pu|Pied arrière sur le support, descends en trois secondes.
farr|Fente arrière chargée|fente|qua,fes|isc|halteres kb|1|ge|ru|Grand pas en arrière, genou avant au-dessus du pied, pousse dans le talon.
farrp|Fente arrière|fente|qua,fes|isc|0|1|ge|pu|Pas en arrière, buste droit, genou arrière proche du sol.
fmarch|Fentes marchées|fente|qua,fes|isc|halteres kb|2|ge,ha|ru|Avance d'un pas à chaque répétition, sans rebond.
fmarchp|Fentes marchées sans charge|fente|qua,fes|isc|0|1|ge,ha|pu|Pas réguliers, buste droit, genou arrière proche du sol.
flat|Fente latérale|fente|fes,qua||0|1|ge,ha|pu|Assieds-toi sur une hanche, l'autre jambe reste tendue.
stepup|Montée sur support chargée|fente|qua,fes||halteres+step halteres+banc halteres+chaise sac+chaise|1|ge|ru|Pousse avec la jambe du dessus, sans t'aider de celle du sol.
stepupp|Montée sur support|fente|qua,fes||step chaise cote|1|ge|pu|Monte avec une seule jambe, redescends en deux secondes.
dc|Développé couché|pousseeH|pec|tri,epa|barre+rack+banc|2|ep|r|Omoplates serrées, barre au bas des pectoraux, pieds ancrés au sol. Sécurités ou partenaire si tu es chargé.
dch|Développé couché aux haltères|pousseeH|pec|tri,epa|halteres+banc|1||r|Coudes à 45 degrés du buste, descends en contrôlant.
dcih|Développé incliné aux haltères|pousseeH|pec,epa|tri|halteres+banc|1|ep|r|Banc incliné vers 30 degrés, haltères au-dessus du haut des pectoraux.
dcib|Développé incliné à la barre|pousseeH|pec,epa|tri|barre+rack+banc|2|ep|r|Barre vers le haut des pectoraux, omoplates serrées.
dcsol|Développé au sol aux haltères|pousseeH|pec|tri|halteres kb|1||r|Allongé, coudes qui touchent le sol en douceur, puis pousse.
chest|Développé à la machine|pousseeH|pec|tri,epa|machines|1||r|Poignées à hauteur du milieu des pectoraux, épaules basses.
pompes|Pompes|pousseeH|pec|tri,epa,abd|0|2|po|p|Corps aligné de la tête aux talons, poitrine proche du sol.
pompesi|Pompes mains surélevées|pousseeH|pec|tri,epa|chaise|1||p|Mains sur le support, corps gainé. Plus le support est haut, plus c'est facile.
pompesm|Pompes contre un mur|pousseeH|pec|tri|mur|1||p|Recule les pieds pour durcir, garde le corps droit.
pompesg|Pompes sur les genoux|pousseeH|pec|tri,epa|0|1|po|p|Hanches ouvertes, dos droit des genoux à la tête.
pompesd|Pompes pieds surélevés|pousseeH|pec,epa|tri|chaise|2|po,ep|p|Pieds sur le support, ne creuse pas le dos.
pompesl|Pompes lestées|pousseeH|pec|tri,epa|lest sac|3|po|r|Charge haut placée sur le dos, corps aligné.
pompest|Pompes aux sangles|pousseeH|pec|tri,abd|trx|2|ep|p|Coudes près du corps, sangles qui ne frottent pas les bras.
archer|Pompes archer|pousseeH|pec|tri,epa|0|3|po,ep|pu|Un bras travaille, l'autre reste tendu sur le côté.
dips|Dips|pousseeH|pec,tri|epa|paralleles|2|ep|p|Buste légèrement penché, épaules basses, descends sans douleur à l'avant de l'épaule.
develas|Développé à l'élastique|pousseeH|pec|tri,epa|elastique|1||r|Élastique dans le dos, pousse devant toi sans hausser les épaules.
dm|Développé militaire|pousseeV|epa|tri,abd|barre|2|ep,do|r|Fessiers et abdos serrés, barre qui passe près du visage.
dmh|Développé assis aux haltères|pousseeV|epa|tri|halteres|1|ep|r|Dos calé, coudes un peu en avant du buste.
dmm|Développé épaules à la machine|pousseeV|epa|tri|machines|1|ep|r|Poignées à hauteur des oreilles au départ, dos collé.
landm|Développé landmine|pousseeV|epa,pec|tri,abd|barre|2||ru|Barre calée dans un angle, pousse vers le haut et l'avant.
dmkb|Développé kettlebell à un bras|pousseeV|epa|tri,abd|kb|2|ep|ru|Poignet droit, abdos serrés, ne penche pas le buste.
dmelas|Développé épaules à l'élastique|pousseeV|epa|tri|elastique|1|ep|r|Debout sur l'élastique, pousse jusqu'aux bras tendus.
pike|Pompes en V inversé|pousseeV|epa|tri|0|2|ep,po|p|Hanches hautes, tête qui descend entre les mains.
hspu|Pompes en équilibre contre un mur|pousseeV|epa|tri|mur|3|ep,po,cou|p|Coussin sous la tête, descente contrôlée, corps gainé.
dmsac|Développé avec sac à dos|pousseeV|epa|tri|sac|1|ep|r|Sac tenu par les côtés, pousse au-dessus de la tête.
trac|Tractions|tirageV|dos|bic,av|traction|2|ep|p|Pars bras tendus, tire les coudes vers les côtes, menton au-dessus de la barre.
tracs|Tractions en supination|tirageV|dos,bic|av|traction|2|co|p|Paumes vers toi, largeur d'épaules, sans balancer.
tracl|Tractions lestées|tirageV|dos|bic,av|traction+lest traction+sac|3|ep|r|Même exécution que sans charge. Ajoute peu à la fois.
tracn|Tractions négatives|tirageV|dos|bic|traction|1|ep|p|Monte avec un saut ou un support, descends en cinq secondes.
trace|Tractions aidées à l'élastique|tirageV|dos|bic|traction+elastique|1|ep|p|Élastique sous un genou ou un pied, amplitude complète.
tirv|Tirage vertical à la poulie|tirageV|dos|bic|poulie|1||r|Barre vers le haut de la poitrine, buste presque droit.
tirvn|Tirage vertical prise neutre|tirageV|dos|bic|poulie|1||r|Prise serrée, coudes le long du corps.
tirelas|Tirage vertical à l'élastique|tirageV|dos|bic|elastique|1||r|Élastique fixé en hauteur, solide, à genoux, coudes vers les hanches.
brast|Tirage bras tendus|tirageV|dos||poulie elastique|1||r|Bras presque tendus, amène la poignée aux cuisses.
row|Rowing à la barre|tirageH|dos|bic,lom|barre|2|do|r|Buste penché, dos plat, barre vers le nombril.
rowh|Rowing haltère à un bras|tirageH|dos|bic|halteres+banc halteres+chaise kb+chaise|1||ru|Appui sur le support, coude vers la hanche, sans tourner le buste.
rowp|Rowing à la poulie basse|tirageH|dos|bic|poulie|1||r|Buste fixe, serre les omoplates en fin de mouvement.
rowm|Rowing à la machine|tirageH|dos|bic|machines|1||r|Poitrine contre l'appui, tire les coudes en arrière.
rowb|Rowing buste appuyé|tirageH|dos|bic,epa|halteres+banc|1||r|Poitrine sur le banc incliné, aucun élan possible.
rowinv|Rowing inversé|tirageH|dos|bic,abd|trx paralleles barre+rack|1||p|Corps aligné sous la barre ou les sangles, poitrine vers les mains.
rowelas|Rowing à l'élastique|tirageH|dos|bic|elastique|1||r|Élastique autour d'un point fixe, coudes près du corps.
rowsac|Rowing avec sac à dos|tirageH|dos|bic|sac|1|do|r|Buste penché, dos plat, sac vers le ventre.
ytw|Y-T-W au sol|dosArr|epa,dos||0|1||p|Sur le ventre, dessine un Y, un T, puis un W avec les bras, pouces vers le haut.
nageur|Nageur au sol|dosArr|dos,lom||0|1||p|Sur le ventre, ramène les bras tendus de l'avant vers les hanches sans toucher le sol.
facep|Face pull|dosArr|epa|dos|poulie elastique|1||r|Tire vers le visage, coudes hauts, finis mains derrière les oreilles.
oiseau|Oiseau aux haltères|dosArr|epa|dos|halteres|1||r|Buste penché, bras presque tendus, monte sans élan.
revpec|Pec deck inversé|dosArr|epa|dos|machines|1||r|Poitrine contre l'appui, ouvre les bras à l'horizontale.
latele|Élévations latérales|lateral|epa||halteres poulie elastique|1||r|Monte jusqu'à l'horizontale, coudes souples, descente lente.
latsac|Élévations latérales avec objets légers|lateral|epa||sac|1||r|Une bouteille ou un petit sac dans chaque main, monte à l'horizontale.
ecartp|Écarté à la poulie|pecIso|pec||poulie|1||r|Coudes légèrement fléchis, ramène les mains devant toi.
ecarth|Écarté couché aux haltères|pecIso|pec||halteres+banc|2|ep|r|Descends jusqu'à sentir l'étirement, jamais plus bas.
pecd|Pec deck|pecIso|pec||machines|1||r|Épaules basses, serre une seconde.
pullo|Pull-over à l'haltère|pecIso|dos,pec||halteres+banc|2|ep|r|Bras presque tendus, descends derrière la tête sans cambrer.
curlb|Curl à la barre|biceps|bic|av|barre|1|po|r|Coudes fixes le long du corps, sans élan du buste.
curlh|Curl aux haltères|biceps|bic|av|halteres|1||r|Tourne les paumes vers le haut en montant.
curlm|Curl marteau|biceps|bic,av||halteres|1||r|Pouces vers le haut, coudes fixes.
curlp|Curl à la poulie|biceps|bic||poulie|1||r|Tension continue, ne laisse pas les coudes avancer.
curle|Curl à l'élastique|biceps|bic||elastique|1||r|Debout sur l'élastique, descente en deux secondes.
curls|Curl avec sac à dos|biceps|bic|av|sac|1||r|Sac tenu par la poignée ou les bretelles, coudes fixes.
trip|Extension triceps à la poulie|triceps|tri||poulie|1||r|Coudes collés au corps, tends complètement les bras.
trin|Extension triceps derrière la nuque|triceps|tri||halteres elastique|1|ep,co|r|Coudes vers le plafond, descends lentement derrière la tête.
trif|Barre au front|triceps|tri||barre+banc|2|co|r|Coudes fixes, barre vers le haut du front.
trie|Extension triceps à l'élastique|triceps|tri||elastique|1||r|Élastique fixé en hauteur, coudes collés, tends les bras.
dipsb|Dips sur support|triceps|tri|pec|chaise|1|ep|p|Mains au bord du support, descends peu, épaules loin des oreilles.
pompess|Pompes serrées|triceps|tri|pec|0|2|po,co|p|Mains sous les épaules, coudes contre le corps.
legext|Extension de jambes|quadri|qua||machines|1|ge|r|Tends sans à-coup, descente en trois secondes.
legcurl|Curl ischios à la machine|ischio|isc||machines|1||r|Bassin collé, ramène les talons vers les fessiers.
legsw|Curl ischios au swiss ball|ischio|isc|fes|swiss|2||p|Bassin haut, ramène le ballon vers toi avec les talons.
legtrx|Curl ischios aux sangles|ischio|isc|fes|trx|2||p|Talons dans les sangles, bassin haut, ramène les talons.
legsol|Curl ischios glissé au sol|ischio|isc|fes|0|2||p|Talons sur une serviette, bassin haut, éloigne lentement les pieds.
legel|Curl ischios à l'élastique|ischio|isc||elastique|1||ru|Élastique à la cheville, ramène le talon vers le fessier.
abdm|Abduction à la machine|fessier|fes||machines|1||r|Pousse vers l'extérieur, retour contrôlé.
kick|Extension de hanche à la poulie|fessier|fes||poulie|1||ru|Bassin fixe, pousse le talon vers l'arrière.
pasel|Pas latéraux à l'élastique|fessier|fes||elastique|1||ru|Élastique au-dessus des genoux, petits pas, tension constante.
coquil|Ouverture de hanche allongée|fessier|fes||0|1||pu|Sur le côté, talons joints, ouvre le genou sans rouler le bassin.
mold|Mollets debout chargés|mollet|mol||halteres barre machines smith sac|1|ch|r|Amplitude complète, pause d'une seconde en haut et en bas.
molp|Mollets sur une jambe|mollet|mol||0|1|ch|pu|Avant du pied sur une marche si possible, monte haut, descends lentement.
planche|Planche|gainage|abd||0|1||t|Coudes sous les épaules, bassin rentré, respire.
planchg|Planche sur les genoux|gainage|abd||0|1||t|Même position, genoux au sol, bassin rentré.
deadb|Dead bug|gainage|abd||0|1||pu|Bas du dos plaqué au sol, éloigne bras et jambe opposés.
hollow|Gainage creux|gainage|abd||0|2|cou|t|Bas du dos collé au sol, épaules et jambes décollées.
roue|Roue abdominale|gainage|abd|dos|roue|3|do,ep|p|Bassin rentré, n'avance que tant que le dos ne creuse pas.
crunchp|Crunch à la poulie|gainage|abd||poulie|1||r|Enroule la colonne, les hanches ne bougent pas.
crunch|Crunch au sol|gainage|abd||0|1|cou|p|Enroule le haut du dos, sans tirer sur la nuque.
genoux|Relevés de genoux suspendu|gainage|abd|av|traction paralleles|2||p|Enroule le bassin en haut, sans balancer.
jambesr|Relevés de jambes tendues suspendu|gainage|abd|av|traction|3|do|p|Monte sans élan, redescends en contrôlant.
ours|Gainage de l'ours|gainage|abd|epa|0|1|po|t|Genoux à deux centimètres du sol, dos plat.
planchl|Planche latérale|oblique|abd||0|1|ep|tu|Corps aligné, bassin haut, coude sous l'épaule.
pallof|Pallof press|oblique|abd||poulie elastique|1||ru|Tends les bras devant toi, résiste à la rotation.
rotmed|Rotations au medecine-ball|oblique|abd||medball|2|do|p|Assis, buste légèrement incliné, tourne depuis les côtes.
valise|Marche valise|oblique|abd,av|dos|halteres kb sac|1||tu|Une seule charge, marche droit sans pencher.
bird|Bird dog|lombaires|lom,abd||0|1||pu|À quatre pattes, tends bras et jambe opposés, bassin immobile.
superm|Superman|lombaires|lom|fes|0|1||t|Sur le ventre, décolle légèrement bras et jambes, nuque longue.
ext45|Extension du buste au banc|lombaires|lom,isc|fes|machines|1|do|r|Descends dos plat, remonte jusqu'à l'alignement, pas plus haut.
fermier|Marche du fermier|porter|av,dos|abd|halteres kb trapbar|1||t|Charges lourdes, épaules basses, petits pas rapides.
jumpsq|Squat sauté|exploBas|qua,fes||0|2|ge,ch,S|p|Saute le plus haut possible, réception souple et silencieuse.
boxj|Saut sur box|exploBas|qua,fes||step|2|ge,ch,S|p|Atterris au centre, pied à plat, redescends en marchant.
broad|Saut en longueur sans élan|exploBas|fes,qua||0|2|ge,ch,S|p|Balance les bras, réception genoux fléchis, tenue deux secondes.
fsaut|Fentes sautées|exploBas|qua,fes||0|3|ge,ch,ha,S|pu|Change de jambe en l'air, réception stable.
pogo|Rebonds de cheville|exploBas|mol||0|1|ch,S|p|Genoux presque tendus, contact au sol le plus court possible.
depth|Saut en contrebas|exploBas|qua,fes||step|3|ge,ch,S|p|Laisse-toi tomber du step, ressaute aussitôt.
swing|Swing kettlebell|exploBas|fes,isc|lom|kb|2|do|r|Coup de hanche sec, bras relâchés, dos plat.
sqvite|Montée rapide depuis une chaise|exploBas|qua,fes||chaise|1||p|Assieds-toi lentement, relève-toi aussi vite que possible, pieds au sol.
sprintc|Sprint en côte|exploBas|fes,qua|mol|cote|2|ch,S|t|Dix secondes à fond, retour en marchant.
slam|Lancer au sol du medecine-ball|exploHaut|dos,abd|epa|medball|1||p|Grandis-toi, puis projette le ballon au sol avec tout le corps.
lancer|Lancer de poitrine au medecine-ball|exploHaut|pec|tri|medball|1||p|Face à un mur solide, pousse le plus vite possible.
pushp|Push press|exploHaut|epa|tri,qua|barre halteres|2|ep,do|r|Petite flexion, pousse avec les jambes, verrouille au-dessus de la tête.
pompex|Pompes explosives|exploHaut|pec|tri|0|2|po,ep|p|Pousse assez vite pour décoller les mains, réception coudes souples.
pompexi|Pompes rapides mains surélevées|exploHaut|pec|tri|chaise|1||p|Descente lente, poussée la plus rapide possible.
manche|Arraché technique au manche|haltArr|epa,dos|qua|barre|1|ep|r|Barre à vide ou manche : apprends la trajectoire près du corps avant de charger.
arrd|Arraché debout|haltArr|dos,fes|epa,qua|barre|2|ep,do,po|r|Accélère après les genoux, réception bras tendus, jambes fléchies.
arrs|Arraché en suspension|haltArr|dos,fes|epa,qua|barre|2|ep,do,po|r|Départ au-dessus des genoux, extension complète avant de passer dessous.
arr|Arraché|haltArr|dos,fes|epa,qua|barre|3|ep,do,ge,ch,po|r|Barre près du corps du sol à la réception en squat complet.
epd|Épaulé debout|haltEpj|fes,dos|qua,epa|barre|2|do,po|r|Extension complète des hanches, coudes rapides sous la barre.
eps|Épaulé en suspension|haltEpj|fes,dos|qua|barre|2|do,po|r|Départ au-dessus des genoux, réception sur les épaules.
epj|Épaulé-jeté|haltEpj|fes,qua|epa,dos|barre|3|do,ge,ch,po,ep|r|Stabilise l'épaulé avant de lancer le jeté.
epjh|Épaulé et poussé aux haltères|haltEpj|fes,epa|qua,tri|halteres kb|1|ep,do|r|Du sol aux épaules, puis au-dessus de la tête, sans coup de reins.
jetd|Jeté debout|haltJet|epa,tri|qua|barre|2|ep,po|r|Petite flexion verticale, pousse fort, reçois la barre bras tendus et genoux souples.
jete|Jeté fente|haltJet|epa,qua|tri|barre+rack|3|ep,ge,po|r|Petite flexion verticale, passe sous la barre en fente, verrouille.
sqar|Squat d'arraché|haltJet|qua,epa|abd|barre+rack|3|ep,ge,ch,po|r|Prise large, barre au-dessus de la nuque, buste droit.
tira|Tirage d'arraché|haltTir|dos,isc|fes|barre|2|do|r|Prise large, extension complète et haussement, sans plier les bras.
tire|Tirage d'épaulé|haltTir|dos,isc|fes|barre|2|do|r|Même départ que l'épaulé, un peu plus lourd, trajectoire proche du corps.
scap|Tractions scapulaires|skillTir|dos||traction|1||p|Bras tendus, abaisse les épaules puis relâche.
tracx|Tractions explosives|skillTir|dos|bic|traction|3|ep,co|p|Tire la poitrine vers la barre le plus vite possible : base du muscle-up.
trarc|Tractions archer|skillTir|dos|bic|traction|3|ep,co|pu|Tire vers une main, l'autre bras reste presque tendu.
frontl|Front lever groupé|skillTir|dos,abd||traction|3|ep|t|Genoux contre la poitrine, dos à l'horizontale, bras tendus.
suspa|Suspension active|skillTir|dos,av||traction|1||t|Bras tendus, épaules engagées loin des oreilles.
appui|Appui tendu aux barres|skillPou|tri,epa||paralleles|1||t|Bras verrouillés, épaules basses, corps droit.
lsit|L-sit|skillPou|abd,tri||paralleles|2|ha|t|Bras tendus, jambes à l'horizontale. Commence genoux pliés.
grue|Équilibre de la grue|skillPou|epa,abd||0|2|po|t|Genoux sur les bras, penche-toi jusqu'à décoller les pieds.
hsmur|Équilibre face au mur|skillPou|epa|abd|mur|2|po,ep|t|Ventre au mur, corps droit, pousse le sol.
tuckp|Planche groupée|skillPou|epa,abd||0|3|po,ep|t|Bras tendus, genoux contre la poitrine, pieds décollés.
unijam|Équilibre sur une jambe|equilibre|mol||0|1||tu|Près d'un appui. Ferme les yeux quand c'est facile.
tandem|Marche talon-pointe|equilibre|mol||0|1||t|Pose le talon juste devant la pointe, regard loin devant.
levee|Lever de chaise|equilibre|qua,fes||chaise|1||p|Bras croisés, lève-toi et rassieds-toi sans t'aider des mains.
jackd|Pas chassés bras levés|condi|qua,epa||0|1||t|Un pas de côté à la fois, bras au-dessus de la tête.
jack|Jumping jacks|condi|mol,epa||0|1|ch,S|t|Rythme régulier, réception souple.
burpd|Burpees sans saut|condi|pec,qua|abd|0|1|po|t|Un pied après l'autre, remonte sans sauter.
burp|Burpees|condi|pec,qua|abd|0|2|po,ge,S|t|Poitrine vers le sol, saute en haut, garde un rythme tenable.
grimp|Grimpeur|condi|abd|epa,qua|0|1|po|t|Mains sous les épaules, genoux vers la poitrine.
genh|Montées de genoux|condi|qua|mol|0|1|ge,ch,S|t|Buste droit, genoux à hauteur de hanches.
marchg|Marche rapide genoux hauts|condi|qua||0|1||t|Sur place, bras actifs, buste droit.
patin|Patineur|condi|fes,qua||0|2|ge,ch,S|t|Saute d'une jambe à l'autre, réception stable.
boxe|Boxe dans le vide|condi|epa|abd|0|1||t|Coups vifs, garde haute, pieds toujours actifs.
cordec|Corde à sauter|condi|mol||corde|2|ch,ge,S|t|Petits sauts, poignets qui tournent, épaules relâchées.
thrust|Thrusters|condi|qua,epa|tri|halteres|2|ge,ep|t|Enchaîne le squat et le développé, avec une charge légère.
oursm|Marche de l'ours|condi|epa,abd||0|2|po|t|Genoux près du sol, avance bras et jambe opposés.
swingc|Swings légers|condi|fes,isc||kb|2|do|t|Coup de hanche, souffle à chaque montée.
marches|Montées de marches|condi|qua,fes||cote step|1|ge|t|Pied entier sur la marche, rythme régulier.
wallb|Wall balls|condi|qua,epa||medball+mur|2|ge,ep|t|Squat, puis lance le ballon haut contre le mur.
nh90|Rotations de hanches 90/90|mobH|fes||0|1|ge|t|Assis, bascule les deux genoux d'un côté à l'autre.
flech|Étirement du fléchisseur de hanche|mobH|qua||0|1||tu|Genou au sol, bassin rentré, avance légèrement.
fentet|Fente avec rotation|mobH|fes,dos||0|1||tu|Grande fente, main au sol, l'autre bras vers le plafond.
pigeon|Pigeon allongé|mobH|fes||0|1||tu|Sur le dos, cheville sur le genou opposé, ramène la cuisse.
sqtenu|Squat profond tenu|mobH|qua||0|1|ge|t|Talons au sol, coudes contre les genoux. Tiens-toi à un support si besoin.
adduc|Balancier des adducteurs|mobH|fes||0|1||tu|À quatre pattes, une jambe tendue sur le côté, recule les hanches.
ischet|Étirement des ischios allongé|mobH|isc||0|1||tu|Sur le dos, tends la jambe vers le plafond, genou souple.
chatv|Chat-vache|mobC|dos||0|1||t|Enroule puis creuse le dos avec la respiration.
livre|Rotation thoracique allongée|mobC|dos||0|1||tu|Sur le côté, ouvre le bras vers l'arrière, suis la main du regard.
sphinx|Sphinx|mobC|lom||0|1|do|t|Avant-bras au sol, ouvre la poitrine, fessiers relâchés.
enfant|Posture de l'enfant|mobC|dos||0|1||t|Fessiers vers les talons, bras loin devant.
extth|Extension thoracique sur support|mobC|dos||chaise|1||t|Mains sur le support, laisse descendre la poitrine.
torsion|Torsion allongée|mobC|lom||0|1||tu|Sur le dos, genoux d'un côté, épaules au sol.
anges|Glissés des bras au mur|mobE|epa||mur|1||t|Dos au mur, bras qui montent et descendent en gardant le contact.
disloc|Passages d'épaules à l'élastique|mobE|epa||elastique|1||t|Prise large, passe l'élastique de l'avant vers l'arrière, bras tendus.
pecmur|Étirement des pectoraux|mobE|pec||mur|1||tu|Avant-bras contre le mur, tourne le buste à l'opposé.
cercle|Grands cercles d'épaules|mobE|epa||0|1||tu|Le plus grand cercle possible, lentement, sans bouger le buste.
cheviet|Genou au mur|mobA|mol||mur|1||tu|Pied à dix centimètres du mur, genou vers le mur, talon au sol.
molet|Étirement des mollets|mobA|mol||mur|1||tu|Jambe arrière tendue, talon au sol.
coudou|Mobilité douce du cou|mobE|epa||0|1||t|Oui, non, oreille vers l'épaule. Lentement, sans forcer.
poignm|Mobilité des poignets|mobE|av||0|1||t|À quatre pattes, appuis légers dans toutes les directions.
`;
  const EXOS = {};
  for (const l of BRUT.trim().split("\n")) {
    const [id, n, f, p, s, m, niv, tags, mode, c] = l.split("|"),
      T = tags ? tags.split(",") : [];
    EXOS[id] = {
      id,
      n,
      f,
      p: p.split(","),
      s: s ? s.split(",") : [],
      m: m === "0" ? null : m.split(" ").map(x => x.split("+")),
      niv: +niv,
      tags: T.filter(t => t !== "S"),
      saut: T.includes("S"),
      charge: mode[0] === "r",
      temps: mode[0] === "t",
      uni: mode.includes("u"),
      c
    };
  }
  const FAMILLES = {
    squat: "Squat",
    charniere: "Hanches et ischios",
    fente: "Fentes",
    pousseeH: "Poussée horizontale",
    pousseeV: "Poussée verticale",
    tirageV: "Tirage vertical",
    tirageH: "Tirage horizontal",
    dosArr: "Arrière d'épaule",
    lateral: "Épaules, isolation",
    pecIso: "Pectoraux, isolation",
    biceps: "Biceps",
    triceps: "Triceps",
    quadri: "Quadriceps, isolation",
    ischio: "Ischios, isolation",
    fessier: "Fessiers, isolation",
    mollet: "Mollets",
    gainage: "Gainage",
    oblique: "Obliques",
    lombaires: "Lombaires",
    porter: "Porter",
    exploBas: "Explosivité, jambes",
    exploHaut: "Explosivité, haut du corps",
    haltArr: "Arraché",
    haltEpj: "Épaulé",
    haltJet: "Jeté et squat d'arraché",
    haltTir: "Tirages d'haltérophilie",
    skillTir: "Figures de tirage",
    skillPou: "Figures d'appui",
    equilibre: "Équilibre",
    condi: "Conditionnement",
    mobH: "Mobilité des hanches",
    mobC: "Mobilité de la colonne",
    mobE: "Mobilité des épaules",
    mobA: "Mobilité des chevilles"
  };

  /* ============ Les formules, chacune avec sa source (voir SOURCES) ============ */
  const SOURCES = {
    acsm26: [
      "ACSM, 2026. Position stand sur la musculation (137 revues systématiques)",
      "https://acsm.org/resistance-training-guidelines-update-2026/",
      "Environ 10 séries par muscle et par semaine pour le volume musculaire. Environ 80 % du maximum pour la force, 30 à 70 % pour la puissance. Chaque grand groupe au moins deux fois par semaine. Aller à l'échec n'apporte pas d'avantage constant."
    ],
    oms20: [
      "OMS, 2020. Lignes directrices sur l'activité physique",
      "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7719906/",
      "Adultes : 150 à 300 minutes modérées par semaine, ou 75 à 150 minutes soutenues, et du renforcement au moins deux jours. Dès 65 ans : équilibre et force au moins trois jours. Enfants et adolescents : 60 minutes par jour en moyenne."
    ],
    freq16: [
      "Schoenfeld et coll., 2016. Fréquence d'entraînement",
      "https://pubmed.ncbi.nlm.nih.gov/27102172/",
      "Deux fois par semaine et par muscle fait mieux qu'une à volume égal. Une revue de 2019 des mêmes auteurs est plus réservée."
    ],
    vol17: [
      "Schoenfeld et coll., 2017. Volume hebdomadaire",
      "https://core.ac.uk/download/200371264.pdf",
      "Le muscle gagné augmente avec le nombre de séries par semaine. Le seuil exact reste incertain."
    ],
    charge17: [
      "Schoenfeld et coll., 2017. Charges lourdes ou légères",
      "https://pubmed.ncbi.nlm.nih.gov/28834797/",
      "Volume musculaire comparable avec des charges légères ou lourdes. La force maximale, elle, progresse mieux avec du lourd."
    ],
    repos24: [
      "Singer et coll., 2024. Repos entre les séries",
      "https://pubmed.ncbi.nlm.nih.gov/39205815/",
      "Petit avantage à se reposer plus de 60 secondes. Pas de différence nette au-delà de 90 secondes pour le volume musculaire."
    ],
    sexe20: [
      "Roberts et coll., 2020. Femmes, hommes et musculation",
      "https://pubmed.ncbi.nlm.nih.gov/32218059/",
      "Gains relatifs de muscle comparables. Les femmes gagnent relativement plus de force du haut du corps."
    ],
    garber11: [
      "ACSM, 2011. Zones d'intensité cardio (Garber et coll.)",
      "https://pubmed.ncbi.nlm.nih.gov/21694556/",
      "Modéré : 64 à 76 % de la fréquence cardiaque maximale. Soutenu : 77 à 95 %."
    ],
    tanaka01: [
      "Tanaka et coll., 2001. Fréquence cardiaque maximale",
      "https://pubmed.ncbi.nlm.nih.gov/11153730/",
      "208 − 0,7 × âge. Écart type d'environ 10 battements : une estimation, pas une mesure."
    ],
    mifflin90: [
      "Mifflin et coll., 1990. Dépense de repos",
      "https://pubmed.ncbi.nlm.nih.gov/2305711/",
      "10 × poids + 6,25 × taille − 5 × âge, puis + 5 (homme) ou − 161 (femme). Établie de 19 à 78 ans."
    ],
    fao01: [
      "FAO, OMS, UNU, 2001. Niveaux d'activité",
      "https://www.fao.org/4/Y5686e/y5686e07.htm",
      "Sédentaire ou léger : 1,40 à 1,69. Actif : 1,70 à 1,99. Très actif : 2,00 à 2,39."
    ],
    morton18: [
      "Morton et coll., 2018. Protéines",
      "https://pubmed.ncbi.nlm.nih.gov/28698222/",
      "Au-delà d'environ 1,6 g par kilo et par jour, pas de gain supplémentaire net de masse maigre. Le seuil est discuté."
    ],
    iraki19: [
      "Iraki et coll., 2019. Prise de masse",
      "https://pubmed.ncbi.nlm.nih.gov/31247944/",
      "10 à 20 % au-dessus du maintien, 0,25 à 0,5 % du poids par semaine, 1,6 à 2,2 g de protéines et 0,5 à 1,5 g de lipides par kilo. Moins pour les pratiquants avancés."
    ],
    garthe11: [
      "Garthe et coll., 2011. Vitesse de perte de poids",
      "https://www.paulogentil.com/pdf/Effect%20of%20Two%20Different%20Weight-Loss%20Rates%20on%20Body%20Composition%20and%20Strength%20and%20Power-Related%20Performance%20in%20Elite%20Athletes.pdf",
      "Chez des athlètes, perdre 0,7 % du poids par semaine préserve mieux la masse maigre que 1,4 %. Petit effectif."
    ],
    nice25: [
      "NICE, 2025. Rapport taille sur stature",
      "https://www.nice.org.uk/guidance/NG246/chapter/Identifying-and-assessing-overweight-obesity-and-central-adiposity",
      "0,4 à 0,49 : pas de risque accru. 0,5 à 0,59 : risque accru. 0,6 et plus : risque élevé. Pour un IMC sous 35."
    ],
    imc: [
      "OMS. Surpoids et obésité",
      "https://www.who.int/mediacentre/factsheets/fs311/fr/",
      "Adultes : surpoids dès 25, obésité dès 30. L'IMC ne distingue pas le muscle du gras."
    ],
    navyh: [
      "Hodgdon et Beckett, 1984. Masse grasse, hommes",
      "https://apps.dtic.mil/sti/pdfs/ADA143890.pdf",
      "Cou, ventre au nombril et stature. Erreur type d'environ 3,5 points."
    ],
    navyf: [
      "Hodgdon et Beckett, 1984. Masse grasse, femmes",
      "https://apps.dtic.mil/sti/pdfs/ADA146456.pdf",
      "Cou, taille, hanches et stature. Erreur type d'environ 3,6 points."
    ],
    epley: [
      "Epley, 1985, et Robergs, 2006. Maximum estimé",
      "https://www.unm.edu/~rrobergs/478RMStrengthPrediction.pdf",
      "Charge × (1 + répétitions ÷ 30). À réserver aux séries de 10 répétitions au plus."
    ],
    has22: [
      "HAS, 2022. Activité physique, grossesse et post-partum",
      "https://www.has-sante.fr/upload/docs/application/pdf/2022-08/synthese_aps_grossesse_post_partum_vf.pdf",
      "Consultation postnatale avant de reprendre. Course et sauts seulement après la rééducation périnéale et le constat d'une fonction normale."
    ],
    jeunes14: [
      "Lloyd et coll., 2014. Musculation des jeunes",
      "https://pubmed.ncbi.nlm.nih.gov/24055781/",
      "Consensus international : bénéfique si l'encadrement est qualifié et la technique prioritaire."
    ]
  };
  /* Ce que l'appli décide sans qu'une étude fixe le chiffre. Dit tel quel à l'écran. */
  const CHOIX_APPLI = [
    "Le nombre exact de séries visé selon ton niveau, de part et d'autre des 10 de l'ACSM.",
    "Les muscles secondaires comptés pour une demi-série.",
    "Le feu vert, orange ou rouge de la forme du jour, calculé avec ton sommeil, ton énergie et tes courbatures.",
    "Les semaines allégées, leur rythme et leur dosage.",
    "Les répétitions gardées en réserve semaine après semaine.",
    "La progression de 8 % par semaine en course, et la durée des sorties longues.",
    "Les limites plus prudentes avant 18 ans et après 65 ans.",
    "Le tri des exercices selon tes articulations sensibles : un filtre de prudence, pas un avis médical.",
    "L'équivalence de 7 700 kcal par kilo de poids, une approximation qui se corrige avec ta vraie courbe."
  ];

  const r1 = x => Math.round(x * 10) / 10,
    borne = (x, a, b) => Math.min(b, Math.max(a, x));
  const imc = (kg, cm) => kg / (cm / 100) ** 2;
  const imcDit = v =>
    v < 18.5
      ? "sous 18,5 : insuffisance pondérale"
      : v < 25
        ? "entre 18,5 et 25"
        : v < 30
          ? "25 ou plus : surpoids"
          : "30 ou plus : obésité";
  const ratioDit = v =>
    v < 0.4 ? "sous 0,4" : v < 0.5 ? "pas de risque accru" : v < 0.6 ? "risque accru" : "risque élevé";
  /* Densité corporelle, puis équation de Siri. Hommes : ventre. Femmes : taille et hanches. */
  function masseGrasse(sexe, cm, m) {
    let d;
    if (sexe === "h") {
      const x = m.ventre - m.cou;
      if (!(x > 0)) return null;
      d = 1.0324 - 0.19077 * Math.log10(x) + 0.15456 * Math.log10(cm);
    } else if (sexe === "f") {
      const x = m.taille + m.hanches - m.cou;
      if (!(x > 0)) return null;
      d = 1.29579 - 0.35004 * Math.log10(x) + 0.221 * Math.log10(cm);
    } else return null;
    const g = 495 / d - 450;
    return isFinite(g) && g > 2 && g < 65 ? g : null;
  }
  const fcMax = age => Math.round(208 - 0.7 * age);
  const ZONES = {
    leger: [0.5, 0.63, "Très facile", "tu peux chanter"],
    modere: [0.64, 0.76, "Modéré", "tu peux parler en phrases"],
    soutenu: [0.77, 0.95, "Soutenu", "quelques mots à la fois"]
  };
  const zoneBpm = (z, age) => ZONES[z].slice(0, 2).map(p => Math.round(fcMax(age) * p));
  const max1 = (kg, reps) => (kg > 0 && reps > 0 && reps <= 10 ? (reps === 1 ? kg : kg * (1 + reps / 30)) : null);
  /* Sexe non précisé : la moyenne des deux constantes, donc une marge plus large. */
  const repos24h = (sexe, kg, cm, age) => 10 * kg + 6.25 * cm - 5 * age + ({ h: 5, f: -161 }[sexe] ?? -78);
  const ACTIVITE = [
    [1.45, "Assis presque toute la journée"],
    [1.6, "Assis, avec un peu de marche"],
    [1.8, "Souvent debout ou en mouvement"],
    [2.0, "Travail physique"]
  ];
  function nutrition({ sexe, kg, cm, age, pal, objectif, niveau }) {
    if (age < 18 || !(kg > 0) || !(cm > 0)) return null;
    const base = repos24h(sexe, kg, cm, age),
      maintien = base * pal,
      maigre = imc(kg, cm) < 18.5;
    let cible = maintien,
      vit = [0, 0],
      sens = 0;
    if (objectif === "muscle") {
      sens = 1;
      const p = niveau >= 3 ? 0.05 : 0.1;
      cible = maintien * (1 + p);
      vit = niveau >= 3 ? [0.1, 0.25] : [0.25, 0.5];
    }
    if (objectif === "gras" && !maigre) {
      sens = -1;
      const manque = Math.min((0.006 * kg * 7700) / 7, maintien * 0.25);
      cible = Math.max(maintien - manque, base);
      vit = [-0.7, -0.5];
    }
    const ref = imc(kg, cm) > 30 ? 25 * (cm / 100) ** 2 : kg,
      prot = Math.round(ref * (sens < 0 ? 2 : 1.6)),
      lip = Math.round(ref * (sens < 0 ? 0.8 : 1));
    return {
      base: Math.round(base),
      maintien: Math.round(maintien / 10) * 10,
      cible: Math.round(cible / 10) * 10,
      prot,
      lip,
      gluc: Math.max(0, Math.round((cible - prot * 4 - lip * 9) / 4)),
      vit,
      sens,
      maigre,
      ref: ref !== kg
    };
  }
  /* ----- La courbe de poids : tendance lissée, puis vitesse sur les 28 derniers jours ----- */
  const jourN = d => Math.round(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 864e5);
  function tendance(L) {
    let t = null,
      av = null;
    return L.map(({ d, v }) => {
      const j = jourN(d);
      if (t === null) t = v;
      else {
        const a = 1 - 0.9 ** Math.max(1, j - av);
        t += a * (v - t);
      }
      av = j;
      return { d, v, t };
    });
  }
  function vitesse(L, jours = 28) {
    if (!L.length) return null;
    const fin = jourN(L[L.length - 1].d),
      P = L.filter(x => fin - jourN(x.d) <= jours);
    if (P.length < 4 || fin - jourN(P[0].d) < 10) return null;
    const X = P.map(p => jourN(p.d)),
      mx = X.reduce((a, b) => a + b) / X.length,
      my = P.reduce((a, p) => a + p.v, 0) / P.length;
    const n = P.reduce((a, p, i) => a + (X[i] - mx) * (p.v - my), 0),
      q = X.reduce((a, x) => a + (x - mx) ** 2, 0);
    return q ? (n / q) * 7 : null;
  }

  /* ============ Le moteur : d'un profil à un programme complet ============
   creer(P) rend { erreurs } ou un programme. Aucune dépendance à la page : tests.js le lance tel quel.
   P : { sexe, age, taille, poids, niveau 0-3, objectif, distance, km, jours:[{j,lieu}], duree, semaines, matos:{lieu:[…]},
         limites:[…], sansSaut, situation, alerte, accord, priorites:[…], decoupe, moyen, supersets, exclus:[…], graine } */

  const OBJECTIFS = {
    muscle: ["Prendre du muscle", "Volume musculaire, 6 à 15 répétitions"],
    gras: ["Perdre du gras", "Garder le muscle, bouger plus"],
    recomp: ["Tonifier, recomposer", "Plus de muscle, un peu moins de gras"],
    force: ["Gagner en force", "Charges lourdes, peu de répétitions"],
    puissance: ["Explosivité et détente", "Sauts, lancers, vitesse de barre"],
    haltero: ["Haltérophilie", "Arraché, épaulé-jeté, squat"],
    callisthenie: ["Callisthénie", "Tractions, dips, figures au poids du corps"],
    course: ["Courir", "5 km, 10 km, semi ou marathon"],
    hybride: ["Force et course", "Les deux dans la même semaine"],
    condi: ["Cardio et souffle", "Circuits et fractionné"],
    sante: ["Santé et remise en forme", "Un peu de tout, sans se casser"],
    mobilite: ["Mobilité et posture", "Souplesse active, dos et hanches"]
  };
  const NIVEAUX = [
    ["Je débute ou je reprends", "Moins de 3 mois réguliers"],
    ["Débutant régulier", "3 mois à 1 an"],
    ["Intermédiaire", "1 à 3 ans"],
    ["Avancé", "Plus de 3 ans"]
  ];
  const DISTANCES = {
    5: ["5 km", 50, 12],
    10: ["10 km", 75, 20],
    21: ["Semi-marathon", 115, 30],
    42: ["Marathon", 165, 42]
  }; // nom, sortie longue visée en minutes, km par semaine conseillés au départ
  const DECOUPES = {
    auto: "Choisi par l'appli",
    fb: "Corps entier",
    hb: "Haut et bas",
    ppl: "Pousser, tirer, jambes",
    split: "Un ou deux muscles par jour"
  };
  const MOYENS = {
    auto: "Au choix de l'appli",
    course: "Course",
    marche: "Marche",
    velo: "Vélo",
    rameur: "Rameur",
    elliptique: "Elliptique",
    natation: "Natation",
    cordec: "Corde à sauter"
  };
  const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

  const TYPES = {
    fbA: ["Corps entier A", "fb"],
    fbB: ["Corps entier B", "fb"],
    fbC: ["Corps entier C", "fb"],
    hautA: ["Haut du corps A", "haut"],
    hautB: ["Haut du corps B", "haut"],
    basA: ["Bas du corps A", "bas"],
    basB: ["Bas du corps B", "bas"],
    pushA: ["Pousser A", "haut"],
    pushB: ["Pousser B", "haut"],
    pullA: ["Tirer A", "haut"],
    pullB: ["Tirer B", "haut"],
    jambesA: ["Jambes A", "bas"],
    jambesB: ["Jambes B", "bas"],
    sPec: ["Pectoraux et triceps", "haut"],
    sDos: ["Dos et biceps", "haut"],
    sJam: ["Jambes", "bas"],
    sEpa: ["Épaules et abdos", "haut"],
    sBras: ["Bras et points faibles", "haut"],
    puisA: ["Explosivité A", "fb"],
    puisB: ["Explosivité B", "fb"],
    haltA: ["Arraché et squat", "fb"],
    haltB: ["Épaulé-jeté et tirage", "fb"],
    haltC: ["Technique et squat", "fb"],
    calA: ["Tirer et figures", "haut"],
    calB: ["Pousser et figures", "haut"],
    calC: ["Jambes et gainage", "bas"],
    calF: ["Corps entier callisthénie", "fb"],
    hiit: ["Circuit", "hiit"],
    facile: ["Endurance facile", "cardio"],
    qualite: ["Fractionné", "cardio"],
    seuil: ["Allure soutenue", "cardio"],
    long: ["Sortie longue", "cardio"],
    mob: ["Mobilité et récupération", "mob"]
  };
  /* Les exercices piliers de chaque séance, du plus important au moins important. Le reste est ajouté selon le temps et les muscles en retard. */
  const TRAMES = {
    fbA: ["squat", "pousseeH", "tirageH", "charniere", "gainage"],
    fbB: ["charniere", "tirageV", "pousseeV", "fente", "oblique"],
    fbC: ["fente", "pousseeH", "tirageV", "charniere", "gainage"],
    hautA: ["pousseeH", "tirageH", "pousseeV", "tirageV"],
    hautB: ["tirageV", "pousseeH", "tirageH", "lateral"],
    basA: ["squat", "charniere", "fente", "gainage"],
    basB: ["charniere", "fente", "squat", "oblique"],
    pushA: ["pousseeH", "pousseeV", "pousseeH", "triceps"],
    pushB: ["pousseeV", "pousseeH", "lateral", "triceps"],
    pullA: ["tirageV", "tirageH", "dosArr", "biceps"],
    pullB: ["tirageH", "tirageV", "biceps", "dosArr"],
    jambesA: ["squat", "charniere", "fente", "mollet"],
    jambesB: ["charniere", "squat", "ischio", "mollet"],
    sPec: ["pousseeH", "pousseeH", "pecIso", "triceps"],
    sDos: ["tirageV", "tirageH", "tirageH", "biceps"],
    sJam: ["squat", "charniere", "fente", "mollet"],
    sEpa: ["pousseeV", "lateral", "dosArr", "gainage"],
    sBras: ["biceps", "triceps", "biceps", "triceps"],
    puisA: ["exploBas", "exploHaut", "squat", "tirageV", "gainage"],
    puisB: ["exploHaut", "exploBas", "charniere", "pousseeH", "oblique"],
    haltA: ["haltArr", "haltTir", "squat", "gainage"],
    haltB: ["haltEpj", "haltJet", "charniere", "tirageH"],
    haltC: ["haltArr", "haltEpj", "squat", "lombaires"],
    calA: ["skillTir", "tirageV", "tirageH", "pousseeH", "gainage"],
    calB: ["skillPou", "pousseeH", "pousseeV", "tirageV", "gainage"],
    calC: ["fente", "charniere", "squat", "gainage"],
    calF: ["skillTir", "tirageV", "pousseeH", "fente", "gainage"]
  };
  /* Ce qu'une séance accepte en complément, muscle par muscle. */
  const COMPL = {
    pec: ["pecIso", "pousseeH"],
    dos: ["tirageH", "tirageV", "dosArr"],
    epa: ["lateral", "dosArr", "pousseeV"],
    bic: ["biceps"],
    tri: ["triceps"],
    qua: ["quadri", "fente", "squat"],
    isc: ["ischio", "charniere"],
    fes: ["fessier", "charniere"],
    mol: ["mollet"],
    abd: ["gainage", "oblique"]
  };
  const ZONE_MUSCLES = {
    fb: ["dos", "pec", "qua", "isc", "fes", "epa", "abd", "bic", "tri", "mol"],
    haut: ["dos", "pec", "epa", "bic", "tri", "abd"],
    bas: ["qua", "isc", "fes", "mol", "abd"]
  };
  const PERMIS = {
    pushA: ["pec", "epa", "tri"],
    pushB: ["pec", "epa", "tri"],
    pullA: ["dos", "bic", "epa"],
    pullB: ["dos", "bic", "epa"],
    sPec: ["pec", "tri"],
    sDos: ["dos", "bic"],
    sEpa: ["epa", "abd"],
    sBras: ["bic", "tri", "epa", "pec", "dos"],
    haltA: ["abd", "epa", "qua"],
    haltB: ["dos", "abd", "fes"],
    haltC: ["abd", "dos", "isc"]
  };
  /* Sans exercice possible dans une famille, on passe à la suivante. */
  const SECOURS = {
    squat: ["fente", "charniere"],
    fente: ["squat", "fessier", "charniere"],
    charniere: ["fessier", "ischio"],
    pousseeH: ["pecIso", "triceps"],
    pousseeV: ["lateral", "dosArr"],
    tirageV: ["tirageH", "dosArr"],
    tirageH: ["tirageV", "dosArr"],
    dosArr: ["tirageH"],
    lateral: ["dosArr", "pousseeV"],
    pecIso: ["pousseeH"],
    biceps: ["tirageH"],
    triceps: ["pousseeH"],
    quadri: ["fente"],
    ischio: ["charniere"],
    fessier: ["charniere"],
    mollet: [],
    gainage: ["oblique"],
    oblique: ["gainage"],
    lombaires: ["gainage"],
    exploBas: ["squat"],
    exploHaut: ["pousseeH"],
    haltArr: ["exploBas"],
    haltEpj: ["exploBas"],
    haltJet: ["pousseeV", "exploHaut"],
    haltTir: ["charniere"],
    skillTir: ["tirageV", "dosArr"],
    skillPou: ["pousseeH"]
  };

  /* Séries visées par muscle et par semaine, du niveau 0 au niveau 3. L'ACSM donne environ 10 ; le reste est un choix de l'appli. */
  const VOLUME = {
    muscle: [7, 10, 13, 16],
    force: [6, 8, 9, 10],
    gras: [6, 9, 10, 12],
    recomp: [7, 10, 12, 14],
    sante: [4, 6, 7, 8],
    puissance: [4, 6, 8, 8],
    haltero: [4, 5, 6, 7],
    callisthenie: [6, 9, 11, 13],
    course: [3, 4, 5, 5],
    hybride: [5, 7, 9, 10],
    condi: [4, 6, 7, 8],
    mobilite: [4, 4, 5, 5]
  };
  const PART = { pec: 1, dos: 1, qua: 1, isc: 0.8, fes: 1, epa: 0.8, bic: 0.7, tri: 0.7, mol: 0.5, abd: 0.6 };

  /* ----- Hasard reproductible : la même graine redonne le même programme ----- */
  function des(g) {
    let a = g >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ----- Ce qui est faisable ici, avec ce corps ----- */
  const matosDe = (P, lieu) => new Set([...(P.matos?.[lieu] || []), ...(IMPLICITE[lieu] || [])]);
  const sansSaut = P =>
    P.sansSaut || P.age >= 65 || P.situation === "postpartum" || imc(P.poids || 70, P.taille || 175) >= 35;
  function possible(e, P, lieu) {
    if (e.m) {
      const M = matosDe(P, lieu);
      if (!e.m.some(c => c.every(x => M.has(x)))) return false;
    }
    if (e.tags.some(t => P.limites?.includes(t))) return false;
    if (e.saut && sansSaut(P)) return false;
    if (P.exclus?.includes(e.id)) return false;
    if (P.age >= 65 && ["burpd", "grimp", "oursm", "grue", "hsmur"].includes(e.id)) return false;
    if (P.situation === "postpartum" && ["crunch", "hollow", "jambesr", "genoux", "roue", "crunchp"].includes(e.id))
      return false;
    return (
      e.niv <= (P.age < 16 || P.age >= 70 ? 2 : [1, 2, 2, 3][P.niveau]) && !(P.age >= 70 && e.niv > 1 && P.niveau < 2)
    );
  }
  const LESTABLE = new Set(["barre", "halteres", "kb", "poulie", "machines", "presse", "smith", "trapbar"]);
  /* Le matériel réellement employé ici : la première combinaison disponible. */
  const outil = (e, P, lieu) => {
    if (!e.m) return [];
    const M = matosDe(P, lieu);
    return e.m.find(c => c.every(x => M.has(x))) || [];
  };
  function interet(e, P, lieu, role) {
    const o = P.objectif,
      chargeIci = e.charge && outil(e, P, lieu).some(x => LESTABLE.has(x));
    let n = 0;
    if (["muscle", "force", "gras", "recomp", "hybride", "puissance", "haltero", "sante", "course"].includes(o))
      n += chargeIci ? 3 : e.charge ? 1 : 0;
    if (o === "callisthenie") n += e.charge ? -2 : 3;
    if (o === "force" || o === "haltero") n += outil(e, P, lieu).includes("barre") && role === "p" ? 4 : 0;
    n += P.niveau === 0 ? (e.niv === 1 ? 1 : -2) : 1.2 * e.niv - (e.niv > P.niveau ? 1.5 : 0);
    if (P.age >= 65) n += outil(e, P, lieu).some(x => ["machines", "poulie", "presse", "chaise"].includes(x)) ? 2 : 0;
    if (P.niveau >= 2 && ["pompesm", "pompesg", "planchg", "sqbox", "sdtup", "pont"].includes(e.id)) n -= 3;
    if (["pompesm", "sqbox"].includes(e.id) && P.age < 60 && !P.limites?.length) n -= 2;
    if (P.niveau >= 2 && ["pompesi", "tracn", "scap", "suspa", "manche", "dipsb"].includes(e.id)) n -= 4;
    if (role !== "i" && ["murale", "brast", "pullt", "goodm"].includes(e.id)) n -= 4; // utiles, mais pas comme exercice pilier
    if (role === "p" && e.uni) n -= 2;
    if (["landm", "sqsmith", "tracn"].includes(e.id)) n -= 1;
    return n;
  }
  function candidats(fam, P, lieu, role) {
    return Object.values(EXOS)
      .filter(e => e.f === fam && possible(e, P, lieu))
      .map(e => [e, interet(e, P, lieu, role)])
      .sort((a, b) => b[1] - a[1]);
  }
  /* Pour remplacer un exercice : même famille d'abord, puis mêmes muscles. */
  function alternatives(id, P, lieu, pris = []) {
    const e = EXOS[id],
      ok = x => x.id !== id && !pris.includes(x.id) && possible(x, P, lieu);
    const A = Object.values(EXOS).filter(x => ok(x) && x.f === e.f),
      force = new Set(Object.values(COMPL).flat());
    const B = force.has(e.f)
      ? Object.values(EXOS).filter(x => ok(x) && x.f !== e.f && force.has(x.f) && x.p[0] === e.p[0])
      : [];
    const tri = L => L.sort((a, b) => interet(b, P, lieu, "s") - interet(a, P, lieu, "s"));
    return [...tri(A), ...tri(B)].slice(0, 14);
  }

  /* ----- Combien de séances de chaque sorte ----- */
  function decouper(n, P) {
    const L = P.niveau,
      d = P.decoupe || "auto";
    if (!n) return [];
    if (P.objectif === "puissance") return Array.from({ length: n }, (_, i) => ["puisA", "puisB"][i % 2]);
    if (P.objectif === "haltero") return Array.from({ length: n }, (_, i) => ["haltA", "haltB", "haltC"][i % 3]);
    if (P.objectif === "callisthenie" && d === "auto")
      return n < 3
        ? Array(n).fill("calF")
        : n === 3
          ? ["calA", "calC", "calB"]
          : n === 4
            ? ["calA", "calC", "calB", "calF"]
            : ["calA", "calB", "calC", "calA", "calB"].slice(0, n);
    const fb = ["fbA", "fbB", "fbC"],
      choix = {
        fb: Array.from({ length: n }, (_, i) => (n === 2 ? fb[i] : fb[i % 3])),
        hb: n === 1 ? ["fbA"] : ["hautA", "basA", "hautB", "basB", "hautA", "basA"].slice(0, n),
        ppl:
          n < 3
            ? fb.slice(0, n)
            : n === 3
              ? ["pushA", "jambesA", "pullA"]
              : n === 4
                ? ["pushA", "pullA", "jambesA", "hautB"]
                : n === 5
                  ? ["pushA", "pullA", "jambesA", "hautB", "basB"]
                  : ["pushA", "pullA", "jambesA", "pushB", "pullB", "jambesB"],
        split:
          n < 3
            ? fb.slice(0, n)
            : n === 3
              ? ["sPec", "sJam", "sDos"]
              : n === 4
                ? ["sPec", "sDos", "sJam", "sEpa"]
                : n === 5
                  ? ["sPec", "sDos", "sJam", "sEpa", "sBras"]
                  : ["sPec", "sDos", "sJam", "sEpa", "sBras", "jambesB"]
      };
    if (d !== "auto") return choix[d];
    return n <= 3 ? choix.fb : n === 4 ? (L === 0 ? choix.fb : choix.hb) : choix.ppl;
  }
  function repartir(P) {
    const n = P.jours.length,
      L = P.niveau,
      o = P.objectif,
      plus = (k, reste) => {
        const R = [];
        for (let i = 0; i < n - k; i++) R.push(reste[i % reste.length]);
        return [...decouper(k, P), ...R];
      };
    const cap = {
      muscle: [3, 4, 5, 6],
      recomp: [3, 4, 4, 5],
      force: [3, 4, 4, 5],
      puissance: [2, 3, 3, 4],
      haltero: [2, 3, 4, 5],
      callisthenie: [3, 4, 4, 5]
    }[o];
    if (cap) return plus(Math.min(n, cap[L]), n - cap[L] > 1 ? ["facile", "mob"] : [o === "recomp" ? "facile" : "mob"]);
    const T = {
        gras: [1, 2, 2, 3, 3, 4, 4],
        sante: [1, 2, 2, 2, 2, 3, 3],
        condi: [0, 1, 1, 2, 2, 2, 2],
        course: [0, 0, 0, 1, 1, 2, 2],
        hybride: [1, 1, 2, 2, 3, 3, 3],
        mobilite: [0, 0, 1, 1, 2, 2, 2]
      }[o],
      k = Math.min(T[n - 1], L === 0 ? 3 : 6),
      reste = {
        gras: ["facile", L ? "hiit" : "facile", "mob"],
        sante: ["facile", "facile", "mob", "facile"],
        condi: ["hiit", "facile", "qualite", "mob", "facile"],
        mobilite: ["mob"],
        hybride: ["qualite", "long", "facile", "mob"],
        course:
          n === 1 ? ["facile"] : n === 2 ? ["qualite", "long"] : ["qualite", "long", "facile", "seuil", "facile", "mob"]
      }[o];
    const R = plus(k, reste);
    if (P.age >= 65) return R.map(t => (t === "hiit" ? "facile" : t));
    return L === 0 ? R.map(t => (t === "seuil" ? "facile" : t)) : R;
  }

  /* ----- Quel type, quel jour : on essaie les ordres et on garde celui qui laisse récupérer ----- */
  const DUR = { fb: 2, bas: 2, haut: 2, hiit: 2, cardio: 1, mob: 0 };
  function conflit(a, b) {
    const x = TYPES[a][1],
      y = TYPES[b][1];
    if (x === "mob" || y === "mob") return 0;
    if (x === y && x === "fb") return 6;
    if (x === y && x === "bas") return 6;
    if (x === "haut" && y === "haut") {
      const f = t =>
        t.startsWith("push") || t === "sPec" || t === "sEpa" || t === "calB"
          ? 1
          : t.startsWith("pull") || t === "sDos" || t === "calA"
            ? 2
            : 3;
      const u = f(a),
        v = f(b);
      return u === v || u === 3 || v === 3 ? 5 : 1;
    }
    if ((x === "fb") !== (y === "fb") && DUR[x] === 2 && DUR[y] === 2) return 3;
    const vite = t => ["qualite", "seuil", "long", "hiit"].includes(t);
    if (vite(a) && vite(b)) return 4;
    if ((vite(a) && (y === "bas" || y === "fb")) || (vite(b) && (x === "bas" || x === "fb"))) return 2;
    return 0;
  }
  const COURSE_ICI = (P, lieu) => lieu === "ext" || matosDe(P, lieu).has("tapisc");
  function goutLieu(t, lieu, P) {
    const M = matosDe(P, lieu),
      g = TYPES[t][1];
    if (g === "mob") return lieu === "salle" ? 1 : 0;
    if (g === "cardio")
      return ["course", "hybride"].includes(P.objectif)
        ? COURSE_ICI(P, lieu)
          ? lieu === "ext"
            ? 0
            : 1
          : 12
        : moyens(P, lieu).length
          ? lieu === "ext"
            ? 0
            : 1
          : 12;
    if (g === "hiit") return 0;
    const max = Math.max(...P.jours.map(j => [...matosDe(P, j.lieu)].filter(x => LESTABLE.has(x)).length));
    return (
      (t.startsWith("halt") && !M.has("barre") ? 20 : 0) +
      6 * (1 - [...M].filter(x => LESTABLE.has(x)).length / Math.max(1, max))
    );
  }
  function placer(types, P) {
    const J = [...P.jours].sort((a, b) => a.j - b.j),
      n = J.length;
    let best = null,
      cout = 1e9;
    const C = types.map(a => types.map(b => conflit(a, b))),
      G = types.map(t => J.map(j => goutLieu(t, j.lieu, P) + (t === "long" ? (j.j >= 5 ? 0 : 1.5) : 0)));
    const pris = Array(n).fill(false),
      ordre = [];
    (function essai(i, c) {
      if (c >= cout) return;
      if (i === n) {
        const e = J[0].j + 7 - J[n - 1].j;
        const f =
          c +
          (n > 1 && e === 1 ? C[ordre[n - 1]][ordre[0]] : 0) +
          ordre.reduce((s, k, m) => s + (ordre.indexOf(k - 1) > m ? 0.01 : 0), 0);
        if (f < cout) {
          cout = f;
          best = [...ordre];
        }
        return;
      }
      const vus = new Set();
      for (let k = 0; k < n; k++)
        if (!pris[k] && !vus.has(types[k])) {
          vus.add(types[k]);
          pris[k] = true;
          ordre.push(k);
          essai(i + 1, c + G[k][i] + (i && J[i].j - J[i - 1].j === 1 ? C[ordre[i - 1]][k] : 0));
          ordre.pop();
          pris[k] = false;
        }
    })(0, 0);
    return best.map((k, i) => ({ type: types[k], jour: J[i].j, lieu: J[i].lieu }));
  }

  /* ----- Répétitions, repos, réserve ----- */
  function schema(e, role, P) {
    const o = P.objectif,
      doux = P.age >= 65 || P.age < 18 || P.situation === "postpartum" || P.niveau === 0;
    let r, repos, rir;
    if (["exploBas", "exploHaut"].includes(e.f)) {
      r = [3, 5];
      repos = 120;
      rir = 4;
    } else if (e.f === "haltTir") {
      r = [3, 4];
      repos = 150;
      rir = 3;
    } else if (e.f.startsWith("halt")) {
      r = P.niveau >= 2 ? [2, 3] : [3, 4];
      repos = 150;
      rir = 3;
    } else if (e.f === "skillTir" || e.f === "skillPou") {
      r = [4, 8];
      repos = 120;
      rir = 2;
    } else if (o === "force") {
      [r, repos, rir] = role === "p" ? [[3, 5], 180, 2] : role === "s" ? [[5, 8], 150, 2] : [[8, 12], 90, 2];
    } else if (o === "puissance" || o === "haltero") {
      [r, repos, rir] = role === "i" ? [[8, 12], 75, 2] : [[3, 6], 150, 2];
    } else if (o === "muscle" || o === "callisthenie") {
      [r, repos, rir] = role === "p" ? [[6, 10], 150, 2] : role === "s" ? [[8, 12], 120, 2] : [[10, 15], 75, 1];
    } else if (o === "gras" || o === "recomp" || o === "hybride") {
      [r, repos, rir] = role === "p" ? [[6, 10], 120, 2] : role === "s" ? [[8, 12], 90, 2] : [[12, 15], 60, 2];
    } else if (o === "course") {
      [r, repos, rir] = role === "i" ? [[10, 15], 60, 2] : [[5, 8], 120, 2];
    } else {
      [r, repos, rir] = role === "i" ? [[10, 15], 60, 3] : [[8, 12], 90, 3];
    }
    const vite = e.f.startsWith("explo") || e.f.startsWith("halt");
    if (doux) {
      rir = Math.max(rir, 3);
      if (r[0] < 6 && !vite) {
        r = [8, 12];
        repos = Math.min(repos, 120);
      }
    }
    if (!e.charge && !vite && !e.f.startsWith("skill"))
      r = o === "force" && !doux ? [5, 10] : e.p[0] === "abd" || e.f === "mollet" ? [10, 15] : [8, 15];
    let t = null;
    if (e.temps) {
      t = e.f.startsWith("skill")
        ? [15, 20, 25, 30][P.niveau]
        : e.f === "exploBas"
          ? 10
          : e.f === "porter" || e.id === "valise"
            ? 30
            : [20, 30, 40, 45][P.niveau];
      r = null;
      repos = Math.min(repos, 90);
    }
    if (P.duree <= 20) repos = Math.min(repos, 60);
    else if (P.duree <= 30) repos = Math.min(repos, 90);
    return { r, t, repos, rir };
  }
  const secondesSerie = x => (x.t || ((x.r[0] + x.r[1]) / 2) * 3.5) * (EXOS[x.e].uni ? 2 : 1);
  const tempsExo = (x, P) =>
    60 +
    x.s * secondesSerie(x) +
    Math.max(0, x.s - 1) * x.repos * (P.supersets && x.role !== "p" ? 0.55 : 1) +
    x.repos * 0.5;
  const tempsForce = (s, P) => (s.chauffeMin * 60 + s.exos.reduce((a, x) => a + tempsExo(x, P), 0)) / 60;
  const apport = (e, m) => (e.p.includes(m) ? 1 : e.s.includes(m) ? 0.5 : 0);
  /* Séries par muscle sur une semaine normale. */
  function volumes(seances) {
    const V = Object.fromEntries(Object.keys(PART).map(m => [m, 0]));
    for (const s of seances) for (const x of s.exos || []) for (const m in V) V[m] += x.s * apport(EXOS[x.e], m);
    return V;
  }
  function cibles(P) {
    let t = VOLUME[P.objectif][P.niveau];
    if (P.age >= 65 || P.age < 18) t *= 0.8;
    if (P.situation === "postpartum") t *= 0.7;
    const moins = P.objectif === "haltero" ? { pec: 0.4, bic: 0.4, tri: 0.5 } : {};
    return Object.fromEntries(
      Object.entries(PART).map(([m, k]) => [
        m,
        Math.max(1, Math.round(t * k * (moins[m] || 1) * (P.priorites?.includes(m) ? 1.4 : 1)))
      ])
    );
  }

  /* ----- Cardio ----- */
  function moyens(P, lieu) {
    const M = matosDe(P, lieu),
      R = [],
      bas = P.limites?.some(l => ["ge", "ch"].includes(l));
    if (lieu === "ext" || M.has("tapisc")) {
      if (!sansSaut(P) && !bas && P.niveau + (["course", "hybride"].includes(P.objectif) ? 1 : 0) > 0) R.push("course");
      R.push("marche");
    }
    for (const m of ["velo", "rameur", "elliptique"])
      if (M.has(m) && !(m === "rameur" && P.limites?.includes("do"))) R.push(m);
    if (M.has("piscine")) R.push("natation");
    if (M.has("corde") && !sansSaut(P) && !bas) R.push("cordec");
    if (["course", "hybride"].includes(P.objectif) && !R.includes("course") && COURSE_ICI(P, lieu)) R.unshift("course");
    return R;
  }
  /* Rien sur place : on sort marcher, ou courir si c'est l'objectif. */
  function dehors(P, genre) {
    if (["course", "hybride"].includes(P.objectif)) return ["course"];
    return genre === "facile" || P.age >= 65 || P.niveau === 0 ? ["marche"] : [];
  }
  /* Les étapes d'une séance de cardio pour une semaine donnée : [{ n, s, z }]. */
  function etapes(c, w = 1, total = 8, niveau = 1) {
    const E = [],
      ajoute = (n, min, z) => E.push({ n, s: Math.round(min * 60), z }),
      k = c.facteur?.[w - 1] ?? 1,
      base = Math.round(c.min * k);
    if (c.genre === "facile" || c.genre === "long") {
      if (c.alterne) {
        const co = Math.min(8, 1 + Math.floor((w - 1) * 0.7)),
          ma = co >= 5 ? 1 : 2;
        ajoute("Marche pour t'échauffer", 5, "leger");
        for (let t = 5; t + co + ma <= base - 3; t += co + ma) {
          ajoute("Course très tranquille", co, "modere");
          ajoute("Marche", ma, "leger");
        }
        ajoute("Marche de retour au calme", 3, "leger");
        return E;
      }
      const dep = borne(Math.round(base * 0.15), 2, 5);
      ajoute("Départ tranquille", dep, "leger");
      ajoute(
        c.genre === "long" ? "Allure de conversation, régulière" : "Allure de conversation",
        base - dep - 3,
        "modere"
      );
      ajoute("Retour au calme", 3, "leger");
      return E;
    }
    const corps = Math.max(8, base - 13);
    ajoute("Échauffement progressif", 8, "leger");
    if (c.genre === "seuil") {
      const n = corps >= 24 ? 3 : 2,
        bloc = Math.max(4, Math.floor((corps - (n - 1) * 2) / n));
      for (let i = 0; i < n; i++) {
        ajoute("Allure soutenue, régulière", Math.min(12, bloc), "soutenu");
        if (i < n - 1) ajoute("Récupération lente", 2, "leger");
      }
    } else {
      const [on, off] =
          niveau === 0
            ? [0.75, 1.5]
            : niveau === 1
              ? w % 2
                ? [1, 1]
                : [2, 1.5]
              : niveau === 2
                ? w % 2
                  ? [1, 1]
                  : [3, 2]
                : w % 2
                  ? [4, 3]
                  : [1.5, 1],
        n = Math.max(3, Math.min(12, Math.floor((corps + off) / (on + off))));
      for (let i = 0; i < n; i++) {
        ajoute("Vite, sans sprinter", on, "soutenu");
        if (i < n - 1) ajoute("Récupération lente", off, "leger");
      }
    }
    ajoute("Retour au calme", 5, "leger");
    return E;
  }
  const CHAUFFE = {
    fb: ["chatv", "fentet", "cercle", "cheviet"],
    haut: ["livre", "anges", "cercle"],
    bas: ["cheviet", "nh90", "flech", "adduc"],
    hiit: ["marchg", "fentet", "cercle"]
  };

  /* ----- Les semaines du bloc ----- */
  function planSemaines(P) {
    const n = P.semaines,
      cycle = P.niveau >= 2 ? 4 : 6,
      doux = P.niveau === 0 || P.age >= 65 || P.age < 18 || P.situation === "postpartum",
      S = [];
    for (let w = 1; w <= n; w++) {
      const fin = w === n,
        leger = w > 1 && (w % cycle === 0 || fin) && !(w === n - 1 && w % cycle === 0);
      if (w === 1)
        S.push({
          n: w,
          phase: "Repères",
          dRir: 1,
          k: 1,
          txt: "Trouve tes charges. Finis chaque série avec une répétition de marge en plus."
        });
      else if (leger)
        S.push({
          n: w,
          phase: fin ? "Bilan" : "Allégée",
          dRir: 1,
          k: 0.6,
          txt: fin
            ? "Moins de séries, puis bilan : pesée, mensurations et nouveau programme."
            : "Moins de séries, mêmes exercices, pour récupérer."
        });
      else if (!doux && w > n * 0.6)
        S.push({
          n: w,
          phase: "Intensité",
          dRir: -1,
          k: 1,
          txt: "Une répétition de marge en moins. Charge un peu plus si la technique tient."
        });
      else
        S.push({
          n: w,
          phase: "Progression",
          dRir: 0,
          k: 1,
          txt: "Ajoute des répétitions, puis de la charge quand tu atteins le haut de la fourchette."
        });
    }
    return S;
  }
  const seriesDe = (x, sem) => (sem ? Math.max(1, Math.round(x.s * sem.k)) : x.s);
  const rirDe = (x, sem) =>
    Math.max(
      ["exploBas", "exploHaut"].includes(EXOS[x.e].f) || EXOS[x.e].f.startsWith("halt") ? 2 : 1,
      x.rir + (sem?.dRir || 0)
    );

  /* ----- Vérifications avant de créer ----- */
  function verifier(P) {
    const E = [],
      age = P.age;
    if (!(age >= 12 && age <= 95))
      E.push(
        age < 12
          ? "Avant 12 ans, l'appli ne crée pas de programme. L'OMS conseille 60 minutes d'activité variée par jour, surtout sous forme de jeu."
          : "Indique un âge entre 12 et 95 ans."
      );
    if (!P.jours?.length) E.push("Choisis au moins un jour d'entraînement.");
    if (P.situation === "enceinte")
      E.push(
        "Pendant une grossesse, l'appli ne crée pas de programme : il doit être adapté avec ton médecin ou ta sage-femme."
      );
    if (P.situation === "postpartum" && !P.accord)
      E.push(
        "Après un accouchement, la HAS demande une consultation postnatale avant de reprendre. Coche la case une fois qu'elle est faite."
      );
    if (P.alerte && !P.accord)
      E.push("Avec un de ces signes, vois d'abord un médecin. Coche la case si tu as son accord.");
    if (P.objectif === "gras" && P.poids && P.taille && age >= 18 && imc(P.poids, P.taille) < 18.5)
      E.push(
        "Ton IMC est sous 18,5 : l'appli ne propose pas de perte de gras. Choisis un autre objectif, et parles-en à un médecin si ton poids t'inquiète."
      );
    if (P.objectif === "gras" && age < 18)
      E.push("Avant 18 ans, l'appli ne propose pas de perte de poids. « Santé et remise en forme » convient mieux.");
    return E;
  }

  function creer(P) {
    const erreurs = verifier(P);
    if (erreurs.length) return { erreurs };
    const hasard = des(P.graine || 1),
      alertes = [],
      pris = new Map(),
      C = cibles(P),
      nb = P.niveau;
    let types = repartir(P);
    if (types.some(t => t.startsWith("halt")) && !P.jours.some(j => matosDe(P, j.lieu).has("barre"))) {
      types = types.map(t => (t.startsWith("halt") ? (t === "haltB" ? "puisB" : "puisA") : t));
      alertes.push("L'haltérophilie demande une barre et des disques. Sans eux, le programme travaille l'explosivité.");
    }
    const Q = placer(types, P);
    let sansTirage = false;
    for (const q of Q)
      if (
        ["pullA", "pullB", "sDos", "calA"].includes(q.type) &&
        !candidats("tirageV", P, q.lieu).length &&
        !candidats("tirageH", P, q.lieu).length
      ) {
        q.type = "fbB";
        sansTirage = true;
      }
    /* Une séance ciblée sans au moins trois exercices possibles devient une séance corps entier. */
    for (const q of Q)
      if (
        TRAMES[q.type] &&
        TYPES[q.type][1] !== "fb" &&
        new Set(TRAMES[q.type].flatMap(f => candidats(f, P, q.lieu).map(([e]) => e.id))).size < 4
      )
        q.type = "fbA";
    if (sansTirage)
      alertes.push(
        "Une séance de tirage est devenue une séance corps entier : ce lieu n'a rien pour tirer. Une barre de traction ou des élastiques suffiraient."
      );
    const S = Q.map((s, i) => ({ id: "s" + (i + 1), nom: TYPES[s.type][0], zone: TYPES[s.type][1], ...s, exos: [] }));
    const vus = {};
    S.forEach(s => (vus[s.nom] = (vus[s.nom] || 0) + 1));
    const rang = {};
    S.forEach(s => {
      if (vus[s.nom] > 1) {
        rang[s.nom] = (rang[s.nom] || 0) + 1;
        s.nom += " " + rang[s.nom];
      }
    });

    function choisir(fam, s, role, dejaFam = new Set()) {
      if (dejaFam.has(fam)) return null;
      dejaFam.add(fam);
      const L = candidats(fam, P, s.lieu, role).filter(([e]) => !s.exos.some(x => x.e === e.id));
      if (L.length) {
        const N = L.map(([e, n]) => [
          e,
          n +
            hasard() * 2.4 -
            (pris.get(e.id) || 0) * (["force", "haltero"].includes(P.objectif) && role === "p" ? 0.5 : 3.2) -
            (s.exos.some(x => EXOS[x.e].f === fam && EXOS[x.e].p[0] === e.p[0]) ? 0.5 : 0) +
            ((e.id === "tira" && s.type === "haltA") ||
            (e.id === "tire" && s.type === "haltB") ||
            (e.id === "sqavant" && s.type === "haltC")
              ? 4
              : 0)
        ]).sort((a, b) => b[1] - a[1]);
        return N[0][0];
      }
      for (const f of SECOURS[fam] || []) {
        const e = choisir(f, s, role, dejaFam);
        if (e) return e;
      }
      return null;
    }
    const ajouter = (s, e, role, series) => {
      const x = { e: e.id, s: series, role, ...schema(e, role, P) };
      s.exos.push(x);
      pris.set(e.id, (pris.get(e.id) || 0) + 1);
      return x;
    };

    /* 1. Les piliers */
    const maxExos = d => (d <= 20 ? 4 : d <= 30 ? 5 : d <= 45 ? 6 : d <= 60 ? 7 : d <= 75 ? 8 : 9);
    for (const s of S.filter(s => TRAMES[s.type])) {
      s.chauffe = CHAUFFE[s.zone];
      s.chauffeMin =
        P.duree <= 30
          ? P.duree <= 20
            ? 3
            : 4
          : s.type.startsWith("halt") || s.type.startsWith("puis") || P.objectif === "force"
            ? 9
            : 6;
      s.finMin =
        ["gras", "sante", "condi"].includes(P.objectif) && P.duree >= 40 && moyens(P, s.lieu).length
          ? 10
          : P.age >= 65
            ? 4
            : 0;
      let rangP = 0;
      for (const fam of TRAMES[s.type]) {
        const lourd = ["squat", "charniere", "pousseeH", "pousseeV", "tirageV", "tirageH"].includes(fam),
          tete = /^(explo|halt|skill)/.test(fam),
          role = tete || (lourd && rangP < 2) ? "p" : lourd || fam === "fente" ? "s" : "i";
        const e = choisir(fam, s, role);
        if (!e) continue;
        const x = ajouter(s, e, role, nb === 0 && P.objectif !== "muscle" ? 2 : tete ? 3 : 2);
        if (lourd) rangP++;
        if (tempsForce(s, P) > P.duree - s.finMin && s.exos.length > 2) {
          s.exos.pop();
          pris.set(x.e, pris.get(x.e) - 1);
          break;
        }
      }
    }
    /* 2. Le reste du temps va aux muscles en retard sur leur cible */
    const F = S.filter(s => TRAMES[s.type]);
    /* Force, haltérophilie, explosivité : le temps libre va d'abord aux mouvements principaux. */
    if (["force", "haltero", "puissance"].includes(P.objectif))
      for (const s of F)
        for (let tour = 0; tour < 3; tour++)
          for (const x of s.exos) {
            const halt = EXOS[x.e].f.startsWith("halt"),
              max =
                nb === 0
                  ? 3
                  : x.role !== "p" && !(P.objectif === "haltero" && x.role === "s")
                    ? 0
                    : halt
                      ? 5
                      : EXOS[x.e].f.startsWith("explo")
                        ? 4
                        : nb === 1
                          ? 4
                          : 5;
            if (x.s < max && (tour < 2 || s.exos.indexOf(x) < 2)) {
              x.s++;
              if (tempsForce(s, P) > P.duree * (P.objectif === "force" ? 0.8 : 0.85)) x.s--;
            }
          }
    const passe = (k, bloque = new Set()) => {
      for (let tour = 0; tour < 400; tour++) {
        const V = volumes(S),
          R = Object.keys(C)
            .filter(m => !bloque.has(m) && V[m] < C[m] * k - 0.25)
            .sort((a, b) => V[a] / C[a] - V[b] / C[b]);
        if (!R.length) break;
        const m = R[0];
        let fait = false;
        const ordre = F.filter(s => (PERMIS[s.type] || ZONE_MUSCLES[s.zone]).includes(m)).sort(
          (a, b) =>
            a.exos.reduce((t, x) => t + x.s * apport(EXOS[x.e], m), 0) -
              b.exos.reduce((t, x) => t + x.s * apport(EXOS[x.e], m), 0) || tempsForce(a, P) - tempsForce(b, P)
        );
        for (const s of ordre) {
          const reste = () => P.duree - s.finMin - tempsForce(s, P),
            maxS = nb === 0 ? 3 : 4;
          const x = s.exos
            .filter(x => EXOS[x.e].p.includes(m) && x.s < (P.objectif === "force" && x.role === "p" && nb ? 5 : maxS))
            .sort((a, b) => a.s - b.s)[0];
          const nouveau = () => {
            if (s.exos.length >= maxExos(P.duree)) return false;
            for (const fam of COMPL[m]) {
              const e = candidats(fam, P, s.lieu, "i")
                .map(([e, n]) => [e, n + hasard() * 2 - (pris.get(e.id) || 0) * 3])
                .sort((a, b) => b[1] - a[1])
                .map(z => z[0])
                .find(
                  e =>
                    !s.exos.some(y => y.e === e.id) &&
                    e.p.includes(m) &&
                    !s.exos.some(y => EXOS[y.e].f === e.f && ["squat", "charniere"].includes(e.f))
                );
              if (e) {
                const y = ajouter(
                  s,
                  e,
                  [
                    "biceps",
                    "triceps",
                    "lateral",
                    "dosArr",
                    "pecIso",
                    "quadri",
                    "ischio",
                    "fessier",
                    "mollet",
                    "gainage",
                    "oblique"
                  ].includes(e.f)
                    ? "i"
                    : "s",
                  2
                );
                if (reste() < -1) {
                  s.exos.pop();
                  pris.set(e.id, pris.get(e.id) - 1);
                  continue;
                }
                return true;
              }
            }
            return false;
          };
          if (x && x.s < 3) {
            x.s++;
            if (reste() >= -1) {
              fait = true;
              break;
            }
            x.s--;
          }
          if (nouveau()) {
            fait = true;
            break;
          }
          if (x) {
            x.s++;
            if (reste() >= -1) {
              fait = true;
              break;
            }
            x.s--;
          }
        }
        if (!fait) bloque.add(m);
      }
    };
    passe(1);
    if (["muscle", "recomp"].includes(P.objectif) && nb >= 2) passe(1.25); // du temps en trop chez un pratiquant confirmé : un peu plus de volume
    /* 3. Équilibre après 65 ans, supersets, fin de séance */
    for (const s of F) {
      const poids = x =>
        /^(explo|halt|skill)/.test(EXOS[x.e].f)
          ? 0
          : x.role === "p"
            ? 1
            : x.role === "s"
              ? 2
              : ["gainage", "oblique", "lombaires"].includes(EXOS[x.e].f)
                ? 4
                : 3;
      s.exos = s.exos
        .map((x, i) => [x, i])
        .sort((a, b) => poids(a[0]) - poids(b[0]) || a[1] - b[1])
        .map(z => z[0]);
      if (P.age >= 65) {
        const L = candidats("equilibre", P, s.lieu, "i");
        if (L.length)
          s.exos.push({
            e: L[Math.floor(hasard() * L.length)][0].id,
            s: 2,
            role: "i",
            ...schema(L[0][0], "i", P),
            rir: 3
          });
        const x = s.exos[s.exos.length - 1];
        if (x && EXOS[x.e].f === "equilibre") {
          x.repos = 45;
          if (EXOS[x.e].temps) {
            x.t = 30;
            x.r = null;
          } else {
            x.r = [8, 12];
            x.t = null;
          }
        }
      }
      if (P.supersets)
        for (let i = 0; i + 1 < s.exos.length; i++) {
          const a = s.exos[i],
            b = s.exos[i + 1];
          if (a.role !== "p" && b.role !== "p" && !EXOS[a.e].p.some(m => EXOS[b.e].p.includes(m))) {
            a.ss = true;
            i++;
          }
        }
      const libre = P.duree - tempsForce(s, P),
        M = moyens(P, s.lieu);
      if (["gras", "sante", "condi"].includes(P.objectif) && M.length && libre >= 7)
        s.cardio = { moyen: choixMoyen(M, P), genre: "facile", min: Math.min(20, Math.floor(libre)), fin: true };
      s.min = Math.round(tempsForce(s, P) + (s.cardio?.min || 0));
    }
    /* 4. Cardio, circuits, mobilité */
    function choixMoyen(M, P) {
      if (
        ["course", "hybride"].includes(P.objectif) &&
        M.includes("course") &&
        !(P.moyen && P.moyen !== "auto" && M.includes(P.moyen))
      )
        return "course";
      if (P.moyen && M.includes(P.moyen)) return P.moyen;
      return M.filter(m => m !== "cordec")[Math.floor(hasard() * M.filter(m => m !== "cordec").length)] || M[0];
    }
    const semaines = planSemaines(P),
      dist = P.objectif === "course" ? DISTANCES[P.distance || 10] : null;
    for (const s of S) {
      if (s.zone === "cardio") {
        let M = moyens(P, s.lieu),
          sortir = false;
        if (!M.length || (["course", "hybride"].includes(P.objectif) && !M.includes("course"))) {
          const D = dehors(P, s.type);
          if (D.length) {
            M = D;
            sortir = true;
          }
        }
        if (!M.length) {
          s.type = "hiit";
          s.zone = "hiit";
          s.nom = "Circuit";
        } else {
          const moyen = choixMoyen(M, P),
            c = (s.cardio = {
              moyen,
              genre: { facile: "facile", qualite: "fractionne", seuil: "seuil", long: "long" }[s.type],
              min: s.type === "long" ? Math.min(P.duree, 60) : P.duree,
              alterne: nb === 0 && moyen === "course"
            });
          if (moyen === "course" && (P.km || 0) < 10 && !c.alterne)
            c.min = Math.min(c.min, s.type === "long" ? 45 : 35);
          let v = 1;
          c.facteur = semaines.map((w, i) => {
            if (w.phase === "Bilan") return s.type === "long" && dist ? 0.5 : 0.7;
            if (w.phase === "Allégée") return 0.7 * v;
            if (i) v *= s.type === "long" ? 1.08 : 1.04;
            if (s.type === "long" && dist) v = Math.min(v, Math.max(1, dist[1] / c.min));
            else v = Math.min(v, Math.max(1, P.duree / c.min));
            return v;
          });
          s.min = c.min;
          if (sortir) s.note = "Dehors, en partant d'où tu es.";
          else if (moyen === "course" && s.lieu !== "ext") s.note = "Sur tapis.";
        }
      }
      if (s.zone === "hiit") {
        const [on, off] =
            s.doux || P.age >= 60 || P.situation === "postpartum"
              ? [30, 30]
              : [
                  [20, 40],
                  [30, 30],
                  [35, 25],
                  [40, 20]
                ][nb],
          prises = [],
          mus = new Set();
        const L = candidats("condi", P, s.lieu, "i")
          .map(([e, n]) => [e, hasard() * 3 + (e.saut ? 0.5 : 0)])
          .sort((a, b) => b[1] - a[1])
          .map(z => z[0]);
        for (const e of L)
          if (prises.length < 4 && !(mus.has(e.p[0]) && L.length > 6 && prises.length < 3)) {
            prises.push(e.id);
            mus.add(e.p[0]);
          }
        for (const f of ["squat", "pousseeH", "gainage", "charniere"])
          if (prises.length < (P.duree <= 20 ? 5 : 6)) {
            const e = candidats(f, { ...P, objectif: "callisthenie" }, s.lieu, "i")
              .map(z => z[0])
              .find(e => !e.charge && !e.uni);
            if (e && !prises.includes(e.id)) prises.push(e.id);
          }
        const tour = prises.length * (on + off) + 60;
        s.circuit = {
          exos: prises,
          on,
          off,
          repos: 60,
          tours: Math.max(P.duree <= 20 ? 1 : 2, Math.min(6, Math.floor(((P.duree - 9) * 60) / tour)))
        };
        s.chauffe = CHAUFFE.hiit;
        s.chauffeMin = 5;
        s.min = Math.round(5 + (s.circuit.tours * tour) / 60 + 3);
      }
      if (s.zone === "mob") {
        const but = Math.min(P.duree, P.objectif === "mobilite" ? P.duree : 30) * 60,
          L = [],
          F2 = ["mobH", "mobC", "mobE", "mobA"],
          sac = F2.map(f =>
            candidats(f, P, s.lieu, "i")
              .map(([e]) => [e, hasard()])
              .sort((a, b) => a[1] - b[1])
              .map(z => z[0])
          );
        let t = 0;
        for (let i = 0; t < but - 40 && i < 60; i++) {
          const e = sac[i % 4].shift();
          if (!e) continue;
          const d = P.niveau === 0 ? 40 : 50;
          L.push({ e: e.id, t: d });
          t += d * (e.uni ? 2 : 1) + 10;
        }
        s.mob = L;
        const un = L.reduce((a, x) => a + x.t * (EXOS[x.e].uni ? 2 : 1) + 10, 0);
        s.mobTours = Math.max(1, Math.min(3, Math.floor((but + 180) / un)));
        s.min = Math.round((un * s.mobTours) / 60);
      }
    }
    for (const s of S) delete s.finMin; // ne sert qu'à la construction
    /* 5. Ce qu'il faut dire */
    const V = volumes(S),
      forts = F.length;
    if (forts && !["haltero", "puissance"].includes(P.objectif))
      for (const [m, dit] of [
        [
          "dos",
          "Dos : peu d'exercices de tirage possibles. Une barre de traction ou des élastiques changeraient beaucoup."
        ],
        ["qua", "Jambes : peu d'exercices possibles avec ces réglages."],
        ["pec", "Pectoraux : peu d'exercices possibles avec ces réglages."]
      ])
        if (V[m] < C[m] * 0.55)
          alertes.push(
            P.duree <= 30 || forts === 1
              ? `${MUSCLES[m]} : ${r1(V[m])} séries par semaine pour ${C[m]} visées. Le temps manque : un jour ou quinze minutes de plus suffiraient.`.replace(
                  "Le temps manque",
                  "Le temps ou le matériel manque"
                )
              : dit
          );
    if (dist) {
      const l = S.find(s => s.type === "long")?.cardio,
        max = l ? Math.round(l.min * Math.max(...l.facteur)) : 0;
      if (max < dist[1] * 0.8)
        alertes.push(
          `${dist[0]} : ta sortie longue finit à ${max} minutes, alors qu'on vise environ ${dist[1]}. Prends ce bloc comme une base, puis enchaîne avec un autre.`
        );
      if ((P.km || 0) < dist[2] && (P.distance || 10) >= 21)
        alertes.push(`Pour un ${dist[0].toLowerCase()}, mieux vaut déjà courir environ ${dist[2]} km par semaine.`);
    }
    if (P.age < 18)
      alertes.push("Avant 18 ans : fais-toi encadrer par une personne qualifiée, et ne teste pas de charge maximale.");
    if (P.situation === "postpartum")
      alertes.push(
        "Course et sauts sont exclus : la HAS les réserve à l'après-rééducation du périnée. Arrête en cas de fuite, de pesanteur ou de douleur."
      );
    if (P.limites?.length)
      alertes.push(
        `Exercices écartés pour ménager : ${P.limites.map(l => LIMITES[l].toLowerCase()).join(", ")}. Une douleur qui dure se montre à un médecin ou à un kiné.`
      );
    if (P.objectif === "haltero" && nb < 2)
      alertes.push(
        "Les mouvements olympiques s'apprennent avec un entraîneur. Garde des charges légères tant que la technique n'est pas stable."
      );
    if (P.decoupe === "split" && forts >= 3)
      alertes.push(
        "Un muscle par jour, c'est souvent une seule séance par muscle et par semaine. L'ACSM conseille au moins deux."
      );
    if (forts > 0 && forts === 1 && !["course", "condi", "mobilite"].includes(P.objectif))
      alertes.push("Un seul jour de renforcement : l'OMS en conseille au moins deux par semaine.");
    return {
      nom: OBJECTIFS[P.objectif][0],
      params: JSON.parse(JSON.stringify(P)),
      semaines,
      seances: S,
      alertes: [...new Set(alertes)],
      cibles: C
    };
  }

  /* ----- Pourquoi ces choix : [phrase, clé de source ou null] ----- */
  function pourquoi(prog) {
    const P = prog.params,
      S = prog.seances,
      F = S.filter(s => s.exos?.length),
      V = volumes(S),
      R = [],
      fois = m => F.filter(s => s.exos.some(x => apport(EXOS[x.e], m) === 1)).length;
    if (F.length) {
      const G = ["pec", "dos", "qua"].map(fois);
      R.push([
        `Pectoraux, dos et quadriceps sont travaillés directement ${Math.min(...G) === Math.max(...G) ? G[0] : Math.min(...G) + " à " + Math.max(...G)} fois par semaine.`,
        "freq16"
      ]);
      R.push([
        `Entre ${r1(Math.min(V.pec, V.dos, V.qua))} et ${r1(Math.max(V.pec, V.dos, V.qua))} séries par semaine pour ces mêmes muscles. Repère : environ 10 pour prendre du volume.`,
        "acsm26"
      ]);
      if (P.objectif === "force")
        R.push([
          "Peu de répétitions sur les gros exercices, avec une charge proche de 80 % de ton maximum : c'est là que la force progresse le mieux.",
          "charge17"
        ]);
      else if (S.some(s => s.type.startsWith("puis")))
        R.push(["Charges modérées, montées le plus vite possible, avant la fatigue.", "acsm26"]);
      else
        R.push([
          "Une charge légère fait autant de muscle qu'une lourde si la série finit près de la limite. C'est ce qui rend l'entraînement à la maison efficace.",
          "charge17"
        ]);
      R.push([
        `Tu t'arrêtes avec des répétitions en réserve : aller à l'échec n'apporte pas d'avantage constant.`,
        "acsm26"
      ]);
      if (F.some(s => s.exos.some(x => x.repos >= 75)))
        R.push(["Des repos de plus d'une minute, un peu plus favorables au muscle que des repos courts.", "repos24"]);
    }
    R.push([
      P.sexe === "x"
        ? "Sans sexe précisé, seules les estimations de calories sont moins précises. Le programme est le même."
        : "Ton sexe sert aux formules de calories et de masse grasse. La structure du programme reste la même : les gains relatifs de muscle sont comparables.",
      "sexe20"
    ]);
    if (S.some(s => s.cardio)) {
      const b = zoneBpm("modere", P.age);
      R.push([
        `Cardio modéré entre ${b[0]} et ${b[1]} battements par minute à ${P.age} ans. Estimation à 10 battements près.`,
        "garber11"
      ]);
    }
    if (P.age >= 65)
      R.push([
        "Équilibre à chaque séance de renforcement : l'OMS en conseille trois jours par semaine à partir de 65 ans.",
        "oms20"
      ]);
    if (P.age < 18) R.push(["Peu de séries, technique d'abord, encadrement qualifié.", "jeunes14"]);
    if (P.situation === "postpartum") R.push(["Reprise légère à modérée, sans impact.", "has22"]);
    return R;
  }
  /* ============ Les dessins : la silhouette, le cœur, les courbes ============ */
  const esc = s =>
    String(s ?? "").replace(
      /[&<>"']/g,
      c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
    );
  const nb = (x, d = 1) =>
      x == null || !isFinite(x) ? "–" : (+x).toLocaleString("fr-FR", { maximumFractionDigits: d }),
    signe = (x, d = 1) => (Math.abs(x) < 0.05 ? "±" : x > 0 ? "+" : "−") + nb(Math.abs(x), d);

  /* Une moitié de corps, dessinée à droite de l'axe x = 100, puis retournée pour l'autre. */
  const SIL =
    "M100 7C111 7 118 16 118 29C118 40 113 48 108 52L108 61C112 67 123 70 133 73C146 76 152 85 153 98L156 128C160 142 165 157 168 172L173 198C176 208 174 219 169 221C165 220 164 212 162 204L154 176C148 163 144 151 142 139L139 116C138 130 134 143 131 156C130 167 134 177 137 189C141 208 141 226 138 246C136 262 134 274 133 287C136 303 135 320 130 338C127 352 125 364 125 376C126 384 131 391 130 397C124 401 114 400 111 396C112 384 112 372 111 360C108 342 107 324 109 306C109 292 107 280 106 268C104 250 102 230 100 214Z";
  const FACE = {
    epa: "M129 74C143 75 151 84 151 98C146 101 140 96 137 90C134 84 131 79 129 74Z",
    pec: "M102 79C112 74 123 75 131 82C137 90 136 100 128 106C118 110 108 108 102 102Z",
    bic: "M143 103C149 101 152 106 153 115C154 124 153 130 149 132C144 128 142 116 143 103Z",
    av: "M150 138C156 139 161 154 164 170L162 184C156 176 149 159 150 138Z",
    abd: "M101 110L115 112C118 130 117 152 111 178C108 186 104 190 101 193ZM119 112C127 111 133 108 136 105C136 122 130 140 127 158L117 172C121 150 121 130 119 112Z",
    qua: "M108 202C122 196 133 198 136 212C138 233 134 256 129 276C124 283 116 281 113 273C107 251 104 229 108 202Z",
    mol: "M114 302C120 295 130 297 132 307C133 323 128 340 124 354C118 346 112 322 114 302Z"
  };
  const DOS = {
    dos: "M101 58L107 64C115 69 123 72 130 75C123 85 112 101 101 126ZM132 85C137 97 137 109 134 121C130 137 122 147 104 157L103 130C112 113 122 97 132 85Z",
    epa: "M131 74C144 76 151 85 151 98C146 101 141 96 138 91C135 85 133 79 131 74Z",
    tri: "M143 103C149 101 152 106 153 115C154 124 153 130 149 132C144 128 142 116 143 103Z",
    av: "M150 138C156 139 161 154 164 170L162 184C156 176 149 159 150 138Z",
    lom: "M101 160L120 151C123 161 124 171 122 180L101 187Z",
    fes: "M101 191C116 183 133 189 137 205C139 221 130 230 116 230C106 230 101 222 101 211Z",
    isc: "M106 235C118 237 130 235 137 229C137 250 134 268 130 282C124 287 116 285 112 279C108 263 105 249 106 235Z",
    mol: "M112 291C122 287 132 291 133 305C134 321 130 335 126 345C118 343 110 321 112 291Z"
  };
  const miroir = d => `<path d="${d}"/><path d="${d}" transform="translate(200)scale(-1 1)"/>`;
  /* V : { muscle: 0 à 1 }. Une seule teinte, plus ou moins dense. */
  /* En Or noir, le corps est une image 3D sombre ; la même en or se dévoile muscle par muscle, d'autant plus vive que le muscle a travaillé. */
  let nCorps = 0;
  const eclat = p => (p > 0 ? 0.35 + 0.65 * borne(p, 0, 1) : 0).toFixed(2);
  /* vif : tous les muscles sont là, même éteints, pour s'allumer sur place pendant la séance (data-m). */
  function corps3d(V, titre, vif) {
    const u = "c3-" + ++nCorps,
      vue = (S, v, x, n) => {
        const im = f => `<image href="${f}" x="${x - (v ? 173.33 : 0)}" y="4" width="346.67" height="400"/>`;
        return (
          `<clipPath id="${u}-${v}"><rect x="${x}" y="0" width="173.33" height="408"/></clipPath><g clip-path="url(#${u}-${v})">${im("corps-nuit.webp")}</g>` +
          Object.entries(S)
            .map(([m, d]) => {
              const p = borne(V[m] || 0, 0, 1),
                t = `<title>${MUSCLES[m]}${V[m] != null ? " : " + Math.round(V[m] * 100) + " % de la cible" : ""}</title>`,
                c = `d="${d}" transform="translate(${x} 4)"`;
              return p || vif
                ? `<clipPath id="${u}-${v}-${m}"><path ${c}/></clipPath><g class="or3" data-m="${m}" clip-path="url(#${u}-${v}-${m})" style="--p:${eclat(p)}">${im("corps-or.webp")}${t}</g>`
                : `<path class="zone3" ${c}>${t}</path>`;
            })
            .join("") +
          (vif ? "" : `<text x="${x + 86.67}" y="424">${n}</text>`)
        );
      };
    return `<svg class="corps trois${vif ? " vif" : ""}" viewBox="6 0 332 ${vif ? 408 : 430}" role="img" aria-label="${esc(titre)}">${vue(CORPS3D.face, 0, 0, "Face")}${vue(CORPS3D.dos, 1, 171, "Dos")}</svg>`;
  }
  const en3d = () => document.documentElement.dataset.armure === "or" && typeof CORPS3D === "object";
  function corps(V, titre) {
    if (en3d()) return corps3d(V, titre);
    const vue = (S, x, n) =>
      `<g transform="translate(${x})"><g class="sil">${miroir(SIL)}</g>${Object.entries(S)
        .map(
          ([m, d]) =>
            `<g class="mus" style="--p:${Math.round(18 + 82 * borne(V[m] || 0, 0, 1))}%" ${V[m] ? "" : 'data-z=""'}><title>${MUSCLES[m]}${V[m] != null ? " : " + Math.round(V[m] * 100) + " % de la cible" : ""}</title>${miroir(d)}</g>`
        )
        .join("")}<text x="100" y="424">${n}</text></g>`;
    return `<svg class="corps" viewBox="18 0 384 430" role="img" aria-label="${esc(titre)}">${vue(FACE, 0, "Face")}${vue(DOS, 200, "Dos")}</svg>`;
  }
  /* Les points de mesure : [nom, hauteur, demi-largeur, centre, côté du libellé, hauteur du libellé, comment mesurer] */
  const MESURES = {
    cou: ["Cou", 57, 11, 100, 1, 40, "Sous la pomme d'Adam, ruban légèrement incliné vers l'avant."],
    epaules: ["Épaules", 86, 52, 100, 1, 78, "Autour des deux épaules, au plus large, bras relâchés."],
    poitrine: ["Poitrine", 101, 37, 100, -1, 78, "Au niveau des mamelons, fin d'une expiration normale."],
    brasD: ["Bras droit", 117, 8, 52, -1, 116, "Au plus large, bras contracté ou relâché, mais toujours pareil."],
    brasG: ["Bras gauche", 117, 8, 148, 1, 116, "Au plus large, dans la même position que le bras droit."],
    taille: [
      "Taille",
      150,
      32,
      100,
      -1,
      154,
      "À mi-chemin entre la dernière côte et le haut du bassin, sans rentrer le ventre."
    ],
    ventre: ["Ventre", 168, 33, 100, 1, 154, "À hauteur du nombril, ruban horizontal."],
    hanches: ["Hanches", 200, 40, 100, 1, 192, "Au plus large des fesses, pieds joints."],
    cuisseD: ["Cuisse droite", 226, 18, 80, -1, 226, "À mi-cuisse, muscle relâché, debout."],
    cuisseG: ["Cuisse gauche", 226, 18, 120, 1, 230, "À mi-cuisse, muscle relâché, debout."],
    molletD: ["Mollet droit", 312, 13, 79, -1, 312, "Au plus large, debout, poids réparti."],
    molletG: ["Mollet gauche", 312, 13, 121, 1, 312, "Au plus large, debout, poids réparti."]
  };
  function silhouetteMesures(der, choisi) {
    return `<svg class="corps mesures" viewBox="-108 0 416 408" role="group" aria-label="Points de mesure"><g class="sil">${miroir(SIL)}</g>${Object.entries(
      MESURES
    )
      .map(([k, [n, y, l, cx, c, ty]]) => {
        const x1 = cx + c * l,
          x2 = c > 0 ? 196 : 4,
          v = der[k];
        return `<g class="pt${k === choisi ? " on" : ""}${v ? " su" : ""}" data-a="mesure:${k}" role="button" tabindex="0" aria-label="${n}${v ? ", " + nb(v) + " cm" : ", pas encore mesuré"}"><rect x="${c > 0 ? 190 : -108}" y="${ty - 22}" width="118" height="40" class="zone"/><ellipse class="zone" cx="${cx}" cy="${y}" rx="${Math.max(16, l)}" ry="12"/><ellipse cx="${cx}" cy="${y}" rx="${l}" ry="${Math.max(3, l * 0.14)}"/><path d="M${x1} ${y}L${x2} ${ty}"/><text x="${c > 0 ? 200 : 0}" y="${ty - 3}" text-anchor="${c > 0 ? "start" : "end"}">${n}</text><text class="v" x="${c > 0 ? 200 : 0}" y="${ty + 14}" text-anchor="${c > 0 ? "start" : "end"}">${v ? nb(v) + " cm" : "à mesurer"}</text></g>`;
      })
      .join("")}</svg>`;
  }

  /* Une courbe : points mesurés discrets, tendance en trait plein, repère au survol ou au doigt. */
  function courbe(el, D, o = {}) {
    if (!el) return;
    const W = Math.max(260, el.clientWidth),
      H = o.h || 220,
      g = 44,
      d = 14,
      ht = 14,
      b = 28;
    if (D.length < 2) {
      el.innerHTML = `<p class="vide">${esc(o.vide || "Deux valeurs suffisent pour voir une courbe.")}</p>`;
      return;
    }
    const X = D.map(p => jourN(p.d)),
      x0 = X[0],
      x1 = X[X.length - 1],
      Y = D.flatMap(p => (p.t != null ? [p.v, p.t] : [p.v])).concat(o.cible ?? []);
    let y0 = Math.min(...Y),
      y1 = Math.max(...Y);
    const m = Math.max((y1 - y0) * 0.15, o.marge || 0.5);
    y0 -= m;
    y1 += m;
    const brut = (y1 - y0) / 4,
      mag = 10 ** Math.floor(Math.log10(brut)),
      pas = [1, 2, 2.5, 5, 10].map(k => k * mag).find(k => k >= brut),
      x = j => g + (W - g - d) * (x1 === x0 ? 0.5 : (j - x0) / (x1 - x0)),
      y = v => ht + (H - ht - b) * (1 - (v - y0) / (y1 - y0)),
      T = [];
    for (let t = Math.ceil(y0 / pas) * pas; t <= y1; t += pas) T.push(t);
    const dt = j =>
        new Date(j * 864e5).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" }),
      nX = Math.min(D.length, W < 420 ? 3 : 5),
      JX = Array.from({ length: nX }, (_, i) => Math.round(x0 + ((x1 - x0) * i) / Math.max(1, nX - 1))).filter(
        (j, i, a) => a.indexOf(j) === i
      ),
      lisse = D[0].t != null,
      L = D.map((p, i) => `${i ? "L" : "M"}${x(X[i]).toFixed(1)} ${y(lisse ? p.t : p.v).toFixed(1)}`).join("");
    el.innerHTML = `<svg class="graph" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.titre || "Courbe")}">${T.map(t => `<path class="gr" d="M${g} ${y(t)}H${W - d}"/><text x="${g - 8}" y="${y(t) + 4}" text-anchor="end">${nb(t, pas < 1 ? 1 : 0)}</text>`).join("")}${JX.map((j, i) => `<text x="${x(j)}" y="${H - 8}" text-anchor="${i === 0 ? "start" : i === JX.length - 1 ? "end" : "middle"}">${dt(j)}</text>`).join("")}${o.cible != null ? `<path class="but" d="M${g} ${y(o.cible)}H${W - d}"/><text class="bt" x="${W - d}" y="${y(o.cible) - 6}" text-anchor="end">Objectif ${nb(o.cible)}</text>` : ""}${lisse || D.length < 40 ? D.map((p, i) => `<circle class="${lisse ? "brut" : "pt"}" cx="${x(X[i])}" cy="${y(p.v)}" r="${lisse ? 3 : 4}"/>`).join("") : ""}<path class="li" d="${L}"/><g class="cur" hidden><path d="M0 ${ht}V${H - b}"/><circle r="5"/></g><rect class="cap" x="${g}" y="0" width="${W - g - d}" height="${H - b}"/></svg><output class="bulle" hidden></output>`;
    const s = el.firstChild,
      cur = s.querySelector(".cur"),
      bul = el.lastChild,
      voir = e => {
        const r = s.getBoundingClientRect(),
          px = e.clientX - r.left;
        let i = 0;
        X.forEach((j, k) => {
          if (Math.abs(x(j) - px) < Math.abs(x(X[i]) - px)) i = k;
        });
        const p = D[i],
          cxx = x(X[i]);
        cur.removeAttribute("hidden");
        cur.setAttribute("transform", `translate(${cxx})`);
        cur.lastChild.setAttribute("cy", y(lisse ? p.t : p.v));
        bul.hidden = false;
        bul.innerHTML = `<b>${nb(p.v)} ${esc(o.unite || "")}</b>${lisse ? `<span>tendance ${nb(p.t)}</span>` : ""}<span>${dt(X[i])}</span>`;
        bul.style.left = borne(cxx - bul.offsetWidth / 2, 0, W - bul.offsetWidth) + "px";
      };
    const c = s.querySelector(".cap");
    c.addEventListener("pointermove", voir);
    c.addEventListener("pointerdown", voir);
    c.addEventListener("pointerleave", () => {
      cur.setAttribute("hidden", "");
      bul.hidden = true;
    });
  }

  return {
    MUSCLES,
    LIEUX,
    MATOS,
    MATOS_LIEU,
    NOM_EXT,
    DEFAUT_MATOS,
    LIMITES,
    EXOS,
    FAMILLES,
    SOURCES,
    CHOIX_APPLI,
    imc,
    imcDit,
    ratioDit,
    masseGrasse,
    fcMax,
    ZONES,
    zoneBpm,
    max1,
    nutrition,
    ACTIVITE,
    tendance,
    vitesse,
    jourN,
    OBJECTIFS,
    NIVEAUX,
    DISTANCES,
    DECOUPES,
    MOYENS,
    JOURS,
    PART,
    creer,
    verifier,
    alternatives,
    possible,
    outil,
    apport,
    volumes,
    cibles,
    etapes,
    pourquoi,
    seriesDe,
    rirDe,
    schema,
    tempsForce,
    borne,
    corps,
    corps3d,
    en3d,
    eclat,
    MESURES,
    silhouetteMesures,
    courbe,
    nb,
    signe
  };
})();
