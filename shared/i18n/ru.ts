import type { Catalogue } from './types.ts';

export const ru: Catalogue = {
	common: {
		saving: 'Сохранение …',
		saved: 'Сохранено автоматически',
		notSaved: 'Не сохранено',
		weekBack: 'Предыдущая неделя',
		weekForward: 'Следующая неделя',
		tryLater: 'Пожалуйста, попробуйте ещё раз позже.',
		tryAgain: 'Не получилось. Пожалуйста, попробуйте ещё раз.',
		cancel: 'Отмена'
	},
	days: {
		period: 'с {from} по {to}',
		minutes: '{minutes} мин.',
		hours: '{hours} ч',
		hoursMinutes: '{hours} ч {minutes} мин.',
		time: '{time}',
		weekdays: ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'],
		weekdaysShort: ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'],
		months: [
			'январь',
			'февраль',
			'март',
			'апрель',
			'май',
			'июнь',
			'июль',
			'август',
			'сентябрь',
			'октябрь',
			'ноябрь',
			'декабрь'
		],
		weekdayDate: '{weekday}, {date}',
		monthYear: '{month} {year} г.'
	},
	manifest: {
		title: 'Документация',
		description:
			'Документирование консультаций по делу: тема, дата, длительность, вид консультации и наблюдения, лично или для команды консультационного центра.',
		statEntries: 'Записи документации',
		statKind: 'Записи: {kind}'
	},
	kinds: {
		chat: 'Чат',
		video: 'Видео',
		onsite: 'Очно',
		mail: 'Консультация по эл. почте',
		phone: 'Телефон',
		groupchat: 'Групповой чат'
	},
	docs: {
		title: 'Документация',
		newEntry: 'Новая запись',
		empty: 'В этом деле пока нет записей документации.',
		loadError: 'Не удалось загрузить документацию.',
		openFromCase: 'Откройте документацию из дела.',
		back: 'Все записи',
		private: 'Лично',
		team: 'Команда',
		by: 'автор: {name}',
		createdOn: 'Создано {date}',
		changedOn: 'изменено {date}',
		readOnly: 'Изменить запись может только тот, кто её создал.',
		edit: 'Изменить',
		delete: 'Удалить',
		deleteConfirm: 'Удалить эту запись безвозвратно?',
		deleteButton: 'Удалить безвозвратно',
		saved: 'Запись сохранена.',
		deleted: 'Запись удалена.',
		saveFailed: 'Не удалось сохранить запись.',
		noNotes: 'Наблюдения не записаны.',
		search: 'Поиск по записям',
		allKinds: 'Все виды консультаций',
		noMatches: 'Записи не найдены.',
		showMore: 'Показать ещё',
		shownOf: '{shown} из {total} записей'
	},
	form: {
		newTitle: 'Новая запись документации',
		editTitle: 'Изменить запись',
		subject: 'Тема',
		date: 'Дата',
		time: 'Время',
		duration: 'Длительность в минутах',
		kind: 'Вид консультации',
		notes: 'Наблюдения',
		access: 'Доступ',
		accessPrivate: 'Только я',
		accessTeam: 'Коллеги консультационного центра',
		save: 'Сохранить',
		subjectMissing: 'Укажите тему.',
		dateMissing: 'Укажите дату.',
		notesTooLong: 'Наблюдения слишком длинные. Сократите, пожалуйста, текст.'
	},
	editor: {
		toolbar: 'Форматирование',
		bold: 'Полужирный',
		italic: 'Курсив',
		underline: 'Подчёркнутый',
		heading: 'Заголовок',
		subheading: 'Подзаголовок',
		bulletList: 'Маркированный список',
		orderedList: 'Нумерованный список',
		insertTable: 'Вставить таблицу',
		addRow: 'Добавить строку',
		addColumn: 'Добавить столбец',
		deleteRow: 'Удалить строку',
		deleteColumn: 'Удалить столбец',
		deleteTable: 'Удалить таблицу',
		undo: 'Отменить',
		redo: 'Повторить'
	},
	tools: {
		insert: 'Вставить из инструментов',
		choose: 'Какие общие материалы вставить?',
		none: 'Сейчас клиент не делится инструментами с консультацией.',
		loadError: 'Не удалось загрузить материалы из инструментов.',
		inserted: '«{title}» вставлено.',
		close: 'Закрыть',
		lastChanged: 'изменено {date}'
	},
	appointmentNotification: {
		title: 'Задокументировать встречу',
		text: 'Встреча {date} в {time} завершилась. Она состоялась? Тогда вы можете сейчас внести её в документацию.'
	},
	reminders: {
		title: 'Ещё не задокументировано',
		appointmentQuestion: 'Состоялась ли встреча {date} в {time}?',
		yes: 'Да, добавить в документацию',
		no: 'Нет',
		appointment: 'Встреча {date}, {time}',
		call: 'Звонок {date}, {time}',
		video_call: 'Видеозвонок {date}, {time}',
		document: 'Задокументировать',
		dismiss: 'Скрыть'
	},
	masterData: {
		title: 'Основные данные',
		username: 'Имя пользователя',
		displayName: 'Отображаемое имя',
		topic: 'Тема',
		postcode: 'Почтовый индекс',
		age: 'Возраст',
		state: 'Федеральная земля',
		under: 'младше {age}',
		over: 'старше {age}',
		abroad: 'за пределами Германии',
		openProfile: 'Открыть полный профиль'
	},
	audit: {
		created: 'Запись документации создана',
		deleted: 'Запись документации удалена'
	}
};
