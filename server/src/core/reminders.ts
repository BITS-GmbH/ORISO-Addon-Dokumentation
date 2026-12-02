/** Reminders older than this are neither shown nor kept. */
export const REMINDER_DAYS = 30;

export const remindersSince = (now: Date): Date => new Date(now.getTime() - REMINDER_DAYS * 86_400_000);

/** The day (`YYYY-MM-DD`) and time (`HH:MM`) of an instant in a time zone. */
export const localParts = (instant: Date, timeZone: string): { date: string; time: string } => {
	const parts = Object.fromEntries(
		new Intl.DateTimeFormat('en-CA', {
			timeZone,
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			hourCycle: 'h23'
		})
			.formatToParts(instant)
			.map((part) => [part.type, part.value])
	);
	return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
};
