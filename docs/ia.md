# IA et agents

[Retour à la présentation](../README.md) | [English](en/ai.md)

L'IA intervient à deux endroits, réglés séparément dans « Réglages de l'IA » :

- **pour concevoir** dans le studio : créer une application, la modifier, estimer un gain ;
- **pour répondre** dans les agents de vos applications, une fois publiées.

La traduction en workflows n8n, elle, n'utilise aucune IA.

![Les réglages de l'IA du studio](images/reglages-ia-studio.webp)

## Fournisseurs

| Fournisseur | Concevoir | Agents | Où se règle l'accès |
| --- | --- | --- | --- |
| Claude Code | Oui, par défaut | Non | Connexion de Claude Code sur cet ordinateur |
| Anthropic | Oui | Oui | Clé saisie dans n8n, menu Credentials |
| OpenAI | Oui | Oui | Clé saisie dans n8n, menu Credentials |
| IA locale au format OpenAI (Ollama, LM Studio…) | Oui | Oui | Adresse saisie dans le studio |

Le studio ne voit jamais les clés : il n'en connaît que le nom. Pour concevoir avec Anthropic, OpenAI ou une IA locale, il passe par un workflow « Studio - Passerelle … » dans n8n.

Si n8n tourne dans Docker et l'IA locale sur votre ordinateur, n8n la joint par `host.docker.internal`. La variable `HOTE_VU_DE_N8N` change ce nom.

« Tester » envoie une courte demande à un modèle et affiche sa réponse.

## Tarifs

Le tarif de chaque modèle sert à calculer le coût des agents et à tenir les budgets. Les tarifs fournis ont été relevés le 24 décembre 2026 et se modifient. Vérifiez-les auprès de votre fournisseur. Après un changement de tarif ou de modèle, publiez de nouveau les applications concernées.

## Un agent dans un processus

![Les réglages d'un agent](images/agent.webp)

- **Consigne** : ce que l'agent doit lire, chercher et proposer. Il reçoit déjà tout le dossier.
- **Champs à remplir** : rien de coché, l'agent écrit seulement son avis dans le suivi.
- **Ce qu'il peut lire** : les documents joints (PDF ou image, 8 Mo au plus) et jusqu'à quatre tables.
- **Essayer l'agent** fonctionne avant la publication.
- **Pas de réponse** : reliez cette sortie à une étape de secours, par exemple une tâche humaine. La publication l'exige.

Un agent peut se tromper. Placez une tâche humaine derrière lui quand la décision compte.

Une IA locale lit les images si le modèle le permet, pas les PDF.

## Comportement et budget d'une application

![La page IA des agents](images/reglages-ia.webp)

Chaque application peut choisir son fournisseur, son modèle, un comportement commun à tous ses agents et un budget mensuel en euros. Avant chaque appel, le workflow compte la réponse la plus longue possible : si elle peut dépasser le budget, l'IA n'est pas appelée et l'étape de secours prend le relais. Le budget est compté séparément pour chaque environnement.

## Modèles Anthropic

Si un modèle récent décline à tort une demande, elle est reposée à un autre modèle d'Anthropic. `claude-opus-5-6` demande une conservation des données de 30 jours chez Anthropic.

## Gain

![La page Gain](images/reglages-gain.webp)

Indiquez le temps par dossier sans et avec l'application, le coût d'une heure et le volume attendu. Le rapport affiche le gain constaté sur les dossiers traités, le gain prévu chaque mois et le mode de calcul. Le coût de l'IA est déduit. « Proposer des temps avec l'IA » donne une première estimation, à vérifier. Le rapport se télécharge en un fichier et s'imprime.

Les temps et le coût horaire sont vos hypothèses ; seuls le nombre de dossiers et le coût de l'IA sont lus dans n8n.

## Outils

![La page Outils](images/outils.webp)

- **Raccourcir une consigne** : une consigne plus courte coûte moins cher à chaque appel.
- **Créer un clip audio** avec les voix du Mac, sans envoyer le texte ailleurs.

## Demandes en arrière-plan

Une demande à l'IA continue si vous changez de page ou fermez l'onglet. Si vous avez modifié l'application entre-temps, vos changements sont gardés. Si le studio s'arrête, la demande est perdue et la notification propose de la relancer.
