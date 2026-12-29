import { defineArrayMember, defineField, defineType, type CustomValidator } from "sanity";
import { fieldError, type DocumentType } from "../src/content-rules";

// Every quarter hour from 6:00 AM to 11:45 PM.
const times = Array.from({ length: 72 }, (_, i) => {
  const hour = 6 + Math.floor(i / 4);
  const minute = String((i % 4) * 15).padStart(2, "0");
  return {
    title: `${hour % 12 || 12}:${minute} ${hour < 12 ? "AM" : "PM"}`,
    value: `${String(hour).padStart(2, "0")}:${minute}`,
  };
});

export const contentRule =
  (type: DocumentType, field: string): CustomValidator<unknown> =>
  (_value, { document }) =>
    fieldError(type, field, document ?? {}) ?? true;

// The dataset is public: anyone can read every published field, and any uploaded picture.
const picture = {
  type: "image",
  description:
    "Anyone can download the original file, so remove its location data before you upload. Deleting a Flavor or Host keeps its picture. To delete the picture too, click Select, open the ⋯ menu on the picture, and choose Delete.",
  options: { storeOriginalFilename: false },
} as const;

const pacificMoment = {
  type: "datetime",
  options: {
    dateFormat: "ddd, MMM D, YYYY",
    timeFormat: "h:mm A",
    timeStep: 15,
    displayTimeZone: "America/Los_Angeles",
    allowTimeZoneSwitch: false,
  },
} as const;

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
      validation: (rule) => rule.custom(contentRule("popUp", "date")),
    }),
    defineField({
      name: "startTime",
      title: "Start time (Pacific)",
      type: "string",
      options: { list: times },
      validation: (rule) => rule.custom(contentRule("popUp", "startTime")),
    }),
    defineField({
      name: "endTime",
      title: "End time (Pacific)",
      type: "string",
      options: { list: times },
      validation: (rule) => rule.custom(contentRule("popUp", "endTime")),
    }),
    defineField({
      name: "placeName",
      title: "Place name",
      type: "string",
      validation: (rule) => rule.custom(contentRule("popUp", "placeName")),
    }),
    defineField({
      name: "placeAddress",
      title: "Place address",
      type: "string",
      validation: (rule) => rule.custom(contentRule("popUp", "placeAddress")),
    }),
    defineField({
      name: "mapUrl",
      title: "Map link",
      description: "In Google Maps or Apple Maps, share the place and paste the link here.",
      type: "url",
      validation: (rule) => rule.custom(contentRule("popUp", "mapUrl")),
    }),
    defineField({
      name: "host",
      title: "Host",
      description: "Only for a Collab.",
      type: "reference",
      to: [{ type: "host" }],
      validation: (rule) => rule.custom(contentRule("popUp", "host")),
    }),
    defineField({
      name: "announcementUrl",
      title: "Announcement link",
      description: "The Instagram post that announces this Pop-up.",
      type: "url",
      validation: (rule) => rule.custom(contentRule("popUp", "announcementUrl")),
    }),
    defineField({
      ...pacificMoment,
      name: "preorderOpening",
      title: "Preorder opening (Pacific)",
      validation: (rule) => rule.custom(contentRule("popUp", "preorderOpening")),
    }),
    defineField({
      ...pacificMoment,
      name: "preorderCutoff",
      title: "Preorder cutoff (Pacific)",
      validation: (rule) => rule.custom(contentRule("popUp", "preorderCutoff")),
    }),
    defineField({
      name: "description",
      title: "Description",
      type: "text",
      rows: 4,
      validation: (rule) => rule.custom(contentRule("popUp", "description")),
    }),
    defineField({
      name: "menu",
      title: "Menu",
      description: "Drag to reorder.",
      type: "array",
      of: [defineArrayMember({ type: "reference", to: [{ type: "flavor" }] })],
      validation: (rule) => rule.unique().custom(contentRule("popUp", "menu")),
    }),
  ],
  orderings: [
    { name: "newest", title: "Newest first", by: [{ field: "date", direction: "desc" }] },
  ],
  preview: { select: { title: "placeName", subtitle: "date" } },
});

export const flavor = defineType({
  name: "flavor",
  title: "Flavor",
  type: "document",
  fields: [
    defineField({
      name: "name",
      title: "Name",
      type: "string",
      validation: (rule) => rule.custom(contentRule("flavor", "name")),
    }),
    defineField({
      ...picture,
      name: "photo",
      title: "Photo",
      validation: (rule) => rule.custom(contentRule("flavor", "photo")),
    }),
    defineField({
      name: "photoAlt",
      title: "Photo alt text",
      description:
        "Read aloud to people who can't see the photo. Say what the photo shows, for example: A golden salt bread torn open to show corn and melted cheese.",
      type: "string",
      validation: (rule) => rule.custom(contentRule("flavor", "photoAlt")),
    }),
    defineField({
      name: "description",
      title: "Description",
      type: "text",
      rows: 3,
      validation: (rule) => rule.custom(contentRule("flavor", "description")),
    }),
  ],
  preview: { select: { title: "name", media: "photo" } },
});

export const host = defineType({
  name: "host",
  title: "Host",
  type: "document",
  fields: [
    defineField({
      name: "name",
      title: "Name",
      type: "string",
      validation: (rule) => rule.custom(contentRule("host", "name")),
    }),
    defineField({
      name: "url",
      title: "Link",
      description: "The Host's Instagram page.",
      type: "url",
      validation: (rule) => rule.custom(contentRule("host", "url")),
    }),
    defineField({
      ...picture,
      name: "logo",
      title: "Logo (optional)",
      validation: (rule) => rule.custom(contentRule("host", "logo")),
    }),
  ],
  preview: { select: { title: "name", media: "logo" } },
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
      validation: (rule) => rule.custom(contentRule("siteSettings", "instagramUrl")),
    }),
    defineField({
      name: "contactEmail",
      title: "Contact email",
      description: "Shown at the bottom of every page, for restaurants that want to host a Pop-up.",
      type: "string",
      validation: (rule) => rule.required().custom(contentRule("siteSettings", "contactEmail")),
    }),
  ],
  preview: { prepare: () => ({ title: "Site settings" }) },
});
