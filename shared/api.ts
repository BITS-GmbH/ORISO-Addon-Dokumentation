/** Shapes of the add-on's own API (`/service/addons/dokumentation/api/...`), shared by server and web. */

import type { NotesFormat } from './notes.ts';

export type { NotesFormat } from './notes.ts';

export const KINDS = ['chat', 'video', 'onsite', 'mail', 'phone', 'groupchat'] as const;
export type Kind = (typeof KINDS)[number];

export const VISIBILITIES = ['private', 'agency'] as const;
export type Visibility = (typeof VISIBILITIES)[number];

/** `notes` counts the text of the notes, `notesHtml` their markup. */
export const LIMITS = { subject: 200, notes: 20_000, notesHtml: 200_000, durationMinutes: 24 * 60 } as const;

/** What a counsellor enters for one counselling contact. */
export interface EntryInput {
	subject: string;
	/** `YYYY-MM-DD` */
	date: string;
	/** `HH:MM`, or null when the time is not documented. */
	time: string | null;
	durationMinutes: number | null;
	kind: Kind;
	/** Sanitized HTML, or plain text for entries written before the editor (`notesFormat: 'text'`). */
	notes: string;
	notesFormat: NotesFormat;
	visibility: Visibility;
}

export interface DocEntry extends EntryInput {
	id: string;
	authorId: string;
	authorName: string;
	/** Written by the counsellor asking; only the author can change or delete an entry. */
	mine: boolean;
	createdAt: string;
	updatedAt: string;
}

/** Counsellor interactions (lifecycle event `session.interaction`) that call for an entry. */
export const REMINDED = ['appointment', 'call', 'video_call'] as const;
export type Interaction = (typeof REMINDED)[number];

/** The type of counselling an entry for the interaction gets preset; an appointment's comes with the event. */
export const KIND_OF_INTERACTION: Record<Interaction, Kind | null> = {
	appointment: null,
	call: 'phone',
	video_call: 'video'
};

/** `appointmentKind` of an appointment in `session.interaction`. */
export const APPOINTMENT_KINDS = ['onsite', 'video', 'phone', 'chat'] as const;

export const KIND_OF_APPOINTMENT: Record<(typeof APPOINTMENT_KINDS)[number], Kind> = {
	onsite: 'onsite',
	video: 'video',
	phone: 'phone',
	chat: 'chat'
};

/** An interaction of the counsellor in this case that has no entry on its day yet. */
export interface Reminder {
	id: string;
	interactionType: Interaction;
	/** `YYYY-MM-DD` and `HH:MM` in the time zone of the service. */
	date: string;
	time: string;
	/** Known for appointments announced with their details; null for older reminders. */
	durationMinutes?: number | null;
	kind?: Kind | null;
}

export interface CaseDocs {
	entries: DocEntry[];
	reminders: Reminder[];
	defaultVisibility: Visibility;
	/** Shared content from the Beratungstools add-on can be inserted. */
	toolsImport: boolean;
}

export interface ToolSource {
	id: string;
	title: string;
	lastChangedAt: string | null;
}

export interface ToolText {
	id: string;
	title: string;
	text: string;
	/** Formatted content, sanitized; absent while the Beratungstools add-on only offers text. */
	html?: string;
}

/**
 * The client's master data in the case, as the counsellor's client profile in ORISO shows it.
 * `age` and `state` are registration codes, read with `consultingType`.
 */
export interface ClientProfile {
	username: string | null;
	displayName: string | null;
	topic: string | null;
	postcode: string | null;
	age: string | null;
	state: string | null;
	consultingType: number | null;
}

/** `profile` is null when the host does not pass master data (older AddonService, core not reachable). */
export interface CaseProfile {
	profile: ClientProfile | null;
}

/** An entry in the counsellor's overview: no notes, with the client and the case it opens in. */
export interface OverviewEntry extends Omit<DocEntry, 'notes' | 'notesFormat'> {
	clientId: string;
	sessionId: number;
}

/** A client of the overview with the label the add-on stored when the case was last opened. */
export interface OverviewClient {
	id: string;
	/** Null until a counsellor opened the documentation of one of the client's cases since the overview exists. */
	label: string | null;
}

export interface OverviewReminder extends Reminder {
	sessionId: number;
	clientLabel: string | null;
}

export interface Overview {
	/** Newest first. */
	entries: OverviewEntry[];
	clients: OverviewClient[];
	reminders: OverviewReminder[];
	/** More entries match than the overview returns; narrow the filters. */
	truncated: boolean;
}

export interface OverviewDetail {
	entry: DocEntry & { clientId: string; sessionId: number };
	client: OverviewClient;
	/** Whether the edit form offers content the client shares in the Beratungstools. */
	toolsImport: boolean;
}
