import { defineField, defineType } from "sanity";

// Every quarter hour from 6:00 AM to 11:45 PM.
const times = Array.from({ length: 72 }, (_, i) => {
  const hour = 6 + Math.floor(i / 4);
  const minute = String((i % 4) * 15).padStart(2, "0");
  return {
    title: `${hour % 12 || 12}:${minute} ${hour < 12 ? "AM" : "PM"}`,
    value: `${String(hour).padStart(2, "0")}:${minute}`,
  };
});

export const popUp = defineType({
  name: "popUp",
  title: "Pop-up",
  type: "document",
  fields: [
    defineField({
      name: "date",
      title: "Date",
      type: "date",
      options: { dateFormat: "ddd, MMM D, YYYY" },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "startTime",
      title: "Start time (Pacific)",
      type: "string",
      options: { list: times },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "endTime",
      title: "End time (Pacific)",
      type: "string",
      options: { list: times },
      validation: (rule) =>
        rule.required().custom((endTime, { document }) => {
          const startTime = document?.startTime as string | undefined;
          return !endTime || !startTime || endTime > startTime || "The end time must be after the start time.";
        }),
    }),
    defineField({
      name: "placeName",
      title: "Place name",
      type: "string",
      validation: (rule) => rule.required(),
    }),
  ],
  orderings: [
    { name: "newest", title: "Newest first", by: [{ field: "date", direction: "desc" }] },
  ],
  preview: { select: { title: "placeName", subtitle: "date" } },
});

export const siteSettings = defineType({
  name: "siteSettings",
  title: "Site settings",
  type: "document",
  fields: [
    defineField({
      name: "instagramUrl",
      title: "Instagram link",
      type: "url",
      validation: (rule) => rule.required().uri({ scheme: ["https"] }),
    }),
  ],
  preview: { prepare: () => ({ title: "Site settings" }) },
});
