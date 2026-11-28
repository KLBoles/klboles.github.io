import type { CollectionEntry } from "astro:content";

type Publication = CollectionEntry<"publications">["data"];

/** APA 7 reference-list author string: comma before "&" even for exactly two names. */
function formatAuthorList(names: string[]): string {
	if (names.length === 0) return "";
	if (names.length === 1) return names[0];
	if (names.length <= 20) {
		return `${names.slice(0, -1).join(", ")}, & ${names[names.length - 1]}`;
	}
	// 21+ authors: list first 19, ellipsis, then final author
	return `${names.slice(0, 19).join(", ")}, ... ${names[names.length - 1]}`;
}

/** APA 7 "(Eds.)" clause: no comma before "&" for exactly two editors, but a serial comma for three or more. */
function formatEditorList(names: string[]): string {
	if (names.length === 0) return "";
	if (names.length === 1) return names[0];
	if (names.length === 2) return `${names[0]} & ${names[1]}`;
	if (names.length <= 20) {
		return `${names.slice(0, -1).join(", ")}, & ${names[names.length - 1]}`;
	}
	return `${names.slice(0, 19).join(", ")}, ... ${names[names.length - 1]}`;
}

function formatEditorsClause(editors?: string[]): string {
	if (!editors || editors.length === 0) return "";
	const label = editors.length > 1 ? "Eds." : "Ed.";
	return `${formatEditorList(editors)} (${label}), `;
}

function formatLinkSuffix(doi?: string, url?: string): string {
	if (doi) return ` https://doi.org/${doi}`;
	if (url) return ` ${url}`;
	return "";
}

/** Assembles a full APA 7 reference-list citation from structured fields. */
export function formatCitation(pub: Publication): string {
	if (pub.type === "book") {
		// Edited volumes place "(Ed.)"/"(Eds.)" right after the name list and
		// before the year parenthetical, unlike the other reference types.
		const roleSuffix =
			pub.role === "editor" ? (pub.authors.length > 1 ? " (Eds.)." : " (Ed.).") : "";
		const edition = pub.edition ? ` (${pub.edition})` : "";
		return `${formatAuthorList(pub.authors)}${roleSuffix} (${pub.year}). ${pub.title}${edition}. ${pub.publisher}.${formatLinkSuffix(pub.doi, pub.url)}`;
	}

	if (pub.type === "software") {
		// APA software citations tuck "(Version X)" and the "[Medium]" bracket
		// onto the title itself, before the closing period — not after it.
		const version = pub.version ? ` (${pub.version})` : "";
		const publisher = pub.publisher ? ` ${pub.publisher}.` : "";
		return `${formatAuthorList(pub.authors)} (${pub.year}). ${pub.title}${version} [${pub.medium}].${publisher}${formatLinkSuffix(pub.doi, pub.url)}`;
	}

	const intro = `${formatAuthorList(pub.authors)} (${pub.year}). ${pub.title}.`;

	switch (pub.type) {
		case "journal-article": {
			const vol = pub.volume ? ` ${pub.volume}${pub.issue ? `(${pub.issue})` : ""}` : "";
			const pages = pub.pages ? `, ${pub.pages}` : "";
			return `${intro} ${pub.journalName},${vol}${pages}.${formatLinkSuffix(pub.doi, pub.url)}`;
		}
		case "conference-proceeding": {
			const editorsClause = formatEditorsClause(pub.editors);
			const pages = pub.pages ? ` (pp. ${pub.pages})` : "";
			const publisher = pub.publisher ? ` ${pub.publisher}.` : "";
			return `${intro} In ${editorsClause}${pub.proceedingsTitle}${pages}.${publisher}${formatLinkSuffix(pub.doi, pub.url)}`;
		}
		case "book-chapter": {
			const editorsClause = formatEditorsClause(pub.editors);
			const pages = pub.pages ? ` (pp. ${pub.pages})` : "";
			return `${intro} In ${editorsClause}${pub.bookTitle}${pages}. ${pub.publisher}.${formatLinkSuffix(pub.doi, pub.url)}`;
		}
		case "preprint": {
			return `${intro} ${pub.repository}.${formatLinkSuffix(pub.doi, pub.url)}`;
		}
	}
}

/** Short "Published in X, Year" line shown above the title. */
export function formatVenueLabel(pub: Publication): string {
	switch (pub.type) {
		case "journal-article":
			return `Published in ${pub.journalName}, ${pub.year}`;
		case "conference-proceeding":
			return `Published in ${pub.proceedingsTitle}, ${pub.year}`;
		case "book-chapter":
			return `Published in ${pub.bookTitle}, ${pub.year}`;
		case "preprint":
			return `${pub.repository}, ${pub.year}`;
		case "book":
			return `Published by ${pub.publisher}, ${pub.year}`;
		case "software":
			return `${pub.medium}, ${pub.year}`;
	}
}

/** Casefolds a name fragment to letters only, so "K. L." and "K.L." compare equal. */
function nameKey(fragment: string): string {
	return fragment.toLowerCase().replace(/[^a-z]/g, "");
}

/** Splits "Villa, A. M., III" into its surname and everything following it. */
function nameParts(name: string): [string, string] {
	const comma = name.indexOf(",");
	if (comma === -1) return [nameKey(name), ""];
	return [nameKey(name.slice(0, comma)), nameKey(name.slice(comma + 1))];
}

/**
 * APA 7 reference-list ordering for two works published the same year: compare
 * author lists name by name, surname before initials. A one-author work sorts
 * ahead of a longer list by the same author ("nothing precedes something"), and
 * works with identical author lists fall back to title.
 */
export function compareApa(a: Publication, b: Publication): number {
	const shared = Math.min(a.authors.length, b.authors.length);
	for (let i = 0; i < shared; i++) {
		const [aSurname, aInitials] = nameParts(a.authors[i]);
		const [bSurname, bInitials] = nameParts(b.authors[i]);
		if (aSurname !== bSurname) return aSurname < bSurname ? -1 : 1;
		if (aInitials !== bInitials) return aInitials < bInitials ? -1 : 1;
	}
	if (a.authors.length !== b.authors.length) return a.authors.length - b.authors.length;
	return a.title.localeCompare(b.title);
}

/**
 * Destination for a card's link button: an explicit `link` wins, otherwise fall
 * back to the DOI (resolved through doi.org) and then a bare `url`. Returns
 * undefined when an entry has no reachable destination at all.
 */
export function formatLinkHref(pub: Publication): string | undefined {
	if (pub.link) return pub.link;
	if (pub.doi) return `https://doi.org/${pub.doi}`;
	return pub.url;
}

/** Call-to-action text for a card's link button, which is not a paper for every type. */
export function formatLinkLabel(type: Publication["type"]): string {
	switch (type) {
		case "software":
			return "View Project";
		case "book":
			return "Book Available";
		case "book-chapter":
			return "Chapter Available";
		case "journal-article":
		case "conference-proceeding":
		case "preprint":
			return "Paper Available";
	}
}

/** Human-readable label for the type badge on each card. */
export function formatTypeLabel(type: Publication["type"]): string {
	switch (type) {
		case "journal-article":
			return "Journal Articles";
		case "conference-proceeding":
			return "Conference Proceedings";
		case "book-chapter":
			return "Book Chapters";
		case "preprint":
			return "Preprints";
		case "book":
			return "Books";
		case "software":
			return "Software & Tools";
	}
}
