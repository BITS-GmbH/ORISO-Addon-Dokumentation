// Styles for what the web kit does not cover (entry rows, status pills, the access choice),
// scoped to `.dk`. Colours come from the host's Material 3 tokens (`--m3-*`, set per Träger).

export const CSS = `
.dk {
	--dk-primary: var(--m3-primary, #225e65);
	--dk-on-primary: var(--m3-on-primary, #fff);
	--dk-surface: var(--m3-surface-container-lowest, #fff);
	--dk-surface-low: var(--m3-surface-container-low, #f4f6f7);
	--dk-surface-high: var(--m3-surface-container-high, #e7eaec);
	--dk-text: var(--m3-on-surface, #1a1c1e);
	--dk-muted: var(--m3-on-surface-variant, #545f63);
	--dk-outline: var(--m3-outline, #8a9599);
	--dk-outline-soft: var(--m3-outline-variant, #d6dcde);
	--dk-error: var(--m3-error, #b3261e);
	--dk-primary-soft: color-mix(in srgb, var(--dk-primary) 12%, var(--dk-surface));
	--dk-contra: #c25e22;
	--dk-contra-soft: color-mix(in srgb, var(--dk-contra) 12%, var(--dk-surface));
	--dk-new: #8a3c06;
	--dk-new-soft: #fde4d0;
	container-type: inline-size;
	color: var(--dk-text);
	font-size: 15px;
	line-height: 1.5;
	width: 100%;
	max-width: 1040px;
	box-sizing: border-box;
}
.dk *, .dk *::before, .dk *::after { box-sizing: border-box; }
.dk h2, .dk h3, .dk h4, .dk p, .dk ul { margin: 0; }
.dk-stack { display: flex; flex-direction: column; gap: 16px; }
.dk-stack--tight { gap: 8px; }
.dk-row { display: flex; gap: 8px 12px; flex-wrap: wrap; align-items: center; }
.dk .button__item { min-width: 120px; }
.dk-row--between { justify-content: space-between; }
.dk-muted { color: var(--dk-muted); }
.dk-small { font-size: 13px; }
.dk-overline { font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--dk-muted); }
.dk-title { font-size: 17px; font-weight: 700; line-height: 1.35; }
.dk-pre { white-space: pre-wrap; overflow-wrap: anywhere; }
.dk-clamp { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }

.dk-linkbtn { font: inherit; font-size: 14px; font-weight: 600; color: var(--dk-primary); background: none; border: 0; padding: 4px 0; cursor: pointer; display: inline-flex; gap: 4px; align-items: center; width: fit-content; max-width: 100%; text-align: left; }
.dk-linkbtn:hover { text-decoration: underline; }
.dk-tonalbtn { font: inherit; font-size: 14px; font-weight: 600; color: var(--dk-primary); background: var(--dk-surface); border: 1px solid var(--dk-outline-soft); border-radius: 999px; padding: 5px 14px 5px 10px; cursor: pointer; display: inline-flex; gap: 6px; align-items: center; }
.dk-tonalbtn:hover, .dk-tonalbtn[aria-expanded='true'] { background: var(--dk-primary-soft); border-color: var(--dk-primary); }
.dk-tonalbtn svg { width: 18px; height: 18px; fill: currentColor; flex: none; }
.dk-linkbtn svg, .dk-icon { width: 18px; height: 18px; fill: currentColor; flex: none; }
.dk :focus-visible:not(.MuiInputBase-input, .MuiInputBase-root *, .MuiPickersInputBase-root *) { outline: 3px solid color-mix(in srgb, var(--dk-primary) 45%, transparent); outline-offset: 2px; }
.dk .MuiFormControlLabel-root { align-self: flex-start; width: fit-content; max-width: 100%; }


.dk-pill { display: inline-flex; align-items: center; gap: 4px; border-radius: 6px; padding: 1px 8px; font-size: 12px; font-weight: 700; white-space: nowrap; }
.dk-pill--off { background: color-mix(in srgb, #c26a1a 16%, var(--dk-surface)); color: color-mix(in srgb, #c26a1a 70%, var(--dk-text)); }
.dk-pill--on { background: color-mix(in srgb, #2e7d32 16%, var(--dk-surface)); color: color-mix(in srgb, #2e7d32 70%, var(--dk-text)); }
.dk-pill--shared { background: var(--dk-primary-soft); color: var(--dk-primary); }
.dk-pill--neutral { background: var(--dk-surface-high); color: var(--dk-muted); }
.dk-pill--new { background: var(--dk-new-soft); color: var(--dk-new); }

.dk-danger { display: contents; }
.dk .dk-danger button { background: var(--dk-error); border-color: var(--dk-error); color: var(--m3-on-error, #fff); }
.dk .dk-danger button:hover { background: color-mix(in srgb, var(--dk-error) 88%, var(--m3-on-error, #000)); }
.dk-confirm { display: flex; flex-direction: column; gap: 10px; padding: 12px 14px; border-radius: 10px; background: var(--dk-surface-low); border: 1px solid var(--dk-outline-soft); font-size: 14px; }
.dk-confirm p { margin: 0; }
.dk-confirm:focus { outline: none; }
.dk .dk-focustarget:focus, .dk .dk-focustarget:focus-visible { outline: none; }
.dk-confirm__actions { display: flex; gap: 8px; flex-wrap: nowrap; }
.dk-masterdata { border: 1px solid var(--dk-outline-soft); border-radius: 12px; background: var(--dk-surface-low); }
.dk-masterdata > summary { list-style: none; display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 10px 12px; font-weight: 700; cursor: pointer; }
.dk-masterdata > summary::-webkit-details-marker { display: none; }
.dk-masterdata > summary .dk-icon { transition: transform .2s; }
.dk-masterdata[open] > summary .dk-icon { transform: rotate(180deg); }
.dk-masterdata__body { display: flex; flex-direction: column; gap: 6px; padding: 0 12px 10px; }
.dk-masterdata__facts { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 8px 16px; margin: 0; }
.dk-masterdata__facts dt { font-size: 12px; color: var(--dk-muted); }
.dk-masterdata__facts dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
.dk-filters { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 10px; }
@container (max-width: 420px) { .dk-filters { grid-template-columns: 1fr; } }

.dk-switch { display: flex; gap: 16px; align-items: center; justify-content: space-between; cursor: pointer; }
.dk-switch input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.dk-switch__track { position: relative; width: 52px; height: 32px; border-radius: 999px; flex: none; background: var(--dk-surface-high); border: 2px solid var(--dk-outline); transition: background .2s, border-color .2s; }
.dk-switch__track::after { content: ''; position: absolute; top: 50%; left: 6px; width: 16px; height: 16px; border-radius: 999px; background: var(--dk-outline); transform: translateY(-50%); transition: left .2s, width .2s, height .2s, background .2s; }
.dk-switch input:checked + .dk-switch__track { background: var(--dk-primary); border-color: var(--dk-primary); }
.dk-switch input:checked + .dk-switch__track::after { left: 24px; width: 24px; height: 24px; background: var(--dk-on-primary); }
.dk-switch input:focus-visible + .dk-switch__track { outline: 3px solid color-mix(in srgb, var(--dk-primary) 45%, transparent); outline-offset: 2px; }

.dk-saving { font-size: 13px; color: var(--dk-muted); display: inline-flex; gap: 4px; align-items: center; min-height: 20px; }
.dk-saving svg { width: 16px; height: 16px; fill: #2e7d32; }
.dk-saving--error { color: var(--dk-error); }


.dk-entry { border: 1px solid var(--dk-outline-soft); border-radius: 10px; padding: 10px 12px; background: var(--dk-surface); }
.dk-entry--new { border-color: #f77d28; }


.dk-list { list-style: none; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.dk-item { display: flex; gap: 8px; align-items: flex-start; background: var(--dk-surface); border: 1px solid var(--dk-outline-soft); border-radius: 10px; padding: 8px 10px; }
.dk-iconbtn { display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border-radius: 999px; border: 0; background: transparent; color: var(--dk-muted); cursor: pointer; flex: none; }
.dk-iconbtn:hover { background: var(--dk-surface-high); color: var(--dk-text); }
.dk-iconbtn svg { width: 18px; height: 18px; fill: currentColor; }
.dk-tabs { display: flex; flex-wrap: wrap; gap: 6px; }
.dk-tab { font: inherit; font-size: 13px; font-weight: 600; border: 1px solid var(--dk-outline-soft); background: var(--dk-surface); color: var(--dk-muted); border-radius: 999px; padding: 3px 12px; cursor: pointer; }
.dk-tab { display: inline-flex; align-items: center; gap: 6px; }
.dk-tab[aria-pressed='true'] { background: var(--dk-primary); border-color: var(--dk-primary); color: var(--dk-on-primary); }
.dk-kit-row .dk-iconbtn { margin-top: 26px; }
.dk-timefield { position: relative; min-width: 0; }
.dk-timefield input { box-sizing: border-box; display: block; width: 100%; height: 56px; padding: 16px; border: 0; border-radius: 4px; background: var(--dk-surface); color: var(--dk-text); font: inherit; font-size: 16px; line-height: 24px; letter-spacing: .5px; }
.dk .dk-timefield input:focus-visible { outline: none; }
.dk-timefield label { position: absolute; top: -8px; left: 12px; max-width: calc(100% - 24px); padding: 0 4px; overflow: hidden; color: var(--dk-muted); font-size: 12px; line-height: 16px; letter-spacing: .4px; white-space: nowrap; text-overflow: ellipsis; pointer-events: none; }
.dk-timefield fieldset { position: absolute; inset: -5px 0 0; box-sizing: border-box; margin: 0; padding: 0 8px; min-width: 0; overflow: hidden; border: 1px solid var(--dk-outline); border-radius: 4px; pointer-events: none; text-align: left; }
.dk-timefield legend { display: block; float: unset; box-sizing: content-box; width: auto; max-width: 100%; height: 11px; margin: 0; padding: 0; line-height: 11px; overflow: hidden; visibility: hidden; font-size: 12px; letter-spacing: .4px; white-space: nowrap; }
.dk-timefield legend span { display: inline-block; padding: 0 5px; line-height: 11px; opacity: 0; visibility: visible; }
.dk-timefield:focus-within fieldset { border: 3px solid var(--dk-primary); padding: 0 6px; }
.dk-timefield:focus-within label { color: var(--dk-primary); }
.dk-weeknav { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.dk-weeknav .dk-title { text-align: center; font-size: 15px; }
.dk-iconbtn:disabled { opacity: .35; cursor: default; background: transparent; }

.dk-row--tight { gap: 4px 8px; }
.dk-entries { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.dk-entryrow { width: 100%; min-width: 0; display: flex; align-items: center; gap: 12px; padding: 10px 12px; text-align: left; font: inherit; color: inherit; background: var(--dk-surface); border: 1px solid var(--dk-outline-soft); border-radius: 12px; cursor: pointer; }
.dk-entryrow:hover { border-color: var(--dk-primary); }
.dk-entryrow__date { flex: none; width: 96px; display: flex; flex-direction: column; font-size: 13px; font-weight: 600; color: var(--dk-muted); font-variant-numeric: tabular-nums; }
.dk-entryrow__text { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 4px; overflow-wrap: anywhere; }
.dk-entryrow__chevron { flex: none; font-size: 22px; line-height: 1; color: var(--dk-primary); }
@container (max-width: 480px) { .dk-entryrow { flex-wrap: wrap; } .dk-entryrow__date { width: 100%; flex-direction: row; gap: 8px; } .dk-entryrow__chevron { display: none; } }
.dk-notes { padding: 12px 14px; border-radius: 10px; background: var(--dk-surface-low); }
.dk-fields { display: grid; gap: 16px; grid-template-columns: minmax(0, 1fr); }
@container (min-width: 560px) { .dk-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.dk-picker { display: flex; flex-direction: column; gap: 8px; padding: 12px 14px; border-radius: 12px; border: 1px solid var(--dk-outline-soft); background: var(--dk-surface-low); }
.dk-picker__list { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
.dk-chip { font: inherit; text-align: left; display: flex; flex-direction: column; gap: 2px; border: 1px solid var(--dk-outline-soft); background: var(--dk-surface); border-radius: 10px; padding: 6px 12px; cursor: pointer; }
.dk-chip:hover:not(:disabled) { border-color: var(--dk-primary); background: var(--dk-primary-soft); }
.dk-chip:disabled { opacity: .6; cursor: progress; }
.dk-chip__title { font-weight: 600; }
.dk-reminders { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.dk-reminder { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; padding: 10px 14px; border-radius: 12px; background: var(--dk-primary-soft); border: 1px solid color-mix(in srgb, var(--dk-primary) 25%, transparent); }
.dk-reminder__text { font-weight: 600; min-width: 0; overflow-wrap: anywhere; }

.dk-overview-filters { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr); gap: 10px; }
@container (max-width: 640px) { .dk-overview-filters { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } .dk-overview-filters > :first-child { grid-column: 1 / -1; } }
@container (max-width: 420px) { .dk-overview-filters { grid-template-columns: 1fr; } }
.dk-groups { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 14px; }
.dk-group { display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 14px; background: var(--dk-surface-low); border: 1px solid var(--dk-outline-soft); }
.dk-group__head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 8px 12px; }
.dk-group__who { min-width: 0; overflow-wrap: anywhere; }
.dk-group > .dk-linkbtn { align-self: flex-start; }

.dk-rte { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.dk-rte__label { font-size: 12px; line-height: 16px; letter-spacing: .4px; color: var(--dk-muted); }
.dk-rte:focus-within .dk-rte__label { color: var(--dk-primary); }
.dk-rte__frame { border: 1px solid var(--dk-outline); border-radius: 4px; background: var(--dk-surface); min-width: 0; }
.dk-rte:focus-within .dk-rte__frame { border-color: var(--dk-primary); box-shadow: inset 0 0 0 2px var(--dk-primary); }
.dk-rte--invalid .dk-rte__frame { border-color: var(--dk-error); }
.dk-rte--invalid .dk-rte__label, .dk-rte__helper { font-size: 12px; color: var(--dk-error); }
.dk-rte__toolbar { display: flex; flex-wrap: wrap; gap: 2px 8px; padding: 4px 6px; border-bottom: 1px solid var(--dk-outline-soft); background: var(--dk-surface-low); border-radius: 4px 4px 0 0; }
.dk-rte__group { display: flex; flex-wrap: wrap; gap: 2px; }
.dk-rte__group + .dk-rte__group { padding-left: 8px; border-left: 1px solid var(--dk-outline-soft); }
.dk-rte__button { font: inherit; font-size: 13px; font-weight: 600; min-width: 36px; height: 36px; padding: 0 8px; display: inline-flex; align-items: center; justify-content: center; border: 0; border-radius: 6px; background: transparent; color: var(--dk-text); cursor: pointer; }
.dk-rte__button:hover { background: var(--dk-surface-high); }
.dk-rte__button[aria-pressed='true'] { background: var(--dk-primary-soft); color: var(--dk-primary); }
.dk-rte__button[aria-disabled='true'] { opacity: .4; cursor: default; background: transparent; }
.dk-rte__button svg { width: 20px; height: 20px; fill: currentColor; }
.dk-rte__glyph { font-size: 14px; font-weight: 800; }
.dk .dk-rte__content { min-height: 160px; max-height: 60vh; overflow: auto; padding: 12px 14px; outline: none; font-size: 16px; overflow-wrap: anywhere; }
.dk-richtext > * + * { margin-top: 8px; }
.dk-richtext h3 { font-size: 17px; font-weight: 700; line-height: 1.35; }
.dk-richtext h4 { font-size: 15px; font-weight: 700; }
.dk-richtext ul, .dk-richtext ol { padding-left: 24px; }
.dk-richtext li > p { margin: 0; }
.dk-richtext table { border-collapse: collapse; width: 100%; table-layout: fixed; font-size: 14px; }
.dk-richtext th, .dk-richtext td { border: 1px solid var(--dk-outline-soft); padding: 4px 8px; vertical-align: top; text-align: left; overflow-wrap: anywhere; }
.dk-richtext th { background: var(--dk-surface-high); font-weight: 700; }
.dk-richtext td > p, .dk-richtext th > p { margin: 0; }
.dk-richtext .selectedCell { background: var(--dk-primary-soft); }
.dk-notes.dk-richtext { overflow-x: auto; }
`;

const STYLE_ID = 'oriso-addon-dokumentation-styles';

export const installStyles = (doc: Document): void => {
	if (doc.getElementById(STYLE_ID)) {
		return;
	}
	const style = doc.createElement('style');
	style.id = STYLE_ID;
	style.textContent = CSS;
	doc.head.appendChild(style);
};
