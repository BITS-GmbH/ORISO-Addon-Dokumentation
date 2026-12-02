import type { ClientProfile } from '../../../shared/api.ts';
import type { I18n } from '../../../shared/i18n/index.ts';
import type { DocsApi } from '../api.ts';
import { useHost, useI18n } from '../host.ts';
import { Icon, useLoad } from '../ui.tsx';

const PROFILE_VIEW = '/sessions/consultant/sessionView/session';

const ADDICTION_AGE_GROUPS = ['0-17', '18-20', '21-30', '31-40', '41-59', '60+'];

const STATES = [
	'',
	'Baden-Württemberg',
	'Bayern',
	'Berlin',
	'Brandenburg',
	'Bremen',
	'Hamburg',
	'Hessen',
	'Mecklenburg-Vorpommern',
	'Niedersachsen',
	'Nordrhein-Westfalen',
	'Rheinland-Pfalz',
	'Saarland',
	'Sachsen',
	'Sachsen-Anhalt',
	'Schleswig-Holstein',
	'Thüringen'
];

/** The registration codes as ORISO's client profile reads them (consulting type 0: addiction, else U25). */
export const ageLabel = (code: string, consultingType: number | null, { m, t }: I18n): string => {
	const value = Number(code);
	if (!Number.isInteger(value)) {
		return code;
	}
	if (consultingType === 0) {
		return ADDICTION_AGE_GROUPS[value] ?? code;
	}
	if (value === 0) {
		return t(m.masterData.under, { age: 12 });
	}
	if (value >= 1 && value <= 14) {
		return String(value + 11);
	}
	if (value === 15) {
		return t(m.masterData.over, { age: 25 });
	}
	if (value >= 50 && value <= 56) {
		return String(value - 30);
	}
	return code;
};

export const stateLabel = (code: string, { m }: I18n): string => {
	const value = Number(code);
	if (value === 0) {
		return m.masterData.abroad;
	}
	return (Number.isInteger(value) && STATES[value]) || code;
};

const rowsOf = (profile: ClientProfile, i18n: I18n) => {
	const { m } = i18n;
	return [
		[m.masterData.username, profile.username],
		[m.masterData.displayName, profile.displayName],
		[m.masterData.topic, profile.topic],
		[m.masterData.postcode, profile.postcode],
		[m.masterData.age, profile.age && ageLabel(profile.age, profile.consultingType, i18n)],
		[m.masterData.state, profile.state && stateLabel(profile.state, i18n)]
	].filter((row): row is [string, string] => Boolean(row[1]));
};

/** The client's master data at the top of the documentation, read-only, with the way to the full profile. */
export function MasterData({ api }: { api: DocsApi }) {
	const host = useHost();
	const i18n = useI18n();
	const { m } = i18n;
	const { data } = useLoad(api.profile, [api]);
	const rows = data?.profile ? rowsOf(data.profile, i18n) : [];
	if (rows.length === 0 && host.sessionId == null) {
		return null;
	}
	return (
		<details className="dk-masterdata" open>
			<summary>
				<span>{m.masterData.title}</span>
				<Icon name="expand" />
			</summary>
			<div className="dk-masterdata__body">
				{rows.length > 0 && (
					<dl className="dk-masterdata__facts">
						{rows.map(([label, value]) => (
							<div key={label}>
								<dt>{label}</dt>
								<dd>{value}</dd>
							</div>
						))}
					</dl>
				)}
				{host.sessionId != null && (
					<button
						type="button"
						className="dk-linkbtn"
						onClick={() => host.navigate(`${PROFILE_VIEW}/${host.sessionId}/userProfile`)}
					>
						{m.masterData.openProfile}
						<Icon name="next" />
					</button>
				)}
			</div>
		</details>
	);
}
