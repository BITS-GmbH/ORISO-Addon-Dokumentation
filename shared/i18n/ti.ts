import type { Catalogue } from './types.ts';

export const ti: Catalogue = {
	common: {
		saving: 'ይዕቀብ ኣሎ …',
		saved: 'ብኣውቶማቲክ ተዓቂቡ',
		notSaved: 'ኣይተዓቀበን',
		weekBack: 'ዝሓለፈ ሰሙን',
		weekForward: 'ዝመጽእ ሰሙን',
		tryLater: 'በጃኹም ድሒርኩም ደጊምኩም ፈትኑ።',
		tryAgain: 'ኣይሰለጠን። በጃኹም ደጊምኩም ፈትኑ።',
		cancel: 'ሰርዝ'
	},
	days: {
		period: '{from} ክሳብ {to}',
		minutes: '{minutes} ደቒቕ',
		hours: '{hours} ሰዓት',
		hoursMinutes: '{hours} ሰዓት {minutes} ደቒቕ',
		time: 'ሰዓት {time}',
		weekdays: ['ሰኑይ', 'ሰሉስ', 'ረቡዕ', 'ሓሙስ', 'ዓርቢ', 'ቀዳም', 'ሰንበት'],
		weekdaysShort: ['ሰኑ', 'ሰሉ', 'ረቡ', 'ሓሙ', 'ዓር', 'ቀዳ', 'ሰን'],
		months: ['ጥሪ', 'ለካቲት', 'መጋቢት', 'ሚያዝያ', 'ጉንበት', 'ሰነ', 'ሓምለ', 'ነሓሰ', 'መስከረም', 'ጥቅምቲ', 'ሕዳር', 'ታሕሳስ'],
		weekdayDate: '{weekday}፣ {date}',
		monthYear: '{month} {year}'
	},
	manifest: {
		title: 'ሰነድ',
		description: 'ናይ ሓደ ጉዳይ ምኽሪ ሰንድ፡ ኣርእስቲ፡ ዕለት፡ ግዜ፡ ዓይነት ምኽርን ዕዝብታትን፡ ብሕታዊ ወይ ንጉጅለ ማእከል ምኽሪ።',
		statEntries: 'ናይ ሰነድ መእተዊታት',
		statKind: 'መእተዊታት፡ {kind}'
	},
	kinds: {
		chat: 'ቻት',
		video: 'ቪድዮ',
		onsite: 'ኣብ ቦታ',
		mail: 'ብኢመይል ምኽሪ',
		phone: 'ተሌፎን',
		groupchat: 'ናይ ጉጅለ ቻት'
	},
	docs: {
		title: 'ሰነድ',
		newEntry: 'ሓድሽ መእተዊ',
		empty: 'ኣብዚ ጉዳይ ክሳብ ሕጂ ናይ ሰነድ መእተዊ የለን።',
		loadError: 'እቲ ሰነድ ክጽዓን ኣይከኣለን።',
		openFromCase: 'በጃኹም ነቲ ሰነድ ካብ ሓደ ጉዳይ ክፈትዎ።',
		back: 'ኩሎም መእተዊታት',
		private: 'ብሕታዊ',
		team: 'ጉጅለ',
		by: 'ብ {name}',
		createdOn: 'ዝተፈጥረሉ {date}',
		changedOn: 'ናይ መወዳእታ ለውጢ {date}',
		readOnly: 'ነዚ መእተዊ ክቕይሮ ዝኽእል እቲ ዝፈጠሮ ሰብ ጥራይ እዩ።',
		edit: 'ኣመሓይሽ',
		delete: 'ደምስስ',
		deleteConfirm: 'ነዚ መእተዊ ንሓዋሩ ክድምሰስ?',
		deleteButton: 'ንሓዋሩ ደምስስ',
		saved: 'መእተዊ ተዓቂቡ።',
		deleted: 'መእተዊ ተደምሲሱ።',
		saveFailed: 'እቲ መእተዊ ክዕቀብ ኣይከኣለን።',
		noNotes: 'ዝተመዝገበ ዕዝብቲ የለን።',
		search: 'ኣብ መእተዊታት ድለ',
		allKinds: 'ኩሎም ዓይነታት ምኽሪ',
		noMatches: 'ዝተረኽበ መእተዊ የለን።',
		showMore: 'ተወሳኺ ኣርኢ',
		shownOf: '{shown} ካብ {total} መእተዊታት'
	},
	form: {
		newTitle: 'ሓድሽ ናይ ሰነድ መእተዊ',
		editTitle: 'መእተዊ ኣመሓይሽ',
		subject: 'ኣርእስቲ',
		date: 'ዕለት',
		time: 'ሰዓት',
		duration: 'ግዜ ብደቓይቕ',
		kind: 'ዓይነት ምኽሪ',
		notes: 'ዕዝብታት',
		access: 'ምብጻሕ',
		accessPrivate: 'ኣነ ጥራይ',
		accessTeam: 'መሳርሕቲ ማእከል ምኽሪ',
		save: 'ዕቀብ',
		subjectMissing: 'በጃኹም ኣርእስቲ የእትዉ።',
		dateMissing: 'በጃኹም ዕለት የእትዉ።',
		notesTooLong: 'እቲ ዕዝብታት ኣዝዩ ነዊሕ እዩ። በጃኹም ነቲ ጽሑፍ ኣሕጽርዎ።'
	},
	editor: {
		toolbar: 'ቅርጺ ጽሑፍ',
		bold: 'ደማቕ',
		italic: 'ዝዘንበለ',
		underline: 'ትሕቲ መስመር',
		heading: 'ኣርእስቲ',
		subheading: 'ንኡስ ኣርእስቲ',
		bulletList: 'ዝርዝር ብነጥቢ',
		orderedList: 'ቁጽሪ ዘለዎ ዝርዝር',
		insertTable: 'ሰንጠረዥ ኣእቱ',
		addRow: 'መስርዕ ወስኽ',
		addColumn: 'ዓምዲ ወስኽ',
		deleteRow: 'መስርዕ ሰርዝ',
		deleteColumn: 'ዓምዲ ሰርዝ',
		deleteTable: 'ሰንጠረዥ ሰርዝ',
		undo: 'ምምላስ',
		redo: 'ደጊምካ ግበር'
	},
	tools: {
		insert: 'ካብ መሳርሒታት ምኽሪ ኣእቱ',
		choose: 'ኣየናይ ዝተኻፈለ ትሕዝቶ ከተእትዉ ትደልዩ?',
		none: 'እቲ ዓሚል ኣብዚ እዋን ምስ ምኽሪ ዝተኻፈሎ መሳርሒ የለን።',
		loadError: 'ካብ መሳርሒታት ዝመጽእ ትሕዝቶ ክጽዓን ኣይከኣለን።',
		inserted: '“{title}” ኣትዩ።',
		close: 'ዕጾ',
		lastChanged: 'ናይ መወዳእታ ለውጢ {date}'
	},
	appointmentNotification: {
		title: 'ቆጸራ ሰንድ',
		text: 'ቆጸራ {date} ሰዓት {time} ተወዲኡ። ተኻይዱ ድዩ? እንተ ተኻይዱ ሕጂ ኣብ ሰነድ ከተእትውዎ ትኽእሉ ኢኹም።'
	},
	reminders: {
		title: 'ገና ኣይተሰነደን',
		appointmentQuestion: 'ቆጸራ {date} ሰዓት {time} ተኻይዱ ድዩ?',
		yes: 'እወ፣ ናብ ሰነድ ኣእትው',
		no: 'ኣይፋል',
		appointment: 'ቆጸራ {date}, {time}',
		call: 'ጻውዒት {date}, {time}',
		video_call: 'ናይ ቪድዮ ጻውዒት {date}, {time}',
		document: 'ሕጂ ሰንድ',
		dismiss: 'ሕባእ'
	},
	masterData: {
		title: 'መሰረታዊ ሓበሬታ',
		username: 'ስም ተጠቃሚ',
		displayName: 'ዝርአ ስም',
		topic: 'ኣርእስቲ',
		postcode: 'ፖስታ ኮድ',
		age: 'ዕድመ',
		state: 'ፌደራላዊ ክፍለ ሃገር',
		under: 'ትሕቲ {age}',
		over: 'ልዕሊ {age}',
		abroad: 'ካብ ጀርመን ወጻኢ',
		openProfile: 'ምሉእ ፕሮፋይል ክፈት'
	},
	audit: {
		created: 'ናይ ሰነድ መእተዊ ተፈጢሩ',
		deleted: 'ናይ ሰነድ መእተዊ ተደምሲሱ'
	}
};
