/**
 * Field definitions for every content collection, mirroring src/content.config.ts.
 *
 * Keep this in sync with the Zod schemas: the studio writes frontmatter from
 * these definitions, and the Astro build is the thing that ultimately validates
 * it, so a drift here surfaces as a failed validation rather than a bad file.
 */

/** Fields shared by every publication type, split around the type-specific ones. */
const PUB_LEAD = [
	{
		name: "authors",
		label: "Authors",
		type: "list",
		required: true,
		help: 'One per line, APA style, surname first — e.g. "Boles, K. L."',
	},
	{ name: "year", label: "Year", type: "number", required: true },
	{ name: "title", label: "Title", type: "text", required: true },
];

const PUB_TAIL = [
	{ name: "pages", label: "Pages", type: "text", placeholder: "351-355" },
	{ name: "doi", label: "DOI", type: "text", placeholder: "10.1007/978-3-031-09687-7_19", help: "Just the DOI, no https://doi.org/ prefix" },
	{ name: "url", label: "URL", type: "text", help: "Used for the link button if there is no DOI" },
	{ name: "link", label: "Link (overrides DOI/URL)", type: "text", help: "Only needed when the button should point somewhere other than the DOI" },
];

const editors = (required) => ({
	name: "editors",
	label: "Editors",
	type: "list",
	required,
	help: 'One per line, initials first — e.g. "R. M. Zbiek". Do not add an "&"; it is added automatically.',
});

export const COLLECTIONS = {
	publications: {
		label: "Publications",
		dir: "src/content/publications",
		accent: "#f22e70",
		filename: "slug",
		discriminator: "type",
		types: {
			"journal-article": {
				label: "Journal Article",
				fields: [
					...PUB_LEAD,
					{ name: "journalName", label: "Journal name", type: "text", required: true },
					{ name: "volume", label: "Volume", type: "text" },
					{ name: "issue", label: "Issue", type: "text" },
					...PUB_TAIL,
				],
			},
			preprint: {
				label: "Preprint",
				fields: [
					...PUB_LEAD,
					{ name: "repository", label: "Repository", type: "text", required: true, placeholder: "EdArXiv" },
					...PUB_TAIL,
				],
			},
			book: {
				label: "Book",
				fields: [
					...PUB_LEAD,
					{ name: "role", label: "Your role", type: "select", options: ["author", "editor"], default: "author" },
					{ name: "edition", label: "Edition", type: "text", placeholder: "2nd ed." },
					{ name: "publisher", label: "Publisher", type: "text", required: true },
					...PUB_TAIL,
				],
			},
			"book-chapter": {
				label: "Book Chapter",
				fields: [
					...PUB_LEAD,
					editors(true),
					{ name: "bookTitle", label: "Book title", type: "text", required: true },
					{ name: "publisher", label: "Publisher", type: "text", required: true },
					...PUB_TAIL,
				],
			},
			"conference-proceeding": {
				label: "Conference Proceeding",
				fields: [
					...PUB_LEAD,
					editors(false),
					{ name: "proceedingsTitle", label: "Proceedings title", type: "text", required: true },
					{ name: "publisher", label: "Publisher", type: "text" },
					...PUB_TAIL,
				],
			},
			software: {
				label: "Software & Tools",
				fields: [
					...PUB_LEAD,
					{ name: "version", label: "Version", type: "text", placeholder: "1.2.0" },
					{ name: "medium", label: "Medium", type: "text", placeholder: "R package", help: 'Leave blank to use "Computer software"' },
					{ name: "publisher", label: "Publisher", type: "text", placeholder: "GitHub" },
					...PUB_TAIL,
				],
			},
		},
	},

	talks: {
		label: "Talks & Presentations",
		dir: "src/content/talks",
		accent: "#293462",
		filename: "date-slug",
		types: {
			talk: {
				label: "Talk / Presentation",
				fields: [
					{ name: "date", label: "Date", type: "date", required: true, help: 'Stored as "February 13, 2025"; the filename gets the ISO date' },
					{ name: "title", label: "Title", type: "text", required: true },
					{ name: "venue", label: "Venue", type: "textarea", required: true, help: "Conference or event, organization, city, state" },
					{ name: "linkHref", label: "Link URL", type: "text" },
					{ name: "linkLabel", label: "Link label", type: "text", placeholder: "Slides" },
				],
			},
		},
	},

	teaching: {
		label: "Teaching",
		dir: "src/content/teaching",
		accent: "#974892",
		filename: "order-slug",
		types: {
			course: {
				label: "Course",
				fields: [
					{ name: "order", label: "Display order", type: "number", required: true, help: "Courses are listed in this order; lower numbers appear first" },
					{ name: "code", label: "Course code", type: "text", required: true, placeholder: "EDUC 400A" },
					{ name: "years", label: "Years taught", type: "text", required: true, placeholder: "2018, 2019, 2020" },
					{ name: "title", label: "Course title", type: "text", required: true },
					{ name: "role", label: "Your role", type: "text", required: true, placeholder: "Instructor of Record" },
				],
			},
		},
	},
};

/** Body prose is optional for talks, which frequently have none. */
export const BODY_HELP = {
	publications: "Abstract or short description shown on the card.",
	talks: "Optional — most talks have no body text.",
	teaching: "Course description shown on the card.",
};

const MONTHS = [
	"January", "February", "March", "April", "May", "June",
	"July", "August", "September", "October", "November", "December",
];

/** "2025-02-13" -> "February 13, 2025", matching the existing talk files. */
export function formatDisplayDate(iso) {
	const [y, m, d] = iso.split("-");
	return `${MONTHS[Number(m) - 1]} ${d.padStart(2, "0")}, ${y}`;
}

/** Title -> URL-safe filename stem, with accents folded and symbols dropped. */
export function slugify(title) {
	return title
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/['\u2019]/g, "")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.split("-")
		.slice(0, 8)
		.join("-");
}

/** Escapes a value for a double-quoted YAML scalar. */
function yamlString(value) {
	return `"${String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function yamlValue(field, value) {
	if (field.type === "number") return String(Number(value));
	if (field.type === "list") return `[${value.map(yamlString).join(", ")}]`;
	return yamlString(value);
}

/** True for values the writer should omit entirely rather than emit as empty. */
function isBlank(value) {
	if (value === undefined || value === null) return true;
	if (Array.isArray(value)) return value.length === 0;
	return String(value).trim() === "";
}

/**
 * Builds the full .md file. Optional fields are omitted rather than written as
 * `""`, because an empty string satisfies the schema and would suppress the
 * defaults Zod applies to absent fields (notably `medium`).
 */
export function buildMarkdown(collectionName, typeName, values, body) {
	const collection = COLLECTIONS[collectionName];
	const type = collection.types[typeName];
	const lines = [];

	if (collection.discriminator) lines.push(`${collection.discriminator}: ${typeName}`);

	for (const field of type.fields) {
		let value = values[field.name];
		if (field.type === "date" && !isBlank(value)) value = formatDisplayDate(value);
		if (isBlank(value)) continue;
		lines.push(`${field.name}: ${yamlValue(field, value)}`);
	}

	const prose = (body || "").trim();
	return `---\n${lines.join("\n")}\n---\n\n${prose}${prose ? "\n" : ""}`;
}

/** Filename for a new entry, following each collection's existing convention. */
export function buildFilename(collectionName, values) {
	const collection = COLLECTIONS[collectionName];
	const slug = slugify(values.title || "untitled");
	if (collection.filename === "date-slug") return `${values.date}-${slug}.md`;
	if (collection.filename === "order-slug") {
		return `${String(values.order ?? 0).padStart(2, "0")}-${slug}.md`;
	}
	return `${slug}.md`;
}
