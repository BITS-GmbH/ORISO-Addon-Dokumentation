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
			'Beratungsvorgänge eines Gesprächs dokumentieren: Betreff, Datum, Dauer, Beratungsart und Beobachtungen, privat oder für das Team der Beratungsstelle.',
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
		empty: 'Noch keine Dokumentationseinträge in diesem Gespräch.',
		loadError: 'Die Dokumentation konnte nicht geladen werden.',
		openFromCase: 'Bitte öffnen Sie die Dokumentation aus einem Gespräch heraus.',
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
		text: 'Der Termin am {date} um {time} ist vorbei. Hat er stattgefunden? Dann können Sie ihn jetzt in der Dokumentation erfassen.',
		yes: 'Ja, dokumentieren',
		no: 'Nein, hat nicht stattgefunden'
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
		dismiss: 'Ausblenden',
		hidden: 'Erinnerung ausgeblendet'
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
	overview: {
		title: 'Meine Dokumentation',
		intro: {
			formal:
				'Alle Einträge aus Ihren Gesprächen, die Sie sehen dürfen: Ihre eigenen und die für das Team sichtbaren Einträge Ihrer Kolleg:innen. Neue Einträge legen Sie im Gespräch an.',
			informal:
				'Alle Einträge aus deinen Gesprächen, die du sehen darfst: deine eigenen und die für das Team sichtbaren Einträge deiner Kolleg:innen. Neue Einträge legst du im Gespräch an.'
		},
		loadError: 'Die Übersicht konnte nicht geladen werden.',
		retry: 'Erneut versuchen',
		empty: {
			formal:
				'Noch keine Dokumentationseinträge. Sobald Sie in einem Gespräch dokumentieren, erscheinen die Einträge hier.',
			informal:
				'Noch keine Dokumentationseinträge. Sobald du in einem Gespräch dokumentierst, erscheinen die Einträge hier.'
		},
		search: 'Betreff und Beobachtungen durchsuchen',
		period: 'Zeitraum',
		periods: {
			all: 'Gesamter Zeitraum',
			last30: 'Letzte 30 Tage',
			last90: 'Letzte 3 Monate',
			last365: 'Letzte 12 Monate',
			custom: 'Eigener Zeitraum'
		},
		from: 'Von',
		to: 'Bis',
		grouping: 'Anzeige',
		byClient: 'Nach Ratsuchenden',
		chronological: 'Chronologisch',
		unknownClient: 'Ratsuchende Person',
		unknownClientHint: {
			formal: 'Der Name erscheint, sobald Sie die Dokumentation dieses Gesprächs einmal öffnen.',
			informal: 'Der Name erscheint, sobald du die Dokumentation dieses Gesprächs einmal öffnest.'
		},
		entryCount: { one: '{count} Eintrag', other: '{count} Einträge' },
		lastOn: 'zuletzt am {date}',
		openCase: 'Dokumentation im Gespräch öffnen',
		showAll: 'Alle {count} Einträge anzeigen',
		showLess: 'Weniger anzeigen',
		shownClients: '{shown} von {total} Ratsuchenden',
		truncated: {
			formal:
				'Es werden nur die neuesten {count} Einträge angezeigt. Grenzen Sie die Auswahl mit Suche, Beratungsart oder Zeitraum ein.',
			informal:
				'Es werden nur die neuesten {count} Einträge angezeigt. Grenze die Auswahl mit Suche, Beratungsart oder Zeitraum ein.'
		},
		documentInCase: 'Im Gespräch dokumentieren',
		back: 'Zur Übersicht',
		openInCase: 'Im Gespräch öffnen',
		deleteInCase: {
			formal: 'Löschen können Sie den Eintrag im Gespräch.',
			informal: 'Löschen kannst du den Eintrag im Gespräch.'
		},
		olderHidden:
			'Im gewählten Zeitraum gibt es keine Einträge. Ältere Einträge sind durch den Filter ausgeblendet.',
		showAllPeriods: 'Alle anzeigen',
		notFound: 'Diesen Eintrag gibt es nicht mehr, oder er ist nicht mehr sichtbar.'
	},
	audit: {
		created: 'Dokumentationseintrag angelegt',
		deleted: 'Dokumentationseintrag gelöscht'
	}
};
