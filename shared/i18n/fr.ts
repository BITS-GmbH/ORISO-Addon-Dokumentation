import type { Catalogue } from './types.ts';

export const fr: Catalogue = {
	common: {
		saving: 'Enregistrement …',
		saved: 'Enregistré automatiquement',
		notSaved: 'Non enregistré',
		weekBack: 'Semaine précédente',
		weekForward: 'Semaine suivante',
		tryLater: 'Veuillez réessayer plus tard.',
		tryAgain: 'Cela n’a pas fonctionné. Veuillez réessayer.',
		cancel: 'Annuler'
	},
	days: {
		period: 'du {from} au {to}',
		minutes: '{minutes} min',
		hours: '{hours} h',
		hoursMinutes: '{hours} h {minutes} min',
		time: '{time}',
		weekdays: ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'],
		weekdaysShort: ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'],
		months: [
			'janvier',
			'février',
			'mars',
			'avril',
			'mai',
			'juin',
			'juillet',
			'août',
			'septembre',
			'octobre',
			'novembre',
			'décembre'
		],
		weekdayDate: '{weekday} {date}',
		monthYear: '{month} {year}'
	},
	manifest: {
		title: 'Documentation',
		description:
			'Documenter le suivi d’un dossier : objet, date, durée, type de consultation et observations, en privé ou pour l’équipe du service.',
		statEntries: 'Entrées de documentation',
		statKind: 'Entrées : {kind}'
	},
	kinds: {
		chat: 'Chat',
		video: 'Vidéo',
		onsite: 'Sur place',
		mail: 'Conseil par e-mail',
		phone: 'Téléphone',
		groupchat: 'Chat de groupe'
	},
	docs: {
		title: 'Documentation',
		newEntry: 'Nouvelle entrée',
		empty: 'Aucune entrée de documentation dans ce dossier pour l’instant.',
		loadError: 'La documentation n’a pas pu être chargée.',
		openFromCase: 'Veuillez ouvrir la documentation depuis un dossier.',
		back: 'Toutes les entrées',
		private: 'Privé',
		team: 'Équipe',
		by: 'par {name}',
		createdOn: 'Créée le {date}',
		changedOn: 'modifiée le {date}',
		readOnly: 'Seule la personne qui a créé cette entrée peut la modifier.',
		edit: 'Modifier',
		delete: 'Supprimer',
		deleteConfirm: 'Supprimer définitivement cette entrée ?',
		deleteButton: 'Supprimer définitivement',
		saved: 'Entrée enregistrée.',
		deleted: 'Entrée supprimée.',
		saveFailed: 'L’entrée n’a pas pu être enregistrée.',
		noNotes: 'Aucune observation notée.',
		search: 'Rechercher dans les entrées',
		allKinds: 'Tous les types de consultation',
		noMatches: 'Aucune entrée trouvée.',
		showMore: 'Afficher plus',
		shownOf: '{shown} sur {total} entrées'
	},
	form: {
		newTitle: 'Nouvelle entrée de documentation',
		editTitle: 'Modifier l’entrée',
		subject: 'Objet',
		date: 'Date',
		time: 'Heure',
		duration: 'Durée en minutes',
		kind: 'Type de consultation',
		notes: 'Observations',
		access: 'Accès',
		accessPrivate: 'Moi seulement',
		accessTeam: 'Collègues du service',
		save: 'Enregistrer',
		subjectMissing: 'Veuillez saisir un objet.',
		dateMissing: 'Veuillez indiquer une date.',
		notesTooLong: 'Les observations sont trop longues. Veuillez raccourcir le texte.'
	},
	editor: {
		toolbar: 'Mise en forme',
		bold: 'Gras',
		italic: 'Italique',
		underline: 'Souligné',
		heading: 'Titre',
		subheading: 'Sous-titre',
		bulletList: 'Liste à puces',
		orderedList: 'Liste numérotée',
		insertTable: 'Insérer un tableau',
		addRow: 'Ajouter une ligne',
		addColumn: 'Ajouter une colonne',
		deleteRow: 'Supprimer la ligne',
		deleteColumn: 'Supprimer la colonne',
		deleteTable: 'Supprimer le tableau',
		undo: 'Annuler',
		redo: 'Rétablir'
	},
	tools: {
		insert: 'Insérer depuis les outils',
		choose: 'Quel contenu partagé souhaitez-vous insérer ?',
		none: 'La personne ne partage actuellement aucun outil avec le service.',
		loadError: 'Le contenu des outils n’a pas pu être chargé.',
		inserted: '« {title} » inséré.',
		close: 'Fermer',
		lastChanged: 'modifié le {date}'
	},
	appointmentNotification: {
		title: 'Documenter le rendez-vous',
		text: 'Le rendez-vous du {date} à {time} est terminé. A-t-il eu lieu ? Vous pouvez alors le saisir dès maintenant dans la documentation.'
	},
	reminders: {
		title: 'Pas encore documenté',
		appointmentQuestion: 'Le rendez-vous du {date} à {time} a-t-il eu lieu ?',
		yes: 'Oui, ajouter à la documentation',
		no: 'Non',
		appointment: 'Rendez-vous le {date}, {time}',
		call: 'Appel le {date}, {time}',
		video_call: 'Appel vidéo le {date}, {time}',
		document: 'Documenter maintenant',
		dismiss: 'Masquer'
	},
	masterData: {
		title: 'Données de base',
		username: 'Nom d’utilisateur',
		displayName: 'Nom affiché',
		topic: 'Thème',
		postcode: 'Code postal',
		age: 'Âge',
		state: 'Land',
		under: 'moins de {age}',
		over: 'plus de {age}',
		abroad: 'hors d’Allemagne',
		openProfile: 'Ouvrir le profil complet'
	},
	audit: {
		created: 'Entrée de documentation créée',
		deleted: 'Entrée de documentation supprimée'
	}
};
