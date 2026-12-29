import { defineArrayMember, defineField, defineType, type CustomValidator } from "sanity";
import { fieldError, type DocumentType } from "../src/content-rules";
import { about, accessibilityPage, faqPage, policyPages } from "../src/text-pages";
import { contentRule } from "./schema";

/** Like contentRule, for a field of an object inside a document. */
const nestedRule =
  (type: DocumentType, field: string): CustomValidator<unknown> =>
  (_value, { parent }) =>
    fieldError(type, field, (parent ?? {}) as Record<string, unknown>) ?? true;

export const richText = defineType({
  name: "richText",
  title: "Text",
  type: "array",
  of: [
    defineArrayMember({
      type: "block",
      styles: [
        { title: "Normal", value: "normal" },
        { title: "Heading", value: "h2" },
        { title: "Small heading", value: "h3" },
      ],
      lists: [
        { title: "Bulleted list", value: "bullet" },
        { title: "Numbered list", value: "number" },
      ],
      marks: {
        decorators: [
          { title: "Bold", value: "strong" },
          { title: "Italic", value: "em" },
        ],
        annotations: [
          {
            name: "link",
            title: "Link",
            type: "object",
            fields: [
              defineField({
                name: "href",
                title: "Link to",
                type: "string",
                description:
                  "A web address (https://www.instagram.com/yumisdesserts), an email address (mailto:name@example.com) or a page on this site (/refunds).",
                validation: (rule) => rule.custom(nestedRule("link", "href")),
              }),
            ],
          },
        ],
      },
    }),
  ],
});

function textDocument({ id, title }: { id: string; title: string }, description?: string) {
  return defineType({
    name: id,
    title,
    type: "document",
    fields: [
      defineField({
        name: "body",
        title: "Text",
        description,
        type: richText.name,
        validation: (rule) => rule.custom(contentRule("textPage", "body")),
      }),
    ],
    preview: { prepare: () => ({ title }) },
  });
}

const faq = defineType({
  name: faqPage.id,
  title: faqPage.title,
  type: "document",
  fields: [
    defineField({
      name: "questions",
      title: "Questions",
      description: "The page shows the questions in this order. Drag to reorder.",
      type: "array",
      of: [
        defineArrayMember({
          name: "questionAndAnswer",
          title: "Question and answer",
          type: "object",
          fields: [
            defineField({
              name: "question",
              title: "Question",
              type: "string",
              validation: (rule) => rule.custom(nestedRule("faqEntry", "question")),
            }),
            defineField({
              name: "answer",
              title: "Answer",
              type: richText.name,
              validation: (rule) => rule.custom(nestedRule("faqEntry", "answer")),
            }),
          ],
          preview: { select: { title: "question" } },
        }),
      ],
      validation: (rule) => rule.custom(contentRule("faq", "questions")),
    }),
  ],
  preview: { prepare: () => ({ title: faqPage.title }) },
});

export const textDocuments = [
  textDocument(about),
  faq,
  ...policyPages.map((page) => textDocument(page)),
  textDocument(accessibilityPage, "Say that the site aims to meet WCAG 2.2 Level AA, and how to report a problem."),
];
