import type { Complete } from './types.ts';

export const en: Complete = {
	common: {
		saving: 'Saving …',
		saved: 'Saved automatically',
		notSaved: 'Not saved',
		weekBack: 'Previous week',
		weekForward: 'Next week',
		tryLater: 'Please try again later.',
		tryAgain: 'That did not work. Please try again.',
		cancel: 'Cancel'
	},
	days: {
		period: '{from} to {to}',
		minutes: '{minutes} min',
		hours: '{hours} h',
		hoursMinutes: '{hours} h {minutes} min',
		time: '{time}',
		weekdays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
		weekdaysShort: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
		months: [
			'January',
			'February',
			'March',
			'April',
			'May',
			'June',
			'July',
			'August',
			'September',
			'October',
			'November',
			'December'
		],
		weekdayDate: '{weekday}, {date}',
		monthYear: '{month} {year}'
	},
	manifest: {
		title: 'Documentation',
		description:
			'Document the counselling of a case: subject, date, duration, type of counselling and observations, private or for the team of the counselling service.',
		statEntries: 'Documentation entries',
		statKind: 'Entries: {kind}'
	},
	kinds: {
		chat: 'Chat',
		video: 'Video',
		onsite: 'In person',
		mail: 'Email counselling',
		phone: 'Phone',
		groupchat: 'Group chat'
	},
	docs: {
		title: 'Documentation',
		newEntry: 'New entry',
		empty: 'No documentation entries in this case yet.',
		loadError: 'The documentation could not be loaded.',
		openFromCase: 'Please open the documentation from a case.',
		back: 'All entries',
		private: 'Private',
		team: 'Team',
		by: 'by {name}',
		createdOn: 'Created on {date}',
		changedOn: 'last changed on {date}',
		readOnly: 'Only the person who created this entry can change it.',
		edit: 'Edit',
		delete: 'Delete',
		deleteConfirm: 'Delete this entry permanently?',
		deleteButton: 'Delete permanently',
		saved: 'Entry saved.',
		deleted: 'Entry deleted.',
		saveFailed: 'The entry could not be saved.',
		noNotes: 'No observations noted.',
		search: 'Search entries',
		allKinds: 'All types of counselling',
		noMatches: 'No entries found.',
		showMore: 'Show more',
		shownOf: '{shown} of {total} entries'
	},
	form: {
		newTitle: 'New documentation entry',
		editTitle: 'Edit entry',
		subject: 'Subject',
		date: 'Date',
		time: 'Time',
		duration: 'Duration in minutes',
		kind: 'Type of counselling',
		notes: 'Observations',
		access: 'Access',
		accessPrivate: 'Only me',
		accessTeam: 'Colleagues at the counselling service',
		save: 'Save',
		subjectMissing: 'Please enter a subject.',
		dateMissing: 'Please enter a date.',
		notesTooLong: 'The observations are too long. Please shorten the text.'
	},
	editor: {
		toolbar: 'Formatting',
		bold: 'Bold',
		italic: 'Italic',
		underline: 'Underline',
		heading: 'Heading',
		subheading: 'Subheading',
		bulletList: 'Bulleted list',
		orderedList: 'Numbered list',
		insertTable: 'Insert table',
		addRow: 'Add row',
		addColumn: 'Add column',
		deleteRow: 'Delete row',
		deleteColumn: 'Delete column',
		deleteTable: 'Delete table',
		undo: 'Undo',
		redo: 'Redo'
	},
	tools: {
		insert: 'Insert from counselling tools',
		choose: 'Which shared content would you like to insert?',
		none: 'The client is not sharing any tools with the counselling service at the moment.',
		loadError: 'The content from the counselling tools could not be loaded.',
		inserted: '“{title}” inserted.',
		close: 'Close',
		lastChanged: 'last changed on {date}'
	},
	appointmentNotification: {
		title: 'Document appointment',
		text: 'The appointment on {date} at {time} is over. Did it take place? Then you can record it in the documentation now.'
	},
	reminders: {
		title: 'Not documented yet',
		appointmentQuestion: 'Did the appointment on {date} at {time} take place?',
		yes: 'Yes, add to documentation',
		no: 'No',
		appointment: 'Appointment on {date}, {time}',
		call: 'Call on {date}, {time}',
		video_call: 'Video call on {date}, {time}',
		document: 'Document now',
		dismiss: 'Hide'
	},
	masterData: {
		title: 'Master data',
		username: 'Username',
		displayName: 'Display name',
		topic: 'Topic',
		postcode: 'Postcode',
		age: 'Age',
		state: 'State',
		under: 'under {age}',
		over: 'over {age}',
		abroad: 'outside Germany',
		openProfile: 'Open full profile'
	},
	audit: {
		created: 'Documentation entry created',
		deleted: 'Documentation entry deleted'
	}
};
