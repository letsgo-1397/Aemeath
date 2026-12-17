import { defineCollection } from "astro:content";
import type { CollectionConfig } from "astro/content/config";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

type PostData = {
	title: string;
	published: Date;
	updated?: Date;
	draft: boolean;
	description: string;
	aiSummary: string;
	aiPolished: boolean;
	image: string;
	imageColor: string;
	tags: string[];
	category: string | null;
	lang: string;
	pinned: boolean;
	pinnedOrder?: number;
	author: string;
	sourceLink: string;
	licenseName: string;
	licenseUrl: string;
	comment: boolean;
	password: string;
	passwordHint: string;
	prevTitle: string;
	prevSlug: string;
	nextTitle: string;
	nextSlug: string;
};

type PostsCollection = CollectionConfig<z.ZodType<PostData>>;
type SpecCollection = CollectionConfig<z.ZodType<Record<string, never>>>;

const postsCollection: PostsCollection = defineCollection({
	loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/posts" }),
	schema: z.object({
		title: z.string(),
		published: z.coerce.date(),
		updated: z.coerce.date().optional(),
		draft: z.boolean().nullish().transform((v) => v ?? false),
		description: z.string().nullish().transform((v) => v ?? ""),
		aiSummary: z.string().nullish().transform((v) => v ?? ""),
		aiPolished: z.boolean().nullish().transform((v) => v ?? true),
		image: z.string().nullish().transform((v) => v ?? ""),
		imageColor: z.string().nullish().transform((v) => v ?? ""),
		tags: z.array(z.string()).nullish().transform((v) => v ?? []),
		category: z.string().nullish().transform((v) => v ?? ""),
		lang: z.string().nullish().transform((v) => v ?? ""),
		pinned: z.boolean().nullish().transform((v) => v ?? false),
		pinnedOrder: z.number().optional(),
		author: z.string().nullish().transform((v) => v ?? ""),
		sourceLink: z.string().nullish().transform((v) => v ?? ""),
		licenseName: z.string().nullish().transform((v) => v ?? ""),
		licenseUrl: z.string().nullish().transform((v) => v ?? ""),
		comment: z.boolean().nullish().transform((v) => v ?? true),
		password: z.string().nullish().transform((v) => v ?? ""),
		passwordHint: z.string().nullish().transform((v) => v ?? ""),

		/* For internal use */
		prevTitle: z.string().default(""),
		prevSlug: z.string().default(""),
		nextTitle: z.string().default(""),
		nextSlug: z.string().default(""),
	}),
});

const specCollection: SpecCollection = defineCollection({
	loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/spec" }),
	schema: z.object({}),
});

export const collections: {
	posts: typeof postsCollection;
	spec: typeof specCollection;
} = {
	posts: postsCollection,
	spec: specCollection,
};
