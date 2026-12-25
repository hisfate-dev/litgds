"""Assemble la présentation (textes et formes modifiables). Usage : python generer.py dossier_dessins sortie.pptx"""
import sys
from pathlib import Path
from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Emu, Pt

DESSINS, SORTIE = Path(sys.argv[1]), sys.argv[2]
DOCS = Path(__file__).resolve().parent.parent
PX = 9525
E, G, F, K, W = '043A38', '45625F', 'E6EFEC', 'D3E2DD', 'FFFFFF'
V, B, C, A = '11A084', '4A86E8', 'EE6C5F', 'E0A93B'
VT, BT, CT, AT = '0A6B58', '2455A8', 'AD3227', '7C5400'
CLAIR = 'BFD2CC'
POLICE, MONO = 'Atkinson Hyperlegible', 'Roboto Mono'

prs = Presentation()
prs.slide_width, prs.slide_height = Emu(1920 * PX), Emu(1080 * PX)


def rgb(c): return RGBColor.from_string(c)


class Diapo:
    def __init__(self, fond, notes):
        self.s = prs.slides.add_slide(prs.slide_layouts[6])
        self.s.background.fill.solid()
        self.s.background.fill.fore_color.rgb = rgb(fond)
        self.s.notes_slide.notes_text_frame.text = notes
        self.sombre = fond == E

    def texte(self, x, y, l, t, taille, couleur=None, gras=False, a='g', police=POLICE, ligne=1.12):
        """t : texte, ou liste de lignes ; une ligne peut être une liste de (texte, couleur, gras)."""
        lignes = t if isinstance(t, list) else [t]
        b = self.s.shapes.add_textbox(Emu(int(x * PX)), Emu(int(y * PX)), Emu(int(l * PX)), Emu(int(len(lignes) * taille * ligne * PX)))
        f = b.text_frame
        f.word_wrap = True
        f.margin_left = f.margin_right = f.margin_top = f.margin_bottom = 0
        for i, brut in enumerate(lignes):
            p = f.paragraphs[0] if i == 0 else f.add_paragraph()
            p.alignment = {'g': PP_ALIGN.LEFT, 'c': PP_ALIGN.CENTER, 'd': PP_ALIGN.RIGHT}[a]
            p.line_spacing = ligne
            for m in (brut if isinstance(brut, list) else [(brut, None, None)]):
                r = p.add_run()
                r.text = m[0]
                r.font.size, r.font.name = Pt(taille * .75), police
                r.font.bold = gras if m[2] is None else m[2]
                r.font.color.rgb = rgb(m[1] or couleur or (W if self.sombre else E))

    def titre(self, t, sous=None, l=1700):
        self.texte(110, 78, l, t, 74, gras=True, ligne=1.0)
        if sous:
            self.texte(110, 78 + 74 * (len(t) if isinstance(t, list) else 1) + 24, l, sous, 32, CLAIR if self.sombre else G)

    def boite(self, x, y, l, h, fond, trait=None, ep=4, rayon=14):
        r = self.s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE if rayon else MSO_SHAPE.RECTANGLE, *[Emu(int(v * PX)) for v in (x, y, l, h)])
        if rayon:
            r.adjustments[0] = min(.5, rayon / min(l, h))
        r.fill.solid()
        r.fill.fore_color.rgb = rgb(fond)
        r.shadow.inherit = False
        if trait:
            r.line.color.rgb, r.line.width = rgb(trait), Pt(ep * .75)
        else:
            r.line.fill.background()
        return r

    def rond(self, x, y, d, fond):
        r = self.s.shapes.add_shape(MSO_SHAPE.OVAL, *[Emu(int(v * PX)) for v in (x, y, d, d)])
        r.fill.solid()
        r.fill.fore_color.rgb = rgb(fond)
        r.line.fill.background()
        r.shadow.inherit = False

    def ligne(self, x1, y1, x2, y2, c=E, ep=5):
        t = self.s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, *[Emu(int(v * PX)) for v in (x1, y1, x2, y2)])
        t.line.color.rgb, t.line.width = rgb(c), Pt(ep * .75)

    def image(self, f, x=0, y=0, l=1920, h=None):
        self.s.shapes.add_picture(str(f), Emu(int(x * PX)), Emu(int(y * PX)), Emu(int(l * PX)), Emu(int(h * PX)) if h else None)

    def dessin(self, n): self.image(DESSINS / f'{n}.png')


# 1. Couverture
d = Diapo(W, "Bonjour. Nous sommes SENHAJI Anas et Abdalalim BAYAD. Nous vous présentons LitGDS, une plateforme de gestion dynamique des lits hospitaliers, réalisée pour le module Projet Développement Web avec Pr. MAHDAOUI Mariam.")
d.image(DOCS / 'sources/um6ss.png', 110, 70, 330)
d.image(DOCS / 'sources/esmise.png', 1430, 72, 380)
d.texte(110, 232, 1000, 'LitGDS', 210, gras=True, ligne=1.0)
d.texte(110, 462, 1700, [[('Plateforme de gestion dynamique', E, True)], [('des ', E, True), ('lits hospitaliers', VT, True)]], 72, gras=True, ligne=1.06)
for x, l, t in ((110, 'Réalisé par', ['SENHAJI Anas', 'Abdalalim BAYAD']), (620, 'Encadrante', ['Pr. MAHDAOUI Mariam']), (1130, 'Filière', ['Génie digital en santé']), (1560, 'Projet Développement Web', ['GDS, 2026–2027'])):
    d.texte(x, 690, 420, l, 24, G)
    d.texte(x, 724, 420, t, 32, gras=True, ligne=1.2)
d.dessin('couverture')

# 2. Problème
d = Diapo(F, "Un patient vient de sortir. Le lit est vide, mais il n'est pas prêt. Chaque métier connaît un morceau de l'information, par téléphone ou sur papier. Résultat : un lit propre peut rester vide sans que personne ne le sache, et un même lit peut être promis à deux patients. Les phrases à l'écran sont un exemple, pas un témoignage.")
d.titre("Un lit vide n'est pas un lit libre", 'Le patient est parti. Qui sait dans quel état est son lit ?')
d.dessin('probleme')
for x, y, q, t, c in ((110, 330, 'Médecin', '« Le patient est sorti. »', C), (1360, 330, 'Admissions', '« Je cherche un lit. »', B), (110, 700, 'Entretien', "« Personne ne m'a prévenu. »", A), (1360, 700, 'Infirmier', "« Je crois qu'il est propre. »", V)):
    d.boite(x, y, 450, 180, W, E, 5, 22)
    d.rond(x + 34, y + 42, 26, c)
    d.texte(x + 76, y + 36, 340, q, 32, gras=True)
    d.texte(x + 34, y + 96, 390, t, 29)
d.texte(110, 990, 1700, 'Situation illustrative.', 24, G)

# 3. Cinq états
d = Diapo(E, "Notre idée de design : un lit vu du dessus. La literie change de forme selon l'état. Lit fait, étiquette posée, patient couché, draps défaits, matelas nu. On comprend l'état même sans voir les couleurs, ce qui aide aussi les personnes daltoniennes.")
d.titre('Le lit raconte son état', 'La forme de la literie suffit, même sans la couleur.')
for i, (e, n, t) in enumerate((('DISPONIBLE', 'Disponible', 'lit fait, drap rabattu'), ('RESERVE', 'Réservé', 'une étiquette est posée'), ('OCCUPE', 'Occupé', 'le patient est couché'), ('A_NETTOYER', 'À nettoyer', 'draps défaits'), ('EN_NETTOYAGE', 'En nettoyage', 'matelas nu'))):
    x = 110 + i * 350
    d.image(DESSINS / f'{e}_sombre.png', x + 10, 320, 280)
    d.texte(x, 840, 300, n, 42, gras=True, a='c')
    d.texte(x, 900, 300, t, 28, CLAIR, a='c', ligne=1.2)

# 4. Cycle
d = Diapo(F, "Un lit ne peut avancer que dans ce sens. Après une sortie, il passe toujours par le nettoyage. Le serveur refuse tout autre passage. Seule exception : une réservation peut être annulée, et le lit redevient disponible.")
d.titre(['Un cycle,', 'aucun raccourci'], l=760)
d.dessin('cycle')
d.texte(110, 280, 500, "Après une sortie, le lit passe toujours par le nettoyage. Le serveur refuse les autres passages.", 34, ligne=1.3)
d.boite(110, 580, 500, 190, W, rayon=20)
d.texte(144, 608, 440, 'Seule marche arrière', 30, gras=True)
d.texte(144, 656, 440, 'Annuler une réservation : le lit redevient disponible.', 28, ligne=1.25)
for x, y, l, t, a in ((1376, 112, 260, 'Disponible', 'g'), (1722, 422, 170, 'Réservé', 'g'), (1400, 966, 214, 'Occupé', 'c'), (952, 966, 240, 'À nettoyer', 'c'), (620, 422, 238, 'En nettoyage', 'd')):
    d.texte(x, y, l, t, 34, gras=True, a=a)
for x, y, t, q, c in ((1440, 392, 'Validation', 'médecin, infirmier', BT), (1492, 610, 'Installation', 'admissions, infirmier', CT), (1290, 770, 'Sortie, transfert', 'médecin, infirmier', AT), (1088, 610, 'Début', 'entretien', AT), (1140, 392, 'Fin', 'entretien', VT)):
    d.texte(x - 130, y, 260, t, 30, c, True, 'c')
    d.texte(x - 130, y + 38, 260, q, 23, G, a='c')

# 5. Quatre métiers
d = Diapo(F, "Suivons un patient. L'agent des admissions décrit le besoin. Le médecin ou l'infirmier valide un lit. L'infirmier installe le patient, puis enregistre la sortie. L'entretien est prévenu aussitôt, nettoie et rend le lit. L'administrateur gère les comptes. Chaque droit est vérifié par le serveur, pas seulement par l'écran.")
d.titre('Quatre portes, un seul couloir', "Chaque métier fait son geste, et les autres écrans le voient en quelques secondes.")
d.dessin('service')
for i, (n, t) in enumerate((('Admissions', 'Décrit le besoin et la priorité'), ('Médecin', "Valide un lit proposé par l'agent"), ('Infirmier', 'Installe le patient, puis enregistre la sortie'), ('Entretien', 'Nettoie, puis rend le lit'))):
    x = 144 + i * 425
    d.texte(x, 340, 200, str(i + 1), 84, [B, B, C, A][i], True, ligne=1.0)
    d.texte(x, 500, 360, n, 40, gras=True)
    d.texte(x, 556, 350, t, 28, ligne=1.22)
d.texte(110, 920, 1700, [[('Administrateur : ', None, True), ('il gère les comptes et peut tout faire. Le serveur vérifie le droit de chacun à chaque action.', None, False)]], 30)

# 6. Le plan
d = Diapo(F, "Voici l'application. Le plan respecte les étages, les chambres et les portes. On voit les 88 lits de l'hôpital de démonstration d'un seul coup d'œil. À droite, ce qu'il faut traiter en premier. L'écran se met à jour tout seul toutes les quatre secondes, et le plan tient aussi sur un téléphone.")
d.titre("Tout l'hôpital sur un écran")
Image.open(DOCS / 'captures/plan.png').convert('RGB').crop((0, 0, 2880, 1880)).save(DESSINS / 'plan.png')
d.boite(588, 208, 1240, 816, E, rayon=26)
d.image(DESSINS / 'plan.png', 606, 226, 1204, 786 * 1204 / 1204)
d.boite(430, 462, 276, 582, E, rayon=36)
d.image(DOCS / 'captures/plan-mobile.png', 442, 476, 252)
for y, n, t in ((230, '88', 'lits suivis'), (400, '6', 'services'), (570, '3', 'étages'), (740, '4 s', 'entre deux mises à jour')):
    d.texte(110, y, 300, n, 92, VT, True, ligne=1.0)
    d.texte(110, y + 96, 300, t, 28)

# 7. Agent de proposition
d = Diapo(F, "Le premier agent est orienté but : trouver le bon lit. Il écarte d'abord les lits impossibles. Puis il note les autres sur cent points. Il propose trois lits et affiche ses raisons. Il ne décide jamais : c'est le médecin ou l'infirmier qui valide.")
d.titre('Cent points pour choisir un lit', "L'agent de proposition vise un but précis.")
d.dessin('points')
d.texte(890, 276, 280, '100', 62, E, True, 'c', ligne=1.0)
d.texte(110, 300, 600, "D'abord, il écarte", 40, gras=True)
for i, t in enumerate(('les lits qui ne sont pas disponibles', "les lits sans l'isolement ou le moniteur demandé", 'la réanimation et la maternité, sauf si elles sont demandées')):
    d.boite(110, 376 + i * 112, 8, 84, C, rayon=0)
    d.texte(142, 376 + i * 112, 560, t, 30, ligne=1.25)
d.texte(110, 760, 600, 'Puis il propose trois lits', 40, gras=True)
d.texte(110, 822, 600, "Il montre ses raisons. Un soignant valide ou refuse : l'agent ne décide jamais seul.", 30, ligne=1.3)
for y, n, t, s in ((570, '50', 'Service', 'le service demandé avant tout'), (766, '20', 'Équipement', 'ne pas gaspiller un lit équipé'), (864, '15', 'Équilibre', 'éviter les services déjà pleins'), (955, '15', 'Rotation', 'le lit prêt depuis longtemps')):
    d.texte(1336, y - 36, 100, n, 60, E, True, ligne=1.0)
    d.texte(1430, y - 38, 400, t, 32, gras=True)
    d.texte(1430, y, 400, s, 23, G, ligne=1.1)

# 8. Agent de veille
d = Diapo(E, "Le second agent est fondé sur un modèle : il connaît l'état de chaque lit et le temps passé dans cet état. Il compare ces durées à des seuils et prévient. Il signale aussi les services occupés à 85 % et estime les lits qui se libéreront dans les six heures, nettoyage compris. Une demande normale a un seuil plus long, 90 minutes.")
d.titre("Un veilleur qui regarde l'heure", "L'agent de veille connaît chaque lit et le temps passé dans son état.")
d.dessin('horloge')
for x, y, l, n, t, a in ((992, 412, 270, '10 min', 'demande urgente toujours sans lit', 'g'), (740, 896, 480, '30 min', 'lit sale, ou demande haute sans lit', 'g'), (110, 548, 260, '45 min', 'nettoyage trop long', 'd'), (740, 236, 480, '60 min', 'lit réservé, patient pas installé', 'g')):
    d.texte(x, y, l, n, 40, gras=True, a=a)
    d.texte(x, y + 48, l, t, 26, CLAIR, a=a, ligne=1.22)
d.ligne(1290, 300, 1290, 940, '2F5F5B', 3)
for y, n, t in ((320, '85 %', "de lits occupés : le service est signalé « sous tension »."), (640, '6 h', "d'avance : les lits qui devraient se libérer, nettoyage compris.")):
    d.texte(1350, y, 460, n, 130, 'F0C25E', True, ligne=1.0)
    d.texte(1350, y + 146, 440, t, 30, ligne=1.3)

# 9. Concurrence
d = Diapo(F, "C'est la règle la plus importante. Deux soignants valident le même lit au même instant. La première validation verrouille la ligne du lit dans MySQL. La seconde attend, puis trouve le lit réservé et reçoit un refus, le code 409. L'agent propose alors un autre lit. Nous avons lancé huit fois ces deux validations en même temps : un seul gagnant à chaque fois.")
d.titre('Deux clics, un seul gagnant', 'Le même lit, validé au même instant par deux soignants.')
d.dessin('course')
for y, n, c in ((320, 'Médecin', V), (710, 'Infirmier', C)):
    d.boite(110, y, 310, 130, W, c, 7, 22)
    d.texte(138, y + 24, 260, n, 36, gras=True)
    d.texte(138, y + 70, 270, 'valide le lit B-12', 27, G)
d.texte(745, 316, 420, 'Verrou MySQL', 34, gras=True, a='c')
d.texte(705, 362, 500, 'SELECT … FOR UPDATE', 27, G, a='c', police=MONO)
d.texte(1548, 500, 300, '200', 76, VT, True, ligne=1.0)
d.texte(1548, 584, 290, 'Le lit est réservé.', 30, ligne=1.25)
d.texte(1330, 838, 160, '409', 76, CT, True, ligne=1.0)
d.texte(1500, 838, 330, "Refusé. L'agent propose un autre lit.", 30, ligne=1.25)
d.texte(110, 960, 1000, [[('8 essais simultanés sur 8 : ', VT, True), ('une seule attribution.', None, True)]], 36)

# 10. Architecture
d = Diapo(F, "L'architecture ressemble à un hôpital à trois niveaux. En haut, le navigateur : HTML, CSS et JavaScript sans framework. Au milieu, Laravel : l'API, les droits, les deux agents et la classe CycleDuLit, seule à modifier un lit. En bas, MySQL avec dix tables métier. L'ascenseur transporte du JSON puis du SQL.")
d.titre(['Trois étages,', 'un ascenseur'], l=480)
d.dessin('immeuble')
d.texte(110, 330, 440, "Aucun écran ne touche la base directement.", 34, ligne=1.3)
d.texte(110, 480, 430, [[('CycleDuLit', None, True)], [('est la seule classe qui change l\'état d\'un lit.', G, False)]], 30, ligne=1.3)
for y, n, s, pieces in ((262, 'Navigateur', 'ce que voit le soignant', ('HTML et CSS', 'JavaScript', 'Lits en SVG')), (500, 'Laravel 12, PHP 8.2', 'les règles', ('API et droits', 'Deux agents', 'CycleDuLit')), (738, 'MySQL', 'la mémoire', ('Dix tables', 'Transactions', 'Clés étrangères'))):
    d.texte(652, y + 18, 560, n, 36, gras=True)
    d.texte(1100, y + 25, 460, s, 26, G, a='d')
    for i, t in enumerate(pieces):
        fort = t == 'CycleDuLit'
        d.boite(652 + i * 308, y + 88, 290, 100, E if fort else K, rayon=16)
        d.texte(652 + i * 308, y + 120, 290, t, 30, W if fort else E, True, 'c')
d.texte(1628, 470, 138, 'JSON', 30, W, True, 'c')
d.texte(1628, 708, 138, 'SQL', 30, W, True, 'c')

# 11. Base de données
d = Diapo(F, "La base contient dix tables métier. L'admission relie un patient à un service. L'agent crée des propositions. Une proposition validée devient une occupation, et la sortie déclenche une tâche de nettoyage. Le journal garde chaque action avec son auteur et son rôle. Le schéma montre les liens principaux ; le modèle complet est dans le rapport.")
d.titre('Dix tables gravitent autour du lit')
for t in ((450, 330, 560, 330), (730, 390, 730, 530), (450, 590, 560, 590), (900, 590, 1010, 590), (1350, 590, 1560, 590), (1180, 650, 1180, 790), (1350, 850, 1460, 850), (1630, 390, 1630, 445), (1630, 735, 1630, 790), (730, 270, 730, 225), (730, 225, 1630, 225), (1630, 225, 1630, 270), (900, 330, 1010, 330)):
    d.ligne(*t)
for x, y, n, s, c in ((110, 270, 'Rôle', 'cinq métiers', K), (560, 270, 'Utilisateur', 'compte, rôle, service', K), (1010, 270, 'Journal', 'qui, quoi, quand', K), (1460, 270, 'Service', 'étage, capacité', K), (110, 530, 'Patient', 'identifiant fictif', W), (560, 530, 'Admission', 'besoin, priorité', W), (1010, 530, 'Proposition', 'note, raisons', W), (1010, 790, 'Occupation', 'entrée, sortie', W), (1460, 790, 'Tâche de nettoyage', 'début, fin, agent', W)):
    d.boite(x, y, 340, 120, c, E, 5, 16)
    d.texte(x + 10, y + 20, 320, n, 33, gras=True, a='c')
    d.texte(x + 10, y + 66, 320, s, 25, G, a='c')
d.image(DESSINS / 'OCCUPE.png', 1545, 444, 171)
d.texte(1730, 568, 90, 'Lit', 40, gras=True)
d.texte(110, 800, 780, "Un séjour se lit de gauche à droite : le patient, sa demande, le lit proposé, le séjour, puis le nettoyage.", 32, ligne=1.3)
d.texte(110, 990, 1500, 'Liens principaux. Le modèle complet est dans le rapport, partie 6.', 24, G)

# 12. FHIR
d = Diapo(E, "Chaque lit est aussi publié dans un langage que les autres logiciels de santé comprennent : HL7 FHIR, ressource Location. Nos cinq états deviennent les codes officiels de la table 0116. Un lit réservé reste U, inoccupé, parce que personne n'est encore dedans.")
d.titre('Chaque lit parle HL7 FHIR', 'La ressource Location et les codes officiels de la table 0116.')
for i, (e, c, t) in enumerate((('DISPONIBLE', 'U', 'inoccupé'), ('RESERVE', 'U', 'inoccupé'), ('OCCUPE', 'O', 'occupé'), ('A_NETTOYER', 'K', 'contaminé'), ('EN_NETTOYAGE', 'H', 'ménage'))):
    x = 110 + i * 172
    d.image(DESSINS / f'{e}_sombre.png', x, 330, 140)
    d.boite(x + 20, 610, 100, 100, 'F0C25E', rayon=20)
    d.texte(x + 20, 628, 100, c, 58, E, True, 'c', ligne=1.0)
    d.texte(x - 15, 728, 170, t, 26, CLAIR, a='c')
d.texte(110, 850, 820, "Un autre logiciel de l'hôpital peut lire l'état des lits sans connaître LitGDS.", 32, ligne=1.3)
d.boite(1040, 300, 770, 640, '022726', rayon=26)
d.texte(1086, 340, 690, 'GET /api/fhir/Location/21', 26, 'F0C25E', True, police=MONO)
d.texte(1086, 400, 700, ['{', ' "resourceType": "Location",', ' "name": "Lit B-02",', ' "status": "active",', ' "operationalStatus": {', '  "code": "O",', '  "display": "Occupied"', ' },', ' "physicalType": "Bed"', '}'], 28, W, police=MONO, ligne=1.36)
d.texte(1086, 886, 690, 'Extrait simplifié.', 22, CLAIR)

# 13. Démonstration
d = Diapo(F, "Passons à la démonstration. Vous pouvez scanner le code et entrer comme médecin, infirmier, agent des admissions ou agent d'entretien. Chaque visiteur a sa propre salle. Dans le menu du compte, « Copier le lien de la salle » permet de travailler à plusieurs dans la même. La version en ligne a la même interface ; son serveur est réécrit en JavaScript, car l'hébergement gratuit n'exécute pas PHP. Nous montrons aussi la version Laravel et MySQL sur notre ordinateur.")
d.titre('À vous de trouver un lit')
d.dessin('demo')
d.texte(110, 190, 1080, 'litgds.hisfate.workers.dev', 50, VT, True)
for i, (t, s) in enumerate((('Demander', 'Admissions : une nouvelle demande urgente'), ('Valider', "Médecin : choisir l'un des trois lits proposés"), ('Installer', 'Infirmier : le lit devient occupé'), ('Libérer', "Infirmier : confirmer la sortie"), ('Nettoyer', 'Entretien : le lit redevient disponible'))):
    y = 320 + i * 118
    d.rond(110, y, 76, [B, B, C, A, V][i])
    d.texte(110, y + 15, 76, str(i + 1), 42, E, True, 'c', ligne=1.0)
    d.texte(220, y - 4, 900, t, 38, gras=True)
    d.texte(220, y + 42, 900, s, 28, G)
d.texte(110, 950, 1080, 'Un clic suffit pour se connecter. Tous les patients sont fictifs.', 28)
d.texte(1335, 264, 330, 'Scannez-moi', 40, E, True, 'c')

# 14. Tests
d = Diapo(F, "Nous avons vérifié les règles avec treize tests automatiques, sur une vraie base MySQL. Ils couvrent le cycle complet, la double attribution, les refus, les transferts, les droits et l'échange FHIR. Nous avons aussi joué le parcours dans un navigateur avec quatre métiers connectés en même temps.")
d.titre('La fiche de soins du projet', l=1700)
d.dessin('fiche')
d.texte(110, 220, 600, '13', 200, VT, True, ligne=1.0)
d.texte(110, 430, 580, 'tests automatiques réussis, sur une vraie base MySQL', 32, ligne=1.3)
d.texte(110, 590, 600, '4', 200, VT, True, ligne=1.0)
d.texte(110, 800, 580, 'métiers connectés ensemble dans un vrai navigateur, du premier clic au lit propre', 32, ligne=1.3)
d.texte(880, 276, 860, 'Ce que les tests vérifient', 34, gras=True)
for i, t in enumerate(('Cycle complet', 'Nettoyage obligatoire', 'Double attribution', 'Besoins du patient', "Refus d'un lit", 'Transfert', 'Réservation annulée', 'Droits par métier', 'Accès sans compte', 'Saisie incomplète', 'Compte désactivé', 'Échange FHIR')):
    d.texte(944 + (i % 2) * 450, 355 + (i // 2) * 100, 360, t, 30)

# 15. Suite
d = Diapo(F, "Notre prototype a des limites. Il fonctionne avec des données fictives et n'a pas été essayé par des soignants. Voici les quatre lits qui restent à faire : un essai avec un vrai service, la connexion au système d'information de l'hôpital, une prévision apprise sur l'historique, et une mise à jour instantanée.")
d.titre('Quatre lits restent à faire', "Le prototype utilise des données fictives. Il n'a pas encore été essayé dans un hôpital.")
for i, (t, s) in enumerate((('Essayer', "avec de vrais soignants, après l'accord d'un établissement"), ('Connecter', "les entrées et sorties du système d'information (HL7 ADT)"), ('Prévoir', "les sorties, avec un modèle entraîné sur l'historique"), ('Accélérer', 'la mise à jour des écrans, avec une connexion permanente'))):
    x = 110 + i * 435
    d.image(DESSINS / 'A_NETTOYER.png', x, 300, 230)
    d.texte(x, 730, 390, t, 44, gras=True)
    d.texte(x, 792, 380, s, 29, ligne=1.28)

# 16. Merci
d = Diapo(E, "Merci de votre attention.")
d.texte(110, 220, 1700, 'Merci de votre attention', 140, gras=True, a='c', ligne=1.0)
d.texte(110, 430, 1700, 'SENHAJI Anas et Abdalalim BAYAD', 46, 'F0C25E', True, 'c')
d.texte(110, 510, 1700, 'LitGDS, plateforme de gestion dynamique des lits hospitaliers', 32, CLAIR, a='c')
d.dessin('merci')

prs.save(SORTIE)
