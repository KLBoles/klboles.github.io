import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "zod";

const talks = defineCollection({
	loader: glob({ pattern: "**/*.md", base: "./src/content/talks" }),
	schema: z.object({
		date: z.string(),
		title: z.string(),
		venue: z.string(),
		linkHref: z.string().optional(),
		linkLabel: z.string().optional(),
	}),
});

const publicationBase = {
	order: z.number(),
	authors: z.array(z.string()).min(1),
	year: z.number(),
	title: z.string(),
	pages: z.string().optional(),
	doi: z.string().optional(),
	url: z.string().optional(),
	link: z.string().optional(),
};

const publications = defineCollection({
	loader: glob({ pattern: "**/*.md", base: "./src/content/publications" }),
	schema: z.discriminatedUnion("type", [
		z.object({
			type: z.literal("journal-article"),
			...publicationBase,
			journalName: z.string(),
			volume: z.string().optional(),
			issue: z.string().optional(),
		}),
		z.object({
			type: z.literal("conference-proceeding"),
			...publicationBase,
			editors: z.array(z.string()).optional(),
			proceedingsTitle: z.string(),
			publisher: z.string().optional(),
		}),
		z.object({
			type: z.literal("book-chapter"),
			...publicationBase,
			editors: z.array(z.string()).min(1),
			bookTitle: z.string(),
			publisher: z.string(),
		}),
		z.object({
			type: z.literal("preprint"),
			...publicationBase,
			repository: z.string(),
		}),
		z.object({
			type: z.literal("book"),
			...publicationBase,
			role: z.enum(["author", "editor"]).default("author"),
			edition: z.string().optional(),
			publisher: z.string(),
		}),
		z.object({
			type: z.literal("software"),
			...publicationBase,
			version: z.string().optional(),
			medium: z.string().default("Computer software"),
			publisher: z.string().optional(),
		}),
	]),
});

const teaching = defineCollection({
	loader: glob({ pattern: "**/*.md", base: "./src/content/teaching" }),
	schema: z.object({
		order: z.number(),
		code: z.string(),
		years: z.string(),
		title: z.string(),
		role: z.string(),
	}),
});

export const collections = { talks, publications, teaching };
