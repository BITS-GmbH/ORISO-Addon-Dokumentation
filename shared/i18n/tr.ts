import type { Catalogue } from './types.ts';

export const tr: Catalogue = {
	common: {
		saving: 'Kaydediliyor …',
		saved: 'Otomatik olarak kaydedildi',
		notSaved: 'Kaydedilmedi',
		weekBack: 'Önceki hafta',
		weekForward: 'Sonraki hafta',
		tryLater: 'Lütfen daha sonra tekrar deneyin.',
		tryAgain: 'Bu işlem başarısız oldu. Lütfen tekrar deneyin.',
		cancel: 'İptal'
	},
	days: {
		period: '{from} – {to}',
		minutes: '{minutes} dk.',
		hours: '{hours} sa.',
		hoursMinutes: '{hours} sa. {minutes} dk.',
		time: 'saat {time}',
		weekdays: ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'],
		weekdaysShort: ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'],
		months: [
			'Ocak',
			'Şubat',
			'Mart',
			'Nisan',
			'Mayıs',
			'Haziran',
			'Temmuz',
			'Ağustos',
			'Eylül',
			'Ekim',
			'Kasım',
			'Aralık'
		],
		weekdayDate: '{date} {weekday}',
		monthYear: '{month} {year}'
	},
	manifest: {
		title: 'Dokümantasyon',
		description:
			'Bir vakanın danışmanlığını belgeleyin: konu, tarih, süre, danışmanlık türü ve gözlemler; kişisel ya da danışma merkezinin ekibi için.',
		statEntries: 'Dokümantasyon kayıtları',
		statKind: 'Kayıtlar: {kind}'
	},
	kinds: {
		chat: 'Sohbet',
		video: 'Video',
		onsite: 'Yüz yüze',
		mail: 'E-posta danışmanlığı',
		phone: 'Telefon',
		groupchat: 'Grup sohbeti'
	},
	docs: {
		title: 'Dokümantasyon',
		newEntry: 'Yeni kayıt',
		empty: 'Bu vakada henüz dokümantasyon kaydı yok.',
		loadError: 'Dokümantasyon yüklenemedi.',
		openFromCase: 'Lütfen dokümantasyonu bir vakadan açın.',
		back: 'Tüm kayıtlar',
		private: 'Kişisel',
		team: 'Ekip',
		by: '{name} tarafından',
		createdOn: '{date} tarihinde oluşturuldu',
		changedOn: 'son değişiklik {date}',
		readOnly: 'Bu kaydı yalnızca oluşturan kişi değiştirebilir.',
		edit: 'Düzenle',
		delete: 'Sil',
		deleteConfirm: 'Bu kayıt kalıcı olarak silinsin mi?',
		deleteButton: 'Kalıcı olarak sil',
		saved: 'Kayıt kaydedildi.',
		deleted: 'Kayıt silindi.',
		saveFailed: 'Kayıt kaydedilemedi.',
		noNotes: 'Gözlem not edilmedi.',
		search: 'Kayıtlarda ara',
		allKinds: 'Tüm danışmanlık türleri',
		noMatches: 'Kayıt bulunamadı.',
		showMore: 'Daha fazla göster',
		shownOf: '{total} kayıttan {shown} tanesi'
	},
	form: {
		newTitle: 'Yeni dokümantasyon kaydı',
		editTitle: 'Kaydı düzenle',
		subject: 'Konu',
		date: 'Tarih',
		time: 'Saat',
		duration: 'Dakika cinsinden süre',
		kind: 'Danışmanlık türü',
		notes: 'Gözlemler',
		access: 'Erişim',
		accessPrivate: 'Yalnızca ben',
		accessTeam: 'Danışma merkezindeki meslektaşlar',
		save: 'Kaydet',
		subjectMissing: 'Lütfen bir konu girin.',
		dateMissing: 'Lütfen bir tarih girin.',
		notesTooLong: 'Gözlemler çok uzun. Lütfen metni kısaltın.'
	},
	editor: {
		toolbar: 'Biçimlendirme',
		bold: 'Kalın',
		italic: 'İtalik',
		underline: 'Altı çizili',
		heading: 'Başlık',
		subheading: 'Alt başlık',
		bulletList: 'Madde işaretli liste',
		orderedList: 'Numaralı liste',
		insertTable: 'Tablo ekle',
		addRow: 'Satır ekle',
		addColumn: 'Sütun ekle',
		deleteRow: 'Satırı sil',
		deleteColumn: 'Sütunu sil',
		deleteTable: 'Tabloyu sil',
		undo: 'Geri al',
		redo: 'Yinele'
	},
	tools: {
		insert: 'Danışmanlık araçlarından ekle',
		choose: 'Hangi paylaşılan içeriği eklemek istiyorsunuz?',
		none: 'Danışan şu anda danışmanlıkla hiçbir aracı paylaşmıyor.',
		loadError: 'Araçlardaki içerik yüklenemedi.',
		inserted: '“{title}” eklendi.',
		close: 'Kapat',
		lastChanged: 'son değişiklik {date}'
	},
	appointmentNotification: {
		title: 'Randevuyu belgele',
		text: '{date} tarihli, saat {time} randevusu sona erdi. Gerçekleşti mi? O zaman şimdi belgelere kaydedebilirsiniz.'
	},
	reminders: {
		title: 'Henüz belgelenmedi',
		appointmentQuestion: '{date} tarihli, saat {time} randevusu gerçekleşti mi?',
		yes: 'Evet, belgelere ekle',
		no: 'Hayır',
		appointment: 'Randevu: {date}, {time}',
		call: 'Arama: {date}, {time}',
		video_call: 'Görüntülü arama: {date}, {time}',
		document: 'Şimdi belgele',
		dismiss: 'Gizle'
	},
	masterData: {
		title: 'Temel bilgiler',
		username: 'Kullanıcı adı',
		displayName: 'Görünen ad',
		topic: 'Konu',
		postcode: 'Posta kodu',
		age: 'Yaş',
		state: 'Eyalet',
		under: '{age} yaş altı',
		over: '{age} yaş üstü',
		abroad: 'Almanya dışında',
		openProfile: 'Profilin tamamını aç'
	},
	audit: {
		created: 'Dokümantasyon kaydı oluşturuldu',
		deleted: 'Dokümantasyon kaydı silindi'
	}
};
