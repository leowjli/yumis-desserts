import { defineArrayMember, defineField, defineType } from "sanity";
import { about, faqPage, hasText, isAllowedLink, policyPages, type RichText } from "../src/text-pages";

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
                validation: (rule) =>
                  rule.custom(
                    (href) =>
                      isAllowedLink(href ?? "") ||
                      "Start the link with https:// for a website, mailto: for an email address, or / for a page on this site, and leave out spaces.",
                  ),
              }),
            ],
          },
        ],
      },
    }),
  ],
  validation: (rule) =>
    rule.custom((body) => hasText(body as RichText | undefined) || "Write some text here before you publish."),
});

function textDocument({ id, title }: { id: string; title: string }) {
  return defineType({
    name: id,
    title,
    type: "document",
    fields: [defineField({ name: "body", title: "Text", type: richText.name })],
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
              validation: (rule) => rule.required().error("Write the question."),
            }),
            defineField({ name: "answer", title: "Answer", type: richText.name }),
          ],
          preview: { select: { title: "question" } },
        }),
      ],
      validation: (rule) => rule.required().min(1).error("Add at least one question and its answer."),
    }),
  ],
  preview: { prepare: () => ({ title: faqPage.title }) },
});

export const textDocuments = [textDocument(about), faq, ...policyPages.map(textDocument)];
