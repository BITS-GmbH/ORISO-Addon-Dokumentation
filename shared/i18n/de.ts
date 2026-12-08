export const de = {
	common: {
		saving: 'Wird gespeichert …',
		saved: 'Automatisch gespeichert',
		notSaved: 'Nicht gespeichert',
		weekBack: 'Woche zurück',
		weekForward: 'Woche vor',
		tryLater: {
			formal: 'Bitte versuchen Sie es später noch einmal.',
			informal: 'Bitte versuch es später noch einmal.'
		},
		tryAgain: {
			formal: 'Das hat nicht geklappt. Bitte versuchen Sie es noch einmal.',
			informal: 'Das hat nicht geklappt. Bitte versuch es noch einmal.'
		},
		cancel: 'Abbrechen'
	},
	days: {
		period: '{from} bis {to}',
		minutes: '{minutes} Min.',
		hours: '{hours} Std.',
		hoursMinutes: '{hours} Std. {minutes} Min.',
		time: '{time} Uhr',
		weekdays: ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'],
		weekdaysShort: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
		months: [
			'Januar',
			'Februar',
			'März',
			'April',
			'Mai',
			'Juni',
			'Juli',
			'August',
			'September',
			'Oktober',
			'November',
			'Dezember'
		],
		weekdayDate: '{weekday}, {date}',
		monthYear: '{month} {year}'
	},
	manifest: {
		title: 'Dokumentation',
		description:
			'Beratungsvorgänge eines Falls dokumentieren: Betreff, Datum, Dauer, Beratungsart und Beobachtungen, privat oder für das Team der Beratungsstelle.',
		statEntries: 'Dokumentationseinträge',
		statKind: 'Einträge: {kind}'
	},
	kinds: {
		chat: 'Chat',
		video: 'Video',
		onsite: 'Vor Ort',
		mail: 'Mailberatung',
		phone: 'Telefon',
		groupchat: 'Gruppenchat'
	},
	docs: {
		title: 'Dokumentation',
		newEntry: 'Neuer Eintrag',
		empty: 'Noch keine Dokumentationseinträge in diesem Fall.',
		loadError: 'Die Dokumentation konnte nicht geladen werden.',
		openFromCase: 'Bitte öffnen Sie die Dokumentation aus einem Fall heraus.',
		back: 'Alle Einträge',
		private: 'Privat',
		team: 'Team',
		by: 'von {name}',
		createdOn: 'Angelegt am {date}',
		changedOn: 'zuletzt geändert am {date}',
		readOnly: 'Nur die Person, die den Eintrag angelegt hat, kann ihn ändern.',
		edit: 'Bearbeiten',
		delete: 'Löschen',
		deleteConfirm: 'Diesen Eintrag endgültig löschen?',
		deleteButton: 'Endgültig löschen',
		saved: 'Eintrag gespeichert.',
		deleted: 'Eintrag gelöscht.',
		saveFailed: 'Der Eintrag konnte nicht gespeichert werden.',
		noNotes: 'Keine Beobachtungen notiert.',
		search: 'Einträge durchsuchen',
		allKinds: 'Alle Beratungsarten',
		noMatches: 'Keine Einträge gefunden.',
		showMore: 'Mehr anzeigen',
		shownOf: '{shown} von {total} Einträgen'
	},
	form: {
		newTitle: 'Neuer Dokumentationseintrag',
		editTitle: 'Eintrag bearbeiten',
		subject: 'Betreff',
		date: 'Datum',
		time: 'Uhrzeit',
		duration: 'Dauer in Minuten',
		kind: 'Beratungsart',
		notes: 'Beobachtungen',
		access: 'Zugriff',
		accessPrivate: 'Nur ich',
		accessTeam: 'Kolleg:innen der Beratungsstelle',
		save: 'Speichern',
		subjectMissing: 'Bitte geben Sie einen Betreff ein.',
		dateMissing: 'Bitte geben Sie ein Datum an.',
		notesTooLong: 'Die Beobachtungen sind zu lang. Bitte kürzen Sie den Text.'
	},
	editor: {
		toolbar: 'Formatierung',
		bold: 'Fett',
		italic: 'Kursiv',
		underline: 'Unterstrichen',
		heading: 'Überschrift',
		subheading: 'Zwischenüberschrift',
		bulletList: 'Aufzählung',
		orderedList: 'Nummerierte Liste',
		insertTable: 'Tabelle einfügen',
		addRow: 'Zeile einfügen',
		addColumn: 'Spalte einfügen',
		deleteRow: 'Zeile löschen',
		deleteColumn: 'Spalte löschen',
		deleteTable: 'Tabelle löschen',
		undo: 'Rückgängig',
		redo: 'Wiederholen'
	},
	tools: {
		insert: 'Aus Beratungstools einfügen',
		choose: 'Welche geteilten Inhalte möchten Sie einfügen?',
		none: 'Die ratsuchende Person teilt derzeit keine Tools mit der Beratung.',
		loadError: 'Die Inhalte aus den Beratungstools konnten nicht geladen werden.',
		inserted: '„{title}“ eingefügt.',
		close: 'Schließen',
		lastChanged: 'zuletzt geändert am {date}'
	},
	appointmentNotification: {
		title: 'Termin dokumentieren',
		text: 'Der Termin am {date} um {time} ist vorbei. Hat er stattgefunden? Dann können Sie ihn jetzt in der Dokumentation erfassen.'
	},
	reminders: {
		title: 'Noch nicht dokumentiert',
		appointmentQuestion: 'Hat der Termin am {date} um {time} stattgefunden?',
		yes: 'Ja, in Dokumentation übernehmen',
		no: 'Nein',
		appointment: 'Termin am {date}, {time}',
		call: 'Anruf am {date}, {time}',
		video_call: 'Videoanruf am {date}, {time}',
		document: 'Jetzt dokumentieren',
		dismiss: 'Ausblenden'
	},
	masterData: {
		title: 'Stammdaten',
		username: 'Benutzername',
		displayName: 'Anzeigename',
		topic: 'Thema',
		postcode: 'Postleitzahl',
		age: 'Alter',
		state: 'Bundesland',
		under: 'unter {age}',
		over: 'über {age}',
		abroad: 'außerhalb Deutschlands',
		openProfile: 'Vollständiges Profil öffnen'
	},
	audit: {
		created: 'Dokumentationseintrag angelegt',
		deleted: 'Dokumentationseintrag gelöscht'
	}
};
