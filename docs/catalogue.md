# Catalogue d'applications

[Retour à la présentation](../README.md) | [English](en/catalogue.md)

Le catalogue propose 22 applications prêtes à l'emploi, en français et en anglais. Chacune arrive avec ses écrans, ses données, ses règles, ses profils et son processus.

![Le catalogue, rangé par secteur et par domaine](images/catalogue.webp)

## Créer une application depuis le catalogue

1. Ouvrez « Catalogue » et choisissez un secteur ou un domaine.
2. Ouvrez une application pour voir son processus, ses écrans et ses données. Rien n'est encore créé.
3. Réglez son nom, sa langue et son modèle visuel, puis cliquez sur « Créer l'application ».
4. Adaptez-la dans l'éditeur, à la main ou en le demandant à l'IA, puis publiez-la.

![Une application du catalogue avant sa création](images/catalogue-fiche.webp)

Deux choix changent le processus :

- **Inclure l'agent IA** : l'agent demande un accès Anthropic, OpenAI ou une IA locale. Sans lui, ses champs se remplissent à la main.
- **Expéditeur des e-mails** : proposé quand l'application peut répondre par e-mail. Si vous le laissez vide, l'étape n'est pas ajoutée. Si vous le remplissez, il faut un accès SMTP dans n8n.

Certaines applications ont une seconde table, comme les biens d'une agence ou les chantiers. Remplissez-la en premier : le formulaire principal y prend ses choix.

## Secteurs

| Secteur | Application principale |
| --- | --- |
| SaaS | Demandes d'évolution |
| E-commerce | Retours et remboursements |
| Services professionnels | Propositions commerciales |
| Immobilier | Visites et offres |
| Gestion de cabinet | Dossiers et échéances |
| Agences digitales | Briefs clients |
| Logistique et transport | Incidents de livraison |
| Construction | Réserves de chantier |
| Fintech | Contrôle des nouveaux clients |
| Santé | Maintenance du matériel médical, sans donnée de patient |
| Cabinets d'avocats | Ouverture de dossier |

## Domaines d'application

| Domaine | Application principale |
| --- | --- |
| Ventes | Suivi des opportunités |
| Vidéo | Production vidéo, du script à la mise en ligne |
| Agents IA pour le marketing | Idées de campagnes avec un agent IA |
| Agents IA pour les ventes | Qualification des prospects par un agent IA |
| Comptes rendus vocaux | Comptes rendus d'appels dictés |
| Automatisation marketing | Campagnes et résultats |
| Création de contenu | Calendrier éditorial |
| Réseaux sociaux | Publications sur les réseaux |
| Gestion de projet | Portefeuille de projets |
| Intégration des arrivants | Arrivée d'un collaborateur |
| Automatisation RH | Congés et absences |

Une application peut figurer dans plusieurs rayons.

## Ce que ces applications ne font pas

- Elles ne passent pas d'appels téléphoniques : « Comptes rendus d'appels dictés » écoute la dictée d'une personne après son appel.
- Elles ne publient pas sur les réseaux sociaux et n'envoient pas de campagnes : elles préparent, font valider et suivent. Pour relier un outil, ajoutez une étape « Service web ».
- Elles ne remplacent pas les contrôles propres à un métier réglementé. Relisez les étapes avec les personnes responsables avant la mise en service.

## Ajouter une application au catalogue

Les applications sont décrites dans `public/catalogue-apps.js`, une entrée par application, chaque texte écrit en français et en anglais.
